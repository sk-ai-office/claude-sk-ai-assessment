import providers from './providers.json' with {type: 'json'};
import {createFamilyState, createFamilyStore, DEMO_ACCOUNTS, fail} from './family.js';
import {createLicensingState, getLicensing, updateLicensing, LICENSING_STATUS_LABELS} from './licensing.js';
import {createOperationsState, getOperations, isOperational, updateOperations} from './operations.js';
import {listConcerns, updateConcern} from './concerns.js';

const ROLES = [
  {id: 'applicant-meadow', name: 'Alex · provider applicant', role: 'applicant'},
  {id: 'reviewer-jordan', name: 'Jordan · ministry reviewer', role: 'reviewer'},
  ...DEMO_ACCOUNTS
];

// Walkthrough scenes, in story order. Each is built by replaying the real
// domain actions, so every screen shows records the apps genuinely produced.
export const WALKTHROUGH_SCENES = Object.freeze(['licence-draft', 'licence-submitted', 'licence-correction', 'licence-approved', 'operating', 'family-applied', 'provider-replied', 'grant-submitted', 'concern-safety']);
export const WORKSPACE_SCENARIOS = Object.freeze(['application', 'connected', ...WALKTHROUGH_SCENES]);

export function createWorkspace({scenario = 'application'} = {}) {
  if (!WORKSPACE_SCENARIOS.includes(scenario)) fail(400, 'Choose a supported fictional scenario.');
  const state = {schemaVersion: 1, scenario, family: createFamilyState(providers), licensing: createLicensingState(), operations: createOperationsState(), concerns: [], commands: []};
  if (WALKTHROUGH_SCENES.includes(scenario)) buildScene(state, scenario);
  if (scenario === 'connected') {
    const applicant = resolveAccount(state, 'applicant-meadow');
    const reviewer = resolveAccount(state, 'reviewer-jordan');
    const act = (user, action, values = {}) => updateLicensing(state.licensing, user, {
      action, version: state.licensing.version, ...values
    });
    // Prepare this fixture through the same domain transitions as the full
    // application scenario, preserving its submission, review and decision trail.
    act(applicant, 'save', {fields: {premisesReady: true, safetyPlanReady: true, referencesReady: true}});
    act(applicant, 'submit');
    act(reviewer, 'review', {note: 'The fictional application is prepared for the connected family, provider and ministry preview.'});
    const {provider} = act(reviewer, 'approve', {reason: 'A fictional approval lets this preview begin with a provider ready to receive family applications.'});
    state.family.providers.push(provider);
    createFamilyStore(state.family).updateAvailability(resolveAccount(state, 'provider-meadow'), {availability: 'accepting'});
    updateOperations(state, resolveAccount(state, 'provider-meadow'), {action: 'activate', version: state.operations.version, confirm: true});
  }
  return state;
}

export function accounts(state) {
  return ROLES.map(account => ({
    ...account,
    available: account.role !== 'provider' || state.family.providers.some(p => p.id === account.providerId)
  }));
}

export function resolveAccount(state, id = 'family-morgan') {
  const account = accounts(state).find(item => item.id === id);
  if (!account) fail(403, 'Choose one of the fictional demo roles.');
  if (!account.available) fail(403, 'Complete the demo approval before opening this provider workspace.');
  return account;
}

export function overview(state, user) {
  const meadow = createFamilyStore(state.family).getProviders().find(p => p.id === 'demo-meadow');
  const visibleFields = user?.id === state.licensing.applicantId && user.role === 'applicant'
    ? state.licensing.fields
    : user?.id === 'reviewer-jordan' && user.role === 'reviewer' ? state.licensing.revisions.at(-1)?.snapshot : null;
  const applications = state.family.applications.filter(item => item.providerId === 'demo-meadow');
  const active = applications.filter(item => item.status !== 'withdrawn');
  return {
    licensingStatus: state.licensing.status,
    licensingStatusLabel: LICENSING_STATUS_LABELS[state.licensing.status],
    revisionCount: state.licensing.revisions.length,
    providerReady: Boolean(meadow),
    operational: isOperational(state),
    intakeReady: meadow?.availability === 'accepting',
    applicationCount: active.length,
    responseCount: active.filter(item => item.status !== 'submitted').length,
    providerName: meadow?.name || visibleFields?.facilityName || 'Provider application',
    openingDate: meadow?.openingDate || visibleFields?.openingDate || null
  };
}

