import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createHandler } from '../server/handler.js';
import { createMemoryRepository, WORKSPACE_TTL_SECONDS } from '../server/repository.js';
import { getGuidance } from '../server/guidance.js';
import { explainQuestion } from '../server/assistant.js';
import { verifyOperationsLive } from '../scripts/verify-operations-live.mjs';
import { inProcessFetch } from './in-process-transport.js';

async function setup(t, repository = createMemoryRepository(), assistant = null) {
  const handler = createHandler({ repository, assistant, guidance: getGuidance });
  const inProcess = process.env.CHILDCARE_IN_PROCESS_TESTS === '1';
  const server = inProcess ? null : http.createServer(handler);
  if (server) await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  if (server) t.after(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server ? server.address().port : 4185}`;
  const fetchImpl = inProcess ? inProcessFetch(handler) : fetch;

  async function request(path, {
    method = 'GET', cookie, account = 'family-morgan', body, rawBody,
    requestId = randomUUID(), headers: overrides = {},
  } = {}) {
    const headers = { 'X-Demo-Account': account };
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      headers['X-Childcare-Client'] = 'connected-demo';
      if (requestId) headers['X-Request-Id'] = requestId;
    }
    for (const [key, value] of Object.entries(overrides)) {
      if (value === null) delete headers[key];
      else headers[key] = value;
    }
    const response = await fetchImpl(base + path, {
      method, headers,
      body: method === 'GET' ? undefined : rawBody ?? JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(10_000),
    });
    return { status: response.status, data: await response.json(), headers: response.headers };
  }

  async function start(scenario) {
    const response = await request('/api/demo/start', { method: 'POST', body: { acknowledged: true, ...(scenario === undefined ? {} : {scenario}) } });
    assert.equal(response.status, 201, JSON.stringify(response.data));
    const setCookie = response.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.match(setCookie, /Path=\//);
    return { cookie: setCookie.split(';')[0], workspace: response.data };
  }

  return { request, start, base, fetchImpl };
}

function applicationBody(profile, extra = {}) {
  return {
    providerId: 'demo-sprouts', childId: profile.children[0].id,
    profileVersion: profile.version, consent: true, ...extra,
  };
}

test('licensing drafts stay private across direct reads, workspace summaries and correction saves', async t => {
  const {request, start} = await setup(t);
  const {cookie} = await start();
  const applicant = 'applicant-meadow', reviewer = 'reviewer-jordan';
  let licensing = (await request('/api/licensing', {cookie, account: applicant})).data;
  const act = async (account, action, extra = {}) => {
    const result = await request('/api/licensing', {cookie, account, method: 'POST', body: {action, version: licensing.version, ...extra}});
    assert.equal(result.status, 200, JSON.stringify(result.data));
    licensing = result.data;
    return licensing;
  };
  await act(applicant, 'save', {fields: {facilityName: 'Private draft facility', openingDate: '2027-04-16', premisesReady: true, safetyPlanReady: true, referencesReady: true}});
  for (const account of ['family-morgan', reviewer, 'provider-sprouts']) {
    const workspace = (await request('/api/workspace', {cookie, account})).data;
    assert.equal(workspace.overview.providerName, 'Provider application');
    assert.equal(workspace.overview.openingDate, null);
    assert.ok(!JSON.stringify(workspace).includes('Private draft facility'));
    const overview = (await request('/api/overview', {cookie, account})).data;
    assert.equal(overview.providerName, 'Provider application');
    assert.equal(overview.openingDate, null);
  }
  const hidden = await request('/api/licensing', {cookie, account: reviewer});
  assert.equal(hidden.status, 200);
  assert.deepEqual(hidden.data.fields, {});
  assert.equal(hidden.data.version, licensing.version);
  assert.equal((await request('/api/overview', {cookie, account: applicant})).data.providerName, 'Private draft facility');
  await act(applicant, 'submit');
  const submittedName = licensing.fields.facilityName;
  await act(reviewer, 'request_corrections', {corrections: [{field: 'facilityName', note: 'Confirm the fictional facility name.'}]});
  const correctionId = licensing.corrections[0].id;
  await act(applicant, 'save', {fields: {facilityName: 'Private revised facility'}, responses: {[correctionId]: 'An unsent explanation'}});
  const waiting = (await request('/api/workspace', {cookie, account: reviewer})).data;
  assert.equal(waiting.licensing.fields.facilityName, submittedName);
  assert.equal(waiting.overview.providerName, submittedName);
  assert.equal(waiting.operations.providerName, submittedName);
  assert.equal(waiting.licensing.corrections[0].applicantResponse, undefined);
  assert.ok(!JSON.stringify(waiting).includes('Private revised facility'));
  assert.ok(!JSON.stringify(waiting).includes('An unsent explanation'));
  await act(applicant, 'submit');
  const shared = (await request('/api/licensing', {cookie, account: reviewer})).data;
  assert.equal(shared.fields.facilityName, 'Private revised facility');
  assert.equal(shared.corrections[0].applicantResponse, 'An unsent explanation');
});

test('live operations and concerns verifier exercises the shared API without external services', async t => {
  const {base, fetchImpl} = await setup(t);
  const result = await verifyOperationsLive(base.replace('http:', 'https:'), {
    fetchImpl: (url, options) => fetchImpl(url.replace('https:', 'http:'), {...options, headers: {...options.headers, 'X-Forwarded-Proto': 'https'}}),
    log: () => {}
  });
  assert.ok(result.assertions >= 60);
});

test('HTTP concern creation, review and retry preserve family consent, privacy and visitor isolation', async t => {
  const {request, start} = await setup(t);
  const first = await start('connected');
  const second = await start('connected');
  const cookie = first.cookie;
  const body = {action: 'create', providerId: 'demo-meadow', categories: ['communication'], observations: ['communication_difficult'], shareContact: false, consent: true};
  assert.equal((await request('/api/concerns', {cookie, method: 'POST', body: {...body, consent: false}})).status, 400);
  const requestId = randomUUID();
  const created = await request('/api/concerns', {cookie, method: 'POST', requestId, body});
  assert.equal(created.status, 201);
  assert.equal(created.data.summary, '');
  assert.equal(created.data.contact, null);
  assert.ok(!JSON.stringify(created.data).includes(first.workspace.profile.children[0].name));
  assert.deepEqual((await request('/api/concerns', {cookie, method: 'POST', requestId, body})).data, created.data);
  assert.equal((await request('/api/concerns', {cookie})).data.length, 1);
  assert.equal((await request('/api/concerns', {cookie, method: 'POST', requestId, body: {...body, shareContact: true}})).status, 409);
  for (const account of ['provider-meadow', 'provider-sprouts', 'applicant-meadow']) {
    assert.equal((await request('/api/concerns', {cookie, account})).status, 403);
    assert.equal((await request('/api/concerns', {cookie, account, method: 'POST', body})).status, 403);
  }
  assert.equal((await request('/api/workspace', {cookie, account: 'provider-meadow'})).data.concerns, null);
  assert.deepEqual((await request('/api/concerns', {cookie, account: 'family-other'})).data, []);
  assert.deepEqual((await request('/api/concerns', {cookie: second.cookie, account: 'reviewer-jordan'})).data, []);
  const reviewBody = {action: 'review', id: created.data.id, version: 1, status: 'needs_info', message: 'Would you like to add anything?'};
  assert.equal((await request('/api/concerns', {cookie: second.cookie, account: 'reviewer-jordan', method: 'POST', body: reviewBody})).status, 404);
  const reviewed = await request('/api/concerns', {cookie, account: 'reviewer-jordan', method: 'POST', body: reviewBody});
  assert.equal(reviewed.status, 200);
  const replyBody = {action: 'reply', id: created.data.id, version: reviewed.data.version, replyChoice: 'no_more_details'};
  assert.equal((await request('/api/concerns', {cookie, account: 'family-other', method: 'POST', body: replyBody})).status, 404);
  assert.equal((await request('/api/concerns', {cookie, method: 'POST', body: {...replyBody, version: 1}})).status, 409);
  const replyId = randomUUID();
  const replied = await request('/api/concerns', {cookie, method: 'POST', requestId: replyId, body: replyBody});
  assert.equal(replied.status, 200);
  assert.equal(replied.data.status, 'in_review');
  const closed = await request('/api/concerns', {cookie, account: 'reviewer-jordan', method: 'POST', body: {action: 'review', id: created.data.id, version: replied.data.version, status: 'closed', message: 'Fictional review completed.'}});
  assert.equal(closed.status, 200);
  assert.deepEqual((await request('/api/concerns', {cookie, method: 'POST', requestId: replyId, body: replyBody})).data, replied.data);
  const latest = (await request('/api/concerns', {cookie})).data[0];
  assert.equal(latest.status, 'closed');
  assert.equal(latest.events.length, 4);
  const shared = await request('/api/concerns', {cookie: second.cookie, method: 'POST', body: {...body, shareContact: true}});
  assert.equal(shared.status, 201);
  assert.deepEqual(shared.data.contact, {name: second.workspace.profile.name, email: second.workspace.profile.email, phone: second.workspace.profile.phone});
  assert.equal((await request('/api/demo/reset', {cookie, method: 'POST', body: {confirm: true}})).status, 200);
  assert.deepEqual((await request('/api/concerns', {cookie, account: 'reviewer-jordan'})).data, []);
  assert.equal((await request('/api/concerns', {cookie: second.cookie, account: 'reviewer-jordan'})).data[0].id, shared.data.id);
});

test('HTTP operations keep drafts private, share submitted records with the Ministry and isolate visitors', async t => {
  const {request, start} = await setup(t);
  const first = await start('connected');
  const second = await start('connected');
  assert.equal(first.workspace.overview.operational, true);
  assert.equal(first.workspace.operations, null);
  const options = {cookie: first.cookie, account: 'provider-meadow'};
  let operations = (await request('/api/operations', options)).data;
  assert.equal(operations.operational, true);
  const providerWorkspace = await request('/api/workspace', options);
  assert.deepEqual(providerWorkspace.data.operations, operations);
  for (const account of ['family-morgan', 'applicant-meadow', 'provider-sprouts', 'provider-willow']) {
    assert.equal((await request('/api/operations', {cookie: first.cookie, account})).status, 403);
  }
  const saveGrant = {
    action: 'save', version: operations.version, kind: 'grant', recordId: operations.grants[0].id,
    fields: {purpose: 'Fictional play equipment', amount: 750}
  };
  const requestId = randomUUID();
  const saved = await request('/api/operations', {...options, method: 'POST', requestId, body: saveGrant});
  assert.equal(saved.status, 200);
  operations = saved.data;
  assert.deepEqual((await request('/api/operations', {...options, method: 'POST', requestId, body: saveGrant})).data, operations);
  assert.equal((await request('/api/operations', options)).data.version, operations.version);
  assert.deepEqual((await request('/api/operations', {cookie: first.cookie, account: 'reviewer-jordan'})).data.grants, []);
  assert.equal((await request('/api/operations', {cookie: second.cookie, account: 'provider-meadow'})).data.grants[0].fields.amount, 0);

  async function update(account, input) {
    const response = await request('/api/operations', {...options, account, method: 'POST', body: {version: operations.version, ...input}});
    assert.equal(response.status, 200, JSON.stringify(response.data));
    operations = response.data;
    return operations;
  }
  await update('provider-meadow', {action: 'submit', kind: 'grant', recordId: 'grant-meadow'});
  await update('provider-meadow', {action: 'save', kind: 'report', recordId: 'report-meadow', fields: {period: '2026-11', childrenEnrolled: 6, daysOpen: 20, staffCount: 2}});
  const reviewerDraftView = (await request('/api/workspace', {cookie: first.cookie, account: 'reviewer-jordan'})).data.operations;
  assert.equal(reviewerDraftView.grants[0].fields.amount, 750);
  assert.deepEqual(reviewerDraftView.reports, []);
  await update('provider-meadow', {action: 'submit', kind: 'report', recordId: 'report-meadow'});
  await update('reviewer-jordan', {action: 'acknowledge', kind: 'grant', recordId: 'grant-meadow', note: 'Received in the fictional preview.'});
  await update('reviewer-jordan', {action: 'request_changes', kind: 'report', recordId: 'report-meadow', note: 'Please check the sample days open.'});
  await update('provider-meadow', {action: 'save', kind: 'report', recordId: 'report-meadow', fields: {daysOpen: 21}});
  assert.equal((await request('/api/operations', {cookie: first.cookie, account: 'reviewer-jordan'})).data.reports[0].fields.daysOpen, 20);
  assert.deepEqual((await request('/api/operations', {cookie: second.cookie, account: 'reviewer-jordan'})).data.reports, []);
  const reset = await request('/api/demo/reset', {cookie: first.cookie, method: 'POST', body: {confirm: true}});
  assert.equal(reset.status, 200);
  assert.equal(reset.data.overview.operational, false);
  assert.equal((await request('/api/operations', options)).status, 403);
  assert.equal((await request('/api/operations', {cookie: second.cookie, account: 'provider-meadow'})).data.operational, true);
});

test('connected scenario links an approved ministry case and open provider to a fresh family application', async t => {
  const { request, start } = await setup(t);
  const { cookie, workspace } = await start('connected');
  assert.equal(workspace.scenario, 'connected');
  assert.equal(workspace.user.id, 'family-morgan');
  assert.equal(workspace.overview.licensingStatus, 'approved');
  assert.equal(workspace.overview.providerReady, true);
  assert.equal(workspace.overview.intakeReady, true);
  assert.equal(workspace.accounts.find(account => account.id === 'provider-meadow').available, true);
  assert.deepEqual(workspace.applications, []);
  assert.equal(workspace.overview.applicationCount, 0);

  const ministry = await request('/api/workspace', { cookie, account: 'reviewer-jordan' });
  assert.equal(ministry.status, 200);
  const licensing = ministry.data.licensing;
  assert.equal(licensing.status, 'approved');
  assert.deepEqual(licensing.audit.map(event => event.action), ['submitted', 'reviewed', 'approved']);
  assert.equal(licensing.review.revisionId, licensing.revisions[0].id);
  assert.equal(licensing.decision.demo, true);
  assert.equal(licensing.decision.outcome, 'approved');
  const meadow = workspace.providers.find(provider => provider.id === 'demo-meadow');
  assert.equal(meadow.licensingCaseId, licensing.id);
  assert.equal(meadow.licensingRevisionId, licensing.revisions[0].id);
  assert.equal(meadow.name, licensing.fields.facilityName);
  assert.equal(meadow.availability, 'accepting');
  assert.ok(meadow.availabilityUpdated);
  assert.equal((await request('/api/applications', { cookie, account: 'provider-meadow' })).data.length, 0);

  const application = await request('/api/applications', {
    cookie, method: 'POST', body: applicationBody(workspace.profile, {providerId: 'demo-meadow'}),
  });
  assert.equal(application.status, 201);
  const providerInbox = await request('/api/applications', { cookie, account: 'provider-meadow' });
  assert.equal(providerInbox.status, 200);
  assert.equal(providerInbox.data[0].id, application.data.id);
  assert.equal(providerInbox.data[0].provider.licensingCaseId, licensing.id);
  assert.equal((await request('/api/licensing', { cookie, account: 'reviewer-jordan' })).data.status, 'approved');

  const other = await start('connected');
  assert.deepEqual(other.workspace.applications, []);
  assert.equal((await request(`/api/applications/${application.data.id}`, { cookie: other.cookie, account: 'provider-meadow' })).status, 404);
});

test('scenario selection is explicit, preserves existing sessions and resets only the requesting visitor', async t => {
  const { request, start } = await setup(t);
  const initial = await start();
  assert.equal(initial.workspace.scenario, 'application');
  assert.equal(initial.workspace.overview.licensingStatus, 'draft');
  assert.equal(initial.workspace.overview.providerReady, false);
  const existing = await request('/api/demo/start', {
    cookie: initial.cookie, method: 'POST', body: {acknowledged: true, scenario: 'connected'},
  });
  assert.equal(existing.status, 200);
  assert.equal(existing.data.scenario, 'application');
  assert.equal(existing.data.overview.licensingStatus, 'draft');

  const other = await start('connected');
  const reset = await request('/api/demo/reset', {
    cookie: initial.cookie, method: 'POST', body: {confirm: true, scenario: 'connected'},
  });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.scenario, 'connected');
  assert.equal(reset.data.overview.intakeReady, true);
  assert.deepEqual(reset.data.applications, []);
  const otherBefore = (await request('/api/workspace', {cookie: other.cookie})).data;
  const draftAgain = await request('/api/demo/reset', {
    cookie: initial.cookie, method: 'POST', body: {confirm: true},
  });
  assert.equal(draftAgain.status, 200);
  assert.equal(draftAgain.data.scenario, 'application');
  assert.equal(draftAgain.data.overview.licensingStatus, 'draft');
  assert.equal(draftAgain.data.providers.some(provider => provider.id === 'demo-meadow'), false);
  assert.deepEqual((await request('/api/workspace', {cookie: other.cookie})).data, otherBefore);

  for (const scenario of ['unknown', '', null, [], {}]) {
    assert.equal((await request('/api/demo/start', {
      cookie: initial.cookie, method: 'POST', body: {acknowledged: true, scenario},
    })).status, 400);
    assert.equal((await request('/api/demo/reset', {
      cookie: initial.cookie, method: 'POST', body: {confirm: true, scenario},
    })).status, 400);
  }
  assert.equal((await request('/api/workspace', {cookie: initial.cookie})).data.overview.licensingStatus, 'draft');
});

test('disabled AI leaves role-specific source guidance and ordinary demo actions available without spending budget', async t => {
  let reservations = 0;
  const repository = {
    ...createMemoryRepository(),
    reserveAiBudget: async () => { reservations++; throw new Error('Disabled AI must not reserve budget'); },
  };
  const { request, start } = await setup(t, repository);
  const welcomeGuide = await request('/api/guidance');
  assert.equal(welcomeGuide.status, 200);
  assert.deepEqual(welcomeGuide.data, { ...getGuidance('applicant'), aiAvailable: false });

  const { cookie } = await start();
  const unavailable = await request('/api/assistant', {
    cookie, method: 'POST', body: { question: 'What happens after I apply?' },
  });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(unavailable.data, { error: 'AI explanations are unavailable. The source guide is still available.' });
  assert.equal(reservations, 0);
  const guide = await request('/api/guidance', { cookie });
  assert.equal(guide.status, 200);
  assert.deepEqual(guide.data, { ...getGuidance('family'), aiAvailable: false });
  assert.ok(guide.data.sources.length > 0 && guide.data.demo.length > 0);
  assert.equal((await request('/api/saved', {
    cookie, method: 'PUT', body: { providerId: 'ymca-aspen-ridge', saved: true },
  })).status, 200);
  assert.deepEqual((await request('/api/saved', { cookie })).data, ['ymca-aspen-ridge']);
});

test('exhausted OpenAI credits return a sanitized failure while source guidance and the family journey remain usable', async t => {
  let upstreamCalls = 0;
  let reservations = 0;
  const memory = createMemoryRepository();
  const repository = {
    ...memory,
    reserveAiBudget: async () => { reservations++; return memory.reserveAiBudget(); },
  };
  const assistant = input => explainQuestion(input, {
    token: 'test-only-credential',
    fetchImpl: async () => {
      upstreamCalls++;
      return new Response(JSON.stringify({ error: { code: 'credit_balance_exhausted', message: 'Private billing detail' } }), { status: 429 });
    },
  });
  const { request, start } = await setup(t, repository, assistant);
  const { cookie, workspace } = await start();
  const before = await request('/api/guidance', { cookie });
  assert.equal(before.status, 200);
  const unavailable = await request('/api/assistant', {
    cookie, method: 'POST', body: { question: 'What happens after I apply?' },
  });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(unavailable.data, { error: 'AI explanations are temporarily unavailable. You can still use the official source guide and continue the demo.' });
  assert.equal(upstreamCalls, 1);
  assert.equal(reservations, 1);
  assert.deepEqual((await request('/api/guidance', { cookie })).data, before.data);
  assert.deepEqual(before.data.sources, getGuidance('family').sources);
  const application = await request('/api/applications', {
    cookie, method: 'POST', body: applicationBody(workspace.profile),
  });
  assert.equal(application.status, 201);
  const inbox = await request('/api/applications', { cookie, account: 'provider-sprouts' });
  assert.equal(inbox.status, 200);
  assert.equal(inbox.data[0].id, application.data.id);
});

test('HTTP visitor cookies isolate profiles, saved providers and application IDs', async t => {
  const { request, start } = await setup(t);
  const first = await start();
  const second = await start();
  assert.notEqual(first.cookie, second.cookie);

  const changed = structuredClone(first.workspace.profile);
  changed.name = 'First fictional visitor';
  assert.equal((await request('/api/profile', {
    cookie: first.cookie, method: 'PUT', body: { profile: changed, version: changed.version },
  })).status, 200);
  assert.equal((await request('/api/saved', {
    cookie: first.cookie, method: 'PUT', body: { providerId: 'ymca-aspen-ridge', saved: true },
  })).status, 200);
  assert.equal((await request('/api/profile', { cookie: second.cookie })).data.name, 'Morgan Chen');
  assert.deepEqual((await request('/api/saved', { cookie: second.cookie })).data, []);
  assert.deepEqual((await request('/api/saved', { cookie: first.cookie })).data, ['ymca-aspen-ridge']);

  const profile = (await request('/api/profile', { cookie: first.cookie })).data;
  const created = await request('/api/applications', {
    cookie: first.cookie, method: 'POST', body: applicationBody(profile),
  });
  assert.equal(created.status, 201);
  const path = `/api/applications/${created.data.id}`;
  assert.equal((await request(path, { cookie: second.cookie })).status, 404);
  assert.equal((await request(path, { cookie: second.cookie, account: 'provider-sprouts' })).status, 404);
  assert.equal((await request(path, { cookie: first.cookie, account: 'provider-willow' })).status, 404);
  assert.equal((await request(path, { cookie: first.cookie, account: 'family-other' })).status, 404);
  assert.equal((await request(path, { cookie: first.cookie, account: 'provider-sprouts' })).status, 200);
  assert.deepEqual((await request('/api/applications', { cookie: second.cookie, account: 'provider-sprouts' })).data, []);
  assert.equal((await request('/api/applications', { cookie: first.cookie, account: 'reviewer-jordan' })).status, 403);
  assert.equal((await request('/api/profile')).status, 401);
});

test('AI budget reserves before upstream work, retains failed attempts, and is shared across reset and visitors', async t => {
  const repository = createMemoryRepository();
  for (let index = 0; index < 999; index++) await repository.reserveAiBudget();
  let upstreamCalls = 0;
  const { request, start } = await setup(t, repository, async () => {
    upstreamCalls++;
    throw Object.assign(new Error('The explanation service is temporarily unavailable.'), { status: 503 });
  });
  const first = await start();
  const second = await start();
  const ask = cookie => request('/api/assistant', { cookie, method: 'POST', body: { question: 'What happens next?' } });
  assert.equal((await request('/api/assistant', {
    cookie: first.cookie, method: 'POST', body: { question: 'x'.repeat(801) },
  })).status, 400);
  assert.equal(upstreamCalls, 0);
  assert.equal((await ask(first.cookie)).status, 503);
  assert.equal(upstreamCalls, 1);
  const exhausted = await ask(second.cookie);
  assert.equal(exhausted.status, 429);
  assert.equal(exhausted.data.code, 'ai_budget_exhausted');
  assert.equal(exhausted.headers.get('retry-after'), null);
  assert.equal((await request('/api/demo/reset', {
    cookie: first.cookie, method: 'POST', body: { confirm: true },
  })).status, 200);
  assert.equal((await ask(first.cookie)).data.code, 'ai_budget_exhausted');
  assert.equal(upstreamCalls, 1);
});

test('AI requests fail closed when persistent budget reservation cannot be confirmed', async t => {
  let upstreamCalls = 0;
  const repository = {
    ...createMemoryRepository(),
    reserveAiBudget: async () => { throw Object.assign(new Error('Budget storage is unavailable.'), { status: 503 }); },
  };
  const { request, start } = await setup(t, repository, async () => { upstreamCalls++; return { answer: 'Should not happen' }; });
  const { cookie } = await start();
  const result = await request('/api/assistant', { cookie, method: 'POST', body: { question: 'What happens next?' } });
  assert.equal(result.status, 503);
  assert.equal(upstreamCalls, 0);
});

test('HTTP journey connects applicant corrections, review, approval, intake, consent and withdrawal', async t => {
  const { request, start } = await setup(t);
  const { cookie, workspace } = await start();
  assert.equal(workspace.accounts.find(account => account.id === 'provider-meadow').available, false);
  assert.equal((await request('/api/demo/session', {
    cookie, method: 'POST', body: { accountId: 'provider-meadow' },
  })).status, 403);
  assert.equal((await request('/api/workspace', { cookie, account: 'provider-meadow' })).status, 403);

  const switchRole = async account => {
    const response = await request('/api/demo/session', { cookie, method: 'POST', body: { accountId: account } });
    assert.equal(response.status, 200, JSON.stringify(response.data));
    assert.equal(response.data.user.id, account);
    return response.data;
  };
  let licensing = (await switchRole('applicant-meadow')).licensing;
  const licenseAction = async (account, action, extra = {}) => {
    const response = await request('/api/licensing', {
      cookie, account, method: 'POST', body: { action, version: licensing.version, ...extra },
    });
    assert.equal(response.status, 200, JSON.stringify(response.data));
    licensing = response.data;
    return licensing;
  };

  await licenseAction('applicant-meadow', 'save', {
    fields: { premisesReady: true, safetyPlanReady: true, referencesReady: true },
  });
  await licenseAction('applicant-meadow', 'submit');
  const firstSnapshot = structuredClone(licensing.revisions[0].snapshot);
  await switchRole('reviewer-jordan');
  await licenseAction('reviewer-jordan', 'request_corrections', {
    corrections: [{ field: 'programDescription', note: 'Explain the fictional outdoor supervision plan.' }],
  });
  await switchRole('applicant-meadow');
  await licenseAction('applicant-meadow', 'save', {
    fields: { programDescription: 'A fictional adult supervises outdoor play and counts children before each transition.' },
  });
  await licenseAction('applicant-meadow', 'submit');
  assert.equal(licensing.status, 'resubmitted');
  assert.deepEqual(licensing.revisions[0].snapshot, firstSnapshot);
  await switchRole('reviewer-jordan');
  await licenseAction('reviewer-jordan', 'review', { note: 'Reviewed the revised fictional supervision plan.' });
  assert.equal(licensing.status, 'reviewed');
  assert.equal((await request('/api/providers', { cookie })).data.some(provider => provider.id === 'demo-meadow'), false);
  await licenseAction('reviewer-jordan', 'approve', { reason: 'Approved solely for this fictional connected scenario.' });
  assert.equal(licensing.status, 'approved');

  const providerWorkspace = await switchRole('provider-meadow');
  assert.equal(providerWorkspace.overview.providerReady, true);
  assert.equal(providerWorkspace.overview.intakeReady, false);
  const opened = await request('/api/provider/availability', {
    cookie, account: 'provider-meadow', method: 'PUT', body: { availability: 'accepting' },
  });
  assert.equal(opened.status, 200);
  assert.equal(opened.data.id, 'demo-meadow');
  assert.equal(opened.data.availability, 'accepting');

  const familyWorkspace = await switchRole('family-morgan');
  const body = applicationBody(familyWorkspace.profile, { providerId: 'demo-meadow' });
  assert.equal((await request('/api/applications', {
    cookie, method: 'POST', body: { ...body, consent: false },
  })).status, 400);
  assert.deepEqual((await request('/api/applications', { cookie })).data, []);
  const application = await request('/api/applications', { cookie, method: 'POST', body });
  assert.equal(application.status, 201);
  const path = `/api/applications/${application.data.id}`;
  await switchRole('provider-meadow');
  const inbox = (await request('/api/applications', { cookie, account: 'provider-meadow' })).data;
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].profile.child.name, 'Avery');
  assert.equal((await request(path, {
    cookie, account: 'provider-meadow', method: 'PATCH', body: { status: 'received' },
  })).status, 200);
  const waitlisted = await request(path, {
    cookie, account: 'provider-meadow', method: 'PATCH', body: { status: 'waitlisted', message: 'Fictional waitlist place confirmed.' },
  });
  assert.equal(waitlisted.status, 200);
  await switchRole('family-morgan');
  assert.equal((await request(path, { cookie })).data.status, 'waitlisted');

  const profile = (await request('/api/profile', { cookie })).data;
  profile.children[0].startTime = '09:00';
  const saved = await request('/api/profile', {
    cookie, method: 'PUT', body: { profile, version: profile.version },
  });
  assert.equal(saved.status, 200);
  assert.equal((await request(path, { cookie, account: 'provider-meadow' })).data.profile.child.startTime, '08:00');
  assert.equal((await request(`${path}/share`, {
    cookie, method: 'POST', body: { consent: true, profileVersion: saved.data.version },
  })).status, 200);
  assert.equal((await request(path, { cookie, account: 'provider-meadow' })).data.profile.child.startTime, '09:00');

  assert.equal((await request(path, { cookie, method: 'PATCH', body: { action: 'withdraw' } })).status, 200);
  const revoked = (await request(path, { cookie, account: 'provider-meadow' })).data;
  assert.equal(revoked.status, 'withdrawn');
  assert.equal(revoked.profile, null);
  assert.deepEqual(revoked.events, []);
  assert.equal((await request(path, { cookie })).data.profile.child.name, 'Avery');
  assert.equal((await request(path, {
    cookie, account: 'provider-meadow', method: 'PATCH', body: { action: 'message', message: 'Too late' },
  })).status, 400);
});

test('HTTP request verification rejects cross-site, malformed and oversized writes', async t => {
  const { request, start, base } = await setup(t);
  assert.equal((await request('/api/health')).status, 200);
  assert.deepEqual((await request('/api/session')).data, { user: null, accounts: [] });
  for (const headers of [
    { 'X-Childcare-Client': null },
    { Origin: 'https://untrusted.example' },
    { 'Sec-Fetch-Site': 'cross-site' },
  ]) {
    assert.equal((await request('/api/demo/start', {
      method: 'POST', body: { acknowledged: true }, headers,
    })).status, 403);
  }
  assert.equal((await request('/api/demo/start', { method: 'POST', body: {} })).status, 400);
  assert.equal((await request('/api/demo/start', {
    method: 'POST', body: { acknowledged: true }, headers: { 'Content-Type': 'text/plain' },
  })).status, 415);
  assert.equal((await request('/api/demo/start', { method: 'POST', rawBody: '{' })).status, 400);
  assert.equal((await request('/api/demo/start', { method: 'POST', rawBody: '[]' })).status, 400);
  assert.equal((await request('/api/demo/start', {
    method: 'POST', body: { acknowledged: true, tooLarge: 'a'.repeat(64_000) },
  })).status, 413);
  const { cookie } = await start();
  assert.equal((await request('/api/saved', {
    cookie, method: 'PUT', requestId: null, body: { providerId: 'demo-sprouts', saved: true },
  })).status, 400);
  const sameOrigin = await request('/api/saved', {
    cookie, method: 'PUT', body: { providerId: 'demo-sprouts', saved: true }, headers: { Origin: base },
  });
  assert.equal(sameOrigin.status, 200);
  assert.equal(sameOrigin.headers.get('cache-control'), 'no-store');
  assert.equal(sameOrigin.headers.get('x-content-type-options'), 'nosniff');
});

test('HTTP request IDs replay the original response once and reject changed payloads', async t => {
  const { request, start } = await setup(t);
  const { cookie, workspace } = await start();
  const requestId = randomUUID();
  const body = applicationBody(workspace.profile);
  const first = await request('/api/applications', { cookie, method: 'POST', requestId, body });
  const repeated = await request('/api/applications', { cookie, method: 'POST', requestId, body });
  assert.equal(first.status, 201);
  assert.equal(repeated.status, 201);
  assert.deepEqual(repeated.data, first.data);
  const applications = (await request('/api/applications', { cookie })).data;
  assert.equal(applications.length, 1);
  assert.equal(applications[0].events.filter(event => event.kind === 'submitted').length, 1);
  assert.equal((await request('/api/applications', {
    cookie, method: 'POST', requestId, body: { ...body, shareNotes: true },
  })).status, 409);
  assert.equal((await request('/api/applications', {
    cookie, account: 'family-other', method: 'POST', requestId, body,
  })).status, 409);
  assert.equal((await request('/api/applications', { cookie })).data.length, 1);
});

test('HTTP stale versions fail and a reset affects only its own visitor', async t => {
  const { request, start } = await setup(t);
  const first = await start();
  const second = await start();
  const firstProfile = { ...first.workspace.profile, name: 'First visitor changed' };
  const secondProfile = { ...second.workspace.profile, name: 'Second visitor changed' };
  assert.equal((await request('/api/profile', {
    cookie: first.cookie, method: 'PUT', body: { profile: firstProfile, version: firstProfile.version },
  })).status, 200);
  assert.equal((await request('/api/profile', {
    cookie: first.cookie, method: 'PUT', body: { profile: { ...firstProfile, name: 'Stale overwrite' }, version: firstProfile.version },
  })).status, 409);
  assert.equal((await request('/api/profile', { cookie: first.cookie })).data.name, 'First visitor changed');
  assert.equal((await request('/api/profile', {
    cookie: second.cookie, method: 'PUT', body: { profile: secondProfile, version: secondProfile.version },
  })).status, 200);

  const licensing = (await request('/api/licensing', { cookie: first.cookie, account: 'applicant-meadow' })).data;
  assert.equal((await request('/api/licensing', {
    cookie: first.cookie, account: 'applicant-meadow', method: 'POST',
    body: { action: 'save', version: licensing.version, fields: { premisesReady: true } },
  })).status, 200);
  assert.equal((await request('/api/licensing', {
    cookie: first.cookie, account: 'applicant-meadow', method: 'POST',
    body: { action: 'save', version: licensing.version, fields: { safetyPlanReady: true } },
  })).status, 409);

  assert.equal((await request('/api/demo/reset', {
    cookie: first.cookie, method: 'POST', body: { confirm: false },
  })).status, 400);
  const requestId = randomUUID();
  const reset = await request('/api/demo/reset', {
    cookie: first.cookie, method: 'POST', requestId, body: { confirm: true },
  });
  assert.equal(reset.status, 200);
  assert.equal(reset.data.profile.name, 'Morgan Chen');
  assert.equal(reset.data.overview.licensingStatus, 'draft');
  assert.equal((await request('/api/profile', { cookie: second.cookie })).data.name, 'Second visitor changed');
  const profile = { ...reset.data.profile, name: 'Edited after reset' };
  assert.equal((await request('/api/profile', {
    cookie: first.cookie, method: 'PUT', body: { profile, version: profile.version },
  })).status, 200);
  const resetReplay = await request('/api/demo/reset', {
    cookie: first.cookie, method: 'POST', requestId, body: { confirm: true },
  });
  assert.deepEqual(resetReplay.data, reset.data);
  assert.equal((await request('/api/profile', { cookie: first.cookie })).data.name, 'Edited after reset');
});

test('HTTP expired cookies cannot recover records and starting again creates a new workspace', async t => {
  let now = Date.UTC(2026, 10, 26, 12);
  const repository = createMemoryRepository({ now: () => now });
  const { request, start } = await setup(t, repository);
  const original = await start();
  const application = await request('/api/applications', {
    cookie: original.cookie, method: 'POST', body: applicationBody(original.workspace.profile),
  });
  assert.equal(application.status, 201);
  now += WORKSPACE_TTL_SECONDS * 1000;
  assert.equal((await request('/api/session', { cookie: original.cookie })).data.user, null);
  assert.equal((await request('/api/profile', { cookie: original.cookie })).status, 401);
  const restarted = await request('/api/demo/start', {
    cookie: original.cookie, method: 'POST', body: { acknowledged: true },
  });
  assert.equal(restarted.status, 201);
  const newCookie = restarted.headers.get('set-cookie').split(';')[0];
  assert.notEqual(newCookie, original.cookie);
  assert.equal((await request(`/api/applications/${application.data.id}`, { cookie: newCookie })).status, 404);
});

test('HTTPS accepts only the host-bound cookie and rejects a planted plain cookie', async t => {
  const { request, base } = await setup(t);
  const secureHeaders = { 'X-Forwarded-Proto': 'https', Origin: base.replace('http:', 'https:') };
  const created = await request('/api/demo/start', {
    method: 'POST', body: { acknowledged: true }, headers: secureHeaders,
  });
  assert.equal(created.status, 201);
  const setCookie = created.headers.get('set-cookie');
  assert.match(setCookie, /^__Host-childcare_demo=/);
  assert.match(setCookie, /; Secure(?:;|$)/);
  assert.ok(!/; Domain=/i.test(setCookie));
  const hostCookie = setCookie.split(';')[0];
  const plantedCookie = hostCookie.replace('__Host-childcare_demo=', 'childcare_demo=');
  assert.equal((await request('/api/workspace', { cookie: hostCookie, headers: secureHeaders })).status, 200);
  assert.equal((await request('/api/workspace', { cookie: plantedCookie, headers: secureHeaders })).status, 401);
  assert.equal((await request('/api/session', { cookie: plantedCookie, headers: secureHeaders })).data.user, null);
  const restarted = await request('/api/demo/start', {
    cookie: plantedCookie, method: 'POST', body: { acknowledged: true }, headers: secureHeaders,
  });
  assert.equal(restarted.status, 201);
  assert.notEqual(restarted.headers.get('set-cookie').split(';')[0], hostCookie);
  assert.equal((await request('/api/demo/start', {
    method: 'POST', body: { acknowledged: true }, headers: { ...secureHeaders, Origin: base },
  })).status, 403);
});

test('provider request replays respect current application state and withdrawn access', async t => {
  const { request, start } = await setup(t);
  const { cookie, workspace } = await start();
  const application = await request('/api/applications', {
    cookie, method: 'POST', body: applicationBody(workspace.profile),
  });
  assert.equal(application.status, 201);
  const path = `/api/applications/${application.data.id}`;
  const receivedId = randomUUID();
  const received = await request(path, {
    cookie, account: 'provider-sprouts', method: 'PATCH', requestId: receivedId, body: { status: 'received' },
  });
  assert.equal(received.status, 200);
  assert.ok(received.data.profile);
  await request(path, {
    cookie, account: 'provider-sprouts', method: 'PATCH', body: { status: 'waitlisted' },
  });
  const current = await request(path, {
    cookie, account: 'provider-sprouts', method: 'PATCH', requestId: receivedId, body: { status: 'received' },
  });
  assert.equal(current.status, 200);
  assert.equal(current.data.status, 'waitlisted');
  const messageId = randomUUID();
  await request(path, {
    cookie, account: 'provider-sprouts', method: 'PATCH', requestId: messageId,
    body: { action: 'message', message: 'Example provider message' },
  });
  const withdrawn = await request(path, { cookie, method: 'PATCH', body: { action: 'withdraw' } });
  assert.equal(withdrawn.status, 200);
  const eventCount = withdrawn.data.events.length;
  for (const [requestId, body] of [
    [receivedId, { status: 'received' }],
    [messageId, { action: 'message', message: 'Example provider message' }],
  ]) {
    const replay = await request(path, { cookie, account: 'provider-sprouts', method: 'PATCH', requestId, body });
    assert.equal(replay.status, 200);
    assert.equal(replay.data.status, 'withdrawn');
    assert.equal(replay.data.profile, null);
    assert.deepEqual(replay.data.events, []);
  }
  assert.equal((await request(path, { cookie })).data.events.length, eventCount);
});
