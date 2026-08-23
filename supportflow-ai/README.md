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

### Google Cloud Console (OAuth 2.0 Web client)

This app uses Google Identity Services (`google.accounts.id`) and sends an ID token to `POST /api/auth/google`. It does **not** use an OAuth redirect URI.

Authorized JavaScript origins (no trailing slash):

- `https://supportflow-ai-5c7t.onrender.com`
- `http://localhost:5173` (local Vite)

Authorized redirect URIs: not used by this codebase. If the Google Cloud form requires at least one value for a Web client, you may add the frontend origin, but this application never redirects there.
