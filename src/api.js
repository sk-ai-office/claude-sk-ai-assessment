// Each standalone app or embedded app owns its role. Sharing storage between
// same-origin frames must not change another app's request identity.
let account = 'family-morgan';
export function setApiAccount(id) {
  account = id;
}
export async function api(path, options = {}) {
  const {body, ...rest} = options;
  const response = await fetch('/api' + path, {
    ...rest,
    signal: options.signal || AbortSignal.timeout(28000),
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json', 'X-Childcare-Client': 'connected-demo', 'X-Demo-Account': account,
      ...(options.method && options.method !== 'GET' ? {'X-Request-Id': crypto.randomUUID()} : {}),
      ...options.headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data;
  try { data = await response.json(); } catch { throw new Error('The demo is taking longer than expected. Please try again.'); }
  if (!response.ok) {
    const error = new Error(data.error || 'Please try again.');
    error.status = response.status;
    if (data.code === 'ai_budget_exhausted') error.code = data.code;
    throw error;
  }
  return data;
}
