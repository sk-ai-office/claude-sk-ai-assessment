const clone = value => JSON.parse(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const fail = (status, message) => { const error = new Error(message); error.status = status; throw error; };
const check = (condition, message, status = 400) => { if (!condition) fail(status, message); };
const now = () => new Date().toISOString();

export const LICENSING_STATUS_LABELS = Object.freeze({
  draft: 'Draft application',
  submitted: 'Submitted for demo review',
  corrections_requested: 'Updates requested',
  resubmitted: 'Resubmitted for demo review',
  reviewed: 'Review complete · decision pending',
  approved: 'Demo approval recorded',
  declined: 'Demo application declined',
  withdrawn: 'Application withdrawn'
});

export const LICENSING_FIELDS = [
  {id: 'facilityName', label: 'Facility name', type: 'text', section: 'Provider details', maxLength: 160},
  {id: 'contactName', label: 'Applicant name', type: 'text', section: 'Provider details', maxLength: 100},
  {id: 'email', label: 'Contact email', type: 'email', section: 'Provider details', maxLength: 160},
  {id: 'address', label: 'Example address', type: 'text', section: 'Provider details', maxLength: 200, help: 'Use a fictional address. This demonstration does not verify premises.'},
  {id: 'city', label: 'City', type: 'text', section: 'Provider details', maxLength: 100},
  {id: 'postalCode', label: 'Postal code', type: 'text', section: 'Provider details', maxLength: 7},
  {id: 'openingDate', label: 'Proposed opening date', type: 'date', section: 'Care plan'},
  {id: 'capacity', label: 'Proposed number of spaces', type: 'number', section: 'Care plan', min: 1, max: 100, help: 'Illustrative proposal only; this demo does not calculate permitted capacity.'},
  {id: 'programDescription', label: 'Program and supervision plan', type: 'textarea', section: 'Care plan', maxLength: 3000, help: 'Briefly describe the fictional daily routine, supervision and family communication.'},
  {id: 'hours', label: 'Proposed weekday hours', type: 'hours', section: 'Care plan'},
  {id: 'premisesReady', label: 'Example premises information is prepared', type: 'checkbox', section: 'Demo preparation checks'},
  {id: 'safetyPlanReady', label: 'Example safety plan is prepared', type: 'checkbox', section: 'Demo preparation checks'},
  {id: 'referencesReady', label: 'Example reference information is prepared', type: 'checkbox', section: 'Demo preparation checks'}
].map(field => Object.freeze({...field, required: true}));

export const LICENSING_SOURCES = Object.freeze([
  {label: 'Official steps for starting a regulated family child care home', url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home/apply-to-start-a-regulated-family-child-care-home', reviewedAt: '2026-11-26'},
  {label: 'Saskatchewan family child care home licence application', url: 'https://publications.saskatchewan.ca/api/v1/products/69603/formats/87866/download', reviewedAt: '2026-11-25'},
  {label: 'Family assessment questionnaire', url: 'https://publications.saskatchewan.ca/api/v1/products/85581/formats/99082/download', reviewedAt: '2026-11-25'},
  {label: 'Child care home reference questionnaire', url: 'https://publications.saskatchewan.ca/api/v1/products/75886/formats/84854/download', reviewedAt: '2026-11-25'}
]);

const SCOPE = 'Abbreviated guided scenario with fictional information. These three preparation checks are not a complete licensing checklist. No inspection, background check, signature, government submission or real licence is verified or issued. The official sources provide context; this demo is not an approved replacement.';
const fieldIds = new Set(LICENSING_FIELDS.map(field => field.id));
const editable = ['draft', 'corrections_requested'];
const reviewable = ['submitted', 'resubmitted'];

function actor(state, user) {
  check(object(user), 'Choose a demo account.', 403);
  if (user.id === state.applicantId && user.role === 'applicant') return 'Applicant';
  if (user.id === 'reviewer-jordan' && user.role === 'reviewer') return 'Reviewer';
  fail(403, 'This demo account cannot access the provider application.');
}

function text(value, label, max = 2000, required = false) {
  check(typeof value === 'string' && value.length <= max, `${label} must be text of at most ${max} characters.`);
  const clean = value.trim();
  check(!required || clean.length > 0, `Enter ${label.toLowerCase()}.`);
  return clean;
}

function allowedKeys(value, keys, label) {
  check(object(value) && Object.keys(value).every(key => keys.includes(key)), `${label} contains an unsupported field.`);
}

function cleanPatch(patch) {
  allowedKeys(patch, [...fieldIds], 'Provider details');
  check(Object.keys(patch).length > 0, 'Include at least one provider detail to save.');
  const clean = {};
  for (const [key, value] of Object.entries(patch)) {
    const field = LICENSING_FIELDS.find(item => item.id === key);
    if (field.type === 'checkbox') {
      check(typeof value === 'boolean', `${field.label} must be yes or no.`);
      clean[key] = value;
    } else if (field.type === 'number') {
      check(value === '' || value === null || (Number.isInteger(value) && value >= field.min && value <= field.max), `Enter a whole number between ${field.min} and ${field.max} for proposed spaces.`);
      clean[key] = value === null ? '' : value;
    } else if (field.type === 'hours') {
      allowedKeys(value, ['open', 'close'], 'Proposed hours');
      check(own(value, 'open') && own(value, 'close'), 'Include both opening and closing times.');
      clean[key] = {open: text(value.open, 'Opening time', 5), close: text(value.close, 'Closing time', 5)};
    } else {
      clean[key] = text(value, field.label, field.maxLength || 20);
      if (key === 'postalCode') clean[key] = clean[key].toUpperCase();
    }
  }
  return clean;
}

const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function completionProblems(fields) {
  const missing = [];
  for (const field of LICENSING_FIELDS) {
    const value = fields[field.id];
    if (field.type === 'checkbox' && value !== true) missing.push({field: field.id, message: `Confirm: ${field.label.toLowerCase()}.`});
    else if (field.type === 'hours') {
      if (!object(value) || !validTime(value.open) || !validTime(value.close) || value.open >= value.close) missing.push({field: field.id, message: 'Enter opening and closing times, with closing after opening.'});
    } else if (field.type === 'number') {
      if (!Number.isInteger(value) || value < field.min || value > field.max) missing.push({field: field.id, message: 'Enter the proposed number of spaces.'});
    } else if (field.type !== 'checkbox') {
      if (typeof value !== 'string' || !value.trim()) missing.push({field: field.id, message: `Enter ${field.label.toLowerCase()}.`});
      else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) missing.push({field: field.id, message: 'Enter a valid contact email.'});
      else if (field.type === 'date' && !validDate(value)) missing.push({field: field.id, message: 'Enter a valid opening date.'});
      else if (field.id === 'postalCode' && !/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i.test(value)) missing.push({field: field.id, message: 'Enter a Canadian postal code.'});
    }
  }
  return missing;
}

function actions(state, role) {
  if (role === 'Applicant') {
    if (editable.includes(state.status)) return ['save', 'submit', 'withdraw'];
    if (reviewable.includes(state.status) || state.status === 'reviewed') return ['withdraw'];
    return [];
  }
  if (reviewable.includes(state.status)) return ['request_corrections', 'review'];
  if (state.status === 'reviewed') return ['request_corrections', 'approve', 'decline'];
  return [];
}

function audit(state, user, action, title, detail, at) {
  state.audit.push({id: `${state.id}-event-${state.audit.length + 1}`, at, actorId: user.id, actor: user.role === 'applicant' ? 'Applicant' : 'Reviewer', action, title, detail});
}

export function createLicensingState() {
  const at = now();
  return {
    id: 'demo-application-meadow', providerId: 'demo-meadow', applicantId: 'applicant-meadow', version: 1, status: 'draft', fictional: true,
    fields: {
      facilityName: 'Meadow & Pine Family Child Care', contactName: 'Alex Patel', email: 'alex.meadow@example.test',
      address: 'Fictional premises in Evergreen', city: 'Saskatoon', postalCode: 'S7W 0W0', openingDate: '2026-12-07', capacity: 8,
      programDescription: 'Our fictional program combines outdoor play, quiet reading and shared meals. The provider supervises transitions and shares a daily update with families.',
      hours: {open: '08:00', close: '17:30'}, premisesReady: false, safetyPlanReady: false, referencesReady: false
    },
    corrections: [], revisions: [], review: null, decision: null, withdrawal: null,
    audit: [{id: 'demo-application-meadow-event-1', at, actorId: 'system', actor: 'Demo', action: 'created', title: 'Fictional application prepared', detail: 'Review the sample details and complete the three demo preparation checks.'}],
    createdAt: at, updatedAt: at
  };
}

export function getLicensing(state, user) {
  const role = actor(state, user);
  const view = clone(state);
  const submitted = state.revisions.at(-1);
  if (role === 'Reviewer') {
    // A saved draft is not a submission. Keep the reviewer on the immutable
    // submitted answers until the applicant explicitly resubmits.
    view.fields = submitted ? clone(submitted.snapshot) : {};
    view.audit = submitted ? view.audit.filter(event => event.action !== 'saved' && event.action !== 'created') : [];
    view.updatedAt = view.audit.at(-1)?.at || state.createdAt;
    for (const correction of view.corrections) {
      if (correction.status === 'open') {
        delete correction.applicantResponse;
        delete correction.responseSavedAt;
      }
    }
    if (!submitted) {
      view.corrections = [];
      view.review = null;
      view.decision = null;
      view.withdrawal = null;
    }
  }
  return {
    ...view, schema: clone(LICENSING_FIELDS), sources: clone(LICENSING_SOURCES), scope: SCOPE,
    statusLabels: {...LICENSING_STATUS_LABELS}, statusLabel: LICENSING_STATUS_LABELS[state.status],
    allowedActions: actions(state, role), completionProblems: role === 'Applicant' ? completionProblems(state.fields) : [],
    submittedSnapshot: submitted ? clone(submitted.snapshot) : null
  };
}

function providerListing(state, at) {
  const fields = state.revisions.at(-1).snapshot;
  return {
    id: state.providerId, name: fields.facilityName, aliases: [], type: 'home', neighbourhood: 'Evergreen',
    address: `${fields.address}, ${fields.city} (fictional example)`, lat: 52.167, lon: -106.570,
    locationNote: 'Illustrative Evergreen map location for a fictional provider. This is not a real facility.',
    phone: null, website: null, minAgeMonths: 18, maxAgeMonths: 72, minAgeDays: null, ageDescription: '18 months–6 years',
    open: fields.hours.open, close: fields.hours.close, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], infantHours: null,
    languages: ['English'], feeMonthly: null, feeNote: 'No fee is set for this fictional provider.',
    availability: 'unknown', availabilityUpdated: null, availabilityNote: 'Demo approval is complete. The provider must confirm application availability.',
    connected: true, demo: true, applicationUrl: null, applicationNote: 'Applications remain inside your isolated fictional demo.',
    licensingNote: 'Demo approval only. No real child care licence has been issued.',
    sourceNotes: ['Created from the reviewed fictional application. Capacity is proposed, not a verified vacancy count.'], sources: [],
    reviewedAt: new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Regina'}).format(new Date(at)), programDescription: fields.programDescription, proposedCapacity: fields.capacity,
    openingDate: fields.openingDate, licensingCaseId: state.id, licensingRevisionId: state.revisions.at(-1).id
  };
}

