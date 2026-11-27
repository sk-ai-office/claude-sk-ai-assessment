import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFamilyState, createFamilyStore, validateProfile } from '../server/family.js';
import { monthsAt, matchProvider, distanceKm } from '../src/domain.js';

const providers = JSON.parse(readFileSync(new URL('../server/providers.json', import.meta.url)));
const status = expected => error => error.status === expected;

function setup() {
  const state = createFamilyState(providers);
  const store = createFamilyStore(state);
  return {
    state, store,
    family: store.account('family-morgan'), otherFamily: store.account('family-other'),
    provider: store.account('provider-sprouts'), otherProvider: store.account('provider-willow'),
  };
}

function send(store, family, extra = {}) {
  const profile = store.getProfile(family);
  return store.apply(family, {
    providerId: 'demo-sprouts', childId: profile.children[0].id,
    consent: true, profileVersion: profile.version, ...extra,
  });
}

test('only the selected child is shared with its receiving provider and owning family', () => {
  const { store, family, otherFamily, provider, otherProvider } = setup();
  const profile = store.getProfile(family);
  profile.children[0].notes = 'Private care note';
  profile.children.push({ ...profile.children[0], id: 'sibling', name: 'Sibling secret' });
  store.updateProfile(family, profile, profile.version);
  assert.deepEqual(store.list(provider), []);
  const application = send(store, family);
  const shared = store.get(provider, application.id);
  assert.equal(shared.profile.child.name, 'Avery');
  assert.equal(shared.profile.child.notes, '');
  assert.equal(shared.profile.supportIncluded, false);
  assert.ok(!JSON.stringify(shared).includes('Sibling secret'));
  assert.throws(() => store.get(otherProvider, application.id), status(404));
  assert.throws(() => store.get(otherFamily, application.id), status(404));
  assert.throws(() => store.getProfile(provider), status(403));
  assert.deepEqual(store.list(otherProvider), []);
  assert.deepEqual(store.list(otherFamily), []);
});

test('consent, current version, eligible child and connected provider are required', () => {
  const { store, family, state } = setup();
  assert.throws(() => send(store, family, { consent: false }), status(400));
  assert.throws(() => send(store, family, { profileVersion: 0 }), status(409));
  assert.throws(() => send(store, family, { childId: 'someone-else' }), status(400));
  assert.throws(() => send(store, family, { providerId: 'ymca-aspen-ridge' }), status(400));
  assert.equal(state.applications.length, 0);
  send(store, family);
  assert.throws(() => send(store, family), status(409));
  const profile = store.getProfile(family);
  profile.children[0].dob = '2015-01-01';
  store.updateProfile(family, profile, profile.version);
  assert.throws(() => send(store, family, { providerId: 'demo-willow' }), status(400));
  assert.equal(state.applications.length, 1);
});

test('profile edits stay private until reviewed and notes require explicit inclusion', () => {
  const { store, family, provider } = setup();
  const application = send(store, family);
  let profile = store.getProfile(family);
  profile.children[0].startTime = '09:00';
  profile.children[0].notes = 'Optional example note';
  profile = store.updateProfile(family, profile, profile.version);
  assert.equal(store.get(provider, application.id).profile.child.startTime, '08:00');
  assert.throws(() => store.refresh(family, application.id, { consent: false, profileVersion: profile.version }), status(400));
  assert.throws(() => store.refresh(family, application.id, { consent: true, profileVersion: 1 }), status(409));
  store.refresh(family, application.id, { consent: true, profileVersion: profile.version, shareNotes: true });
  assert.equal(store.get(provider, application.id).profile.child.startTime, '09:00');
  assert.equal(store.get(provider, application.id).profile.child.notes, 'Optional example note');
  store.refresh(family, application.id, { consent: true, profileVersion: profile.version });
  assert.equal(store.get(provider, application.id).profile.child.notes, '');
});

