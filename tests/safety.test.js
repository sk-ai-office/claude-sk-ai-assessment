import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace} from '../server/workspace.js';
import {listConcerns, updateConcern} from '../server/concerns.js';
import {mentionsPossibleHarm, needsRiskQuestion} from '../shared/concerns.js';

const family = {id: 'family-morgan', role: 'family'};
const reviewer = {id: 'reviewer-jordan', role: 'reviewer'};
const base = extra => ({action: 'create', providerId: 'demo-sprouts', categories: ['communication'], observations: [], shareContact: false, consent: true, ...extra});
const fails = (status, action) => assert.throws(action, error => error.status === status);

test('safety topics or harm words require the risk question', () => {
  assert.equal(needsRiskQuestion({categories: ['fees'], summary: ''}), false);
  assert.equal(needsRiskQuestion({categories: ['supervision'], summary: ''}), true);
  assert.equal(needsRiskQuestion({categories: ['fees'], summary: 'She came home with bruises'}), true);
  assert.equal(mentionsPossibleHarm('The invoice was confusing'), false);
  const state = createWorkspace();
  fails(400, () => updateConcern(state, family, base({categories: ['safety']})));
  fails(400, () => updateConcern(state, family, base({summary: 'A staff member hit her'})));
});

test('a possible-harm report cannot be sent until the family sees the urgent routes', () => {
  const state = createWorkspace();
  fails(400, () => updateConcern(state, family, base({categories: ['safety'], risk: 'yes'})));
  fails(400, () => updateConcern(state, family, base({categories: ['safety'], risk: 'maybe', safetyAcknowledged: true})));
  const record = updateConcern(state, family, base({categories: ['safety'], risk: 'unsure', safetyAcknowledged: true}));
  assert.equal(record.priority, 'safety');
  assert.match(record.events[0].message, /urgent reporting routes/);
  const calm = updateConcern(state, family, base({categories: ['supervision'], risk: 'no'}));
  assert.equal(calm.priority, 'standard');
});

test('a reviewer records a referral with a required note, visible to the family', () => {
  const state = createWorkspace();
  const record = updateConcern(state, family, base({categories: ['safety'], risk: 'yes', safetyAcknowledged: true}));
  fails(400, () => updateConcern(state, reviewer, {action: 'review', id: record.id, version: 1, status: 'referred', message: ''}));
  fails(403, () => updateConcern(state, family, {action: 'review', id: record.id, version: 1, status: 'referred', message: 'x'}));
  const referred = updateConcern(state, reviewer, {action: 'review', id: record.id, version: 1, status: 'referred', message: 'Called Social Services intake at 10:05.'});
  assert.equal(referred.status, 'in_review');
  assert.equal(referred.referral.note, 'Called Social Services intake at 10:05.');
  assert.equal(referred.events.at(-1).status, 'referred');
  assert.equal(listConcerns(state, family)[0].referral.note, 'Called Social Services intake at 10:05.');
});
