import {randomBytes, createHash} from 'node:crypto';
import {createFamilyStore, fail} from './family.js';
import {getLicensing, updateLicensing} from './licensing.js';
import {getOperations, updateOperations} from './operations.js';
import {listConcerns, updateConcern} from './concerns.js';
import {createWorkspace, WORKSPACE_SCENARIOS, accounts, resolveAccount, overview, workspaceView} from './workspace.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function cookieToken(req) {
  const entries = (req.headers.cookie || '').split(';').map(value => value.trim());
  // HTTPS only accepts a host-bound cookie. A sibling subdomain must not be able
  // to plant a Domain cookie that fixes this visitor into a different workspace.
  const cookieName = isSecure(req) ? '__Host-childcare_demo=' : 'childcare_demo=';
  const entry = entries.find(value => value.startsWith(cookieName));
  const token = entry?.split('=')[1];
  return /^[a-f0-9]{64}$/.test(token || '') ? token : null;
}

function isSecure(req) {
  return process.env.VERCEL === '1' || req.headers['x-forwarded-proto'] === 'https';
}

function setCookie(req, res, token) {
  const secure = isSecure(req);
  res.setHeader('Set-Cookie', `${secure ? '__Host-childcare_demo' : 'childcare_demo'}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure ? '; Secure' : ''}`);
}