test('withdrawal revokes provider access and blocks messages and profile refreshes', () => {
  const { store, family, provider } = setup();
  const application = send(store, family);
  store.update(provider, application.id, { action: 'message', message: 'Example private message' });
  store.update(family, application.id, { action: 'withdraw' });
  const revoked = store.get(provider, application.id);
  assert.equal(revoked.profile, null);
  assert.deepEqual(revoked.events, []);
  assert.equal(revoked.status, 'withdrawn');
  assert.throws(() => store.update(provider, application.id, { action: 'message', message: 'test' }), status(400));
  assert.throws(() => store.refresh(family, application.id, { consent: true, profileVersion: 1 }), status(400));
  assert.throws(() => store.update(family, application.id, { action: 'withdraw' }), status(400));
  assert.equal(store.get(family, application.id).profile.child.name, 'Avery');
  assert.ok(store.get(family, application.id).events.some(event => event.kind === 'withdrawn'));
  assert.notEqual(send(store, family).id, application.id);
});

test('only the receiving provider advances status and required explanations are enforced', () => {
  const { store, family, provider, otherProvider } = setup();
  const application = send(store, family);
  assert.throws(() => store.update(family, application.id, { status: 'waitlisted' }), status(403));
  assert.throws(() => store.update(otherProvider, application.id, { status: 'received' }), status(404));
  assert.throws(() => store.update(provider, application.id, { status: 'enrolled', message: 'Invalid jump' }), status(400));
  assert.equal(store.update(provider, application.id, { status: 'received' }).status, 'received');
  assert.equal(store.update(provider, application.id, { status: 'waitlisted' }).status, 'waitlisted');
  assert.throws(() => store.update(provider, application.id, { status: 'offered' }), status(400));
  assert.equal(store.update(provider, application.id, { status: 'offered', message: 'Please contact us about a start date.' }).status, 'offered');
  assert.equal(store.update(provider, application.id, { status: 'enrolled', message: 'Example placement confirmed.' }).status, 'enrolled');
  assert.throws(() => store.update(provider, application.id, { status: 'waitlisted' }), status(400));
});

test('provider intake updates affect only its own facility and block closed intake', () => {
  const { store, family, provider } = setup();
  assert.throws(() => store.updateAvailability(family, { availability: 'closed' }), status(403));
  assert.throws(() => store.updateAvailability(provider, { availability: 'vacancies' }), status(400));
  store.updateAvailability(provider, { availability: 'closed', providerId: 'demo-willow' });
  assert.equal(store.getProvider('demo-sprouts').availability, 'closed');
  assert.equal(store.getProvider('demo-willow').availability, 'accepting');
  assert.throws(() => send(store, family), status(400));
  store.updateAvailability(provider, { availability: 'unknown' });
  assert.throws(() => send(store, family), error => error.status === 400 && /not confirmed/.test(error.message));
  store.updateAvailability(provider, { availability: 'accepting' });
  assert.equal(send(store, family).status, 'submitted');
});

