/**
 * Agent resolution workflow tests.
 * Run against a live server: node test-workflow.mjs
 */
import 'dotenv/config';
import mongoose from 'mongoose';

const PORT = process.env.PORT || 5000;
const BASE = `http://localhost:${PORT}`;

const customer = { actor_id: 'cust-1', actor_name: 'Casey Customer', actor_role: 'customer' };
const agent = { actor_id: 'agent-1', actor_name: 'Avery Agent', actor_role: 'agent', actor_email: 'avery@supportflow.test' };

let passed = 0;
let failed = 0;

function log(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (ok) passed += 1;
  else failed += 1;
}

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  return { status: res.status, ok: res.ok, json };
}

async function createTicket(overrides = {}) {
  const res = await api('POST', '/api/tickets', {
    subject: 'Workflow test ticket',
    description: 'I was charged twice and cannot reset my password after the payment failed.',
    category: 'billing',
    priority: 'medium',
    customer_id: customer.actor_id,
    customer_name: customer.actor_name,
    customer_email: 'casey@example.com',
    ...overrides,
  });
  if (!res.ok) throw new Error(`create ticket failed: ${res.status} ${res.json?.error?.message}`);
  return res.json;
}

async function main() {
  const health = await api('GET', '/api/health');
  if (!health.ok) {
    console.error(`Server is not reachable at ${BASE}. Start it first.`);
    process.exit(1);
  }
  log('P  Server starts / health', true, BASE);

  const ticket = await createTicket();
  const id = ticket.id;
  const escalateTicketDoc = await createTicket({ subject: 'Escalation workflow ticket' });
  const escalateId = escalateTicketDoc.id;

  // A. Customer sends message
  let res = await api('POST', `/api/tickets/${id}/messages`, { ...customer, content: 'Any update on my duplicate charge?' });
  log('A  Customer sends message', res.ok && res.json.messages?.some((m) => m.message.includes('duplicate charge')), res.json?.error?.message);

  // B. Agent sends reply
  res = await api('POST', `/api/tickets/${id}/messages`, { ...agent, content: 'Thanks — I am looking into this now.' });
  log('B  Agent sends reply', res.ok && res.json.messages?.some((m) => m.sender_type === 'agent'), res.json?.error?.message);

  // C/D. Start working → in_progress
  res = await api('POST', `/api/tickets/${id}/actions/start`, agent);
  log('C  Agent starts working', res.ok, res.json?.error?.message);
  log('D  Status becomes in_progress', res.json?.status === 'in_progress', res.json?.status);

  // E/F. Request information → waiting_for_customer
  res = await api('POST', `/api/tickets/${id}/actions/request-info`, { ...agent, content: 'Can you share the last 4 digits of the charge?' });
  log('E  Agent requests information', res.ok, res.json?.error?.message);
  log('F  Status becomes waiting_for_customer', res.json?.status === 'waiting_for_customer', res.json?.status);

  const statusBeforeAnalyze = res.json.status;

  // G. Analyze without status mutation
  res = await api('POST', `/api/tickets/${id}/analyze`);
  const analyzedStatus = res.json?.ticket?.status;
  const analysisOk = res.ok && res.json?.success !== false && Boolean(res.json?.analysis);
  log('G  AI analysis does not change status', analysisOk && analyzedStatus === statusBeforeAnalyze, `before=${statusBeforeAnalyze} after=${analyzedStatus} success=${res.json?.success}`);

  // N. Provider still functions (ollama or configured provider)
  const providerHint = res.json?.analysis?.ollama || process.env.AI_PROVIDER || 'configured';
  log('N  AI analysis still works', analysisOk, typeof providerHint === 'object' ? `ollama model=${providerHint.model}` : String(process.env.AI_PROVIDER || 'rules/gemini'));

  // H. Apply REQUEST_INFO
  res = await api('POST', `/api/tickets/${id}/actions/apply-recommendation`, {
    ...agent,
    recommendation: 'REQUEST_INFO',
    sendSuggestedReply: true,
  });
  log('H  Agent applies REQUEST_INFO', res.ok && res.json.status === 'waiting_for_customer', res.json?.error?.message || res.json?.status);

  // I. Resolve
  res = await api('POST', `/api/tickets/${id}/actions/resolve`, { ...agent, resolution_note: 'Refund approved after verifying the duplicate charge.' });
  log('I  Agent resolves ticket', res.ok && res.json.status === 'resolved' && res.json.resolution_note, res.json?.error?.message);

  // J. Close resolved ticket
  res = await api('POST', `/api/tickets/${id}/actions/close`, agent);
  log('J  Agent closes resolved ticket', res.ok && res.json.status === 'closed', res.json?.error?.message);

  // K. Escalate another ticket
  res = await api('POST', `/api/tickets/${escalateId}/actions/escalate`, {
    ...agent,
    team: 'Billing Support',
    reason: 'Needs billing specialist review',
    level: 'L2',
  });
  log('K  Agent escalates ticket', res.ok && res.json.status === 'escalated' && res.json.escalation?.team === 'Billing Support', res.json?.error?.message);

  // L. Customer cannot call agent-only endpoints
  const denied = [];
  for (const [label, method, path, body] of [
    ['status', 'PATCH', `/api/tickets/${escalateId}/status`, { ...customer, status: 'resolved' }],
    ['start', 'POST', `/api/tickets/${escalateId}/actions/start`, customer],
    ['resolve', 'POST', `/api/tickets/${escalateId}/actions/resolve`, { ...customer, resolution_note: 'nope' }],
    ['close', 'POST', `/api/tickets/${escalateId}/actions/close`, customer],
    ['escalate', 'POST', `/api/tickets/${escalateId}/actions/escalate`, { ...customer, team: 'Billing Support', reason: 'nope' }],
    ['apply', 'POST', `/api/tickets/${escalateId}/actions/apply-recommendation`, { ...customer, recommendation: 'RESOLVE' }],
  ]) {
    const r = await api(method, path, body);
    denied.push(r.status === 403);
  }
  log('L  Customer cannot call agent-only workflow endpoints', denied.every(Boolean), `403s=${denied.filter(Boolean).length}/${denied.length}`);

  // M. Old ticket without activity still loads
  await mongoose.connect(process.env.MONGODB_URI);
  const inserted = await mongoose.connection.collection('tickets').insertOne({
    subject: 'Legacy ticket without activity',
    description: 'Created before workflow fields existed',
    category: 'general',
    priority: 'low',
    status: 'open',
    customer_id: 'legacy-user',
    customer_name: 'Legacy',
    customer_email: 'legacy@example.com',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const legacyId = inserted.insertedId.toString();
  res = await api('GET', `/api/tickets/${legacyId}`);
  log('M  Existing old ticket without activity still loads', res.ok && res.json.id === legacyId && Array.isArray(res.json.activity), res.json?.error?.message);
  await mongoose.connection.collection('tickets').deleteOne({ _id: inserted.insertedId });
  await mongoose.disconnect();

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
