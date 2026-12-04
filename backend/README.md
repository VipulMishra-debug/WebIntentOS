# WebIntentOS Backend (`IntentHub` API & AI Workflow Engine)

Express.js + Mongoose + Google Gemini AI + IntentGuard Security Backend.

## Setup & Installation
```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` with:
- `MONGODB_URI` (local `mongodb://127.0.0.1:27017/webintentos` or MongoDB Atlas URI)
- `JWT_SECRET` (long random secret)
- `GEMINI_API_KEY` (server-side Google Gemini API key)
- `CORS_ORIGINS` (e.g., `http://localhost:5173`)

## Seed Demo Data
From the `WebIntentOS/` project root:
```bash
node scripts/seedDatabase.js
```

## Run Server
```bash
npm run dev   # development (nodemon)
npm start     # production
```

## Run Automated Tests
Ensure MongoDB is running on `127.0.0.1:27017` (or set `TEST_MONGODB_URI`):
```bash
npm test
```

## Folder Layout
- `config/` — Environment & MongoDB connection setup
- `models/` — 10 Mongoose schemas (`User`, `Product`, `Transaction`, `Report`, `Workflow`, `WorkflowStep`, `ActionLog`, `Comparison`, `Investigation`, `SecurityEvent`)
- `controllers/` — Request handlers
- `routes/` — Express routers (`/api/auth`, `/api/agent`, `/api/workflows`, `/api/approvals`, `/api/products`, `/api/payments`, `/api/reports`, `/api/security`, `/api/health`)
- `middleware/` — JWT verification, RBAC matrix, centralized error handling
- `services/` — Gemini AI parser, clarification engine, tool registry, planner, executor, prompt guard, audit, seed, business services
- `validators/` — Zod validation schemas
- `tests/` — Automated Node test runner + Supertest integration suite
