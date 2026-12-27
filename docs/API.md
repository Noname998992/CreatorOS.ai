# CreatorOS.ai — REST API Reference

Base URL: `http://localhost:5000/api` (development) or `https://<your-render-service>.onrender.com/api` (production).

All endpoints except `/api/health` require:
```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

---

## Health
- `GET /api/health` — Returns service uptime and safe integration readiness flags (no secrets). `status` is `degraded` when Firebase mode is selected but Firebase Admin has not initialized; `firebaseAdminConfigured` only indicates that non-placeholder credentials are present.

## Auth & Users
- `GET /api/auth/session` — Verifies current ID token and returns `{ uid, email, emailVerified, isAdmin }`.
- `GET /api/users/me` — Fetches or initializes the authenticated user's profile.
- `PATCH /api/users/me` — Updates displayName, niche, bio, photoURL, and preferences (blocks `role`/`status` escalation).
- `DELETE /api/users/me` — Deletes the authenticated user's profile, personal collections, and Firebase Auth account.
- `GET /api/users/dashboard` — Returns live aggregated KPIs, 7-day productivity series, category distribution, recent projects, upcoming calendar items, and recent activities.

## AI Tools (Rate-limited per user, server-side Gemini)
- `POST /api/ai/chat` — Sends a chat message. Supports `stream: true` (Server-Sent Events: `meta`, `chunk`, `done`, `error`). Persists conversation & messages in Firestore.
- `GET /api/ai/conversations` — Lists user's conversations.
- `GET /api/ai/conversations/:id` — Returns conversation metadata and message history.
- `PATCH /api/ai/conversations/:id` — Renames a conversation.
- `DELETE /api/ai/conversations/:id` — Deletes a conversation and its messages.
- `POST /api/ai/captions` — Generates structured caption variations with hashtags, CTA, and explanations. Accepts JSON or multipart form data with a JSON `payload` field and optional `video` file (MP4/MOV/WebM, max 500 MB); videos are temporarily uploaded to Gemini for analysis, then deleted from Gemini and CreatorOS temporary storage after processing.
- `POST /api/ai/hooks` — Generates scroll-stopping hooks with categories, openings, and transitions.
- `POST /api/ai/scripts` — Generates a 7-part video script, or regenerates one section when `regenerateSection` is supplied.
- `POST /api/ai/ideas` — Generates strategic content ideas (never claimed as real-time trend data).
- `POST /api/ai/analyze` — Runs deterministic text signals + 7-dimension AI-assisted quality rubric (heuristic estimate, not virality prediction).

## Projects
- `GET /api/projects?status=&search=` — Lists owned & shared projects.
- `GET /api/projects/:id` — Fetches project details + linked drafts.
- `POST /api/projects` — Creates a new project (`version: 1`).
- `PATCH /api/projects/:id` — Updates a project (enforces editor/owner role & optimistic concurrency via `expectedVersion`).
- `DELETE /api/projects/:id` — Owner-only project deletion.

## Saved Drafts
- `GET /api/drafts?type=&search=&projectId=` — Lists user's saved drafts.
- `POST /api/drafts` — Saves a draft.
- `PATCH /api/drafts/:id` — Updates a draft or moves it into a project.
- `POST /api/drafts/:id/duplicate` — Duplicates a draft.
- `DELETE /api/drafts/:id` — Deletes a draft.

## Content Calendar
- `GET /api/calendar` — Lists user's scheduled planning entries.
- `POST /api/calendar` — Creates an entry.
- `PATCH /api/calendar/:id` — Updates an entry.
- `DELETE /api/calendar/:id` — Deletes an entry.

## Reports & PDF Export
- `GET /api/reports?days=30` — Internal workspace analytics summary.
- `GET /api/reports/export/pdf?days=30` — Streams a downloadable PDF report generated via PDFKit.

## Collaboration
- `GET /api/collaborations` — Returns sent invitations, received invitations, and accessible projects.
- `POST /api/collaborations/invite` — Sends an email invitation (`editor` or `viewer`) and creates a notification.
- `POST /api/collaborations/invitations/:id/respond` — Accepts or rejects an invitation.
- `DELETE /api/collaborations/projects/:projectId/members/:memberUid` — Removes a collaborator.
- `GET /api/collaborations/projects/:projectId/messages` — Lists shared project messages.
- `POST /api/collaborations/messages` — Posts a real-time message to a shared project.

## Notifications, Search & Uploads
- `GET /api/notifications` — Lists user notifications + `unreadCount`.
- `PATCH /api/notifications/read-all` — Marks all as read.
- `PATCH /api/notifications/:id/read` — Marks single notification read.
- `DELETE /api/notifications/:id` — Deletes notification.
- `GET /api/search?q=&type=all` — Ownership-scoped global search across projects, drafts, conversations, and calendar.
- `POST /api/uploads` — Multipart image upload (`file` field; JPEG/PNG/WEBP/GIF; max 5 MB; magic-byte check) to Firebase Storage.
- `DELETE /api/uploads/:id` — Owner-only asset deletion.

## Admin (Single designated primary administrator; verified via custom claims)
- `GET /api/admin/overview` — Platform metrics, tool breakdown, system health, recent admin logs.
- `GET /api/admin/users?search=` — Lists administrative user metadata (no private conversations).
- `PATCH /api/admin/users/:uid/status` — Disables or re-enables a user account and revokes active tokens.
- `GET /api/admin/logs` — Lists administrative audit logs.
