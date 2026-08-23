/**
 * Resolves the active AI provider from AI_PROVIDER.
 * Empty AI_PROVIDER keeps the historical fallback (Gemini if keyed, else rules).
 * Unknown values fail loudly — never silent-switch.
 */
export function resolveAiProvider() {
  const raw = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (raw === 'ollama' || raw === 'gemini' || raw === 'groq') return raw;
  if (!raw) {
    return process.env.GEMINI_API_KEY ? 'gemini' : 'rules';
  }
  throw new Error(
    `Unknown AI_PROVIDER "${process.env.AI_PROVIDER}". Use gemini, ollama, or groq.`
  );
}
