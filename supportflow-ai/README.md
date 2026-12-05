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

## Features

### Core Support Workflow
- **Ticket Management:** Full CRUD with status workflow (open → in_progress → waiting_for_customer → resolved → closed)
- **Role-based Access:** Customer, Agent, Admin roles with proper authorization
- **Conversation Thread:** Real-time messaging between customers and agents
- **Activity Timeline:** Complete audit trail of all ticket actions
- **Attachment Support:** PDF and image uploads with OCR text extraction

### AI Intelligence (Phase 2)
- **Automatic Ticket Analysis:** Background AI analysis on ticket creation (non-blocking)
- **Smart Classification:** Weighted keyword matching with phrase bonuses for category detection
- **Priority Assessment:** Context-aware priority scoring with confidence levels
- **Sentiment Analysis:** Negation-aware sentiment scoring (-1 to +1)
- **Entity Extraction:** Emails, URLs, versions, error codes, amounts, dates
- **RAG Knowledge Retrieval:** Intent-boosted search with content snippets for grounded responses
- **Similar Ticket Detection:** Keyword + subject overlap scoring against resolved tickets
- **Confidence-based Escalation:** Multi-factor escalation (low confidence, high priority, negative sentiment, security keywords)
- **Groq Failure Handling:** Graceful fallback with controlled retries, preserves manual analysis

### Business Features (Phase 3)
- **SLA Tracking:** Priority-based response/resolution deadlines with business hours support
  - Urgent: 1h response / 4h resolution
  - High: 4h response / 8h resolution
  - Medium: 8h response / 24h resolution
  - Low: 24h response / 72h resolution
- **SLA Monitoring:** Automated breach detection, 80% warning alerts, breach notifications
- **Auto-assignment:** Workload-based agent assignment (least busy agent)
- **Email Notifications:** Transactional emails for all events (Resend/Nodemailer/console)
  - Ticket created (customer + agents)
  - Ticket assigned (agent + customer)
  - Status changes (customer)
  - Ticket resolved with feedback request (customer)
  - SLA warnings/breaches (agents)
  - Feedback received (agents)

### Reliability & Security (Phase 1)
- **Idempotency Protection:** `X-Idempotency-Key` header prevents duplicate submissions
- **Rate Limiting:** Per-IP (auth) and per-user (AI analyze) with 429 responses
- **Trust Proxy:** Properly configured for Render/Load Balancer environments
- **Background Processing:** Non-blocking AI analysis, SLA application, auto-assignment
- **Graceful Shutdown:** SIGTERM/SIGINT handling with SLA monitor cleanup

### Analytics & Reporting (Phase 4)
- **SLA Metrics:** Response/resolution compliance rates by priority
- **Agent Workload:** Open/resolved tickets, average resolution time
- **Sentiment Distribution:** AI-analyzed sentiment breakdown
- **Resolution Rates:** Overall and by category/priority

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
  - `EMAIL_PROVIDER` = `resend` | `nodemailer` | `console` (default: console)
  - `RESEND_API_KEY` (if using Resend)
  - `EMAIL_FROM` = `SupportFlow AI <noreply@yourdomain.com>`
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` (if using Nodemailer)

### AI Analysis Troubleshooting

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

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                      Client (React)                         │
│  Dashboard | Ticket List | Ticket Detail | Knowledge Base  │
└─────────────────────────────┬───────────────────────────────┘
                              │ HTTPS / REST API
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Server (Express)                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐  │
│  │  Auth    │ │ Tickets  │ │ Knowledge│ │  Analytics   │  │
│  │ Routes   │ │ Routes   │ │ Routes   │ │ Routes       │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────┘  │
│           │          │           │            │            │
│  ┌────────┴──────────┴───────────┴────────────┘           │
│  │              Service Layer                              │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────────┐  │
│  │  │  SLA    │ │Assignment│ │ Email   │ │ SLA Monitor │  │
│  │  │ Service │ │ Service │ │ Service │ │ (cron)      │  │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────────┘  │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐                  │
│  │  │  AI     │ │ AI      │ │ AI      │                  │
│  │  │ Analyzer│ │Knowledge│ │Escalation│                 │
│  │  └─────────┘ └─────────┘ └─────────┘                  │
│  └────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    MongoDB (Atlas)                          │
│  Users | Tickets | Knowledge | Feedback | Notifications    │
│  IdempotencyKeys | SLA Configs                             │
└─────────────────────────────────────────────────────────────┘
```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Email/password signup (rate limited: 3/min/IP)
- `POST /api/auth/login` - Email/password login (rate limited: 5/min/IP)
- `POST /api/auth/google` - Google OAuth (rate limited: 3/min/IP)
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Current user session
- `PATCH /api/auth/me` - Update profile/role

