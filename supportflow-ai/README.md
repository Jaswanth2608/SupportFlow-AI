# SupportFlow AI

AI-powered customer support platform.

## Getting Started

```bash
# Install dependencies
cd supportflow-ai/client && npm install
cd ../server && npm install

# Set up environment
cp .env.example .env   # in both client/ and server/

# Start development (two terminals)
cd supportflow-ai/server && npm run dev   # http://localhost:5000
cd supportflow-ai/client && npm run dev   # http://localhost:5173
```

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, Framer Motion
- **Backend:** Node.js, Express.js
- **Database:** MongoDB
- **Auth:** HTTP-only JWT cookie sessions, Google Identity Services (ID token)
- **AI:** Groq (default), optional Gemini or Ollama

## Production (Render)

This repository nests the app under `supportflow-ai/`. Set Render **Root Directory** to those nested folders.

### Frontend (Static Site)

- Root Directory: `supportflow-ai/client`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Redirects/Rewrites (required for React Router):
  - Source: `/*`
  - Destination: `/index.html`
  - Action: **Rewrite**
- Environment (build-time):
  - `VITE_API_URL` = `https://supportflow-ai-m8d2.onrender.com`
  - `VITE_GOOGLE_CLIENT_ID` = your Google OAuth Web client ID

### Backend (Web Service)

- Root Directory: `supportflow-ai/server`
- Build Command: `npm install`
- Start Command: `npm start`
- Environment:
  - `NODE_ENV` = `production` (Render usually sets this)
  - `PORT` is set by Render; do not hardcode it
  - `CLIENT_URL` = `https://supportflow-ai-5c7t.onrender.com`
  - `JWT_SECRET`, `MONGODB_URI`, `GOOGLE_CLIENT_ID`
  - `AI_PROVIDER`, `GROQ_API_KEY`, `GROQ_MODEL` (if using Groq)

### AI analysis troubleshooting

`POST /api/tickets/:id/analyze` answers `502`/`503`/`504` (never `200` with
`success: false`) when the provider fails, and logs the provider, model, upstream
HTTP status, provider message and elapsed time to the Render logs.

`GROQ_MODEL` must be a model your Groq key can access. Groq retires model names
regularly (for example `qwen/qwen3.6-27b` now returns `model_not_found`). List the
models your key can use:

```bash
cd supportflow-ai/server && node test-groq-models.mjs
```

If `GROQ_MODEL` is no longer served, the agent logs a warning and falls back to an
available model (`GROQ_MODEL_FALLBACKS`, default `openai/gpt-oss-120b`) instead of
failing the analysis. Set `GROQ_MODEL` to an available model to keep it explicit.

Ollama requires `OLLAMA_BASE_URL` to be reachable **from the server**: a Render
backend cannot reach a local machine's `http://127.0.0.1:11434`.

### Google Cloud Console (OAuth 2.0 Web client)

This app uses Google Identity Services (`google.accounts.id`) and sends an ID token to `POST /api/auth/google`. It does **not** use an OAuth redirect URI.

Authorized JavaScript origins (no trailing slash):

- `https://supportflow-ai-5c7t.onrender.com`
- `http://localhost:5173` (local Vite)

Authorized redirect URIs: not used by this codebase. If the Google Cloud form requires at least one value for a Web client, you may add the frontend origin, but this application never redirects there.
