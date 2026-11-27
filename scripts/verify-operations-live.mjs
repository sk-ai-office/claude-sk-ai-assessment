import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

// Creates isolated fictional records only. No AI calls, external messages,
// credentials, profile values or response bodies are printed.
export async function verifyOperationsLive(argument, {fetchImpl = fetch, log = console.log} = {}) {
  let origin;
  try {
    const url = new URL(argument);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error();
    origin = url.origin;
  } catch { throw new Error('Supply an HTTPS origin without credentials, paths or query parameters.'); }
  let stage = 'isolated sessions', assertions = 0;
  const check = (condition, message) => { assertions++; if (!condition) throw new Error(message); };
  async function request(path, {method = 'GET', cookie, account = 'family-morgan', body, expected = 200, requestId = randomUUID()} = {}) {
    const headers = {'X-Demo-Account': account};
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET') Object.assign(headers, {'Content-Type': 'application/json', 'X-Childcare-Client': 'connected-demo', 'X-Request-Id': requestId, Origin: origin});
    let response;
    try {
      response = await fetchImpl(origin + path, {method, headers, redirect: 'manual', signal: AbortSignal.timeout(30000), body: method === 'GET' ? undefined : JSON.stringify(body ?? {})});
    } catch { throw new Error('The deployment request failed or timed out.'); }
    check(response.status === expected, `Expected HTTP ${expected}; received ${response.status}.`);
    let data;
    try { data = await response.json(); } catch { throw new Error('The deployment did not return JSON.'); }
    return {data, headers: response.headers};
  }
  async function start() {
    const result = await request('/api/demo/start', {method: 'POST', body: {acknowledged: true, scenario: 'connected'}, expected: 201});
    const cookie = result.headers.get('set-cookie') || '';
    check(/^__Host-childcare_demo=[a-f0-9]{64};/.test(cookie), 'A host-bound session cookie was not issued.');
    check(/; HttpOnly(?:;|$)/i.test(cookie) && /; Secure(?:;|$)/i.test(cookie) && /; SameSite=Strict(?:;|$)/i.test(cookie) && !/; Domain=/i.test(cookie), 'Session cookie protections are incomplete.');
    return {cookie: cookie.split(';')[0], workspace: result.data};
  }
  try {
    const first = await start(), second = await start();
    check(first.cookie !== second.cookie, 'Visitor sessions are not isolated.');
    check(first.workspace.overview.operational === true, 'Connected operations were not activated.');
    check(first.workspace.operations === null, 'Family access exposed provider operating drafts.');
    stage = 'operating drafts and submissions';
    const provider = {cookie: first.cookie, account: 'provider-meadow'};
    const ministry = {cookie: first.cookie, account: 'reviewer-jordan'};
    let operations = (await request('/api/operations', provider)).data;
    const update = async (actor, input) => {
      operations = (await request('/api/operations', {...actor, method: 'POST', body: {version: operations.version, ...input}})).data;
      return operations;
    };
    await request('/api/operations', {cookie: first.cookie, expected: 403});
    await request('/api/operations', {...provider, account: 'provider-sprouts', expected: 403});
    const grantId = operations.grants[0].id, reportId = operations.reports[0].id;
    const initialVersion = operations.version;
    await update(provider, {action: 'save', kind: 'grant', recordId: grantId, fields: {purpose: 'Fictional equipment for verification.', amount: 500}});
    check((await request('/api/operations', ministry)).data.grants.length === 0, 'A private grant draft reached the Ministry.');
    await request('/api/operations', {...provider, method: 'POST', body: {action: 'submit', version: initialVersion, kind: 'grant', recordId: grantId}, expected: 409});
    await update(provider, {action: 'submit', kind: 'grant', recordId: grantId});
    await update(ministry, {action: 'request_changes', kind: 'grant', recordId: grantId, note: 'Please confirm the fictional amount.'});
    await update(provider, {action: 'save', kind: 'grant', recordId: grantId, fields: {amount: 600}});
    check((await request('/api/operations', ministry)).data.grants[0].fields.amount === 500, 'An unsubmitted correction reached the Ministry.');
    await update(provider, {action: 'submit', kind: 'grant', recordId: grantId});
    await update(ministry, {action: 'acknowledge', kind: 'grant', recordId: grantId, note: 'Fictional receipt only, with no funding decision.'});
    check(operations.grants[0].status === 'acknowledged' && operations.grants[0].fields.amount === 600, 'The resubmitted grant review did not connect.');
    await update(provider, {action: 'save', kind: 'report', recordId: reportId, fields: {period: '2026-11', childrenEnrolled: 6, daysOpen: 20, staffCount: 2}});
    check((await request('/api/operations', ministry)).data.reports.length === 0, 'A private report draft reached the Ministry.');
    await update(provider, {action: 'submit', kind: 'report', recordId: reportId});
    await update(ministry, {action: 'acknowledge', kind: 'report', recordId: reportId});
    check(operations.reports[0].status === 'acknowledged', 'The report review did not connect.');
    check((await request('/api/operations', {cookie: second.cookie, account: 'reviewer-jordan'})).data.grants.length === 0, 'Operating records crossed visitor sessions.');
    log('PASS: operating drafts, private corrections, submission review and isolation.');

    stage = 'family concern consent and Ministry response';
    const body = {action: 'create', providerId: 'demo-meadow', categories: ['communication'], observations: ['communication_difficult'], shareContact: false, consent: true};
    await request('/api/concerns', {cookie: first.cookie, method: 'POST', body: {...body, consent: false}, expected: 400});
    const createId = randomUUID();
    let concern = (await request('/api/concerns', {cookie: first.cookie, method: 'POST', requestId: createId, body, expected: 201})).data;
    check(concern.contact === null && concern.summary === '' && !('profile' in concern) && !('children' in concern), 'The concern attached unconsented information or required writing.');
    check((await request('/api/concerns', {cookie: first.cookie, method: 'POST', requestId: createId, body, expected: 201})).data.id === concern.id, 'Concern creation was duplicated by a retry.');
    check((await request('/api/concerns', {cookie: first.cookie})).data.length === 1, 'A concern retry created another record.');
    for (const account of ['provider-meadow', 'provider-sprouts', 'applicant-meadow']) await request('/api/concerns', {cookie: first.cookie, account, expected: 403});
    check((await request('/api/concerns', {cookie: first.cookie, account: 'family-other'})).data.length === 0, 'Another family could read the concern.');
    check((await request('/api/concerns', {cookie: second.cookie, account: 'reviewer-jordan'})).data.length === 0, 'A concern crossed visitor sessions.');
    const review = {action: 'review', id: concern.id, version: concern.version, status: 'needs_info', message: 'Would you like to add anything?'};
    await request('/api/concerns', {cookie: second.cookie, account: 'reviewer-jordan', method: 'POST', body: review, expected: 404});
    concern = (await request('/api/concerns', {...ministry, method: 'POST', body: review})).data;
    const reply = {action: 'reply', id: concern.id, version: concern.version, replyChoice: 'no_more_details'};
    await request('/api/concerns', {cookie: first.cookie, account: 'family-other', method: 'POST', body: reply, expected: 404});
    const replyId = randomUUID();
    concern = (await request('/api/concerns', {cookie: first.cookie, method: 'POST', requestId: replyId, body: reply})).data;
    check(concern.status === 'in_review', 'The no-writing family reply was not received.');
    await request('/api/concerns', {...ministry, method: 'POST', body: {action: 'review', id: concern.id, version: concern.version, status: 'closed', message: 'Fictional verification completed.'}});
    await request('/api/concerns', {cookie: first.cookie, method: 'POST', requestId: replyId, body: reply});
    const latest = (await request('/api/concerns', {cookie: first.cookie})).data[0];
    check(latest.status === 'closed' && latest.events.length === 4, 'A retry changed a closed concern.');
    log('PASS: concern consent, limited sharing, Ministry response and safe retries.');

    stage = 'isolated reset';
    await request('/api/demo/reset', {cookie: first.cookie, method: 'POST', body: {confirm: true, scenario: 'application'}});
    check((await request('/api/concerns', {cookie: first.cookie})).data.length === 0, 'Reset retained old concern records.');
    await request('/api/operations', {...provider, expected: 403});
    check((await request('/api/operations', {cookie: second.cookie, account: 'provider-meadow'})).data.operational === true, 'Reset changed another visitor’s operations.');
    log(`Operations and concerns verification passed: ${assertions} assertions. No AI requests were made.`);
    return {assertions};
  } catch (error) { throw new Error(`Verification failed at ${stage}: ${error.message}`); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: node scripts/verify-operations-live.mjs https://your-deployment.example');
    await verifyOperationsLive(process.argv[2]);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
