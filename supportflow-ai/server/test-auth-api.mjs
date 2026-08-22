import 'dotenv/config';

const PORT = process.env.PORT || 5000;
const BASE = `http://localhost:${PORT}`;

let passed = 0;
let failed = 0;

function log(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (ok) passed += 1;
  else failed += 1;
}

function cookieHeader(setCookieHeaders) {
  if (!setCookieHeaders) return '';
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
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
  const setCookie = res.headers.getSetCookie?.() || (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  return { status: res.status, ok: res.ok, json, cookie: cookieHeader(setCookie) || cookie };
}

async function main() {
  const stamp = Date.now();
  const customerEmail = `cust-${stamp}@example.com`;
  const agentEmail = `agent-${stamp}@example.com`;
  const password = 'password123';

  const health = await api('GET', '/api/health');
  log('Server starts / health', health.ok, BASE);

  let res = await api('POST', '/api/auth/signup', {
    body: { email: customerEmail, password, name: 'Casey Customer', role: 'customer' },
  });
  log('1  Customer email signup', res.ok && res.json?.user?.role === 'customer' && Boolean(res.cookie), res.json?.error?.message);
  const customerCookie = res.cookie;

  res = await api('POST', '/api/auth/signup', {
    body: { email: agentEmail, password, name: 'Avery Agent', role: 'agent' },
  });
  log('2  Agent email signup', res.ok && res.json?.user?.role === 'agent', res.json?.error?.message);
  const agentCookie = res.cookie;

  res = await api('POST', '/api/auth/logout', { cookie: customerCookie });
  log('6a Logout API', res.ok);

  res = await api('POST', '/api/auth/login', { body: { email: customerEmail, password } });
  log('3  Customer login', res.ok && res.json?.user?.role === 'customer', res.json?.error?.message);
  const customerSession = res.cookie;

  res = await api('POST', '/api/auth/login', { body: { email: agentEmail, password } });
  log('4  Agent login', res.ok && res.json?.user?.role === 'agent', res.json?.error?.message);
  const agentSession = res.cookie;

  res = await api('GET', '/api/auth/me', { cookie: customerSession });
  log('5  Session persists via cookie (/me)', res.ok && res.json?.user?.email === customerEmail, res.json?.error?.message);

  res = await api('POST', '/api/auth/logout', { cookie: customerSession });
  const loggedOutCookie = res.cookie;
  res = await api('GET', '/api/auth/me', { cookie: loggedOutCookie || 'sf_session=' });
  log('7  /me after logout is anonymous', res.ok && res.json?.user == null);

  res = await api('GET', '/api/tickets');
  log('8  Tickets without session are unauthorized', res.status === 401);

  const unauthTicket = await api('GET', '/api/tickets');
  log('dashboard APIs stay protected while logged out', unauthTicket.status === 401);

  const list = await api('GET', '/api/tickets', { cookie: agentSession });
  log('11 Existing tickets still load', list.ok && Array.isArray(list.json?.tickets), list.json?.error?.message);
  const existingId = list.json?.tickets?.[0]?.id;

  if (existingId) {
    res = await api('GET', `/api/tickets/${existingId}`, { cookie: agentSession });
    log('11b Existing ticket by id loads', res.ok && res.json?.id === existingId, res.json?.error?.message);
  } else {
    log('11b Existing ticket by id loads', false, 'no tickets in database');
  }

  res = await api('POST', '/api/tickets', {
    cookie: customerSession,
    body: { subject: 'Auth flow test ticket', description: 'Created by authenticated customer', category: 'general', priority: 'low' },
  });
  log('12 Ticket creation uses authenticated user', res.ok && res.json?.customer_email === customerEmail, res.json?.error?.message);
  const newTicketId = res.json?.id;

  res = await api('POST', `/api/tickets/${newTicketId}/actions/start`, {
    cookie: customerSession,
    body: { actor_role: 'agent', actor_id: 'spoof', actor_name: 'Hacker' },
  });
  log('9  Customer cannot spoof actor_role=agent', res.status === 403, `status=${res.status}`);

  res = await api('POST', `/api/tickets/${newTicketId}/actions/start`, { cookie: agentSession });
  log('10 Agent can start working', res.ok && res.json?.status === 'in_progress', res.json?.error?.message);

  if (newTicketId) {
    const before = await api('GET', `/api/tickets/${newTicketId}`, { cookie: agentSession });
    const statusBefore = before.json?.status;
    res = await api('POST', `/api/tickets/${newTicketId}/analyze`, { cookie: agentSession });
    const statusAfter = res.json?.ticket?.status;
    log('13 AI analysis still works', Boolean(res.json?.success || res.json?.analysis || res.json?.ticket), res.json?.error?.message || res.json?.message);
    log('13b Analyze does not auto-change status', !res.json?.ticket || statusAfter === statusBefore, `${statusBefore} -> ${statusAfter}`);
  }

  res = await api('POST', '/api/auth/google', { body: { idToken: 'fake' } });
  const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_ID !== 'your-google-oauth-client-id');
  if (!googleConfigured) {
    log('Google live test skipped (GOOGLE_CLIENT_ID not configured)', res.status === 503 || res.status === 401);
  } else {
    log('Google rejects invalid ID token', res.status === 401);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
