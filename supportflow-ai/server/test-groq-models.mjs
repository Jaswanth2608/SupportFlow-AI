/**
 * List Groq models available to GROQ_API_KEY.
 * Usage: node test-groq-models.mjs
 *
 * Never prints the API key or other secrets.
 */

import 'dotenv/config';
import Groq from 'groq-sdk';

function describeModel(model) {
  const extra = [];
  const context =
    model.context_window
    ?? model.context_length
    ?? model.max_context_length
    ?? model.max_tokens
    ?? null;
  if (context != null) extra.push(`context=${context}`);
  if (model.owned_by) extra.push(`owned_by=${model.owned_by}`);
  if (Array.isArray(model.capabilities) && model.capabilities.length) {
    extra.push(`capabilities=${model.capabilities.join(',')}`);
  } else if (model.capabilities && typeof model.capabilities === 'object') {
    const enabled = Object.entries(model.capabilities)
      .filter(([, v]) => v)
      .map(([k]) => k);
    if (enabled.length) extra.push(`capabilities=${enabled.join(',')}`);
  }
  return extra.length ? `${model.id}  (${extra.join('; ')})` : model.id;
}

function printGroqError(err) {
  const nested = err?.error && typeof err.error === 'object' ? err.error : null;
  let parsed = null;
  if (typeof err?.message === 'string') {
    const jsonStart = err.message.indexOf('{');
    if (jsonStart >= 0) {
      try {
        parsed = JSON.parse(err.message.slice(jsonStart));
      } catch {
        parsed = null;
      }
    }
  }
  const parsedError = parsed?.error && typeof parsed.error === 'object' ? parsed.error : parsed;
  console.error('Groq models API failed');
  console.error(`  status: ${err?.status ?? err?.statusCode ?? 'unknown'}`);
  console.error(`  message: ${err?.message || String(err)}`);
  if (nested?.message || parsedError?.message) {
    console.error(`  error.message: ${nested?.message || parsedError?.message}`);
  }
  if (nested?.code || parsedError?.code) {
    console.error(`  error.code: ${nested?.code || parsedError?.code}`);
  }
}

async function main() {
  const apiKey = (process.env.GROQ_API_KEY || '').trim();
  if (!apiKey || apiKey === 'your-groq-api-key') {
    console.error('GROQ_API_KEY is not configured in server/.env');
    process.exit(1);
  }

  const client = new Groq({ apiKey, maxRetries: 0, timeout: 30000 });

  try {
    const listed = await client.models.list();
    const models = Array.isArray(listed?.data) ? listed.data : [];
    if (!models.length) {
      console.log('No models returned for this API key.');
      return;
    }
    console.log(`Available Groq models (${models.length}):\n`);
    for (const model of models) {
      console.log(`- ${describeModel(model)}`);
    }
  } catch (err) {
    printGroqError(err);
    process.exit(1);
  }
}

main();
