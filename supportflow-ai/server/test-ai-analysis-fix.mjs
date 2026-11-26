/**
 * AI analysis verification suite.
 *
 * Usage: node test-ai-analysis-fix.mjs
 *
 * Covers:
 *  - Groq model resolution + fallback when GROQ_MODEL was retired
 *  - Provider error classification (404 model, 401 key, 429 quota, timeout)
 *  - Retry/backoff and bounded retry attempts (local fake Groq endpoint)
 *  - Truncated / empty provider responses
 *  - Live end-to-end analysis (billing + technical), persistence, status safety
 *  - Duplicate analyze requests
 *  - Provider failure -> real HTTP status, previous analysis preserved
 *
 * Never prints API keys. Uses MONGODB_URI from server/.env and deletes its own data.
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import mongoose from 'mongoose';

import { authRoutes } from './src/routes/auth.js';
import { ticketRoutes } from './src/routes/tickets.js';
import { errorHandler, notFound } from './src/middleware/errorHandler.js';
import { authMiddleware } from './src/middleware/auth.js';
import Ticket from './src/models/Ticket.js';
import User from './src/models/User.js';
import {
  resolveGroqModel,
  classifyGroqError,
  callGroqChat,
} from './src/services/ai/groqAgent.js';
import { createProviderError, httpStatusForProviderError } from './src/services/ai/providerError.js';

const results = [];
let failures = 0;

function check(name, ok, detail = '') {
  const status = ok ? 'PASS' : 'FAIL';
  if (!ok) failures += 1;
  results.push({ name, ok, detail });
  console.log(`${status}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function info(name, detail) {
  console.log(`INFO  ${name}${detail ? ` — ${detail}` : ''}`);
}

// ── Fake Groq endpoint (retry / timeout / truncation tests) ──────

function startFakeGroq(handler) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => handler(req, res, body));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function groqJsonResponse(res, status, payload, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
  res.end(JSON.stringify(payload));
}

function completionBody(content, finishReason = 'stop') {
  return {
    id: 'chatcmpl-test',
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: 'test-model',
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: finishReason }],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  };
}

async function withEnv(overrides, fn) {
  const saved = {};
  for (const [key, value] of Object.entries(overrides)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

// ── HTTP helpers for the in-process API ─────────────────────────

function makeClient(baseUrl) {
  return async function api(method, path, { body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, json };
  };
}

async function main() {
  console.log('=== SupportFlow AI — AI analysis verification ===\n');

  // ── 1. Model resolution ────────────────────────────────────────
  console.log('--- Model resolution ---');
  const available = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

  const configuredOk = await resolveGroqModel({ model: 'qwen/qwen3.8-27b', availableModels: available });
  check(
    'Configured model is respected when available',
    configuredOk.model === 'qwen/qwen3.8-27b' && configuredOk.fallback === false,
    configuredOk.model
  );

  const retired = await resolveGroqModel({ model: 'qwen/qwen3.6-27b', availableModels: available });
  check(
    'Retired GROQ_MODEL falls back to an available model',
    retired.model === 'openai/gpt-oss-120b' && retired.fallback === true,
    `${retired.configured} -> ${retired.model}`
  );

  const emptyModel = await resolveGroqModel({ model: '', availableModels: available });
  check('Empty GROQ_MODEL resolves a default model', emptyModel.model === 'openai/gpt-oss-120b', emptyModel.model);

  const envFallback = await withEnv({ GROQ_MODEL_FALLBACKS: 'qwen/qwen3.8-27b' }, () => resolveGroqModel({
    model: 'retired-model',
    availableModels: available,
  }));
  check('GROQ_MODEL_FALLBACKS overrides the preference order', envFallback.model === 'qwen/qwen3.8-27b', envFallback.model);

  // ── 2. Error classification ───────────────────────────────────
  console.log('\n--- Provider error classification ---');

  const modelErr = new Error('404 {"error":{"message":"The model `qwen/qwen3.6-27b` does not exist or you do not have access to it.","type":"invalid_request_error","code":"model_not_found"}}');
  const modelClass = classifyGroqError(modelErr);
  check(
    '404 model_not_found -> ai_model_unavailable / 502 / no retry',
    modelClass.code === 'ai_model_unavailable' && modelClass.status === 404
      && modelClass.httpStatus === 502 && modelClass.retryable === false,
    `${modelClass.code} http=${modelClass.httpStatus}`
  );

  const keyErr = Object.assign(new Error('401 {"error":{"message":"Invalid API Key","type":"invalid_request_error","code":"invalid_api_key"}}'), { status: 401 });
  const keyClass = classifyGroqError(keyErr);
  check(
    '401 invalid key -> ai_provider_auth_failed / 502 / no retry',
    keyClass.code === 'ai_provider_auth_failed' && keyClass.httpStatus === 502 && keyClass.retryable === false,
    `${keyClass.code} http=${keyClass.httpStatus}`
  );

  const rateErr = new Error('429 {"error":{"message":"Rate limit reached for model on tokens per minute","type":"tokens","code":"rate_limit_exceeded"}}');
  const rateClass = classifyGroqError(rateErr);
  check(
    '429 rate limit -> ai_rate_limited / 503 / retryable',
    rateClass.code === 'ai_rate_limited' && rateClass.httpStatus === 503 && rateClass.retryable === true,
    `${rateClass.code} http=${rateClass.httpStatus}`
  );

  const timeoutErr = Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });
  const timeoutClass = classifyGroqError(timeoutErr);
  check(
    'Timeout -> ai_provider_timeout / 504 / retryable',
    timeoutClass.code === 'ai_provider_timeout' && timeoutClass.httpStatus === 504 && timeoutClass.timeout === true,
    `${timeoutClass.code} http=${timeoutClass.httpStatus}`
  );

  const networkErr = Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNRESET' } });
  const networkClass = classifyGroqError(networkErr);
  check(
    'Connection reset -> ai_provider_unreachable / 503',
    networkClass.code === 'ai_provider_unreachable' && networkClass.httpStatus === 503,
    networkClass.code
  );

  check(
    'httpStatusForProviderError honors explicit provider codes',
    httpStatusForProviderError(createProviderError({ message: 'x', httpStatus: 504 })) === 504,
    '504'
  );

  // ── 3. Retry, backoff, truncation, timeout (fake endpoint) ─────
  console.log('\n--- Retry / truncation / timeout ---');

  let attemptsSeen = 0;
  const retryFake = await startFakeGroq((req, res) => {
    attemptsSeen += 1;
    if (attemptsSeen === 1) {
      return groqJsonResponse(res, 429, { error: { message: 'Rate limit reached', type: 'tokens', code: 'rate_limit_exceeded' } }, { 'retry-after': '0' });
    }
    if (attemptsSeen === 2) {
      return groqJsonResponse(res, 503, { error: { message: 'Service Unavailable', code: 'service_unavailable' } });
    }
    return groqJsonResponse(res, 200, completionBody('{"summary":"ok","category":"billing","priority":"medium","confidence":0.8,"sentiment":{"label":"neutral","score":0},"keywords":["charge"],"intent":"refund","decision":"REFUND","recommendedResolution":"Verify and refund.","suggestedResponse":"We are reviewing it.","escalationRequired":false,"reasoning":"Duplicate charge."}'));
  });

  try {
    const content = await withEnv(
      { GROQ_BASE_URL: `http://127.0.0.1:${retryFake.port}`, GROQ_MAX_RETRIES: '2' },
      () => callGroqChat({ apiKey: 'test-key', model: 'openai/gpt-oss-120b', userMessage: 'analyze' })
    );
    check(
      'Retries 429 + 503 then succeeds within the limit',
      attemptsSeen === 3 && typeof content === 'string' && content.includes('summary'),
      `attempts=${attemptsSeen}`
    );
  } catch (err) {
    check('Retries 429 + 503 then succeeds within the limit', false, err.message);
  }

  attemptsSeen = 0;
  const alwaysBusyFake = await startFakeGroq((req, res) => {
    attemptsSeen += 1;
    return groqJsonResponse(res, 429, { error: { message: 'Rate limit reached', code: 'rate_limit_exceeded' } }, { 'retry-after': '0' });
  });
  try {
    await withEnv(
      { GROQ_BASE_URL: `http://127.0.0.1:${alwaysBusyFake.port}` },
      () => callGroqChat({ apiKey: 'test-key', model: 'openai/gpt-oss-120b', userMessage: 'analyze', maxRetries: 1 })
    );
    check('Persistent 429 fails with ai_rate_limited after bounded retries', false, 'resolved unexpectedly');
  } catch (err) {
    check(
      'Persistent 429 fails with ai_rate_limited after bounded retries',
      err.code === 'ai_rate_limited' && err.httpStatus === 503 && attemptsSeen === 2,
      `attempts=${attemptsSeen} http=${err.httpStatus}`
    );
  }

  const truncatedFake = await startFakeGroq((req, res) => groqJsonResponse(
    res,
    200,
    completionBody('{"summary":"truncated', 'length')
  ));
  try {
    await withEnv(
      { GROQ_BASE_URL: `http://127.0.0.1:${truncatedFake.port}` },
      () => callGroqChat({ apiKey: 'test-key', model: 'openai/gpt-oss-120b', userMessage: 'analyze', maxRetries: 0 })
    );
    check('Truncated provider output -> ai_response_truncated', false, 'resolved unexpectedly');
  } catch (err) {
    check('Truncated provider output -> ai_response_truncated', err.code === 'ai_response_truncated', err.code);
  }

  const hangFake = await startFakeGroq(() => { /* never respond */ });
  try {
    await withEnv(
      { GROQ_BASE_URL: `http://127.0.0.1:${hangFake.port}` },
      () => callGroqChat({ apiKey: 'test-key', model: 'openai/gpt-oss-120b', userMessage: 'analyze', maxRetries: 0, timeoutMs: 700 })
    );
    check('Hanging provider -> 504 timeout', false, 'resolved unexpectedly');
  } catch (err) {
    check(
      'Hanging provider -> 504 timeout',
      err.httpStatus === 504 && err.timeout === true,
      `${err.code} http=${err.httpStatus}`
    );
  }

  for (const fake of [retryFake, alwaysBusyFake, truncatedFake, hangFake]) {
    fake.server.closeAllConnections?.();
    fake.server.close();
  }

  // ── 4. Live end-to-end ────────────────────────────────────────
  console.log('\n--- Live end-to-end analysis ---');
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    check('Live analysis', false, 'MONGODB_URI is not set — cannot run end-to-end tests');
    return finish();
  }
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (!groqKey || groqKey === 'your_groq_api_key') {
    check('Live analysis', false, 'GROQ_API_KEY is not configured — cannot run end-to-end tests');
    return finish();
  }

  await mongoose.connect(uri);

  const app = express();
  app.use(cors({ origin: '*', credentials: true }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(authMiddleware);
  app.use('/api/auth', authRoutes);
  app.use('/api/tickets', ticketRoutes);
  app.use(notFound);
  app.use(errorHandler);

  const httpServer = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
  const api = makeClient(baseUrl);

  const stamp = Date.now();
  const createdTicketIds = [];
  let agentUserId = null;

  try {
    const signup = await api('POST', '/api/auth/signup', {
      body: { email: `ai-fix-agent-${stamp}@example.com`, password: 'password123', name: 'AI Fix Agent', role: 'agent' },
    });
    if (!signup.ok) throw new Error(`agent signup failed: ${signup.status} ${signup.json?.error?.message}`);
    const token = signup.json.token;
    agentUserId = signup.json.user?.id || signup.json.user?._id || null;

    async function newTicket({ subject, description, category }) {
      const created = await api('POST', '/api/tickets', { token, body: { subject, description, category, priority: 'medium' } });
      if (!created.ok) throw new Error(`create ticket failed: ${created.status} ${created.json?.error?.message}`);
      createdTicketIds.push(created.json.id);
      const started = await api('POST', `/api/tickets/${created.json.id}/actions/start`, { token });
      if (!started.ok) throw new Error(`start working failed: ${started.status} ${started.json?.error?.message}`);
      return created.json.id;
    }

    // Reproduce the production configuration: a retired GROQ_MODEL.
    const billingId = await newTicket({
      subject: 'I was charged twice for my monthly subscription',
      description: 'Both charges posted the same day for the exact same amount. I need the duplicate charge refunded.',
      category: 'billing',
    });

    const billing = await withEnv({ GROQ_MODEL: 'qwen/qwen3.6-27b' }, () => api('POST', `/api/tickets/${billingId}/analyze`, { token }));
    const billingAnalysis = billing.json?.analysis;
    check('Billing ticket analyze returns HTTP 200 + success', billing.status === 200 && billing.json?.success === true, `status=${billing.status}`);
    check(
      'Retired GROQ_MODEL still produces an analysis (fallback works live)',
      Boolean(billingAnalysis?.implemented) && Boolean(billingAnalysis?.summary),
      billingAnalysis ? `category=${billingAnalysis.detectedCategory}` : billing.json?.message || 'no analysis'
    );
    check(
      'Billing ticket classified as billing',
      billingAnalysis?.detectedCategory === 'billing',
      String(billingAnalysis?.detectedCategory)
    );
    check(
      'Analysis includes priority + confidence',
      ['low', 'medium', 'high', 'urgent'].includes(billingAnalysis?.detectedPriority)
        && typeof billingAnalysis?.overallConfidence === 'number'
        && billingAnalysis.overallConfidence > 0
        && billingAnalysis.overallConfidence <= 1,
      `priority=${billingAnalysis?.detectedPriority} confidence=${billingAnalysis?.overallConfidence}`
    );
    check(
      'Analysis includes recommended resolution + suggested response',
      Boolean(billingAnalysis?.resolution) && Boolean(billingAnalysis?.suggestedResponse),
      `${billingAnalysis?.recommendedAction}`
    );
    check(
      'Analysis includes knowledge/history blocks for the panel',
      Boolean(billingAnalysis?.knowledge) && Boolean(billingAnalysis?.history),
      `knowledge=${billingAnalysis?.knowledge?.totalResults} history=${billingAnalysis?.history?.totalResults}`
    );

    const billingRow = await Ticket.findById(billingId).lean();
    check(
      'Analysis persisted to MongoDB (ai_analysis.implemented)',
      billingRow?.ai_analysis?.implemented === true && billingRow.ai_analysis.summary === billingAnalysis.summary,
      `implemented=${billingRow?.ai_analysis?.implemented}`
    );
    check(
      'Analysis did not mutate ticket lifecycle status',
      billingRow?.status === 'in_progress',
      `status=${billingRow?.status}`
    );
    check(
      'Analysis recorded activity + ai_actions',
      (billingRow?.activity || []).some((a) => a.type === 'ai_analysis_completed')
        && (billingRow?.ai_actions || []).length >= 1
        && Boolean(billingRow?.ai_summary),
      `activities=${billingRow?.activity?.length} actions=${billingRow?.ai_actions?.length}`
    );

    // Technical ticket + duplicate request guard.
    const technicalId = await newTicket({
      subject: 'API returns HTTP 500 on every export request',
      description: 'Exporting any report fails with a 500 error in production. The endpoint times out and nothing downloads.',
      category: 'technical',
    });

    const [first, second] = await Promise.all([
      api('POST', `/api/tickets/${technicalId}/analyze`, { token }),
      new Promise((resolve) => setTimeout(resolve, 250)).then(() => api('POST', `/api/tickets/${technicalId}/analyze`, { token })),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);
    check(
      'Duplicate analyze requests: one runs, the other is rejected with 409',
      statuses[0] === 200 && statuses[1] === 409,
      `statuses=${first.status},${second.status}`
    );
    const technicalAnalysis = [first, second].find((r) => r.status === 200)?.json?.analysis;
    check(
      'Technical ticket produces a valid analysis',
      Boolean(technicalAnalysis?.implemented)
        && ['technical', 'bug_report', 'general'].includes(technicalAnalysis?.detectedCategory)
        && ['low', 'medium', 'high', 'urgent'].includes(technicalAnalysis?.detectedPriority),
      `category=${technicalAnalysis?.detectedCategory} priority=${technicalAnalysis?.detectedPriority}`
    );

    // Provider failure: invalid key must return a real status and keep data.
    const before = await Ticket.findById(billingId).lean();
    const failed = await withEnv({ GROQ_API_KEY: 'gsk_invalid_key_for_verification' }, () => api('POST', `/api/tickets/${billingId}/analyze`, { token }));
    check(
      'Invalid API key returns a non-2xx status (not 200 + success:false)',
      failed.status >= 500 && failed.status < 600 && failed.json?.success === false,
      `status=${failed.status} code=${failed.json?.code}`
    );
    check(
      'Failure keeps the frontend-compatible error shape',
      typeof failed.json?.error?.message === 'string'
        && typeof failed.json?.message === 'string'
        && failed.json?.analysis !== undefined,
      `message="${failed.json?.error?.message || ''}"`
    );
    const after = await Ticket.findById(billingId).lean();
    check(
      'Failed analysis does not overwrite the stored analysis',
      after?.ai_analysis?.summary === before?.ai_analysis?.summary
        && after?.ai_analysis?.implemented === true
        && after?.status === before?.status,
      `summary unchanged=${after?.ai_analysis?.summary === before?.ai_analysis?.summary}`
    );

    const storedViaApi = await api('GET', `/api/tickets/${billingId}/analysis`, { token });
    check(
      'GET /analysis still returns the stored analysis',
      storedViaApi.status === 200 && storedViaApi.json?.ai_analysis?.implemented === true,
      `status=${storedViaApi.status}`
    );

    // Provider failure on a ticket that has no stored analysis yet.
    const noAnalysisId = await newTicket({
      subject: 'Password reset link expires immediately',
      description: 'The reset link in the email says it has expired the moment I open it. I need access to my account today.',
      category: 'account',
    });

    const firstFailure = await withEnv(
      { GROQ_API_KEY: 'gsk_invalid_key_for_verification' },
      () => api('POST', `/api/tickets/${noAnalysisId}/analyze`, { token })
    );
    check(
      'Failed first analysis returns a non-2xx status',
      firstFailure.status >= 500 && firstFailure.status < 600 && firstFailure.json?.success === false,
      `status=${firstFailure.status} code=${firstFailure.json?.code}`
    );
    check(
      'Failed first analysis returns null analysis, previousAnalysis=false and the public message',
      firstFailure.json?.analysis === null
        && firstFailure.json?.previousAnalysis === false
        && firstFailure.json?.error?.message === 'AI service is temporarily busy. Please try again in a moment.'
        && typeof firstFailure.json?.ticket === 'object',
      `analysis=${JSON.stringify(firstFailure.json?.analysis)} previous=${firstFailure.json?.previousAnalysis} message="${firstFailure.json?.error?.message || ''}"`
    );
    const noAnalysisRow = await Ticket.findById(noAnalysisId).lean();
    check(
      'Failed first analysis persists nothing and keeps the ticket status',
      noAnalysisRow?.ai_analysis == null && noAnalysisRow?.status === 'in_progress',
      `ai_analysis=${noAnalysisRow?.ai_analysis == null ? 'null' : 'present'} status=${noAnalysisRow?.status}`
    );

    info('Last billing analysis', `${billingAnalysis?.detectedCategory} / ${billingAnalysis?.detectedPriority} / ${Math.round((billingAnalysis?.overallConfidence || 0) * 100)}% / ${billingAnalysis?.resolution}`);
    info('Last technical analysis', `${technicalAnalysis?.detectedCategory} / ${technicalAnalysis?.detectedPriority} / ${Math.round((technicalAnalysis?.overallConfidence || 0) * 100)}% / ${technicalAnalysis?.resolution}`);
  } catch (err) {
    check('End-to-end suite completed', false, err.message);
    console.error(err.stack);
  } finally {
    if (createdTicketIds.length) {
      await Ticket.deleteMany({ _id: { $in: createdTicketIds } }).catch(() => {});
    }
    if (agentUserId) {
      await User.deleteMany({ _id: agentUserId }).catch(() => {});
    }
    await User.deleteMany({ email: `ai-fix-agent-${stamp}@example.com` }).catch(() => {});
    await new Promise((resolve) => httpServer.close(resolve));
    await mongoose.disconnect();
  }

  finish();
}

function finish() {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.filter((r) => r.ok).length} passed, ${failed.length} failed`);
  if (failed.length) {
    for (const r of failed) console.log(`  FAIL  ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
  }
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
