# CreatorOS.ai — AI-Powered Content Creator Operating System

> **Create Smarter. Grow Faster. Create Without Limits.**

CreatorOS.ai is a full-stack SaaS platform built for Instagram influencers, YouTube creators, college content creators, digital marketers, personal brands, and small creator teams.

---

## Architecture

- **Frontend (`client/`)**: React 18, Vite, Tailwind CSS v3, Radix UI (shadcn-style primitives), React Router v7, Context API, Lucide React, Recharts, React Hook Form + Zod, React Markdown, Sonner.
- **Backend (`server/`)**: Node.js 20+, Express.js REST API, Helmet, restricted CORS, express-rate-limit, Zod validation, Multer (temporary disk-backed video uploads + magic-byte validation), PDFKit, Google Gen AI SDK (`@google/genai`), Firebase Admin SDK.
- **Database, Auth & Storage**: Firebase Authentication, Cloud Firestore (with strict ownership rules + real-time `onSnapshot` listeners), Firebase Storage.
- **Deployment**: Vercel (frontend SPA) + Render (backend API).

## Key Features

1. **Public Landing Page**: Obsidian-black & crimson visual system (`#050505` / `#101010` / `#151515` / `#E50914`), generated hero backdrop, interactive preview tabs, FAQ accordion, zero fake testimonials or stats.
2. **Firebase Authentication**: Register, Login, Logout, Email Verification, Password Reset, Protected Routes, Password Update, Account Deletion.
3. **Dynamic Creator Dashboard**: Live Firestore KPIs, 7-day productivity area chart, category pie chart, upcoming calendar, recent activity, onboarding empty states.
4. **Full-Screen AI Strategist Chat**: ChatGPT-style workspace with SSE streaming responses, Markdown + code formatting, conversation search/rename/delete, copy, save-to-drafts, regenerate.
5. **AI Caption Generator**: Multi-platform captions, tone/length/language controls, optional MP4/MOV/WebM video context (up to 500 MB) with creator notes, hashtags, CTAs, inline editing, download, and save-to-project.
6. **AI Hook Generator**: 3-second opening hooks with category badges, spoken opening lines, and transition bridges.
7. **AI Script Generator**: 7-part editable script workspace, live word count, speaking duration estimator, per-section AI regeneration, export.
8. **Content Idea Generator**: Strategic concept brainstorming with honest non-trend disclaimer and direct conversion to scripts/captions.
9. **Engagement Analyzer**: Transparent 7-dimension content-quality rubric with deterministic text signals, Recharts breakdown, and revised caption (explicitly NOT a virality predictor).
10. **Content Calendar**: Monthly, weekly, and daily planning views with full CRUD (manual planning — no fake auto-publishing).
11. **My Projects**: Full CRUD, status tracking, search/filter, optimistic concurrency version control, secure image asset uploads.
12. **Saved Drafts**: Centralized library supporting search, type filter, sort, edit, duplicate, copy, export, and move-to-project.
13. **Creator Reports & PDF Export**: Recharts trends + downloadable server-generated PDFKit report (clearly separating internal workspace usage from external social metrics).
14. **Real-Time Collaboration**: Email invitations, accept/decline, member role management (owner/editor/viewer), Firestore-synced project chat.
15. **Notifications & Global Search**: Real-time unread notification bell + `Cmd/Ctrl + K` workspace search.
16. **Single-Admin Dashboard**: Server-verified Firebase custom claims, system health, user management, disable/enable accounts, administrative audit logs.

## Security Guarantees

- **Server-only secrets**: AI provider keys and Firebase Admin private keys belong only in server environment variables; environment example files contain blank placeholders.
- **No fake fallbacks**: Missing credentials return explicit `503` errors and honest UI banners rather than mocked AI responses or fake logins.
- **Strict ownership**: Every REST endpoint verifies Firebase ID tokens and resource ownership; `firestore.rules` and `storage.rules` enforce database/storage isolation.
- **Upload protection**: Image uploads are limited to 5 MB and caption videos to 500 MB; both use MIME allowlists and binary signature checks. Caption videos use temporary disk storage and are removed after Gemini analysis.

## Quick Start

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment files
cp server/.env.example server/.env
cp client/.env.example client/.env
# Configure local Ollama or a hosted AI endpoint, then add Firebase credentials

# 3. Grant the single primary admin account (optional)
node server/src/scripts/setAdminClaim.js admin@example.com

# 4. Run backend (port 5000) & frontend (port 5173)
npm run dev:server
npm run dev:client

# 5. Run automated tests & production build
npm run test:server
npm run build
```

See [docs/SETUP.md](docs/SETUP.md), [docs/API.md](docs/API.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for complete guides.
