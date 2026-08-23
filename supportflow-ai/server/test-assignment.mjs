/**
 * Assignment ownership + AI analyze permission tests.
 * Requires a running server with MongoDB: node test-assignment.mjs
 */
import 'dotenv/config';
import mongoose from 'mongoose';

const PORT = process.env.PORT || 3001;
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
  const password = 'password123';

  const health = await api('GET', '/api/health');
  if (!health.ok) {
    console.error(`Server is not reachable at ${BASE}. Start it first.`);
    process.exit(1);
  }

  const customerSignup = await api('POST', '/api/auth/signup', {
    body: { email: `cust-asg-${stamp}@example.com`, password, name: 'Casey Customer', role: 'customer' },
  });
  const customerCookie = customerSignup.cookie;
  log('Setup customer', customerSignup.ok, customerSignup.json?.error?.message);

  const agentASignup = await api('POST', '/api/auth/signup', {
    body: { email: `agent-a-${stamp}@example.com`, password, name: 'Avery Agent', role: 'agent' },
  });
  const agentACookie = agentASignup.cookie;
  const agentAId = agentASignup.json?.user?.id;
  log('Setup agent A', agentASignup.ok && Boolean(agentAId));

  const agentBSignup = await api('POST', '/api/auth/signup', {
    body: { email: `agent-b-${stamp}@example.com`, password, name: 'Blair Agent', role: 'agent' },
  });
  const agentBCookie = agentBSignup.cookie;
  log('Setup agent B', agentBSignup.ok);

  const created = await api('POST', '/api/tickets', {
    cookie: customerCookie,
    body: { subject: 'Assignment test ticket', description: 'Duplicate charge on my card', category: 'billing', priority: 'high' },
  });
  const ticketId = created.json?.id;
  log('Ticket created unassigned/open', created.ok && created.json?.status === 'open' && created.json?.assigned_agent == null, created.json?.error?.message);

  const customerAnalyze = await api('POST', `/api/tickets/${ticketId}/analyze`, {
    cookie: customerCookie,
    body: { actor_role: 'agent', actor_id: agentAId, actor_name: 'Spoof' },
  });
  log('1  Customer cannot run AI analysis', customerAnalyze.status === 403, `status=${customerAnalyze.status}`);

  const claim = await api('POST', `/api/tickets/${ticketId}/actions/start`, { cookie: agentACookie });
  log('2  Unassigned ticket claimed by registered agent', claim.ok, claim.json?.error?.message);
  log('3  Claim assigns authenticated agent', claim.json?.assigned_agent === agentAId, `assigned=${claim.json?.assigned_agent}`);
  log('4  Claim changes status to in_progress', claim.json?.status === 'in_progress', claim.json?.status);
  log('4b work_started activity', claim.json?.activity?.some((a) => a.type === 'work_started'));

  const analyzeA = await api('POST', `/api/tickets/${ticketId}/analyze`, { cookie: agentACookie });
  const analysisPresent = Boolean(analyzeA.json?.analysis || analyzeA.json?.ticket?.ai_analysis || analyzeA.json?.success === false);
  log('5  Assigned agent can run AI analysis', analyzeA.status === 200 && analysisPresent, analyzeA.json?.error?.message || analyzeA.json?.message);

  const existingAnalysis = await api('GET', `/api/tickets/${ticketId}`, { cookie: agentACookie });
  log('10 Existing AI analysis remains available', existingAnalysis.ok && (existingAnalysis.json?.ai_analysis != null || analyzeA.json?.success === false));

  const actions = [
    ['status', 'PATCH', `/api/tickets/${ticketId}/status`, { status: 'resolved' }],
    ['resolve', 'POST', `/api/tickets/${ticketId}/actions/resolve`, { resolution_note: 'nope' }],
    ['close', 'POST', `/api/tickets/${ticketId}/actions/close`, {}],
    ['escalate', 'POST', `/api/tickets/${ticketId}/actions/escalate`, { team: 'Billing Support', reason: 'nope' }],
    ['request-info', 'POST', `/api/tickets/${ticketId}/actions/request-info`, { content: 'nope' }],
    ['apply', 'POST', `/api/tickets/${ticketId}/actions/apply-recommendation`, { recommendation: 'RESOLVE' }],
    ['analyze', 'POST', `/api/tickets/${ticketId}/analyze`, {}],
  ];
  const denied = [];
  for (const [label, method, path, body] of actions) {
    const r = await api(method, path, { cookie: agentBCookie, body });
    const ok403 = r.status === 403 && String(r.json?.error?.message || '').includes('assigned to another agent');
    denied.push(ok403);
    if (!ok403) log(`6 ${label} blocked`, false, `status=${r.status} msg=${r.json?.error?.message}`);
  }
  log('6  Other agent cannot take workflow/AI actions', denied.every(Boolean), `${denied.filter(Boolean).length}/${denied.length}`);

  const spoof = await api('POST', `/api/tickets/${ticketId}/actions/start`, {
    cookie: customerCookie,
    body: { actor_role: 'agent', actor_id: agentAId, actor_name: 'Hacker' },
  });
  log('7  Customer cannot spoof agent ownership via body', spoof.status === 403, `status=${spoof.status}`);

  const raceCreated = await api('POST', '/api/tickets', {
    cookie: customerCookie,
    body: { subject: 'Race claim ticket', description: 'Two agents try to start', category: 'general', priority: 'low' },
  });
  const raceId = raceCreated.json?.id;
  const [r1, r2] = await Promise.all([
    api('POST', `/api/tickets/${raceId}/actions/start`, { cookie: agentACookie }),
    api('POST', `/api/tickets/${raceId}/actions/start`, { cookie: agentBCookie }),
  ]);
  const successes = [r1, r2].filter((r) => r.ok);
  const forbidden = [r1, r2].filter((r) => r.status === 403);
  log('8  Two agents cannot both claim the same ticket', successes.length === 1 && forbidden.length === 1, `ok=${successes.length} 403=${forbidden.length}`);

  await mongoose.connect(process.env.MONGODB_URI);
  const inserted = await mongoose.connection.collection('tickets').insertOne({
    subject: 'Legacy unassigned ticket',
    description: 'Old ticket with free-form assignment',
    category: 'general',
    priority: 'low',
    status: 'open',
    customer_id: 'legacy-user',
    customer_name: 'Legacy',
    customer_email: 'legacy@example.com',
    assigned_agent: 'Avery Agent',
    assigned_agent_name: 'Avery Agent',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const legacyId = inserted.insertedId.toString();
  const legacyGet = await api('GET', `/api/tickets/${legacyId}`, { cookie: agentACookie });
  log('9  Existing unassigned/legacy tickets still load', legacyGet.ok && legacyGet.json?.id === legacyId && legacyGet.json?.assigned_agent == null, legacyGet.json?.error?.message);

  const legacyClaim = await api('POST', `/api/tickets/${legacyId}/actions/start`, { cookie: agentACookie });
  log('9b Legacy free-form assignment is claimable', legacyClaim.ok && legacyClaim.json?.assigned_agent === agentAId, legacyClaim.json?.error?.message);

  await mongoose.connection.collection('tickets').deleteOne({ _id: inserted.insertedId });
  await mongoose.disconnect();

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