test('saved providers and the application history survive JSON persistence', () => {
  const { state, store, family, provider, otherFamily } = setup();
  store.save(family, 'ymca-aspen-ridge', true);
  store.save(family, 'ymca-aspen-ridge', true);
  const application = send(store, family);
  store.update(provider, application.id, { status: 'received' });
  const reopened = createFamilyStore(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(reopened.saved(family), ['ymca-aspen-ridge']);
  assert.deepEqual(reopened.saved(otherFamily), []);
  assert.equal(reopened.get(family, application.id).status, 'received');
  assert.equal(reopened.get(provider, application.id).events.length, 2);
  assert.deepEqual(reopened.save(family, 'ymca-aspen-ridge', false), []);
});

test('invalid profiles, stale edits and removing a child with shared applications are rejected', () => {
  const { store, family } = setup();
  const profile = store.getProfile(family);
  for (const change of [
    child => child.dob = '2024-02-30', child => child.endTime = '07:00',
    child => child.days = [], child => child.startDate = '2020-01-01',
  ]) {
    const invalid = structuredClone(profile);
    change(invalid.children[0]);
    assert.throws(() => validateProfile(invalid), status(400));
  }
  assert.throws(() => validateProfile(null), status(400));
  assert.throws(() => validateProfile({ ...profile, email: ['valid@example.test'] }), status(400));
  assert.throws(() => validateProfile({ ...profile, email: `${'x'.repeat(150)}@example.test` }), status(400));
  assert.throws(() => validateProfile({ ...profile, children: [null] }), status(400));
  assert.throws(() => validateProfile({ ...profile, children: [profile.children[0], profile.children[0]] }), status(400));
  const updated = store.updateProfile(family, profile, profile.version);
  assert.throws(() => store.updateProfile(family, profile, profile.version), status(409));
  const application = send(store, family);
  const replacement = { ...updated, children: [{ ...updated.children[0], id: 'replacement-child' }] };
  assert.throws(() => store.updateProfile(family, replacement, updated.version), status(400));
  store.update(family, application.id, { action: 'withdraw' });
  assert.equal(store.updateProfile(family, replacement, updated.version).children[0].id, 'replacement-child');
});

test('age matching uses requested dates, infant week boundaries and incomplete limits', () => {
  assert.equal(monthsAt('2025-06-15', '2026-12-14'), 17);
  assert.equal(monthsAt('2025-06-15', '2026-12-15'), 18);
  const child = { dob: '2026-01-01', startDate: '2026-02-11', days: ['Mon'], startTime: '08:00', endTime: '17:00' };
  assert.equal(matchProvider({ minAgeDays: 42, maxAgeMonths: 60 }, child).ageFit, false);
  assert.equal(matchProvider({ minAgeDays: 42, maxAgeMonths: 60 }, child, '2026-02-12').ageFit, true);
  assert.equal(matchProvider({ minAgeMonths: 18 }, child).ageFit, false);
  assert.equal(matchProvider({ minAgeMonths: 18 }, child).ageKnown, false);
});

test('schedule matching checks infant hours and days while distances exclude Regina', () => {
  const provider = {
    minAgeMonths: 0, maxAgeMonths: 60, open: '07:15', close: '18:00',
    infantHours: { open: '07:30', close: '17:30' }, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  };
  const child = { dob: '2026-01-01', startDate: '2026-12-01', days: ['Mon'], startTime: '07:20', endTime: '17:00' };
  assert.equal(matchProvider(provider, child).scheduleFit, false);
  assert.equal(matchProvider(provider, { ...child, startTime: '08:00' }).scheduleFit, true);
  assert.equal(matchProvider(provider, { ...child, startTime: '08:00', days: ['Sat'] }).scheduleFit, false);
  assert.ok(distanceKm({ lat: 52.158, lon: -106.569 }, { lat: 50.445, lon: -104.619 }) > 200);
});

test('visitor workspaces and returned records cannot mutate one another', () => {
  const first = setup();
  const second = setup();
  const application = send(first.store, first.family);
  const shared = first.store.get(first.provider, application.id);
  shared.profile.child.days.push('Sun');
  shared.events[0].message = 'Changed response';
  first.store.getProfile(first.family).children[0].name = 'Changed response';
  first.store.getProviders()[0].name = 'Changed response';
  assert.deepEqual(second.store.list(second.family), []);
  assert.equal(first.store.getProfile(first.family).children[0].name, 'Avery');
  assert.ok(!first.store.get(first.provider, application.id).profile.child.days.includes('Sun'));
  assert.notEqual(first.store.get(first.provider, application.id).events[0].message, 'Changed response');
  assert.notEqual(first.store.getProviders()[0].name, 'Changed response');
  assert.notEqual(providers[0].name, 'Changed response');
});

test('applicant and reviewer roles cannot use family/provider application APIs', () => {
  const { store, family } = setup();
  const application = send(store, family);
  for (const role of ['applicant', 'reviewer']) {
    const user = { id: 'family-morgan', role, providerId: 'demo-sprouts' };
    for (const action of [
      () => store.list(user), () => store.get(user, application.id),
      () => store.apply(user, {}), () => store.refresh(user, application.id, {}),
      () => store.update(user, application.id, { action: 'message', message: 'test' }),
      () => store.updateAvailability(user, { availability: 'closed' }),
      () => store.getProfile(user), () => store.saved(user),
    ]) assert.throws(action, status(403));
  }
  assert.throws(() => store.list({ id: 'provider-willow', role: 'provider', providerId: 'demo-sprouts' }), status(403));
  assert.throws(() => store.account('reviewer'), status(401));
});

test('an approved Meadow record becomes a connected provider without recreating the store', () => {
  const { state, store, family, provider } = setup();
  assert.throws(() => store.account('provider-meadow'), status(403));
  const meadow = { ...store.getProvider('demo-sprouts'), id: 'demo-meadow', name: 'Meadow · example provider' };
  state.providers.push(meadow);
  const meadowUser = store.account('provider-meadow');
  const application = send(store, family, { providerId: 'demo-meadow' });
  assert.equal(store.list(meadowUser).length, 1);
  assert.equal(store.update(meadowUser, application.id, { status: 'received' }).status, 'received');
  assert.deepEqual(store.list(provider), []);
  store.updateAvailability(meadowUser, { availability: 'closed' });
  assert.equal(store.getProvider('demo-meadow').availability, 'closed');
});

test('families cannot apply for care before an approved provider opens', () => {
  const { state, store, family } = setup();
  state.providers.push({
    ...store.getProvider('demo-sprouts'), id: 'demo-meadow', name: 'Meadow · example provider',
    openingDate: '2027-01-04',
  });
  assert.throws(() => send(store, family, { providerId: 'demo-meadow' }), status(400));
  assert.equal(state.applications.length, 0);
  const profile = store.getProfile(family);
  profile.children[0].startDate = '2027-01-04';
  store.updateProfile(family, profile, profile.version);
  assert.equal(send(store, family, { providerId: 'demo-meadow' }).status, 'submitted');
});

test('profile sharing updates preserve age and opening-date eligibility without requiring matching hours', () => {
  const { state, store, family } = setup();
  state.providers.push({
    ...store.getProvider('demo-sprouts'), id: 'demo-meadow', name: 'Meadow · example provider',
    openingDate: '2026-12-07',
  });
  const provider = store.account('provider-meadow');
  const application = send(store, family, { providerId: 'demo-meadow' });
  const original = store.get(provider, application.id);

  let profile = store.getProfile(family);
  profile.children[0].startDate = '2026-12-06';
  profile = store.updateProfile(family, profile, profile.version);
  assert.throws(() => store.refresh(family, application.id, {
    consent: true, profileVersion: profile.version,
  }), error => error.status === 400 && /opens after/.test(error.message));
  assert.deepEqual(store.get(provider, application.id), original);

  profile.children[0].startDate = '2026-12-07';
  profile.children[0].dob = '2015-01-01';
  profile = store.updateProfile(family, profile, profile.version);
  assert.throws(() => store.refresh(family, application.id, {
    consent: true, profileVersion: profile.version,
  }), error => error.status === 400 && /age range/.test(error.message));
  assert.deepEqual(store.get(provider, application.id), original);

  profile.children[0].dob = '2024-08-14';
  profile.children[0].endTime = '22:00';
  profile = store.updateProfile(family, profile, profile.version);
  const shared = store.refresh(family, application.id, { consent: true, profileVersion: profile.version });
  assert.equal(shared.profile.child.endTime, '22:00');
  assert.equal(shared.events.at(-1).kind, 'profile_updated');
});

test('provider confirmation replaces the approval-time availability note across catalogue and applications', () => {
  const { state, store, family } = setup();
  const approvalNote = 'Demo approval is complete. The provider must confirm application availability.';
  state.providers.push({
    ...store.getProvider('demo-sprouts'), id: 'demo-meadow', name: 'Meadow · example provider',
    availability: 'unknown', availabilityNote: approvalNote,
  });
  const provider = store.account('provider-meadow');
  assert.equal(store.getProvider('demo-meadow').availabilityNote, approvalNote);
  const accepting = store.updateAvailability(provider, { availability: 'accepting' });
  assert.match(accepting.availabilityNote, /confirmed it is accepting/);
  assert.notEqual(accepting.availabilityNote, approvalNote);
  const application = send(store, family, { providerId: 'demo-meadow' });
  assert.equal(application.provider.availabilityNote, accepting.availabilityNote);
  store.updateAvailability(provider, { availability: 'closed' });
  assert.match(store.get(family, application.id).provider.availabilityNote, /closed/);
  store.updateAvailability(provider, { availability: 'unknown' });
  assert.match(store.getProviders().find(item => item.id === 'demo-meadow').availabilityNote, /not confirmed/);
});