// The caller persists this case and a returned provider together in one transaction.
// Work on a clone so every rejected command leaves the supplied JSON state untouched.
export function updateLicensing(state, user, input) {
  const role = actor(state, user);
  allowedKeys(input, ['action', 'version', 'fields', 'responses', 'corrections', 'note', 'reason'], 'Application update');
  check(Number.isInteger(input.version) && input.version === state.version, 'This application changed in another window. Reload before trying again.', 409);
  check(actions(state, role).includes(input.action), 'That action is not available to this account at this stage.', 403);
  const payloadKeys = {save: ['fields', 'responses'], submit: [], request_corrections: ['corrections'], review: ['note'], approve: ['reason'], decline: ['reason'], withdraw: ['reason']};
  allowedKeys(input, ['action', 'version', ...payloadKeys[input.action]], 'Application update');
  const next = clone(state), at = now();
  let provider = null;

  if (input.action === 'save') {
    check(own(input, 'fields') || own(input, 'responses'), 'Include provider details or correction responses to save.');
    const patch = own(input, 'fields') ? cleanPatch(input.fields) : {};
    const changed = Object.keys(patch).filter(key => !equal(next.fields[key], patch[key]));
    Object.assign(next.fields, patch);
    let responseCount = 0;
    if (own(input, 'responses')) {
      const open = next.corrections.filter(correction => correction.status === 'open');
      allowedKeys(input.responses, open.map(correction => correction.id), 'Correction responses');
      for (const [id, response] of Object.entries(input.responses)) {
        const correction = open.find(item => item.id === id);
        correction.applicantResponse = text(response, 'Correction response', 2000);
        correction.responseSavedAt = at;
        responseCount++;
      }
    }
    audit(next, user, 'saved', 'Provider details saved', `${changed.length ? `Updated: ${changed.map(key => LICENSING_FIELDS.find(field => field.id === key).label).join(', ')}.` : 'Reviewed details saved without changes.'}${responseCount ? ` Saved ${responseCount} correction response(s).` : ''}`, at);
  } else if (input.action === 'submit') {
    const missing = completionProblems(next.fields);
    check(!missing.length, missing.map(item => item.message).join(' '));
    const open = next.corrections.filter(correction => correction.status === 'open');
    const unchanged = open.filter(correction => equal(next.fields[correction.field], correction.originalValue) && !correction.applicantResponse?.trim());
    check(!unchanged.length, `Update the requested fields or explain your response before resubmitting: ${unchanged.map(correction => LICENSING_FIELDS.find(field => field.id === correction.field).label).join(', ')}.`);
    const previous = next.revisions.at(-1);
    const revision = {
      id: `${next.id}-revision-${next.revisions.length + 1}`, number: next.revisions.length + 1,
      submittedAt: at, submittedBy: user.id, snapshot: clone(next.fields),
      changedFields: LICENSING_FIELDS.map(field => field.id).filter(key => !previous || !equal(previous.snapshot[key], next.fields[key])),
      responses: open.map(correction => ({correctionId: correction.id, field: correction.field, response: correction.applicantResponse || '', answerChanged: !equal(next.fields[correction.field], correction.originalValue)}))
    };
    next.revisions.push(revision);
    for (const correction of open) { correction.status = 'responded'; correction.respondedAt = at; correction.responseRevisionId = revision.id; }
    next.status = previous ? 'resubmitted' : 'submitted'; next.review = null;
    audit(next, user, next.status, previous ? 'Updated application resubmitted' : 'Application submitted', `Revision ${revision.number} saved for demo review. This does not grant a licence.`, at);
  } else if (input.action === 'request_corrections') {
    check(Array.isArray(input.corrections) && input.corrections.length > 0 && input.corrections.length <= LICENSING_FIELDS.length, 'Add at least one field-specific correction.');
    const seen = new Set();
    const revision = next.revisions.at(-1);
    for (const item of input.corrections) {
      allowedKeys(item, ['field', 'note'], 'Correction');
      check(fieldIds.has(item.field) && !seen.has(item.field), 'Choose distinct applicant fields for corrections.');
      seen.add(item.field);
      const note = text(item.note, 'A specific correction reason', 2000, true);
      next.corrections.push({
        id: `${next.id}-correction-${next.corrections.length + 1}`, field: item.field, note, status: 'open',
        requestedBy: user.id, requestedAt: at, againstRevision: revision.id, originalValue: clone(revision.snapshot[item.field])
      });
    }
    next.status = 'corrections_requested'; next.review = null;
    audit(next, user, 'corrections_requested', 'Specific updates requested', input.corrections.map(item => `${LICENSING_FIELDS.find(field => field.id === item.field).label}: ${item.note.trim()}`).join('\n'), at);
  } else if (input.action === 'review') {
    check(!next.corrections.some(correction => correction.status === 'open'), 'The applicant must respond to every requested correction before review can be completed.');
    const note = own(input, 'note') ? text(input.note, 'Review note', 2000) : '';
    for (const correction of next.corrections.filter(item => item.status === 'responded')) { correction.status = 'resolved'; correction.resolvedAt = at; correction.resolvedBy = user.id; }
    next.review = {by: user.id, at, revisionId: next.revisions.at(-1).id, note}; next.status = 'reviewed';
    audit(next, user, 'reviewed', 'Application review completed', `${note ? note + ' ' : ''}Review is complete; a separate demo approval or decline is still required.`, at);
  } else if (input.action === 'approve' || input.action === 'decline') {
    check(next.review?.revisionId === next.revisions.at(-1)?.id && !next.corrections.some(correction => correction.status !== 'resolved'), 'Complete review of the current revision and resolve corrections before recording a decision.');
    const reason = text(input.reason, 'A decision reason', 2000, true);
    const outcome = input.action === 'approve' ? 'approved' : 'declined';
    next.status = outcome; next.decision = {by: user.id, at, outcome, reason, demo: true};
    audit(next, user, outcome, outcome === 'approved' ? 'Demo approval recorded' : 'Demo application declined', `${reason} This is a fictional decision and does not issue a real licence.`, at);
    if (outcome === 'approved') provider = providerListing(next, at);
  } else if (input.action === 'withdraw') {
    const reason = text(input.reason, 'A withdrawal reason', 2000, true);
    next.status = 'withdrawn'; next.withdrawal = {by: user.id, at, reason};
    audit(next, user, 'withdrawn', 'Application withdrawn', reason, at);
  }

  next.version++; next.updatedAt = at;
  Object.assign(state, next);
  return {licensing: getLicensing(state, user), provider};
}
