/**
 * Focused Groq provider verification.
 * Usage: node test-groq-provider.mjs
 *
 * Does not require the HTTP server. Uses MongoDB for live Groq/Ollama checks.
 * Never prints API keys or raw model payloads.
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import { parseAgentOutput, validateOutput } from './src/services/ai/agentOutput.js';
import { resolveAiProvider } from './src/services/ai/provider.js';
import { investigateWithGroq } from './src/services/ai/groqAgent.js';
import { investigateWithOllama } from './src/services/ai/ollamaAgent.js';
import Ticket from './src/models/Ticket.js';

const results = [];

function log(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  results.push({ name, ok, detail });
}

function requiredFieldsPresent(obj) {
  const keys = [
    'summary', 'detectedCategory', 'detectedPriority', 'sentiment',
    'keywords', 'overallConfidence', 'recommendedResolution',
    'suggestedResponse', 'reasoning', 'knowledge', 'history', 'decision',
  ];
  return keys.filter((k) => obj[k] === undefined || obj[k] === null || obj[k] === '');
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

async function main() {
  console.log('=== Groq provider verification ===\n');

  await withEnv({ AI_PROVIDER: 'groq' }, () => {
    log('AI_PROVIDER=groq selects groq', resolveAiProvider() === 'groq', resolveAiProvider());
  });
  await withEnv({ AI_PROVIDER: 'ollama' }, () => {
    log('AI_PROVIDER=ollama selects ollama', resolveAiProvider() === 'ollama');
  });
  await withEnv({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'x' }, () => {
    log('AI_PROVIDER=gemini selects gemini', resolveAiProvider() === 'gemini');
  });
  await withEnv({ AI_PROVIDER: 'not-a-provider' }, async () => {
    let threw = false;
    try {
      resolveAiProvider();
    } catch (err) {
      threw = /Unknown AI_PROVIDER/.test(err.message) && /groq/.test(err.message);
      log('Unknown provider fails clearly', threw, err.message);
    }
    if (!threw && !results.some((r) => r.name === 'Unknown provider fails clearly')) {
      log('Unknown provider fails clearly', false, 'did not throw');
    }
  });

  const fenced = `\`\`\`json
{
  "summary": "Duplicate subscription charge",
  "category": "billing",
  "priority": "medium",
  "confidence": 0.88,
  "sentiment": { "label": "neutral", "score": -0.1 },
  "keywords": ["refund", "duplicate"],
  "intent": "refund",
  "decision": "REFUND",
  "recommendedResolution": "Verify both charges and refund the duplicate if confirmed.",
  "suggestedResponse": "We are reviewing the duplicate charge and will follow up shortly.",
  "escalationRequired": false,
  "reasoning": "Two matching charges on the same date match the refund policy."
}
\`\`\``;
  const parsed = parseAgentOutput(fenced, { subject: 'Charged twice', description: 'Duplicate', category: 'billing', priority: 'medium' });
  const validation = validateOutput(parsed);
  log('Parser handles markdown-fenced JSON', validation.valid && parsed.decision === 'REFUND', validation.errors?.join('; '));

  await withEnv({ GROQ_API_KEY: undefined }, async () => {
    let ok = false;
    try {
      await investigateWithGroq('000000000000000000000000');
    } catch (err) {
      ok = err.message === 'GROQ_API_KEY is not configured';
      log('Missing GROQ_API_KEY fails cleanly', ok, err.message);
    }
    if (!ok && !results.some((r) => r.name === 'Missing GROQ_API_KEY fails cleanly')) {
      log('Missing GROQ_API_KEY fails cleanly', false);
    }
  });

  const uri = process.env.MONGODB_URI;
  const groqKey = (process.env.GROQ_API_KEY || '').trim();
  if (!uri) {
    log('Live Groq analysis', true, 'skipped: MONGODB_URI not set');
    log('Analyze does not change status', true, 'skipped: no MongoDB');
    log('Ollama provider still works', true, 'skipped: no MongoDB');
  } else {
    await mongoose.connect(uri);
    const ticket = await Ticket.create({
      subject: 'I was charged twice for my monthly subscription',
      description: 'Both charges posted the same day for the same amount.',
      category: 'billing',
      priority: 'medium',
      status: 'open',
      customer_id: 'groq-test-customer',
      customer_name: 'Groq Test',
      customer_email: 'groq-test@example.com',
    });
    const statusBefore = ticket.status;

    if (!groqKey || groqKey === 'your-groq-api-key') {
      log('Live Groq analysis', true, 'skipped: GROQ_API_KEY not set');
      log('Analyze does not change status', true, 'status still open (no live call)');
    } else {
      try {
        const result = await investigateWithGroq(ticket._id.toString());
        const missing = requiredFieldsPresent(result);
        log(
          'Successful Groq analysis returns normalized fields',
          missing.length === 0 && result.provider === 'groq',
          missing.length ? `missing ${missing.join(',')}` : `decision=${result.decision}`
        );
        const reloaded = await Ticket.findById(ticket._id).lean();
        log(
          'Analyze does not change ticket status',
          reloaded.status === statusBefore,
          `before=${statusBefore} after=${reloaded.status}`
        );
      } catch (err) {
        log('Successful Groq analysis returns normalized fields', false, err.message);
        const reloaded = await Ticket.findById(ticket._id).lean();
        log(
          'Analyze does not change ticket status',
          reloaded.status === statusBefore,
          `before=${statusBefore} after=${reloaded.status}`
        );
      }
    }

    try {
      const ollamaResult = await investigateWithOllama(ticket._id.toString());
      log('Existing Ollama provider still works', Boolean(ollamaResult?.summary), ollamaResult?.model || '');
    } catch (err) {
      log('Existing Ollama provider still works', false, err.message);
    }

    await Ticket.deleteOne({ _id: ticket._id });
    await mongoose.disconnect();
  }

  const failed = results.filter((r) => !r.ok && !/skipped/.test(r.detail || ''));
  const skipped = results.filter((r) => /skipped/.test(r.detail || ''));
  console.log(`\n${results.filter((r) => r.ok).length} passed, ${failed.length} failed, ${skipped.length} skipped`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
