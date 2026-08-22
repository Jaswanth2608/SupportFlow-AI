import 'dotenv/config';

const PORT = process.env.PORT || 5000;
const BASE = `http://localhost:${PORT}`;

function cookies(setCookie) {
  const list = setCookie || [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

async function api(method, path, { body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  const json = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, json, cookie: cookies(setCookie) || cookie };
}

const stamp = Date.now();
const agent = await api('POST', '/api/auth/signup', {
  body: { email: `verify-agent-${stamp}@example.com`, password: 'password123', name: 'Verify Agent', role: 'agent' },
});
if (!agent.ok) throw new Error(`agent signup failed: ${agent.status} ${agent.json?.error?.message}`);
const cookie = agent.cookie;

const created = await api('POST', '/api/tickets', {
  cookie,
  body: { subject: 'Ollama verify ticket', description: 'I was charged twice and cannot log in after the payment failed.', category: 'billing', priority: 'medium' },
});
if (!created.ok) throw new Error(`create ticket failed: ${created.json?.error?.message}`);
const id = created.json.id;
const statusBefore = created.json.status;

const started = await api('POST', `/api/tickets/${id}/actions/start`, { cookie });
if (!started.ok || started.json.status !== 'in_progress') {
  throw new Error(`start working failed: ${started.json?.error?.message || started.json?.status}`);
}

const analyzed = await api('POST', `/api/tickets/${id}/analyze`, { cookie });
if (!analyzed.json?.success && !analyzed.json?.analysis) {
  throw new Error(`analyze failed: ${analyzed.json?.error?.message || analyzed.json?.message}`);
}
const statusAfter = analyzed.json.ticket?.status;
if (statusAfter !== statusBefore && statusAfter !== 'in_progress') {
  throw new Error(`analyze mutated status ${statusBefore} -> ${statusAfter}`);
}

const resolved = await api('POST', `/api/tickets/${id}/actions/resolve`, {
  cookie,
  body: { resolution_note: 'Verified duplicate charge and processed the adjustment.' },
});
if (!resolved.ok || resolved.json.status !== 'resolved') {
  throw new Error(`resolve failed: ${resolved.json?.error?.message}`);
}

console.log('PASS  AI analysis (Ollama) + agent resolution workflow');
console.log(`ticket=${id} provider_ok=${Boolean(analyzed.json.analysis)} status_after_analyze=${statusAfter} resolved=${resolved.json.status}`);
