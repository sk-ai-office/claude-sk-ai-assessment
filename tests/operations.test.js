import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace, resolveAccount, workspaceView} from '../server/workspace.js';
import {getOperations, isOperational, updateOperations} from '../server/operations.js';
import {updateLicensing} from '../server/licensing.js';
import {createFamilyStore} from '../server/family.js';

const provider = {id: 'provider-meadow', role: 'provider', providerId: 'demo-meadow'};
const reviewer = {id: 'reviewer-jordan', role: 'reviewer'};
const fails = (status, action) => assert.throws(action, error => error.status === status);
const act = (workspace, user, input) => updateOperations(workspace, user, {version: getOperations(workspace, user).version, ...input});

function approve(workspace) {
  const applicant = resolveAccount(workspace, 'applicant-meadow');
  const apply = (user, action, fields = {}) => updateLicensing(workspace.licensing, user, {version: workspace.licensing.version, action, ...fields});
  apply(applicant, 'save', {fields: {premisesReady: true, safetyPlanReady: true, referencesReady: true}});
  apply(applicant, 'submit');
  apply(reviewer, 'review', {note: 'Fictional review completed.'});
  workspace.family.providers.push(apply(reviewer, 'approve', {reason: 'Fictional approval only.'}).provider);
}

test('operational activation requires approval and explicit provider confirmation, independently of intake', () => {
  const workspace = createWorkspace();
  fails(403, () => act(workspace, provider, {action: 'activate', confirm: true}));
  assert.equal(isOperational(workspace), false);
  approve(workspace);
  assert.equal(getOperations(workspace, provider).canActivate, true);
  createFamilyStore(workspace.family).updateAvailability(provider, {availability: 'accepting'});
  assert.equal(workspaceView(workspace, resolveAccount(workspace, 'applicant-meadow')).overview.operational, false);
  fails(403, () => act(workspace, provider, {action: 'save', kind: 'grant', recordId: 'grant-meadow', fields: {purpose: 'Fictional equipment', amount: 500}}));
  fails(403, () => act(workspace, reviewer, {action: 'activate', confirm: true}));
  fails(400, () => act(workspace, provider, {action: 'activate', confirm: false}));
  const unchanged = structuredClone(workspace);
  fails(409, () => act(workspace, provider, {action: 'activate', confirm: true, version: 0}));
  assert.deepEqual(workspace, unchanged);
  const activated = act(workspace, provider, {action: 'activate', confirm: true});
  assert.equal(activated.operational, true);
  assert.ok(activated.activatedAt);
  assert.equal(activated.canActivate, false);
  createFamilyStore(workspace.family).updateAvailability(provider, {availability: 'closed'});
  assert.equal(isOperational(workspace), true);
  fails(409, () => act(workspace, provider, {action: 'activate', confirm: true}));
});

test('legacy approved workspaces stay inactive until activation persists their new operations state', () => {
  const workspace = createWorkspace({scenario: 'connected'});
  assert.equal(isOperational(workspace), true);
  delete workspace.operations;
  const initial = getOperations(workspace, provider);
  assert.equal(initial.operational, false);
  assert.equal(initial.version, 1);
  assert.equal(workspace.operations, undefined);
  const activated = updateOperations(workspace, provider, {action: 'activate', version: initial.version, confirm: true});
  assert.equal(activated.version, 2);
  assert.equal(workspace.operations.operational, true);
  assert.equal(getOperations(workspace, reviewer).grants.length, 0);
});

