import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace, overview, resolveAccount, workspaceView, WALKTHROUGH_SCENES} from '../server/workspace.js';

test('every walkthrough scene builds through real domain actions, in story order', () => {
  const expected = {
    'licence-draft': ['draft', false, false, 0], 'licence-submitted': ['submitted', false, false, 0],
    'licence-correction': ['corrections_requested', false, false, 0], 'licence-approved': ['approved', true, false, 0],
    'operating': ['approved', true, true, 0], 'family-applied': ['approved', true, true, 1],
    'provider-replied': ['approved', true, true, 1], 'grant-submitted': ['approved', true, true, 1], 'concern-safety': ['approved', true, true, 1]
  };
  for (const scene of WALKTHROUGH_SCENES) {
    const state = createWorkspace({scenario: scene});
    const view = overview(state, resolveAccount(state, 'family-morgan'));
    assert.deepEqual([view.licensingStatus, view.providerReady, view.operational, view.applicationCount], expected[scene], scene);
  }
});

test('scenes carry the history a reviewer would expect to see', () => {
  const corrected = createWorkspace({scenario: 'licence-correction'});
  assert.equal(corrected.licensing.corrections[0].field, 'programDescription');
  const approved = createWorkspace({scenario: 'licence-approved'});
  assert.equal(approved.licensing.revisions.length, 2);
  assert.equal(approved.licensing.decision.outcome, 'approved');
  const replied = createWorkspace({scenario: 'provider-replied'});
  assert.equal(replied.family.applications[0].status, 'waitlisted');
  const grant = createWorkspace({scenario: 'grant-submitted'});
  assert.equal(grant.operations.grants[0].status, 'submitted');
  const concern = createWorkspace({scenario: 'concern-safety'});
  const ministry = workspaceView(concern, resolveAccount(concern, 'reviewer-jordan'));
  assert.equal(ministry.concerns[0].priority, 'safety');
});
