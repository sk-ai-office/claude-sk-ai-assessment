import test from 'node:test';
import assert from 'node:assert/strict';
import {createLicensingState, getLicensing, updateLicensing, LICENSING_FIELDS} from '../server/licensing.js';

const applicant = {id: 'applicant-meadow', role: 'applicant'};
const reviewer = {id: 'reviewer-jordan', role: 'reviewer'};
const act = (state, user, action, rest = {}) => updateLicensing(state, user, {action, version: state.version, ...rest});
const prepared = () => {
  const state = createLicensingState();
  act(state, applicant, 'save', {fields: {premisesReady: true, safetyPlanReady: true, referencesReady: true}});
  return state;
};
const submitted = () => { const state = prepared(); act(state, applicant, 'submit'); return state; };
const rejectedWithoutMutation = (state, work, status, pattern) => {
  const before = structuredClone(state);
  assert.throws(work, error => error.status === status && (!pattern || pattern.test(error.message)));
  assert.deepEqual(state, before);
};

test('reviewers cannot read an unsubmitted draft or its withdrawal details', () => {
  const state = createLicensingState();
  act(state, applicant, 'save', {fields: {facilityName: 'Private draft facility', email: 'draft-only@example.test'}});
  const before = structuredClone(state);
  const view = getLicensing(state, reviewer);
  assert.equal(view.status, 'draft');
  assert.equal(view.version, state.version);
  assert.deepEqual(view.fields, {});
  assert.deepEqual(view.audit, []);
  assert.deepEqual(view.completionProblems, []);
  assert.equal(view.submittedSnapshot, null);
  assert.deepEqual(state, before);
  assert.equal(getLicensing(state, applicant).fields.facilityName, 'Private draft facility');
  assert.ok(!JSON.stringify(view).includes('draft-only@example.test'));
  act(state, applicant, 'withdraw', {reason: 'Private change of plans'});
  const withdrawn = getLicensing(state, reviewer);
  assert.equal(withdrawn.status, 'withdrawn');
  assert.equal(withdrawn.withdrawal, null);
  assert.ok(!JSON.stringify(withdrawn).includes('Private'));
});

test('reviewers see only submitted answers and correction responses until resubmission', () => {
  const state = submitted();
  const original = structuredClone(state.revisions[0].snapshot);
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'city', note: 'Please confirm the city.'}]});
  const correctionId = state.corrections[0].id;
  act(state, applicant, 'save', {fields: {facilityName: 'Unsubmitted revised name', city: 'Regina'}, responses: {[correctionId]: 'Private correction response'}});
  let view = getLicensing(state, reviewer);
  assert.equal(view.version, state.version);
  assert.deepEqual(view.fields, original);
  assert.equal(view.corrections[0].applicantResponse, undefined);
  assert.equal(view.corrections[0].responseSavedAt, undefined);
  assert.ok(view.audit.every(event => event.action !== 'saved'));
  assert.ok(!JSON.stringify(view).includes('Unsubmitted revised name'));
  assert.ok(!JSON.stringify(view).includes('Private correction response'));
  act(state, applicant, 'submit');
  view = getLicensing(state, reviewer);
  assert.equal(view.fields.facilityName, 'Unsubmitted revised name');
  assert.equal(view.corrections[0].applicantResponse, 'Private correction response');
  assert.equal(view.revisions[1].responses[0].response, 'Private correction response');
  assert.deepEqual(view.revisions[0].snapshot, original);
});

test('guided application requires explicit preparation and valid fields before submission', () => {
  const state = createLicensingState();
  assert.equal(state.status, 'draft');
  assert.equal(getLicensing(state, applicant).completionProblems.length, 3);
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit'), 400, /Confirm/);
  act(state, applicant, 'save', {fields: {premisesReady: true, safetyPlanReady: true, referencesReady: true, email: 'invalid', openingDate: '2027-02-30', hours: {open: '17:00', close: '08:00'}}});
  const problems = getLicensing(state, applicant).completionProblems.map(item => item.field);
  assert.deepEqual(problems, ['email', 'openingDate', 'hours']);
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit'), 400);
});