### Tickets
- `GET /api/tickets` - List tickets (filtered by role)
- `POST /api/tickets` - Create ticket (supports idempotency key, attachment)
- `GET /api/tickets/:id` - Get ticket detail
- `PUT /api/tickets/:id` - Update ticket (protected fields excluded)
- `DELETE /api/tickets/:id` - Delete ticket
- `PATCH /api/tickets/:id/status` - Update status (agent only)
- `POST /api/tickets/:id/messages` - Add message
- `POST /api/tickets/:id/actions/start` - Start working (claim)
- `POST /api/tickets/:id/actions/request-info` - Request info from customer
- `POST /api/tickets/:id/actions/resolve` - Resolve ticket
- `POST /api/tickets/:id/actions/close` - Close ticket
- `POST /api/tickets/:id/actions/escalate` - Escalate ticket
- `POST /api/tickets/:id/actions/apply-recommendation` - Apply AI recommendation
- `POST /api/tickets/:id/analyze` - Trigger AI analysis (rate limited: 3/min/user)
- `GET /api/tickets/:id/analysis` - Get stored analysis

### Knowledge Base
- `GET /api/knowledge` - List documents
- `POST /api/knowledge` - Create document
- `GET /api/knowledge/:id` - Get document
- `PUT /api/knowledge/:id` - Update document
- `DELETE /api/knowledge/:id` - Delete document

### Analytics
- `GET /api/analytics` - Dashboard metrics (includes SLA metrics for agents)

### Notifications
- `GET /api/notifications` - List user notifications
- `PATCH /api/notifications/:id/read` - Mark as read
- `PATCH /api/notifications/read-all` - Mark all as read
- `DELETE /api/notifications/:id` - Delete notification

## Environment Variables

### Server (.env)
```bash
# Required
MONGODB_URI=mongodb+srv://...
JWT_SECRET=your-secret-key
GOOGLE_CLIENT_ID=your-google-client-id

# AI (one of)
AI_PROVIDER=groq          # or gemini, ollama
GROQ_API_KEY=gsk_...
GROQ_MODEL=openai/gpt-oss-120b
# GEMINI_API_KEY=...
# OLLAMA_BASE_URL=http://localhost:11434
# OLLAMA_MODEL=llama3.2:3b

# Email (optional)
EMAIL_PROVIDER=resend     # or nodemailer, console
RESEND_API_KEY=re_...
EMAIL_FROM=SupportFlow AI <noreply@yourdomain.com>
# SMTP_HOST=smtp.example.com
# SMTP_PORT=587
# SMTP_USER=...
# SMTP_PASS=...

# Frontend URL for CORS
CLIENT_URL=https://your-frontend.com
```

### Client (.env)
```bash
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your-google-client-id
```

## Testing

Run the verification suite:

```bash
cd supportflow-ai/server
node test-auth-api.mjs           # Auth + basic workflow
node test-idempotency-rate-limit.mjs  # Idempotency + rate limiting
node run-all-tests.mjs           # Full verification suite
```

## Project Structure

```
supportflow-ai/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components (customer, agent, landing)
│   │   ├── hooks/         # Custom React hooks
│   │   ├── services/      # API client
│   │   ├── context/       # React context (Auth)
│   │   └── utils/         # Helpers, constants
│   └── ...
└── server/                 # Express backend
    ├── src/
    │   ├── config/        # Database config
    │   ├── controllers/   # Route handlers
    │   ├── middleware/    # Auth, rate limiting, errors
    │   ├── models/        # Mongoose models
    │   ├── routes/        # API route definitions
    │   ├── services/      # Business logic (AI, SLA, Email, Assignment)
    │   ├── utils/         # Helpers (transform, workflow, assignment)
    │   └── server.js      # Entry point
    └── ...
```

## Commit History (Phased Implementation)

| Phase | Commit | Description |
|-------|--------|-------------|
| 1 | `cbddefb` → `2542b1d` | Reliability & Security: Idempotency, Rate Limiting, Background AI |
| 2 | `2542b1d` → `dfd2b36` | AI Intelligence: Enhanced Analyzer, RAG, Escalation |
| 3 | `dfd2b36` → `921d2f5` | Business Features: SLA, Auto-assignment, Email Notifications |
| 4 | `921d2f5` → `1fe44c1` | Production Readiness: SLA Monitor, Analytics, Graceful Shutdown |

## License

MIT