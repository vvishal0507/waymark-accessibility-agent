# Waymark — User-Side Web & PDF Accessibility Agent

Waymark helps blind and low-vision users inspect broken web forms, Arabic RTL pages, and untagged PDFs strictly from the user's side. It runs local PII redaction, deterministic DOM/PDF accessibility tools, and a 5-tier safety gate (including Tier 4 human approval and Tier 5 graceful handoff).

> Waymark provides user-side guidance only. It does not modify third-party websites or certify legal WCAG/ADA compliance.

## 1. Upload to GitHub

Push the repository root to GitHub including:
- `src/`, `server.ts`, `index.html`, `vite.config.ts`, `tsconfig.json`, `metadata.json`
- `package.json`, `render.yaml`, `.env.example`, `.gitignore`, `README.md`

**Never upload:** `.env`, `.env.local`, `node_modules/`, `dist/`, `dist-server/`, or real API keys.

## 2. Deploy on Render

### Option A — Blueprint (`render.yaml`)
1. Go to Render → **New** → **Blueprint** and connect your GitHub repository.
2. When prompted, enter your **`GEMINI_API_KEY`** privately (never committed to git).
3. Click **Apply**.

### Option B — Manual Web Service
1. Go to Render → **New** → **Web Service** and select your GitHub repository.
2. Configure:
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Under **Environment**, add:
   - `GEMINI_API_KEY` = *(your Gemini API key)*
   - `NODE_VERSION` = `20`
4. Click **Create Web Service**.

## 3. Verify Deployment

Open `https://<your-render-url>/api/health`. Confirm it returns:

```json
{
  "ok": true,
  "keyConfigured": true,
  "model": "gemini-3.5-flash-lite"
}
```

## Local Development

```bash
cp .env.example .env   # add your GEMINI_API_KEY
npm install
npm run dev            # runs Express + Vite on http://localhost:3000
npm test               # runs deterministic unit tests
npm run lint           # TypeScript check
npm run build          # builds dist/ and dist-server/server.mjs
npm start              # runs compiled production server
```
