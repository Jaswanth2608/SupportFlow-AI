/**
 * Notifications, feedback, analytics, and workflow regression tests.
 * Requires a running server with MongoDB: node test-notifications-feedback.mjs
 */
import 'dotenv/config';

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

function notesOfType(list, type, ticketId) {
  return (list || []).filter((n) => n.type === type && (!ticketId || n.ticket_id === ticketId));
}

async function main() {
  const stamp = Date.now();
  const password = 'password123';

  const health = await api('GET', '/api/health');
  if (!health.ok) {
    console.error(`Server is not reachable at ${BASE}. Start it first.`);
    process.exit(1);
  }

  const customer = await api('POST', '/api/auth/signup', {
    body: { email: `cust-nf-${stamp}@example.com`, password, name: 'Nora Customer', role: 'customer' },
  });
  const customerCookie = customer.cookie;
  log('Setup customer', customer.ok);

  const otherCustomer = await api('POST', '/api/auth/signup', {
    body: { email: `cust-nf2-${stamp}@example.com`, password, name: 'Other Customer', role: 'customer' },
  });
  const otherCookie = otherCustomer.cookie;
  log('Setup other customer', otherCustomer.ok);

  const agentA = await api('POST', '/api/auth/signup', {
    body: { email: `agent-nf-a-${stamp}@example.com`, password, name: 'Avery Agent', role: 'agent' },
  });
  const agentACookie = agentA.cookie;
  const agentAId = agentA.json?.user?.id;
  log('Setup agent A', agentA.ok && Boolean(agentAId));

  const agentB = await api('POST', '/api/auth/signup', {
    body: { email: `agent-nf-b-${stamp}@example.com`, password, name: 'Blair Agent', role: 'agent' },
  });
  const agentBCookie = agentB.cookie;
  log('Setup agent B', agentB.ok);

  const created = await api('POST', '/api/tickets', {
    cookie: customerCookie,
    body: { subject: 'Notification flow ticket', description: 'Cannot access billing portal', category: 'billing', priority: 'high' },
  });
  const ticketId = created.json?.id;
  log('Customer creates ticket as open/unassigned', created.ok && created.json?.status === 'open' && created.json?.assigned_agent == null);

  const agentNotes = await api('GET', '/api/notifications', { cookie: agentACookie });
  const createdForAgent = notesOfType(agentNotes.json?.notifications, 'ticket_created', ticketId);
  log('New ticket creates agent notifications', createdForAgent.length === 1, `count=${createdForAgent.length}`);

  const customerNotesAfterCreate = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('Customer is not notified as an agent', notesOfType(customerNotesAfterCreate.json?.notifications, 'ticket_created', ticketId).length === 0);

  const countBeforeView = (await api('GET', '/api/notifications', { cookie: customerCookie })).json?.notifications?.length || 0;
  await api('GET', `/api/tickets/${ticketId}`, { cookie: customerCookie });
  await api('GET', `/api/tickets/${ticketId}/analysis`, { cookie: customerCookie });
  await api('GET', '/api/tickets', { cookie: customerCookie });
  const countAfterView = (await api('GET', '/api/notifications', { cookie: customerCookie })).json?.notifications?.length || 0;
  log('Refreshing or viewing does not create notifications', countAfterView === countBeforeView, `${countBeforeView}->${countAfterView}`);

  const earlyFeedback = await api('POST', `/api/tickets/${ticketId}/feedback`, {
    cookie: customerCookie,
    body: { rating: 5, comment: 'too soon' },
  });
  log('Feedback blocked until resolved', earlyFeedback.status === 400 && String(earlyFeedback.json?.error?.message || '').includes('resolved'));

  const claim = await api('POST', `/api/tickets/${ticketId}/actions/start`, { cookie: agentACookie });
  log('Registered agent claims ticket', claim.ok && claim.json?.assigned_agent === agentAId && claim.json?.status === 'in_progress');

  const takeover = await api('POST', `/api/tickets/${ticketId}/actions/start`, { cookie: agentBCookie });
  log('Other agents cannot take over', takeover.status === 403);

  const customerAfterClaim = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('Agent starting work creates customer notification', notesOfType(customerAfterClaim.json?.notifications, 'agent_started', ticketId).length === 1);

  const spoofList = await api('GET', `/api/notifications?recipient_id=${agentAId}`, { cookie: customerCookie });
  const spoofIds = (spoofList.json?.notifications || []).map((n) => n.recipient_id);
  log('User only retrieves their own notifications', spoofList.ok && spoofIds.length > 0 && spoofIds.every((id) => id === customer.json.user.id));

  const claimAgain = await api('POST', `/api/tickets/${ticketId}/actions/start`, { cookie: agentACookie });
  const afterSecondStart = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('Repeat start does not duplicate agent_started', notesOfType(afterSecondStart.json?.notifications, 'agent_started', ticketId).length === 1, claimAgain.status);

  const beforeAnalyzeStatus = claim.json?.status;
  const analyze = await api('POST', `/api/tickets/${ticketId}/analyze`, { cookie: agentACookie });
  const afterAnalyze = await api('GET', `/api/tickets/${ticketId}`, { cookie: agentACookie });
  log('Assigned agent is allowed to analyze with AI', analyze.status !== 403, `status=${analyze.status}`);
  log('AI analysis does not automatically change ticket status', afterAnalyze.json?.status === beforeAnalyzeStatus, afterAnalyze.json?.status);

  const notesAfterAnalyze = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('AI analysis does not create notifications', (notesAfterAnalyze.json?.notifications || []).length === (afterSecondStart.json?.notifications || []).length);

  const info = await api('POST', `/api/tickets/${ticketId}/actions/request-info`, {
    cookie: agentACookie,
    body: { content: 'Please share the last 4 digits of the card.' },
  });
  log('Assigned agent can request information', info.ok);
  const afterInfo = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('Request information creates customer notification', notesOfType(afterInfo.json?.notifications, 'info_requested', ticketId).length === 1);

  const resolve = await api('POST', `/api/tickets/${ticketId}/actions/resolve`, {
    cookie: agentACookie,
    body: { resolution_note: 'Reset billing access and confirmed login works.' },
  });
  log('Assigned agent can resolve', resolve.ok && resolve.json?.status === 'resolved');
  const afterResolve = await api('GET', '/api/notifications', { cookie: customerCookie });
  const resolvedNotes = notesOfType(afterResolve.json?.notifications, 'ticket_resolved', ticketId);
  log('Resolving creates customer notification', resolvedNotes.length === 1);

  const newestFirst = afterResolve.json?.notifications || [];
  log('Notifications are newest first', newestFirst.length < 2 || new Date(newestFirst[0].created_at) >= new Date(newestFirst[1].created_at));

  const otherFeedback = await api('POST', `/api/tickets/${ticketId}/feedback`, {
    cookie: otherCookie,
    body: { rating: 1, comment: 'not mine' },
  });
  log('Another customer cannot submit feedback', otherFeedback.status === 403);

  const badRating = await api('POST', `/api/tickets/${ticketId}/feedback`, {
    cookie: customerCookie,
    body: { rating: 9 },
  });
  log('Rating validation works', badRating.status === 400);

  const feedback = await api('POST', `/api/tickets/${ticketId}/feedback`, {
    cookie: customerCookie,
    body: { rating: 5, comment: 'Great support' },
  });
  log('Ticket owner can submit feedback after resolve', feedback.status === 201 && feedback.json?.rating === 5);

  const dupFeedback = await api('POST', `/api/tickets/${ticketId}/feedback`, {
    cookie: customerCookie,
    body: { rating: 4 },
  });
  log('Only one feedback submission per ticket', dupFeedback.status === 400);

  const analytics = await api('GET', '/api/analytics', { cookie: agentACookie });
  log('Submitted feedback appears in analytics', analytics.ok && analytics.json?.satisfaction?.totalResponses >= 1 && analytics.json?.satisfaction?.averageRating != null);

  const agentNoteId = createdForAgent[0]?.id;
  const markOther = await api('PATCH', `/api/notifications/${agentNoteId}/read`, { cookie: customerCookie });
  log('User cannot mark another user notification as read', markOther.status === 403);

  const customerResolvedNote = resolvedNotes[0];
  const markOwn = await api('PATCH', `/api/notifications/${customerResolvedNote.id}/read`, { cookie: customerCookie });
  log('Mark one notification as read', markOwn.ok && markOwn.json?.read === true);

  const markAll = await api('PATCH', '/api/notifications/read-all', { cookie: customerCookie });
  const afterAll = await api('GET', '/api/notifications', { cookie: customerCookie });
  log('Mark all as read', markAll.ok && afterAll.json?.unreadCount === 0, `unread=${afterAll.json?.unreadCount}`);

  const unauth = await api('GET', '/api/notifications');
  log('Notifications require authentication', unauth.status === 401);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
