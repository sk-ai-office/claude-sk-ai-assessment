import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspace, resolveAccount, workspaceView} from '../server/workspace.js';
import {listConcerns, updateConcern} from '../server/concerns.js';

const family = {id: 'family-morgan', role: 'family'};
const other = {id: 'family-other', role: 'family'};
const reviewer = {id: 'reviewer-jordan', role: 'reviewer'};
const create = extra => ({action: 'create', providerId: 'demo-sprouts', categories: ['communication'], observations: ['communication_difficult'], shareContact: false, consent: true, ...extra});
const fails = (status, action) => assert.throws(action, error => error.status === status);

test('a listed-provider concern needs no free writing or child data and returns isolated copies', () => {
  const state = createWorkspace();
  delete state.concerns;
  const record = updateConcern(state, family, create({providerName: 'Spoofed provider name'}));
  assert.equal(record.providerName, state.family.providers.find(item => item.id === 'demo-sprouts').name);
  assert.equal(record.summary, '');
  assert.equal(record.occurredOn, '');
  assert.equal(record.contact, null);
  assert.equal(record.status, 'received');
  assert.equal(record.version, 1);
  assert.deepEqual(state.family.applications, []);
  assert.equal('profile' in record, false);
  assert.equal('children' in record, false);
  assert.ok(!JSON.stringify(record).includes('Avery'));
  record.categories.push('fees');
  const listed = listConcerns(state, reviewer);
  assert.deepEqual(listed[0].categories, ['communication']);
  listed[0].events[0].message = 'Changed outside state';
  assert.notEqual(listConcerns(state, family)[0].events[0].message, 'Changed outside state');
  assert.equal(workspaceView(state, family).concerns.length, 1);
});

test('consent and structured choices are validated atomically, including unlisted providers', () => {
  const state = createWorkspace();
  const initial = structuredClone(state);
  for (const extra of [
    {consent: false}, {consent: 'true'}, {shareContact: undefined}, {categories: []},
    {categories: ['fees', 'fees']}, {categories: ['invented']}, {observations: ['invented']},
    {observations: ['fee_unclear', 'fee_unclear']}, {occurredOn: '2026-02-30'},
    {providerId: 'missing-provider'}, {providerId: null, providerName: ' '},
    {summary: 'x'.repeat(1001)}, {childId: 'family-morgan-child-1'}, {contact: {email: 'injected@example.test'}}
  ]) {
    fails(400, () => updateConcern(state, family, create(extra)));
    assert.deepEqual(state, initial);
  }
  const record = updateConcern(state, family, create({providerId: null, providerName: '  Another fictional service  ', observations: [], occurredOn: '2024-02-29'}));
  assert.equal(record.providerId, null);
  assert.equal(record.providerName, 'Another fictional service');
});

test('optional contact sharing snapshots only guardian contact and does not follow later profile edits', () => {
  const state = createWorkspace();
  const profile = state.family.families[family.id].profile;
  profile.phone = '306-555-0100';
  profile.children[0].notes = 'Private child details must not be attached.';
  const record = updateConcern(state, family, create({shareContact: true}));
  assert.deepEqual(record.contact, {name: profile.name, email: profile.email, phone: profile.phone});
  assert.deepEqual(Object.keys(record.contact).sort(), ['email', 'name', 'phone']);
  assert.ok(!JSON.stringify(record).includes(profile.children[0].notes));
  profile.email = 'changed@example.test';
  assert.notEqual(listConcerns(state, reviewer)[0].contact.email, profile.email);
});

test('only the reporting family and exact Ministry reviewer can access concern records', () => {
  const state = createWorkspace({scenario: 'connected'});
  const record = updateConcern(state, family, create());
  assert.deepEqual(listConcerns(state, other), []);
  fails(404, () => updateConcern(state, other, {action: 'reply', id: record.id, version: 1, replyChoice: 'no_more_details'}));
  for (const user of [
    resolveAccount(state, 'provider-sprouts'), resolveAccount(state, 'provider-meadow'), resolveAccount(state, 'applicant-meadow'),
    {...reviewer, id: 'another-reviewer'}, {...reviewer, role: 'family'}, {id: 'missing-family', role: 'family'}
  ]) {
    fails(403, () => listConcerns(state, user));
    fails(403, () => updateConcern(state, user, create()));
  }
  fails(403, () => updateConcern(state, reviewer, create()));
  fails(403, () => updateConcern(state, family, {action: 'review', id: record.id, version: 1, status: 'in_review'}));
  assert.equal(workspaceView(state, resolveAccount(state, 'provider-sprouts')).concerns, null);
  assert.equal(workspaceView(state, reviewer).concerns[0].id, record.id);
});

test('review and no-writing family replies retain history, enforce versions and lock closed reports', () => {
  const state = createWorkspace();
  let record = updateConcern(state, family, create());
  const write = (user, input) => updateConcern(state, user, {id: record.id, version: record.version, ...input});
  fails(409, () => write(family, {action: 'reply', replyChoice: 'no_more_details'}));
  fails(400, () => write(reviewer, {action: 'review', status: 'needs_info'}));
  fails(400, () => write(reviewer, {action: 'review', status: 'approved'}));
  record = write(reviewer, {action: 'review', status: 'needs_info', message: 'Is there anything else you would like to add?'});
  fails(403, () => write(reviewer, {action: 'reply', replyChoice: 'no_more_details'}));
  fails(400, () => write(family, {action: 'reply', replyChoice: 'add_detail', message: ' '}));
  const before = structuredClone(state);
  fails(409, () => write(family, {action: 'reply', version: 1, replyChoice: 'no_more_details'}));
  assert.deepEqual(state, before);
  record = write(family, {action: 'reply', replyChoice: 'no_more_details'});
  assert.equal(record.status, 'in_review');
  assert.equal(record.version, 3);
  assert.equal(record.events.at(-1).message, 'I do not have more details to add.');
  fails(400, () => write(reviewer, {action: 'review', status: 'closed', message: ''}));
  record = write(reviewer, {action: 'review', status: 'closed', message: 'This fictional review is complete; no external action was taken.'});
  assert.deepEqual(record.events.map(event => event.actor), ['Family', 'Ministry', 'Family', 'Ministry']);
  for (const user of [family, reviewer]) fails(409, () => write(user, {action: user === family ? 'reply' : 'review', ...(user === family ? {replyChoice: 'no_more_details'} : {status: 'in_review'})}));
});