async function readInput(req) {
  if (req.method === 'GET') return {};
  if (req.headers['x-childcare-client'] !== 'connected-demo') fail(403, 'Request verification failed. Reload the demo.');
  if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'Requests must come from this demo.');
  const origin = req.headers.origin;
  if (origin) {
    const expected = `${isSecure(req) ? 'https' : 'http'}://${req.headers.host}`;
    const local = !process.env.VERCEL && /^http:\/\/(localhost|127\.0\.0\.1):5173$/.test(origin);
    if (origin !== expected && !local) fail(403, 'Requests must come from this demo.');
  }
  if (!(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'JSON request required.');
  let input;
  if (req.body !== undefined) {
    if (Buffer.byteLength(typeof req.body === 'string' ? req.body : JSON.stringify(req.body)) > 64000) fail(413, 'This request is too large.');
    try { input = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { fail(400, 'Invalid request.'); }
  } else {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 64000) fail(413, 'This request is too large.');
      chunks.push(chunk);
    }
    try { input = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { fail(400, 'Invalid request.'); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400, 'Use a valid request object.');
  return input;
}

export function createHandler({repository, assistant = null, guidance = []}) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    const reply = (status, value) => { res.statusCode = status; res.end(JSON.stringify(value)); };
    try {
      if (!ALLOWED_METHODS.includes(req.method)) fail(405, 'Method not allowed.');
      const url = new URL(req.url, 'http://localhost');
      const path = url.searchParams.has('route') ? `/api/${url.searchParams.get('route')}` : url.pathname;
      const input = await readInput(req);
      if (path === '/api/health' && req.method === 'GET') {
        await repository.read('health-check');
        return reply(200, {ok: true, mode: 'isolated-fictional-demo'});
      }
      const token = cookieToken(req);
      const id = token ? hash(token) : null;
      if (path === '/api/demo/start' && req.method === 'POST') {
        if (input.acknowledged !== true) fail(400, 'Use fictional information only to start this demo.');
        const scenario = input.scenario === undefined ? 'application' : input.scenario;
        if (!WORKSPACE_SCENARIOS.includes(scenario)) fail(400, 'Choose a supported fictional scenario.');
        if (id) {
          const existing = await repository.read(id);
          if (existing) return reply(200, workspaceView(existing, resolveAccount(existing, 'family-morgan')));
        }
        const ip = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0];
        await repository.consumeRate(`start:${hash(ip)}`, 12, 600);
        const nextToken = randomBytes(32).toString('hex');
        const state = createWorkspace({scenario});
        await repository.create(hash(nextToken), state);
        setCookie(req, res, nextToken);
        return reply(201, workspaceView(state, resolveAccount(state, 'family-morgan')));
      }
      const state = id ? await repository.read(id) : null;
      if (path === '/api/session' && req.method === 'GET' && !state) return reply(200, {user: null, accounts: []});
      if (path === '/api/guidance' && req.method === 'GET' && !state) return reply(200, {...(typeof guidance === 'function' ? guidance('applicant') : {sources: guidance}), aiAvailable: false});
      if (!state) fail(401, 'Your demo session ended. Start a fresh example to continue.');
      const accountId = req.headers['x-demo-account'] || 'family-morgan';
      const user = resolveAccount(state, accountId);
      await repository.consumeRate(`request:${id}`, 180, 60);
      if (req.method === 'GET') {
        const family = createFamilyStore(state.family);
        if (path === '/api/session') return reply(200, {user, accounts: accounts(state)});
        if (path === '/api/workspace') return reply(200, workspaceView(state, user));
        if (path === '/api/overview') return reply(200, overview(state, user));
        if (path === '/api/providers') return reply(200, family.getProviders());
        if (path === '/api/profile') return reply(200, family.getProfile(user));
        if (path === '/api/saved') return reply(200, family.saved(user));
        if (path === '/api/applications') return reply(200, family.list(user));
        if (path === '/api/licensing') return reply(200, getLicensing(state.licensing, user));
        if (path === '/api/operations') return reply(200, getOperations(state, user));
        if (path === '/api/concerns') return reply(200, listConcerns(state, user));
        if (path === '/api/guidance') return reply(200, {...(typeof guidance === 'function' ? guidance(user.role) : {sources: guidance}), aiAvailable: Boolean(assistant)});
        const match = path.match(/^\/api\/applications\/([a-zA-Z0-9-]+)$/);
        if (match) return reply(200, family.get(user, match[1]));
        fail(404, 'Page not found.');
      }
      if (path === '/api/demo/session' && req.method === 'POST') {
        return reply(200, workspaceView(state, resolveAccount(state, input.accountId)));
      }
      if (path === '/api/assistant' && req.method === 'POST') {
        if (!assistant) fail(503, 'AI explanations are unavailable. The source guide is still available.');
        if (typeof input.question !== 'string' || !input.question.trim() || input.question.length > 800) fail(400, 'Ask a question of up to 800 characters.');
        await repository.consumeRate(`assistant:${id}`, 12, 86400);
        await repository.consumeRate('assistant:global', 150, 86400);
        await repository.reserveAiBudget();
        return reply(200, await assistant({question: input.question, role: user.role, stage: state.licensing.status}));
      }

      const requestId = req.headers['x-request-id'];
      if (!/^[a-zA-Z0-9-]{16,80}$/.test(requestId || '')) fail(400, 'Request identifier missing. Reload and try again.');
      const fingerprint = hash(JSON.stringify({path, method: req.method, accountId, input}));
      const result = await repository.mutate(id, draft => {
        const currentUser = resolveAccount(draft, accountId);
        const family = createFamilyStore(draft.family);
        const previous = draft.commands.find(command => command.id === requestId);
        if (previous) {
          if (previous.fingerprint !== fingerprint) fail(409, 'This request identifier was already used.');
          const application = path.match(/^\/api\/applications\/([a-zA-Z0-9-]+)$/);
          if (currentUser.role === 'provider' && application) {
            // A cached response must not restore profile access after withdrawal
            // or show an obsolete shared copy. Never execute the action again.
            return {status: previous.result.status, data: family.get(currentUser, application[1])};
          }
          return previous.result;
        }
        let data;
        let status = 200;
        if (path === '/api/demo/reset' && req.method === 'POST') {
          if (input.confirm !== true) fail(400, 'Confirm resetting your fictional records.');
          Object.assign(draft, createWorkspace({scenario: input.scenario}));
          data = workspaceView(draft, resolveAccount(draft, 'family-morgan'));
        } else if (path === '/api/profile' && req.method === 'PUT') data = family.updateProfile(currentUser, input.profile, input.version);
        else if (path === '/api/saved' && req.method === 'PUT') data = family.save(currentUser, input.providerId, input.saved === true);
        else if (path === '/api/provider/availability' && req.method === 'PUT') data = family.updateAvailability(currentUser, input);
        else if (path === '/api/operations' && req.method === 'POST') data = updateOperations(draft, currentUser, input);
        else if (path === '/api/concerns' && req.method === 'POST') { data = updateConcern(draft, currentUser, input); if (input.action === 'create') status = 201; }
        else if (path === '/api/applications' && req.method === 'POST') { data = family.apply(currentUser, input); status = 201; }
        else if (path === '/api/licensing' && req.method === 'POST') {
          const update = updateLicensing(draft.licensing, currentUser, input);
          if (update.provider) {
            if (draft.family.providers.some(provider => provider.id === update.provider.id)) fail(409, 'This provider workspace is already provisioned.');
            draft.family.providers.push(update.provider);
          }
          data = update.licensing;
        } else {
          const match = path.match(/^\/api\/applications\/([a-zA-Z0-9-]+)(\/share)?$/);
          if (match && !match[2] && req.method === 'PATCH') data = family.update(currentUser, match[1], input);
          else if (match?.[2] && req.method === 'POST') data = family.refresh(currentUser, match[1], input);
          else fail(404, 'Action not found.');
        }
        const response = {status, data};
        draft.commands = [...draft.commands.slice(-15), {id: requestId, fingerprint, result: response}];
        return response;
      });
      return reply(result.status, result.data);
    } catch (error) {
      if (error.retryAfter) res.setHeader('Retry-After', String(error.retryAfter));
      // Do not log questions, profiles, database credentials, or raw upstream errors.
      if (!error.status) console.error('Childcare request failed:', error.name || 'Error');
      return reply(error.status || 500, {error: error.status ? error.message : 'The demo could not complete that request. Please try again.', ...(error.code === 'ai_budget_exhausted' ? {code: error.code} : {})});
    }
  };
}