test('review and demo approval are separate and only approval returns a provider', () => {
  const state = submitted();
  rejectedWithoutMutation(state, () => act(state, reviewer, 'approve', {reason: 'Looks ready'}), 403);
  const reviewed = act(state, reviewer, 'review', {note: 'The fictional preparation checks have been reviewed.'});
  assert.equal(reviewed.licensing.status, 'reviewed');
  assert.equal(reviewed.provider, null);
  assert.equal(state.decision, null);
  rejectedWithoutMutation(state, () => act(state, reviewer, 'approve', {reason: ' '}), 400);
  const approved = act(state, reviewer, 'approve', {reason: 'Approved for the fictional connected scenario.'});
  assert.equal(state.status, 'approved');
  assert.equal(approved.provider.id, 'demo-meadow');
  assert.equal(approved.provider.name, state.fields.facilityName);
  assert.equal(approved.provider.availability, 'unknown');
  assert.equal(approved.provider.openingDate, '2026-12-07');
  assert.equal(approved.provider.connected, true);
  assert.equal(state.decision.demo, true);
  assert.match(approved.provider.licensingNote, /No real/);
  assert.deepEqual(approved.licensing.allowedActions, []);
  rejectedWithoutMutation(state, () => act(state, reviewer, 'approve', {reason: 'Duplicate'}), 403);
});

test('field corrections preserve immutable submissions and require changed answers before review', () => {
  const state = submitted(), first = structuredClone(state.revisions[0]);
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'programDescription', note: 'Explain how children are supervised during outdoor play.'}, {field: 'hours', note: 'Please correct the proposed closing time.'}]});
  assert.equal(state.status, 'corrections_requested');
  rejectedWithoutMutation(state, () => act(state, reviewer, 'review'), 403);
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit'), 400, /requested fields/);
  act(state, applicant, 'save', {fields: {programDescription: 'The fictional provider supervises all outdoor play and checks attendance at every transition.'}});
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit'), 400, /hours/);
  act(state, applicant, 'save', {fields: {hours: {open: '08:00', close: '17:00'}}});
  act(state, applicant, 'submit');
  assert.equal(state.status, 'resubmitted');
  assert.equal(state.revisions.length, 2);
  assert.deepEqual(state.revisions[0], first);
  assert.deepEqual(state.revisions[1].changedFields.sort(), ['hours', 'programDescription']);
  assert.ok(state.corrections.every(item => item.status === 'responded'));
  act(state, reviewer, 'review');
  assert.ok(state.corrections.every(item => item.status === 'resolved'));
  assert.equal(state.review.revisionId, state.revisions[1].id);
  assert.ok(state.audit.some(event => event.action === 'resubmitted'));
  assert.ok(state.audit.every(event => event.actor && event.at && event.id));
});

test('correction requests invalidate completed review and decision cannot skip the new response', () => {
  const state = submitted();
  act(state, reviewer, 'review');
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'contactName', note: 'Please include the applicant’s full fictional name.'}]});
  assert.equal(state.review, null);
  rejectedWithoutMutation(state, () => act(state, reviewer, 'approve', {reason: 'Skip response'}), 403);
  act(state, applicant, 'save', {fields: {contactName: 'Alex Rowan Patel'}});
  act(state, applicant, 'submit');
  rejectedWithoutMutation(state, () => act(state, reviewer, 'approve', {reason: 'Skip review'}), 403);
});

test('a required checkbox correction can be answered with an explicit explanation', () => {
  const state = submitted();
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'safetyPlanReady', note: 'Explain how the fictional plan covers evacuation.'}]});
  const id = state.corrections[0].id;
  act(state, applicant, 'save', {responses: {[id]: ''}});
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit'), 400, /explain your response/);
  act(state, applicant, 'save', {responses: {[id]: 'The example safety plan includes an exit route, outdoor meeting point and an attendance check.'}});
  assert.equal(state.corrections[0].status, 'open');
  act(state, applicant, 'submit');
  assert.equal(state.fields.safetyPlanReady, true);
  assert.equal(state.corrections[0].status, 'responded');
  assert.deepEqual(state.revisions[1].changedFields, []);
  assert.equal(state.revisions[1].responses[0].answerChanged, false);
  assert.match(state.revisions[1].responses[0].response, /exit route/);
  act(state, reviewer, 'review');
  assert.equal(state.corrections[0].status, 'resolved');
  assert.equal(act(state, reviewer, 'approve', {reason: 'The response completes the fictional review.'}).provider.id, 'demo-meadow');
});

