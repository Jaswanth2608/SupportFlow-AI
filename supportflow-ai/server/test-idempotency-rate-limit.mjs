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

async function api(method, path, { body, cookie, headers = {} } = {}) {
  const reqHeaders = { 'Content-Type': 'application/json', ...headers };
  if (cookie) reqHeaders.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: reqHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  return { status: res.status, ok: res.ok, json, cookie: cookieHeader(setCookie) || cookie, headers: res.headers };
}

async function main() {
  const stamp = Date.now();
  const customerEmail = `cust-${stamp}@example.com`;
  const password = 'password123';

  // Start server
  console.log('Starting server...');
  const serverProcess = await import('child_process').then(cp => cp.spawn('node', ['src/server.js'], { stdio: 'inherit', detached: false }));
  await new Promise(r => setTimeout(r, 3000));

  try {
    // Health check
    const health = await api('GET', '/api/health');
    log('Server health', health.ok);

    // Signup customer
    let res = await api('POST', '/api/auth/signup', {
      body: { email: customerEmail, password, name: 'Test Customer', role: 'customer' },
    });
    log('Customer signup', res.ok);
    const customerCookie = res.cookie;

    // Test 1: Rate limiting on login (5 per minute)
    console.log('\n--- Testing Rate Limiting on Login ---');
    for (let i = 0; i < 5; i++) {
      res = await api('POST', '/api/auth/login', { body: { email: customerEmail, password: 'wrong' } });
      log(`Login attempt ${i + 1} (wrong pass)`, res.status === 401);
    }
    res = await api('POST', '/api/auth/login', { body: { email: customerEmail, password: 'wrong' } });
    log('6th login attempt should be 429', res.status === 429, `status=${res.status}`);

    // Test 2: Rate limiting on signup (3 per minute)
    console.log('\n--- Testing Rate Limiting on Signup ---');
    for (let i = 0; i < 3; i++) {
      res = await api('POST', '/api/auth/signup', {
        body: { email: `signup${i}@example.com`, password, name: 'Test', role: 'customer' },
      });
      log(`Signup ${i + 1}`, res.ok || res.status === 409); // 409 if duplicate
    }
    res = await api('POST', '/api/auth/signup', { body: { email: 'signup-new@example.com', password, name: 'Test', role: 'customer' } });
    log('4th signup should be 429', res.status === 429, `status=${res.status}`);

    // Test 3: Idempotency key - first request creates ticket
    console.log('\n--- Testing Idempotency Key ---');
    const idempotencyKey = 'idem-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    const ticketPayload = { subject: 'Idempotency test', description: 'Testing idempotency', category: 'general', priority: 'low' };

    res = await api('POST', '/api/tickets', {
      cookie: customerCookie,
      body: ticketPayload,
      headers: { 'x-idempotency-key': idempotencyKey },
    });
    log('First ticket creation with idempotency key', res.ok, res.json?.id);
    const firstTicketId = res.json?.id;

    // Test 4: Same key, same payload - should return existing ticket
    res = await api('POST', '/api/tickets', {
      cookie: customerCookie,
      body: ticketPayload,
      headers: { 'x-idempotency-key': idempotencyKey },
    });
    log('Duplicate request with same key & payload', res.ok && res.json?.idempotent === true, `idempotent=${res.json?.idempotent}, id=${res.json?.id}`);

    // Test 5: Same key, different payload - should reject (409)
    res = await api('POST', '/api/tickets', {
      cookie: customerCookie,
      body: { ...ticketPayload, subject: 'Different subject' },
      headers: { 'x-idempotency-key': idempotencyKey },
    });
    log('Same key with different payload -> 409', res.status === 409, `status=${res.status}, message=${res.json?.error?.message}`);

    // Test 6: Without idempotency key - should create new ticket
    res = await api('POST', '/api/tickets', {
      cookie: customerCookie,
      body: ticketPayload,
    });
    log('No idempotency key creates new ticket', res.ok, res.json?.id);
    const secondTicketId = res.json?.id;

    // Test 7: Rate limiting on AI analyze (3 per minute per user)
    console.log('\n--- Testing AI Analyze Rate Limiting ---');
    // Need agent token for this
    const agentEmail = `agent-${stamp}@example.com`;
    res = await api('POST', '/api/auth/signup', { body: { email: agentEmail, password, name: 'Test Agent', role: 'agent' } });
    log('Agent signup', res.ok);
    res = await api('POST', '/api/auth/login', { body: { email: agentEmail, password } });
    log('Agent login', res.ok);
    const agentCookie = res.cookie;

    // Create a ticket as agent to analyze
    res = await api('POST', '/api/tickets', { cookie: agentCookie, body: { subject: 'Agent ticket for analyze', description: 'Test', category: 'general', priority: 'low' } });
    const agentTicketId = res.json?.id;

    // Analyze up to 3 times (should work)
    for (let i = 0; i < 3; i++) {
      res = await api('POST', `/api/tickets/${agentTicketId}/analyze`, { cookie: agentCookie });
      log(`AI Analyze ${i + 1}`, res.ok, `status=${res.status}`);
    }
    // 4th should be 429
    res = await api('POST', `/api/tickets/${agentTicketId}/analyze`, { cookie: agentCookie });
    log('4th AI Analyze should be 429', res.status === 429, `status=${res.status}`);

    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
  } finally {
    serverProcess.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});