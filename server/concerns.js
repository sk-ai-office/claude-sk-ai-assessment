import {randomUUID} from 'node:crypto';
import {createFamilyStore, fail} from './family.js';
import {CONCERN_CATEGORIES, CONCERN_OBSERVATIONS, RISK_ANSWERS, needsRiskQuestion} from '../shared/concerns.js';

const clone = value => structuredClone(value);
const check = (value, message, status = 400) => { if (!value) fail(status, message); };
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const isReviewer = user => user?.id === 'reviewer-jordan' && user.role === 'reviewer';
const isFamily = (state, user) => user?.role === 'family' && Object.hasOwn(state.family.families, user.id);
const bounded = (value, max, label, required = false) => {
  check(typeof value === 'string' && value.length <= max, `${label} must be at most ${max} characters.`);
  const clean = value.trim();
  check(!required || clean, `Enter ${label.toLowerCase()}.`);
  return clean;
};
const fieldsOnly = (input, keys) => check(isObject(input) && Object.keys(input).every(key => keys.includes(key)), 'Use only supported concern fields.');
function choices(values, options, min, max) {
  check(Array.isArray(values) && values.length >= min && values.length <= max && values.every(value => options.some(option => option.id === value)) && new Set(values).size === values.length, 'Choose the supported concern options.');
  return [...values];
}
function canRead(state, user) {
  check(isFamily(state, user) || isReviewer(user), 'Concern reports are available only to the reporting family and Ministry reviewer.', 403);
}
export function listConcerns(state, user) {
  canRead(state, user);
  return clone((state.concerns || []).filter(item => isReviewer(user) || item.familyId === user.id));
}
export function updateConcern(state, user, input) {
  canRead(state, user);
  check(isObject(input), 'Enter a valid concern update.');
  const records = state.concerns || [];
  const now = new Date().toISOString();
  if (input.action === 'create') {
    check(isFamily(state, user), 'Only a family can share a concern.', 403);
    fieldsOnly(input, ['action', 'providerId', 'providerName', 'categories', 'observations', 'occurredOn', 'summary', 'shareContact', 'consent', 'risk', 'safetyAcknowledged']);
    check(records.length < 100, 'This sample workspace has reached its report limit.');
    check(input.consent === true, 'Review and confirm sharing this fictional report with the Ministry view.');
    check(typeof input.shareContact === 'boolean', 'Choose whether to include your contact details.');
    let providerName;
    if (input.providerId !== null && input.providerId !== undefined && input.providerId !== '') {
      check(typeof input.providerId === 'string', 'Choose a provider.');
      const provider = state.family.providers.find(item => item.id === input.providerId);
      check(provider, 'Choose a listed provider or enter its name.');
      providerName = provider.name;
    } else providerName = bounded(input.providerName, 160, 'Provider name', true);
    const occurredOn = bounded(input.occurredOn ?? '', 10, 'Date');
    if (occurredOn) check(/^\d{4}-\d{2}-\d{2}$/.test(occurredOn) && !Number.isNaN(Date.parse(occurredOn)) && new Date(`${occurredOn}T12:00:00Z`).toISOString().slice(0, 10) === occurredOn, 'Enter a valid date or leave it blank.');
    const risk = input.risk ?? null;
    check(risk === null || RISK_ANSWERS.some(item => item.id === risk), 'Choose whether a child could be at risk of harm.');
    check(risk !== null || !needsRiskQuestion({categories: input.categories, summary: input.summary}), 'Answer whether a child could be at risk of harm.');
    const flagged = risk === 'yes' || risk === 'unsure';
    check(!flagged || input.safetyAcknowledged === true, 'Confirm you have seen the urgent reporting routes.');
    const profile = input.shareContact ? createFamilyStore(state.family).getProfile(user) : null;
    const record = {
      id: randomUUID(), version: 1, familyId: user.id, providerId: input.providerId || null, providerName,
      categories: choices(input.categories, CONCERN_CATEGORIES, 1, 3),
      observations: choices(input.observations ?? [], CONCERN_OBSERVATIONS, 0, 7),
      occurredOn, summary: bounded(input.summary ?? '', 1000, 'Additional details'),
      contact: profile ? {name: profile.name, email: profile.email, phone: profile.phone} : null,
      risk, priority: flagged ? 'safety' : 'standard', referral: null,
      status: 'received', createdAt: now, updatedAt: now,
      events: [{actor: 'Family', status: 'received', message: flagged ? 'Possible child safety concern. The family saw the urgent reporting routes before sharing. No external report was sent.' : 'Sample concern shared with the Ministry view. No external report was sent.', at: now}]
    };
    state.concerns = [...records, record];
    return clone(record);
  }
  check(['review', 'reply'].includes(input.action), 'Choose a supported concern action.');
  fieldsOnly(input, input.action === 'review' ? ['action', 'id', 'version', 'status', 'message'] : ['action', 'id', 'version', 'replyChoice', 'message']);
  const index = records.findIndex(item => item.id === input.id && (isReviewer(user) || item.familyId === user.id));
  check(index >= 0, 'Concern report not found.', 404);
  const next = clone(records[index]);
  check(Number.isInteger(input.version) && input.version === next.version, 'This report changed in another window. Reload before replying.', 409);
  check(next.status !== 'closed', 'This report has been closed.', 409);
  let message, actor;
  if (input.action === 'review') {
    check(isReviewer(user), 'Only the Ministry reviewer can update review status.', 403);
    check(['in_review', 'needs_info', 'referred', 'closed'].includes(input.status), 'Choose a supported review status.');
    message = bounded(input.message ?? '', 1000, 'Response', ['needs_info', 'referred', 'closed'].includes(input.status));
    if (input.status === 'referred') next.referral = {at: now, note: message};
    next.status = input.status === 'referred' ? 'in_review' : input.status;
    actor = 'Ministry';
  } else {
    check(isFamily(state, user), 'Only the reporting family can reply.', 403);
    check(next.status === 'needs_info', 'The Ministry has not requested more details.', 409);
    check(['add_detail', 'no_more_details'].includes(input.replyChoice), 'Choose how to respond.');
    const written = bounded(input.message ?? '', 1000, 'Additional details', input.replyChoice === 'add_detail');
    message = input.replyChoice === 'no_more_details' ? `I do not have more details to add.${written ? ` ${written}` : ''}` : written;
    next.status = 'in_review';
    actor = 'Family';
  }
  next.version += 1;
  next.updatedAt = now;
  next.events.push({actor, status: input.status === 'referred' ? 'referred' : next.status, message, at: now});
  state.concerns = records.map((item, position) => position === index ? next : item);
  return clone(next);
}