test('responses cannot target unknown or already submitted corrections and failed saves are atomic', () => {
  const state = submitted();
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'city', note: 'Please confirm the city.'}]});
  const id = state.corrections[0].id;
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {fields: {city: 'Regina'}, responses: {unknown: 'Invalid response'}}), 400);
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {responses: {[id]: true}}), 400);
  act(state, applicant, 'save', {responses: {[id]: 'Saskatoon is the correct city for this example.'}});
  act(state, applicant, 'submit');
  act(state, reviewer, 'request_corrections', {corrections: [{field: 'email', note: 'Confirm the example email.'}]});
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {responses: {[id]: 'Overwrite submitted response'}}), 400);
  assert.equal(state.revisions[1].responses[0].response, 'Saskatoon is the correct city for this example.');
});

test('role and exact-account boundaries prevent forged reviewers or applicant decisions', () => {
  const state = submitted();
  for (const user of [{id: 'family-morgan', role: 'family'}, {id: 'applicant-other', role: 'applicant'}, {id: 'applicant-meadow', role: 'reviewer'}, {id: 'reviewer-other', role: 'reviewer'}]) {
    assert.throws(() => getLicensing(state, user), error => error.status === 403);
    rejectedWithoutMutation(state, () => act(state, user, 'review'), 403);
  }
  rejectedWithoutMutation(state, () => act(state, reviewer, 'save', {fields: {facilityName: 'Changed by reviewer'}}), 403);
  rejectedWithoutMutation(state, () => act(state, applicant, 'review'), 403);
  act(state, reviewer, 'review');
  rejectedWithoutMutation(state, () => act(state, applicant, 'approve', {reason: 'Self-approved'}), 403);
});

test('stale versions and malformed payloads reject atomically', () => {
  const state = prepared(), staleVersion = state.version;
  act(state, applicant, 'save', {fields: {city: 'Regina'}});
  rejectedWithoutMutation(state, () => updateLicensing(state, applicant, {action: 'submit', version: staleVersion}), 409);
  rejectedWithoutMutation(state, () => updateLicensing(state, applicant, {action: 'submit'}), 409);
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {fields: {facilityName: 'Changed', capacity: -1}}), 400);
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {fields: JSON.parse('{"__proto__":{"polluted":true}}')}), 400);
  rejectedWithoutMutation(state, () => act(state, applicant, 'submit', {fields: {city: 'Injected'}}), 400);
  rejectedWithoutMutation(state, () => act(state, applicant, 'save', {fields: {hours: {open: '08:00', close: '17:00', confirmed: true}}}), 400);
});

test('invalid correction batches cannot partially create notes', () => {
  const state = submitted();
  rejectedWithoutMutation(state, () => act(state, reviewer, 'request_corrections', {corrections: [{field: 'city', note: 'Confirm the city.'}, {field: 'unknown', note: 'Invalid field.'}]}), 400);
  rejectedWithoutMutation(state, () => act(state, reviewer, 'request_corrections', {corrections: [{field: 'city', note: 'Confirm the city.'}, {field: 'city', note: 'Duplicate field.'}]}), 400);
  rejectedWithoutMutation(state, () => act(state, reviewer, 'request_corrections', {corrections: [{field: 'city', note: ''}]}), 400);
  assert.equal(state.corrections.length, 0);
});

test('decline and withdrawal are terminal and never provision a provider', () => {
  const declined = submitted();
  act(declined, reviewer, 'review');
  const result = act(declined, reviewer, 'decline', {reason: 'The fictional application is not suitable for this guided scenario.'});
  assert.equal(result.provider, null);
  assert.equal(declined.decision.outcome, 'declined');
  rejectedWithoutMutation(declined, () => act(declined, reviewer, 'approve', {reason: 'Change decision'}), 403);
  for (const stage of ['draft', 'submitted', 'reviewed']) {
    const state = stage === 'draft' ? prepared() : submitted();
    if (stage === 'reviewed') act(state, reviewer, 'review');
    const result = act(state, applicant, 'withdraw', {reason: 'Plans changed in the fictional scenario.'});
    assert.equal(state.status, 'withdrawn');
    assert.equal(result.provider, null);
    rejectedWithoutMutation(state, () => act(state, applicant, 'save', {fields: {city: 'Changed'}}), 403);
  }
});

test('serialized views and returned snapshots cannot mutate the underlying case', () => {
  const state = submitted(), before = structuredClone(state);
  const view = getLicensing(state, applicant);
  view.fields.facilityName = 'Changed';
  view.revisions[0].snapshot.facilityName = 'Changed snapshot';
  view.submittedSnapshot.hours.open = '00:00';
  view.schema[0].label = 'Changed label';
  assert.deepEqual(state, before);
  assert.equal(LICENSING_FIELDS[0].label, 'Facility name');
});
