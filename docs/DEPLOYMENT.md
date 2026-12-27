# CreatorOS.ai — Production Deployment Guide

## Backend Deployment (Render)
1. Push the repository to GitHub (confirm `.env` files are ignored).
2. On [Render](https://render.com), choose **New → Blueprint** and select this repository (`render.yaml` is pre-configured), or create a **Web Service** with:
   - Root Directory: `server`
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
3. Set all secret environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `AI_PROVIDER=openai-compatible`
   - `AI_BASE_URL` (the hosted inference provider's OpenAI-compatible `/v1` base URL)
   - `AI_API_KEY`
   - `AI_MODEL`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY` (keep `\n` escaped newlines)
   - `FIREBASE_STORAGE_BUCKET`
   - `ADMIN_EMAIL` / `ADMIN_UID`
   - `GEMINI_API_KEY` only if video-aware caption generation is needed

Render cannot reach Ollama running on your development computer. Use a hosted inference endpoint for the public Render app; do not point `AI_BASE_URL` to `localhost`. The Render service does not include a GPU-backed model runtime by default.

## Frontend Deployment (Vercel)
1. Import the repository in [Vercel](https://vercel.com).
2. Set **Root Directory** to `client`.
3. Build Command: `npm run build`, Output Directory: `dist`.
4. `client/vercel.json` automatically enables SPA history rewrites and security headers.
5. Add environment variables:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

## Firebase Production Checklist
- Add your Vercel domain to **Firebase Authentication → Settings → Authorized domains**.
- Deploy `firestore.rules`, `firestore.indexes.json`, and `storage.rules`.
- Verify `GET /api/health` reports `aiConfigured: true` and `firebaseAdmin: true`. `gemini: true` is needed only for video analysis.
- Run `setAdminClaim.js` once against your production Firebase project for the designated admin account.
