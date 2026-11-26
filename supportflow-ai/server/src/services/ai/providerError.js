/**
 * Shared AI provider error plumbing.
 *
 * Provider agents (Groq / Ollama / Gemini) throw errors that carry a stable
 * `code` and `httpStatus` so the controller can answer a failed analysis with a
 * real HTTP status (502 / 503 / 504) instead of HTTP 200 + success:false,
 * while the browser keeps receiving the existing user-facing message shape.
 *
 * Never put API keys, tokens or customer content into these errors or into logs.
 */

/** Message shown to the agent UI — unchanged from the original behavior. */
export const AI_PUBLIC_MESSAGE = 'AI service is temporarily busy. Please try again in a moment.';

/**
 * Create an AI provider error.
 *
 * @param {Object} options
 * @param {string} options.message        Server-side detail (logged, never sent to the browser).
 * @param {string} [options.code]         Stable machine code, e.g. ai_model_unavailable
 * @param {number} [options.httpStatus]   Status the API should answer with
 * @param {string} [options.provider]     groq | ollama | gemini
 * @param {string|null} [options.model]
 * @param {boolean} [options.retryable]
 * @param {number|null} [options.retryAfterMs]
 * @param {number|null} [options.upstreamStatus]
 * @param {boolean} [options.timeout]
 * @param {Error|null} [options.cause]
 */
export function createProviderError({
  message,
  code = 'ai_provider_error',
  httpStatus = 502,
  provider = 'unknown',
  model = null,
  retryable = false,
  retryAfterMs = null,
  upstreamStatus = null,
  timeout = false,
  hint = null,
  cause = null,
} = {}) {
  const err = new Error(message || 'AI provider request failed');
  err.name = 'AIProviderError';
  err.isProviderError = true;
  err.code = code;
  err.httpStatus = httpStatus;
  err.provider = provider;
  err.model = model || null;
  err.retryable = retryable;
  err.retryAfterMs = retryAfterMs;
  err.upstreamStatus = upstreamStatus;
  err.timeout = timeout;
  err.hint = hint || null;
  if (cause) err.cause = cause;
  return err;
}

/** True when an upstream HTTP status is worth retrying. */
export function isRetryableStatus(status) {
  const code = Number(status);
  if (!Number.isFinite(code)) return false;
  return code === 408 || code === 409 || code === 429 || code >= 500;
}

/**
 * Exponential backoff with jitter, honoring a provider `Retry-After`.
 * attempt is 1-based; capped so a request never hangs for long.
 */
export function retryDelayMs(attempt, retryAfterMs = null) {
  const base = 800 * 2 ** Math.max(0, attempt - 1);
  const jitter = base * (Math.random() * 0.4 - 0.2);
  const backoff = Math.max(250, Math.round(base + jitter));
  const fromProvider = Number.isFinite(retryAfterMs) && retryAfterMs > 0
    ? Math.round(retryAfterMs)
    : 0;
  return Math.min(Math.max(backoff, fromProvider), 15000);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/** Pick the HTTP status the API returns for a provider failure. */
export function httpStatusForProviderError(err, fallback = 503) {
  if (err?.isProviderError && Number.isFinite(Number(err.httpStatus))) {
    return Number(err.httpStatus);
  }
  const status = Number(err?.upstreamStatus ?? err?.status ?? err?.statusCode);
  if (!Number.isFinite(status)) return fallback;
  if (status === 408) return 504;
  if (status === 429) return 503;
  if (status >= 500) return 503;
  // 400 / 401 / 403 / 404 / 413 are upstream contract/auth/model problems.
  return 502;
}

/**
 * Parse a Retry-After header (seconds or HTTP date) into milliseconds.
 * Accepts a Headers instance, a plain object, or a header string.
 */
export function retryAfterMsFromHeaders(headers, headerName = 'retry-after') {
  if (!headers) return null;
  let raw = null;
  try {
    if (typeof headers.get === 'function') raw = headers.get(headerName);
  } catch {
    raw = null;
  }
  if (raw == null && typeof headers === 'object') {
    const key = Object.keys(headers).find((k) => k.toLowerCase() === headerName);
    if (key) raw = headers[key];
  }
  if (raw == null) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const when = Date.parse(String(raw));
  if (Number.isFinite(when)) return Math.max(0, when - Date.now());
  return null;
}
