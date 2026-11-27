import { randomUUID } from 'node:crypto';
import { DAYS, monthsAt, matchProvider, TRANSITIONS } from '../src/domain.js';

export const DEMO_ACCOUNTS = [
  { id: 'family-morgan', name: 'Morgan family', role: 'family' },
  { id: 'family-other', name: 'Taylor family', role: 'family' },
  { id: 'provider-sprouts', name: 'Prairie Sprouts · example provider', role: 'provider', providerId: 'demo-sprouts' },
  { id: 'provider-willow', name: 'Little Willow · example provider', role: 'provider', providerId: 'demo-willow' },
  { id: 'provider-meadow', name: 'Meadow · example provider', role: 'provider', providerId: 'demo-meadow' },
];

export function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

const copy = value => structuredClone(value);
const text = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
};
const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function validateCareStart(provider, child) {
  if (provider.openingDate && child.startDate < provider.openingDate) {
    fail(400, 'This provider opens after your requested start date. Update your care start date before sharing.');
  }
  if (!matchProvider(provider, child, child.startDate).ageFit) {
    fail(400, 'This child is outside the provider’s age range on the start date.');
  }
}

export function validateProfile(profile) {
  const email = typeof profile?.email === 'string' ? profile.email.trim() : '';
  if (!isObject(profile) || !text(profile.name) || email.length > 150 || !/^\S+@\S+\.\S+$/.test(email)) {
    fail(400, 'Enter your name and a valid email address.');
  }
  if (!Array.isArray(profile.children) || profile.children.length < 1 || profile.children.length > 8) {
    fail(400, 'Add between one and eight children.');
  }

  const ids = new Set();
  const children = profile.children.map(child => {
    if (!isObject(child) || !text(child.name) || !validDate(child.dob) || !validDate(child.startDate)
      || monthsAt(child.dob, child.startDate) < 0 || monthsAt(child.dob, child.startDate) > 216) {
      fail(400, 'Check each child’s name, birth date and care start date.');
    }
    if (!validTime(child.startTime) || !validTime(child.endTime) || child.startTime >= child.endTime) {
      fail(400, 'The end time must be after the start time.');
    }
    if (!Array.isArray(child.days) || !child.days.length || child.days.some(day => !DAYS.includes(day))) {
      fail(400, 'Select at least one valid care day.');
    }
    const id = text(child.id, 80) || randomUUID();
    if (ids.has(id)) fail(400, 'Each child must have a unique record.');
    ids.add(id);
    return {
      id, name: text(child.name, 80), dob: child.dob, startDate: child.startDate,
      startTime: child.startTime, endTime: child.endTime, days: [...new Set(child.days)],
      flexible: !!child.flexible, notes: text(child.notes, 1200),
    };
  });

  return {
    name: text(profile.name, 100), email,
    phone: text(profile.phone, 30), postalCode: text(profile.postalCode, 12).toUpperCase(),
    preferredContact: ['Email', 'Phone', 'Either'].includes(profile.preferredContact) ? profile.preferredContact : 'Email',
    children,
  };
}

/**
 * JSON state owned by one isolated demonstration workspace:
 * - providers: mutable array of catalogue records. Approval may append demo-meadow.
 * - families: family ID -> { profile, version }.
 * - applications: records with familyId/providerId/childId, snapshot, profileVersion,
 *   status, sharing, createdAt/updatedAt and an ordered events array.
 * - saved: family ID -> provider IDs.
 * - providerUpdates: provider ID -> { availability, updatedAt } overrides.
 *
 * The caller persists the whole state atomically. This module does no I/O and never
 * shares references between returned records, application snapshots or workspaces.
 */
export function createFamilyState(providers = []) {
  const state = {
    schemaVersion: 1,
    providers: copy(providers),
    families: {},
    applications: [],
    saved: {},
    providerUpdates: {},
  };

  for (const [id, name, child] of [
    ['family-morgan', 'Morgan Chen', 'Avery'],
    ['family-other', 'Taylor Ellis', 'Rowan'],
  ]) {
    state.families[id] = {
      version: 1,
      profile: {
        name, email: `${id}@example.test`, phone: '', postalCode: 'S7N 5A3', preferredContact: 'Email',
        children: [{
          id: `${id}-child-1`, name: child, dob: '2024-08-14', startDate: '2026-12-07',
          days: DAYS.slice(0, 5), startTime: '08:00', endTime: '17:00', flexible: false, notes: '',
        }],
      },
    };
    state.saved[id] = [];
  }
  return state;
}

