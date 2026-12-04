# WebIntentOS Frontend (`IntentHub` Enterprise UI)

React + Vite + Tailwind CSS + Framer Motion + Recharts + Axios interface for WebIntentOS.

## Setup & Installation
```bash
cd frontend
npm install
cp .env.example .env
```

Configure `.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

## Run Development Server
```bash
npm run dev
```

## Build for Production (Vercel)
```bash
npm run build
```

Includes `vercel.json` SPA rewrites so client routes (`/command`, `/products`, `/payments`, `/reports`, `/workflows`, `/security`, `/settings`) resolve directly.