test('grant correction drafts remain private until resubmission and acknowledgment does not award funding', () => {
  const workspace = createWorkspace({scenario: 'connected'});
  const grant = {kind: 'grant', recordId: 'grant-meadow'};
  fails(400, () => act(workspace, provider, {action: 'submit', ...grant}));
  act(workspace, provider, {action: 'save', ...grant, fields: {purpose: 'Fictional reading materials', amount: 500}});
  assert.deepEqual(getOperations(workspace, reviewer).grants, []);
  act(workspace, provider, {action: 'submit', ...grant});
  assert.deepEqual(getOperations(workspace, reviewer).grants[0].fields, {purpose: 'Fictional reading materials', amount: 500});
  fails(409, () => act(workspace, provider, {action: 'save', ...grant, fields: {amount: 600}}));
  fails(400, () => act(workspace, reviewer, {action: 'request_changes', ...grant, note: ' '}));
  act(workspace, reviewer, {action: 'request_changes', ...grant, note: 'Clarify the sample amount.'});
  const versionBeforeDraft = getOperations(workspace, provider).version;
  act(workspace, provider, {action: 'save', ...grant, fields: {purpose: 'Private unfinished explanation', amount: 600}});
  const ministry = getOperations(workspace, reviewer).grants[0];
  assert.equal(ministry.status, 'changes_requested');
  assert.equal(ministry.fields.purpose, 'Fictional reading materials');
  assert.equal(ministry.fields.amount, 500);
  assert.equal('submittedFields' in ministry, false);
  fails(409, () => act(workspace, provider, {action: 'submit', ...grant, version: versionBeforeDraft}));
  act(workspace, provider, {action: 'submit', ...grant});
  const acknowledged = act(workspace, reviewer, {action: 'acknowledge', ...grant, note: 'Received for this fictional exercise.'});
  assert.equal(acknowledged.grants[0].status, 'acknowledged');
  assert.equal(acknowledged.grants[0].fields.amount, 600);
  assert.deepEqual(acknowledged.grants[0].history.map(event => event.action), ['submitted', 'request_changes', 'submitted', 'acknowledge']);
  assert.equal('fundingAwarded' in acknowledged.grants[0], false);
  fails(409, () => act(workspace, reviewer, {action: 'acknowledge', ...grant}));
});

test('reports accept aggregate monthly counts only and keep provider drafts outside the Ministry view', () => {
  const workspace = createWorkspace({scenario: 'connected'});
  const report = {kind: 'report', recordId: 'report-meadow'};
  const initial = structuredClone(workspace);
  for (const fields of [{children: [{name: 'Private child'}]}, {childrenEnrolled: '3'}, {daysOpen: 32}, {period: '2026-13'}, {staffCount: -1}]) {
    fails(400, () => act(workspace, provider, {action: 'save', ...report, fields}));
    assert.deepEqual(workspace, initial);
  }
  const fields = {period: '2026-11', childrenEnrolled: 6, daysOpen: 20, staffCount: 2};
  act(workspace, provider, {action: 'save', ...report, fields});
  assert.deepEqual(getOperations(workspace, reviewer).reports, []);
  act(workspace, provider, {action: 'submit', ...report});
  const viewed = getOperations(workspace, reviewer);
  assert.deepEqual(viewed.reports[0].fields, fields);
  assert.deepEqual(viewed.grants, []);
  viewed.reports[0].fields.childrenEnrolled = 999;
  assert.equal(getOperations(workspace, provider).reports[0].fields.childrenEnrolled, 6);
  act(workspace, reviewer, {action: 'acknowledge', ...report});
  assert.equal(getOperations(workspace, provider).reports[0].status, 'acknowledged');
});

test('operating records enforce exact facility roles, recipients and action permissions', () => {
  const workspace = createWorkspace({scenario: 'connected'});
  for (const user of [
    {id: 'family-morgan', role: 'family'}, {id: 'applicant-meadow', role: 'applicant'},
    {id: 'provider-sprouts', role: 'provider', providerId: 'demo-sprouts'},
    {...provider, providerId: 'demo-willow'}, {...reviewer, role: 'provider'}, {id: 'someone', role: 'reviewer'}
  ]) {
    fails(403, () => getOperations(workspace, user));
    fails(403, () => updateOperations(workspace, user, {action: 'activate', version: workspace.operations.version, confirm: true}));
  }
  fails(404, () => act(workspace, provider, {action: 'submit', kind: 'grant', recordId: 'another-facility-grant'}));
  fails(403, () => act(workspace, reviewer, {action: 'save', kind: 'grant', recordId: 'grant-meadow', fields: {amount: 10}}));
  fails(403, () => act(workspace, provider, {action: 'acknowledge', kind: 'grant', recordId: 'grant-meadow'}));
  fails(400, () => act(workspace, provider, {action: 'save', kind: 'grant', recordId: 'grant-meadow', providerId: 'demo-willow', fields: {amount: 10}}));
  assert.equal(workspaceView(workspace, resolveAccount(workspace, 'family-morgan')).operations, null);
  assert.equal(workspaceView(workspace, resolveAccount(workspace, 'provider-sprouts')).operations, null);
});
