# CreatorOS.ai — Local Setup Guide

## Prerequisites
- Node.js **20+** and npm
- [Ollama](https://ollama.com/download/windows) for local AI, or credentials for an OpenAI-compatible hosted AI endpoint
- A **Firebase project** (Authentication, Cloud Firestore, Firebase Storage enabled)

## 1. Install Dependencies
```bash
npm run install:all
```

## 2. Configure Local AI
1. Install Ollama and download a small model:
   ```bash
   ollama pull qwen2.5:3b
   ```
2. In `server/.env`, set:
   ```env
   AI_PROVIDER=openai-compatible
   AI_BASE_URL=http://127.0.0.1:11434/v1
   AI_API_KEY=
   AI_MODEL=qwen2.5:3b
   ```
3. Keep Ollama running while using CreatorOS.ai. Local CPU inference can be slower than a hosted model.

For a hosted OpenAI-compatible service, keep `AI_PROVIDER=openai-compatible` and set `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` to the values supplied by that service. Never put provider keys in `client/.env`.

`GEMINI_API_KEY` is optional for text generation and is used only for video-aware caption generation. Video analysis requires a Gemini key because it uses Gemini's temporary Files API; uploaded files are deleted after analysis.

## 3. Configure Firebase
1. In the Firebase Console, enable **Authentication → Sign-in method → Email/Password**.
2. Create a **Cloud Firestore** database (Production mode).
3. Enable **Firebase Storage**.
4. Deploy the security rules and composite indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
5. Copy your **Web App** config into `client/.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_API_BASE_URL=http://localhost:5000/api`
6. Generate a **Service Account private key** under *Project Settings → Service accounts* and copy `project_id`, `client_email`, and `private_key` into `server/.env`. Keep the private key local and never commit or paste it into chat. The example placeholder is intentionally blank; Firebase Admin will not be ready until a valid key is configured.
7. Set `AUTH_MODE=firebase` in `server/.env`. Restart both development servers after editing environment files.

## 4. Configure the Single Primary Administrator
1. Register your admin account normally through `/register`.
2. Run the secure CLI script to attach the Firebase Auth custom claim:
   ```bash
   node server/src/scripts/setAdminClaim.js your-admin@email.com
   ```
3. Set `ADMIN_EMAIL` and/or `ADMIN_UID` in `server/.env`.
4. Sign out and sign back in so the refreshed ID token includes `{ role: "admin" }`.

## 5. Run Locally
```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev:client
```
Visit `http://localhost:5173`.