export function createFamilyStore(state) {
  function mustFamily(user) {
    if (user?.role !== 'family' || !Object.hasOwn(state.families, user.id)) {
      fail(403, 'Only a family can manage its profile.');
    }
  }

  function mustProvider(user) {
    if (user?.role !== 'provider') fail(403, 'Provider access required.');
    const membership = DEMO_ACCOUNTS.find(account => account.id === user.id && account.role === 'provider');
    if (!membership || membership.providerId !== user.providerId) fail(403, 'Provider access required.');
    const provider = state.providers.find(record => record.id === user.providerId);
    if (!provider?.demo || !provider.connected) fail(403, 'This provider workspace is not available yet.');
  }

  function mustParticipant(user) {
    if (user?.role === 'family') mustFamily(user);
    else if (user?.role === 'provider') mustProvider(user);
    else fail(403, 'Family or provider access required.');
  }

  function account(id) {
    const user = DEMO_ACCOUNTS.find(record => record.id === id);
    if (!user) fail(401, 'Select a demo account.');
    mustParticipant(user);
    return copy(user);
  }

  function getProfile(user) {
    mustFamily(user);
    const family = state.families[user.id];
    return { ...copy(family.profile), version: family.version };
  }

  function getProviders() {
    const availabilityNotes = {
      accepting: 'The example provider confirmed it is accepting applications. This does not guarantee a care space.',
      closed: 'The example provider has closed its application intake.',
      unknown: 'The example provider has not confirmed application availability.',
    };
    return state.providers.map(provider => {
      const update = state.providerUpdates[provider.id];
      return copy(update ? {
        ...provider, availability: update.availability, availabilityUpdated: update.updatedAt,
        availabilityNote: availabilityNotes[update.availability],
      } : provider);
    });
  }

  function getProvider(id) {
    const provider = getProviders().find(record => record.id === id);
    if (!provider) fail(404, 'Provider not found.');
    return provider;
  }

  function rowAccess(user, id) {
    mustParticipant(user);
    const row = state.applications.find(application => application.id === id);
    const allowed = row && (user.role === 'family' ? row.familyId === user.id : row.providerId === user.providerId);
    if (!allowed) fail(404, 'Application not found.');
    return row;
  }

  function serialize(user, row) {
    const visible = row.sharing || user.role === 'family';
    return {
      id: row.id, providerId: row.providerId,
      ...(user.role === 'family' ? { childId: row.childId } : {}),
      status: row.status, sharing: row.sharing, profileVersion: row.profileVersion,
      createdAt: row.createdAt, updatedAt: row.updatedAt,
      profile: visible ? copy(row.snapshot) : null,
      events: visible ? copy(row.events) : [], provider: getProvider(row.providerId),
    };
  }

  function event(row, user, kind, message) {
    row.events.push({
      actor: user.role === 'provider' ? 'Provider' : 'Family',
      kind, message: text(message, 2000), createdAt: new Date().toISOString(),
    });
  }

  function snapshot(profile, child, includeNotes) {
    return {
      parent: {
        name: profile.name, email: profile.email, phone: profile.phone,
        postalCode: profile.postalCode, preferredContact: profile.preferredContact,
      },
      child: { ...copy(child), notes: includeNotes ? child.notes : '' },
      supportIncluded: !!includeNotes,
    };
  }

  function get(user, id) {
    return serialize(user, rowAccess(user, id));
  }

  function saved(user) {
    mustFamily(user);
    return [...(state.saved[user.id] || [])];
  }

  return {
    account, getProfile, getProviders, getProvider, get, saved,

    updateProfile(user, profile, version) {
      mustFamily(user);
      const clean = validateProfile(profile);
      const family = state.families[user.id];
      if (family.version !== version) fail(409, 'This profile changed in another window. Reload before saving.');
      const shared = state.applications.filter(row => row.familyId === user.id && row.sharing);
      if (shared.some(row => !clean.children.some(child => child.id === row.childId))) {
        fail(400, 'Withdraw applications before removing a child who has shared applications.');
      }
      family.profile = clean;
      family.version += 1;
      return getProfile(user);
    },

    save(user, providerId, on) {
      mustFamily(user);
      getProvider(providerId);
      const ids = new Set(state.saved[user.id] || []);
      if (on) ids.add(providerId);
      else ids.delete(providerId);
      state.saved[user.id] = [...ids];
      return saved(user);
    },

    list(user) {
      mustParticipant(user);
      return state.applications
        .filter(row => user.role === 'family' ? row.familyId === user.id : row.providerId === user.providerId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(row => serialize(user, row));
    },

    apply(user, input = {}) {
      mustFamily(user);
      if (input?.consent !== true) fail(400, 'Review and confirm sharing before applying.');
      const profile = getProfile(user);
      if (input.profileVersion !== profile.version) fail(409, 'Your profile changed. Review the latest version before applying.');
      const provider = getProvider(input.providerId);
      if (!provider.demo || !provider.connected) fail(400, 'This provider uses an external application. No profile has been sent.');
      if (provider.availability === 'closed') fail(400, 'This provider’s waitlist is closed.');
      if (provider.availability !== 'accepting') {
        fail(400, 'This provider has not confirmed that it is accepting applications yet.');
      }
      const child = profile.children.find(record => record.id === input.childId);
      if (!child) fail(400, 'Choose a child from your profile.');
      validateCareStart(provider, child);
      const duplicate = state.applications.some(row => row.familyId === user.id && row.providerId === provider.id
        && row.childId === child.id && !['withdrawn', 'declined'].includes(row.status));
      if (duplicate) fail(409, 'An active application already exists for this child and provider.');
      const now = new Date().toISOString();
      const row = {
        id: randomUUID(), familyId: user.id, providerId: provider.id, childId: child.id,
        snapshot: snapshot(profile, child, input.shareNotes === true), profileVersion: profile.version,
        status: 'submitted', sharing: true, createdAt: now, updatedAt: now, events: [],
      };
      event(row, user, 'submitted', 'Application sent in this demo. Awaiting provider acknowledgement.');
      state.applications.push(row);
      return serialize(user, row);
    },

    refresh(user, id, input = {}) {
      mustFamily(user);
      const row = rowAccess(user, id);
      if (!row.sharing) fail(400, 'Sharing has ended for this application.');
      if (input?.consent !== true) fail(400, 'Confirm sharing the latest profile.');
      const profile = getProfile(user);
      if (profile.version !== input.profileVersion) fail(409, 'The profile changed. Review again.');
      const child = profile.children.find(record => record.id === row.childId);
      if (!child) fail(400, 'Child no longer exists.');
      validateCareStart(getProvider(row.providerId), child);
      row.snapshot = snapshot(profile, child, input.shareNotes === true);
      row.profileVersion = profile.version;
      row.updatedAt = new Date().toISOString();
      event(row, user, 'profile_updated', 'Family shared an updated profile and care schedule.');
      return serialize(user, row);
    },

    update(user, id, input = {}) {
      const row = rowAccess(user, id);
      if (!isObject(input)) fail(400, 'Choose an application action.');
      if (input.action === 'withdraw') {
        mustFamily(user);
        if (!row.sharing) fail(400, 'Application is already withdrawn.');
        row.status = 'withdrawn';
        row.sharing = false;
        event(row, user, 'withdrawn', 'Family withdrew the application and ended profile access.');
      } else if (input.action === 'message') {
        if (!row.sharing) fail(400, 'Sharing has ended.');
        if (!text(input.message)) fail(400, 'Enter a message.');
        event(row, user, 'message', input.message);
      } else {
        mustProvider(user);
        if (!row.sharing || !TRANSITIONS[row.status]?.includes(input.status)) {
          fail(400, 'That status change is not available.');
        }
        if (['needs_info', 'offered', 'enrolled', 'declined'].includes(input.status) && !text(input.message)) {
          fail(400, 'Add a clear explanation or next step for the family.');
        }
        row.status = input.status;
        event(row, user, input.status, input.message || 'Provider updated the application status.');
      }
      row.updatedAt = new Date().toISOString();
      return serialize(user, row);
    },

    updateAvailability(user, input = {}) {
      mustProvider(user);
      if (!['unknown', 'accepting', 'closed'].includes(input?.availability)) {
        fail(400, 'Choose a valid availability state.');
      }
      state.providerUpdates[user.providerId] = { availability: input.availability, updatedAt: new Date().toISOString() };
      return getProvider(user.providerId);
    },
  };
}
