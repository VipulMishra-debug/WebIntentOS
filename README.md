# WebIntentOS — IntentHub Enterprise Platform

> **Think in goals. Let AI handle the navigation.**

**WebIntentOS** is a full-stack MERN + Google Gemini AI intent-native web platform. Instead of forcing users to click through complex menus and multi-step forms, users express natural-language business goals, and WebIntentOS orchestrates a multi-stage, permission-aware, auditable workflow backed by real MongoDB state and **IntentGuard** cybersecurity controls.

---

## Core Architecture

```
User Goal → Intent Parser (Gemini AI + Zod) → Entity Extraction → Clarification Engine
  → Workflow Planner → Permission Engine (RBAC) → Hash-Bound Approval Gate
  → Allowlisted Tool Registry → MongoDB Tool Execution → State Verification → Audit Log → React UI Registry
```

### Integrated Modules (`IntentHub`)
1. **AI Command Center**: Natural-language goal execution, plan-first preview, clarification prompts, live pipeline telemetry, and safe recovery retries.
2. **Product Intelligence**: Catalog search/filtering, multi-product spec/price comparison (`P101`, `P102`, `P103`), cheapest/best-specs/best-value highlights, and persistent comparison history.
3. **Payment Investigation**: Transaction search, gateway failure diagnostics (`TXN102`), grounded AI summaries, and auditable investigation records.
4. **Smart Report Generation**: Real MongoDB revenue aggregations, interactive Recharts visualizations, category/product rankings, and formula-safe downloadable CSV exports.
5. **Workflow History**: Inspect original commands, intents, entities, RBAC outcomes, step execution timings, verification flags, and retry controls.
6. **IntentGuard Security Center**: Real-time RBAC policy enforcement (`VIEWER`, `ANALYST`, `ADMIN`), prompt injection containment, tool allowlisting, hash-bound approvals, rate limiting, and audit logs.

---

## Project Structure

```
WebIntentOS/
├── frontend/          # React 18 + Vite + Tailwind CSS + Framer Motion + Recharts
├── backend/           # Express.js + Mongoose + JWT + bcrypt + Zod + Helmet + Gemini SDK
├── docs/              # Architecture, API, Database Schema, Security Design, Demo Script
├── scripts/           # seedDatabase.js & healthCheck.js
├── render.yaml        # Render deployment blueprint for backend
├── package.json       # Root convenience scripts
└── README.md
```

---

## Quick Start Guide

### 1. Prerequisites
- **Node.js** `>= 18.0.0` (verified on Node v23.4.0)
- **MongoDB** (local Community Server `mongodb://127.0.0.1:27017` or MongoDB Atlas URI)
- *(Optional)* **Google Gemini API Key** (`GEMINI_API_KEY`) — if unset, the backend transparently runs the deterministic local semantic intent parser (`AI_ENABLE_FALLBACK=true`).

### 2. Extracting from ZIP Deliverables
- If using **`WebIntentOS-Complete-Project.zip`**: extract it to obtain the complete `WebIntentOS/` folder.
- If using separate archives: extract **`WebIntentOS-Backend.zip`** and **`WebIntentOS-Frontend.zip`** into `WebIntentOS/backend` and `WebIntentOS/frontend` respectively.

### 3. Backend Installation & Configuration
```bash
cd WebIntentOS/backend
npm install
cp .env.example .env
```
Update `backend/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/webintentos
JWT_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
CORS_ORIGINS=http://localhost:5173
AI_ENABLE_FALLBACK=true
```
> **Security Rule**: Never place `GEMINI_API_KEY`, `JWT_SECRET`, or `MONGODB_URI` in `frontend/`.

### 4. Seed MongoDB Demo Data
From the `WebIntentOS/` root directory:
```bash
node scripts/seedDatabase.js
```
This seeds **3 role-based demo users**, **16 products (`P101`–`P116`)**, **56 transactions (`TXN101`–`TXN156`)**, a baseline report, and baseline security telemetry.

#### Local Demo Login Accounts (Testing Only)
| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **VIEWER** | `viewer@intenthub.ai` | `Viewer@123` | Read products, transactions, reports, own history; blocked on writes/deletes |
| **ANALYST** | `analyst@intenthub.ai` | `Analyst@123` | Compare/save products, investigate payments, generate & export reports |
| **ADMIN** | `admin@intenthub.ai` | `Admin@123` | Full management, product creation, user RBAC updates, approval-gated deletions |

### 5. Frontend Installation & Configuration
```bash
cd WebIntentOS/frontend
npm install
cp .env.example .env
```
Verify `frontend/.env` points to your backend API:
```env
VITE_API_URL=http://localhost:5000/api
```

### 6. Run Locally
Open two terminals:
```bash
# Terminal 1 — Backend
cd WebIntentOS/backend
npm run dev

# Terminal 2 — Frontend
cd WebIntentOS/frontend
npm run dev
```
Access IntentHub at `http://localhost:5173` and Backend Health at `http://localhost:5000/api/health`.

---

## Automated Testing
With MongoDB reachable on `127.0.0.1:27017` (or `TEST_MONGODB_URI` set):
```bash
cd WebIntentOS/backend
npm test
```

---

## Production Deployment

1. **Database (MongoDB Atlas)**:
   - Create an Atlas M0/dedicated cluster, allowlist Render outbound IPs (or configure VPC/network rules), and copy the connection string into `MONGODB_URI`.
2. **Backend (Render)**:
   - Deploy `backend/` using the included `render.yaml` (Build: `npm install`, Start: `npm start`, Health Check: `/api/health`).
   - Configure secret environment variables (`MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `CORS_ORIGINS=https://your-vercel-app.vercel.app`).
3. **Frontend (Vercel)**:
   - Import `frontend/` into Vercel (Framework: Vite, Build: `npm run build`, Output: `dist`). `frontend/vercel.json` handles SPA rewrites automatically.
   - Set `VITE_API_URL=https://your-render-backend.onrender.com/api`.

---

## Documentation Index
- [System Architecture](docs/architecture.md)
- [API Documentation](docs/api-documentation.md)
- [Database Schema](docs/database-schema.md)
- [IntentGuard Security Design](docs/security-design.md)
- [Judge Demo Script](docs/demo-script.md)