export function workspaceView(state, user) {
  const family = createFamilyStore(state.family);
  const isFamily = user.role === 'family';
  const isCareRole = isFamily || user.role === 'provider';
  return {
    user,
    scenario: state.scenario || 'application',
    accounts: accounts(state),
    overview: overview(state, user),
    providers: family.getProviders(),
    profile: isFamily ? family.getProfile(user) : null,
    saved: isFamily ? family.saved(user) : [],
    applications: isCareRole ? family.list(user) : [],
    licensing: ['applicant', 'reviewer'].includes(user.role) ? getLicensing(state.licensing, user) : null,
    operations: ['provider-meadow', 'reviewer-jordan'].includes(user.id) ? getOperations(state, user) : null,
    concerns: isFamily || user.id === 'reviewer-jordan' ? listConcerns(state, user) : null
  };
}

function buildScene(state, scene) {
  const reached = name => WALKTHROUGH_SCENES.indexOf(scene) >= WALKTHROUGH_SCENES.indexOf(name);
  const applicant = resolveAccount(state, 'applicant-meadow');
  const reviewer = resolveAccount(state, 'reviewer-jordan');
  const licence = (user, action, values = {}) => updateLicensing(state.licensing, user, {action, version: state.licensing.version, ...values});
  if (!reached('licence-submitted')) return;
  licence(applicant, 'save', {fields: {premisesReady: true, safetyPlanReady: true, referencesReady: true}});
  licence(applicant, 'submit');
  if (!reached('licence-correction')) return;
  licence(reviewer, 'request_corrections', {corrections: [{field: 'programDescription', note: 'Say who supervises outdoor play and pick-up, and how families are told about the day.'}]});
  if (!reached('licence-approved')) return;
  const correction = state.licensing.corrections.find(item => item.status === 'open');
  licence(applicant, 'save', {
    fields: {programDescription: 'Outdoor play, quiet reading and shared meals. Alex Patel supervises every transition, including outdoor play and pick-up. Families get a short daily update by message.'},
    responses: {[correction.id]: 'Added who supervises each transition and how families hear about the day.'}
  });
  licence(applicant, 'submit');
  licence(reviewer, 'review', {note: 'The updated supervision plan answers the request.'});
  const {provider} = licence(reviewer, 'approve', {reason: 'Requirements in this fictional review are met. Approved by a ministry reviewer.'});
  state.family.providers.push(provider);
  if (!reached('operating')) return;
  const meadow = resolveAccount(state, 'provider-meadow');
  updateOperations(state, meadow, {action: 'activate', version: state.operations.version, confirm: true});
  const family = createFamilyStore(state.family);
  family.updateAvailability(meadow, {availability: 'accepting'});
  if (!reached('family-applied')) return;
  const morgan = resolveAccount(state, 'family-morgan');
  const profile = family.getProfile(morgan);
  const application = family.apply(morgan, {providerId: 'demo-meadow', childId: profile.children[0].id, profileVersion: profile.version, consent: true});
  if (!reached('provider-replied')) return;
  family.update(meadow, application.id, {status: 'waitlisted', message: 'Avery is on our waitlist for December 7. We will confirm a space by November 30.'});
  if (!reached('grant-submitted')) return;
  updateOperations(state, meadow, {action: 'save', version: state.operations.version, kind: 'grant', recordId: 'grant-meadow', fields: {purpose: 'Outdoor play equipment and a shaded area for the fictional program.', amount: 4800}});
  updateOperations(state, meadow, {action: 'submit', version: state.operations.version, kind: 'grant', recordId: 'grant-meadow'});
  if (!reached('concern-safety')) return;
  updateConcern(state, morgan, {action: 'create', providerId: 'demo-meadow', categories: ['supervision'], observations: ['unclear_supervision'], summary: 'Avery came home with a scraped knee and nobody could tell me what happened.', risk: 'unsure', safetyAcknowledged: true, shareContact: false, consent: true});
}
