import {fail} from './family.js';

const clone = value => structuredClone(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const check = (condition, message, status = 400) => { if (!condition) fail(status, message); };
const PROVIDER_ID = 'demo-meadow';
const editable = ['draft', 'changes_requested'];

function allowedKeys(value, keys, label) {
  check(object(value) && Object.keys(value).every(key => keys.includes(key)), `${label} contains an unsupported field.`);
}

function actor(user) {
  if (user?.id === 'provider-meadow' && user.role === 'provider' && user.providerId === PROVIDER_ID) return 'Provider';
  if (user?.id === 'reviewer-jordan' && user.role === 'reviewer') return 'Ministry';
  fail(403, 'This account cannot access this facility’s operating records.');
}

function approved(workspace) {
  return workspace.licensing.status === 'approved' && workspace.family.providers.some(provider =>
    provider.id === PROVIDER_ID && provider.licensingCaseId === workspace.licensing.id);
}

export function createOperationsState() {
  const record = (kind, fields) => ({
    id: `${kind}-meadow`, providerId: PROVIDER_ID, kind, status: 'draft', fields,
    submittedFields: null, submittedAt: null, review: null, history: []
  });
  return {
    version: 1, providerId: PROVIDER_ID, operational: false, activatedAt: null,
    grants: [record('grant', {purpose: '', amount: 0})],
    reports: [record('report', {period: new Date().toISOString().slice(0, 7), childrenEnrolled: 0, daysOpen: 0, staffCount: 0})]
  };
}

// Older workspaces remain inactive until the provider explicitly activates them.
// Accepting family applications never implies that a facility is operational.
function current(workspace) {
  return workspace.operations || createOperationsState();
}

export function isOperational(workspace) {
  return approved(workspace) && current(workspace).operational === true;
}

export function getOperations(workspace, user) {
  const role = actor(user);
  const state = current(workspace);
  const licensed = approved(workspace);
  const records = key => state[key].filter(record => role === 'Provider' || record.submittedFields !== null).map(record => {
    const {submittedFields, ...view} = clone(record);
    // A correction draft is private; reviewers retain the last submitted copy.
    if (role === 'Ministry') view.fields = clone(submittedFields);
    return view;
  });
  return {
    version: state.version, providerId: PROVIDER_ID, providerName: workspace.licensing.revisions.at(-1)?.snapshot.facilityName || 'Provider application',
    approved: licensed, operational: licensed && state.operational === true,
    activatedAt: state.activatedAt, canActivate: role === 'Provider' && licensed && !state.operational,
    grants: records('grants'), reports: records('reports')
  };
}

function cleanFields(kind, fields) {
  const keys = kind === 'grant' ? ['purpose', 'amount'] : ['period', 'childrenEnrolled', 'daysOpen', 'staffCount'];
  allowedKeys(fields, keys, 'Operating details');
  check(Object.keys(fields).length > 0, 'Include a detail to save.');
  const clean = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'purpose') {
      check(typeof value === 'string' && value.length <= 1000, 'Use a fictional purpose of at most 1,000 characters.');
      clean[key] = value.trim();
    } else if (key === 'period') {
      check(typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value), 'Choose a reporting month.');
      clean[key] = value;
    } else {
      const max = key === 'amount' ? 100000 : key === 'daysOpen' ? 31 : key === 'staffCount' ? 1000 : 10000;
      check(Number.isInteger(value) && value >= 0 && value <= max, `Enter a whole number from 0 to ${max} for ${key}.`);
      clean[key] = value;
    }
  }
  return clean;
}

function note(value, required) {
  check(typeof value === 'string' && value.length <= 1000, 'Use a review note of at most 1,000 characters.');
  const clean = value.trim();
  check(!required || clean.length > 0, 'Explain which details the provider should update.');
  return clean;
}

// Clone first: rejected transitions never partially update the persisted state.
export function updateOperations(workspace, user, input) {
  const role = actor(user);
  allowedKeys(input, ['action', 'version', 'confirm', 'kind', 'recordId', 'fields', 'note'], 'Operating update');
  const state = current(workspace);
  check(Number.isInteger(input.version) && input.version === state.version, 'These operating records changed in another window. Reload before trying again.', 409);
  check(approved(workspace), 'Complete licence approval before opening the operating workspace.', 403);
  const next = clone(state);
  const at = new Date().toISOString();

  if (input.action === 'activate') {
    allowedKeys(input, ['action', 'version', 'confirm'], 'Activation');
    check(role === 'Provider', 'Only this facility’s provider can confirm it is operational.', 403);
    check(input.confirm === true, 'Confirm that this fictional facility is now operational.');
    check(!next.operational, 'This fictional facility is already operational.', 409);
    next.operational = true;
    next.activatedAt = at;
  } else {
    check(next.operational === true, 'Confirm that the fictional facility is operational before using grants or reporting.', 403);
    const actionKeys = {save: ['fields'], submit: [], acknowledge: ['note'], request_changes: ['note']};
    check(Object.hasOwn(actionKeys, input.action), 'Choose a supported operating action.');
    allowedKeys(input, ['action', 'version', 'kind', 'recordId', ...actionKeys[input.action]], 'Operating update');
    check(['grant', 'report'].includes(input.kind), 'Choose a grant or report.');
    const record = next[input.kind === 'grant' ? 'grants' : 'reports'].find(item => item.id === input.recordId && item.providerId === PROVIDER_ID);
    check(record, 'Operating record not found.', 404);
    if (input.action === 'save' || input.action === 'submit') {
      check(role === 'Provider', 'Only this facility’s provider can prepare operating submissions.', 403);
      check(editable.includes(record.status), 'This submission is with the Ministry. It cannot be edited at this stage.', 409);
      if (input.action === 'save') Object.assign(record.fields, cleanFields(input.kind, input.fields));
      else {
        cleanFields(input.kind, record.fields);
        if (input.kind === 'grant') check(record.fields.purpose.trim() && record.fields.amount > 0, 'Enter a fictional purpose and a sample amount greater than zero before submitting.');
        record.submittedFields = clone(record.fields);
        record.submittedAt = at;
        record.status = 'submitted';
        record.review = null;
        record.history.push({action: 'submitted', actor: role, at, note: 'Shared with the Ministry in this fictional preview.'});
      }
    } else {
      check(role === 'Ministry', 'Only the Ministry reviewer can review operating submissions.', 403);
      check(record.status === 'submitted' && record.submittedFields !== null, 'Only a submitted record can be reviewed.', 409);
      const reviewNote = note(input.note ?? '', input.action === 'request_changes');
      record.status = input.action === 'acknowledge' ? 'acknowledged' : 'changes_requested';
      record.review = {action: input.action, note: reviewNote, at};
      record.history.push({action: input.action, actor: role, at, note: reviewNote});
    }
  }
  next.version += 1;
  workspace.operations = next;
  return getOperations(workspace, user);
}
