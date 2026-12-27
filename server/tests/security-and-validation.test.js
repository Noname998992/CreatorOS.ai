import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';

// Configure isolated temporary SQLite DB and env-based single admin BEFORE importing app
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'creatoros-test-'));
const tempDb = path.join(tempDir, 'test.sqlite');
const ADMIN_EMAIL = 'owner-admin@creatoros-test.local';
const ADMIN_PASS = 'AdminTest#98765';
process.env.NODE_ENV = 'test';
process.env.AUTH_MODE = 'local';
process.env.SQLITE_PATH = tempDb;
process.env.JWT_SECRET = 'test-only-random-secret-key-for-unit-tests-1234567890';
process.env.ADMIN_EMAIL = ADMIN_EMAIL;
process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(ADMIN_PASS, 10);

const { default: app } = await import('../src/app.js');
const { env, isFirebaseAdminConfigured } = await import('../src/config/env.js');
const { parseSafeJson, sanitizeFilename, stripControlChars } = await import('../src/utils/sanitize.js');
const {
  computeTextSignals,
  withTemporaryGeminiVideo,
} = await import('../src/services/geminiService.js');
const { buildCaptionPrompt } = await import('../src/services/promptTemplates.js');
const { validateMagicBytes } = await import('../src/controllers/uploadController.js');
const {
  MAX_CAPTION_VIDEO_BYTES,
  validateCaptionVideoSignature,
} = await import('../src/utils/captionVideo.js');
const { getLocalDb } = await import('../src/config/sqlite.js');
const { isDesignatedAdmin } = await import('../src/middleware/auth.js');
const {
  captionRequestSchema,
  hookRequestSchema,
  scriptRequestSchema,
  ideasRequestSchema,
  analyzeRequestSchema,
  chatRequestSchema,
} = await import('../src/validators/aiValidation.js');
const {
  projectSchema,
  draftSchema,
  calendarEntrySchema,
  inviteCollaboratorSchema,
} = await import('../src/validators/workspaceValidation.js');

test('Firebase Admin example placeholder is not treated as configured', () => {
  const originalPrivateKey = env.firebasePrivateKey;
  env.firebasePrivateKey = '-----BEGIN PRIVATE KEY-----\\nYOUR_KEY_HERE\\n-----END PRIVATE KEY-----\\n';
  try {
    assert.equal(isFirebaseAdminConfigured(), false);
  } finally {
    env.firebasePrivateKey = originalPrivateKey;
  }
});

function startTestServer() {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Health endpoint returns safe status and active authMode without secrets', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'operational');
    assert.equal(body.authMode, 'local');
    assert.equal(body.integrations.localAdminConfigured, true);
    assert.equal(body.integrations.firebaseAdmin, false);
    assert.equal('adminPasswordHash' in body, false);
    assert.equal('jwtSecret' in body, false);
    assert.equal('geminiApiKey' in body, false);
    assert.ok(res.headers.get('x-content-type-options'));
  } finally {
    server.close();
  }
});

test('Private routes reject unauthenticated calls with 401', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const endpoints = [
      { path: '/api/users/me', method: 'GET' },
      { path: '/api/projects', method: 'GET' },
      { path: '/api/drafts', method: 'GET' },
      { path: '/api/ai/chat', method: 'POST', body: { message: 'Hello' } },
      { path: '/api/admin/overview', method: 'GET' },
    ];
    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for ${ep.path}, got ${res.status}`);
    }
  } finally {
    server.close();
  }
});

test('Local SQLite auth, isolation, exclusive admin access, and privilege-escalation defense', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // 1. Nobody can register using the reserved admin email
    const reservedRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Fake Admin', email: ADMIN_EMAIL, password: 'Password123' }),
    });
    assert.equal(reservedRes.status, 403);

    // 2. Register an ordinary creator account
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Maya Creator', email: 'maya@example.com', password: 'Password123' }),
    });
    assert.equal(regRes.status, 201);
    const regJson = await regRes.json();
    const userToken = regJson.data.token;
    assert.equal(regJson.data.user.isAdmin, false);
    assert.equal(regJson.data.user.passwordHash, undefined);

    // 3. Ordinary user cannot escalate role via PATCH /api/users/me
    const escRes = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ displayName: 'Maya Reels', role: 'admin', status: 'active' }),
    });
    assert.equal(escRes.status, 200);
    const escJson = await escRes.json();
    assert.equal(escJson.data.role, 'user');
    assert.equal(escJson.data.isAdmin, false);

    // 4. Ordinary user is strictly blocked from admin panel APIs
    const forbidAdmin = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(forbidAdmin.status, 403);

    // 5. Ordinary user can create project, save draft, and load live dashboard stats
    const projRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ title: 'Instagram Growth Series', platform: 'Instagram', status: 'In Progress' }),
    });
    assert.equal(projRes.status, 201);

    const draftRes = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ title: 'PAS Reel Hook', type: 'hook', content: { hook: 'Stop scrolling!' } }),
    });
    assert.equal(draftRes.status, 201);

    const dashRes = await fetch(`${baseUrl}/api/users/dashboard`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(dashRes.status, 200);
    const dashJson = await dashRes.json();
    assert.equal(dashJson.data.totals.projects, 1);
    assert.equal(dashJson.data.totals.drafts, 1);

    // 6. Wrong admin password fails cleanly
    const badAdminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: 'WrongPassword!' }),
    });
    assert.equal(badAdminRes.status, 401);

    // 7. Real exclusive admin login succeeds and reads privacy-safe admin overview & users
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASS }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminLogin = await adminLoginRes.json();
    assert.equal(adminLogin.data.user.isAdmin, true);
    const adminToken = adminLogin.data.token;

    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(overviewRes.status, 200);
    const overviewJson = await overviewRes.json();
    assert.equal(overviewJson.data.metrics.totalUsers, 2);
    assert.equal(overviewJson.data.metrics.totalProjects, 1);
    assert.equal(overviewJson.data.metrics.totalDrafts, 1);

    // 8. Admin disables ordinary user -> existing JWT is immediately rejected
    const mayaUid = regJson.data.user.uid;
    const disableRes = await fetch(`${baseUrl}/api/admin/users/${mayaUid}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'disabled', reason: 'Test disable' }),
    });
    assert.equal(disableRes.status, 200);

    const revokedCheck = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.ok(revokedCheck.status === 401 || revokedCheck.status === 403);
  } finally {
    server.close();
  }
});

test('Caption video uploads enforce size and file signature before generation', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    assert.equal(MAX_CAPTION_VIDEO_BYTES, 500 * 1024 * 1024);
    const existingTempFiles = new Set(
      fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith('creatoros-caption-'))
    );

    const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Video Test',
        email: 'video-caption@example.com',
        password: 'VideoTest123',
      }),
    });
    assert.equal(registerResponse.status, 201);
    const { data: { token } } = await registerResponse.json();

    async function uploadVideo(buffer, payload = { topic: 'A campus-life Reel' }) {
      const form = new FormData();
      form.append('payload', JSON.stringify(payload));
      form.append('video', new Blob([buffer], { type: 'video/mp4' }), 'clip.mp4');
      return fetch(`${baseUrl}/api/ai/captions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
    }

    const invalidSignature = await uploadVideo(Buffer.from('not a real video'));
    assert.equal(invalidSignature.status, 400);
    assert.equal((await invalidSignature.json()).error.code, 'INVALID_FILE_SIGNATURE');

    const originalGeminiApiKey = env.geminiApiKey;
    env.geminiApiKey = '';
    try {
      const validVideo = await uploadVideo(Buffer.from('0000ftypisom'), {
        topic: '',
        videoNotes: 'Highlight the lighting setup.',
      });
      assert.equal(validVideo.status, 503);
      assert.equal((await validVideo.json()).error.code, 'GEMINI_NOT_CONFIGURED');
    } finally {
      env.geminiApiKey = originalGeminiApiKey;
    }

    const newTempFiles = fs.readdirSync(os.tmpdir())
      .filter((name) => name.startsWith('creatoros-caption-') && !existingTempFiles.has(name));
    assert.deepEqual(newTempFiles, []);
  } finally {
    server.close();
  }
});

test('Unknown route returns structured 404 JSON', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, 'NOT_FOUND');
  } finally {
    server.close();
  }
});

test('Sanitize utilities, magic byte check, admin guard, and deterministic signals', () => {
  assert.equal(sanitizeFilename('../../etc/passwd'), '.._.._etc_passwd');
  assert.equal(stripControlChars('hello\u0000world'), 'helloworld');
  assert.deepEqual(parseSafeJson('```json\n{"ok":true,"count":3}\n```'), { ok: true, count: 3 });
  assert.throws(() => parseSafeJson('not json'));

  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const fakeScript = Buffer.from('#!/bin/bash\nrm -rf /');
  assert.equal(validateMagicBytes(pngBytes, 'image/png'), true);
  assert.equal(validateMagicBytes(fakeScript, 'image/png'), false);

  const mp4Bytes = Buffer.from('0000ftypisom');
  const webmBytes = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00]);
  assert.equal(validateCaptionVideoSignature(mp4Bytes, 'video/mp4'), true);
  assert.equal(validateCaptionVideoSignature(mp4Bytes, 'video/quicktime'), true);
  assert.equal(validateCaptionVideoSignature(webmBytes, 'video/webm'), true);
  assert.equal(validateCaptionVideoSignature(fakeScript, 'video/mp4'), false);
  assert.equal(validateCaptionVideoSignature(mp4Bytes, 'video/webm'), false);

  assert.equal(isDesignatedAdmin({ uid: 'u1', role: 'user' }), false);
  assert.equal(isDesignatedAdmin({ uid: 'a1', role: 'admin' }), true);

  const signals = computeTextSignals({
    caption: 'Are you wasting hours editing Reels? Save this!\nComment GUIDE below.',
    hashtags: '#reels #creators #editing',
    hook: 'Stop editing like it is 2020.',
  });
  assert.equal(signals.hasQuestion, true);
  assert.equal(signals.hasCTAKeyword, true);
  assert.equal(signals.hashtagCount, 3);
});

test('Caption prompts include creator notes and ground claims in an attached video', () => {
  const prompt = buildCaptionPrompt({
    topic: 'Behind the scenes',
    platform: 'Instagram',
    audience: 'New creators',
    niche: 'Video production',
    tone: 'Casual',
    language: 'English',
    length: 'Medium',
    includeHashtags: true,
    hashtagCount: 5,
    includeCTA: true,
    ctaStyle: 'Ask viewers to save',
    variations: 2,
    hasVideo: true,
    videoNotes: 'Highlight the lighting setup.',
  });

  assert.match(prompt, /Analyze the clip and ground descriptions/);
  assert.match(prompt, /Highlight the lighting setup\./);
  assert.match(prompt, /Do not invent people, actions, dialogue, products, or outcomes/);
});

test('Temporary Gemini video is retained through analysis and deleted on success or failure', async () => {
  const events = [];
  const filesClient = {
    files: {
      upload: async ({ file }) => {
        events.push(`upload:${file}`);
        return { name: 'files/temp-video', uri: 'https://example.test/temp-video', mimeType: 'video/mp4' };
      },
      get: async ({ name }) => {
        events.push(`get:${name}`);
        return { name, state: 'ACTIVE' };
      },
      delete: async ({ name }) => {
        events.push(`delete:${name}`);
      },
    },
  };
  const video = { path: 'temporary-video.mp4', mimetype: 'video/mp4' };

  const response = await withTemporaryGeminiVideo(filesClient, video, async (media) => {
    events.push(`analyze:${media.uri}`);
    assert.equal(media.mimeType, 'video/mp4');
    return 'caption result';
  });
  assert.equal(response, 'caption result');
  assert.deepEqual(events, [
    'upload:temporary-video.mp4',
    'get:files/temp-video',
    'analyze:https://example.test/temp-video',
    'delete:files/temp-video',
  ]);

  events.length = 0;
  await assert.rejects(
    withTemporaryGeminiVideo(filesClient, video, async () => {
      events.push('analyze:failed');
      throw new Error('generation failed');
    }),
    (error) => error.code === 'GEMINI_ERROR'
  );
  assert.equal(events.at(-1), 'delete:files/temp-video');
});

test('Zod schemas validate influencer frameworks (PAS, AIDA, Contrarian, Story-Loop, POV, Listicle)', () => {
  for (const fw of ['Open', 'PAS', 'AIDA', 'Contrarian', 'Story-Loop', 'POV', 'Listicle']) {
    assert.equal(hookRequestSchema.safeParse({ topic: 'Reels growth tips', framework: fw }).success, true);
    assert.equal(scriptRequestSchema.safeParse({ topic: '60s creator script', framework: fw }).success, true);
  }
  assert.equal(hookRequestSchema.safeParse({ topic: 'Reels growth tips', framework: 'InvalidFW' }).success, false);
  assert.equal(chatRequestSchema.safeParse({ message: '' }).success, false);
  assert.equal(captionRequestSchema.safeParse({ topic: 'Coding routine' }).success, true);
  assert.equal(
    captionRequestSchema.safeParse({ topic: 'Coding routine', videoNotes: 'Emphasize the study setup.' }).success,
    true
  );
  assert.equal(captionRequestSchema.safeParse({ topic: 'Coding routine', videoNotes: 'x'.repeat(1001) }).success, false);
  assert.equal(ideasRequestSchema.safeParse({ niche: 'Tech Reviews' }).success, true);
  assert.equal(analyzeRequestSchema.safeParse({ caption: 'short' }).success, false);
  assert.equal(projectSchema.safeParse({ title: 'Q1 Launch' }).success, true);
  assert.equal(draftSchema.safeParse({ title: 'Draft 1', type: 'caption', content: 'hi' }).success, true);
  assert.equal(calendarEntrySchema.safeParse({ title: 'Post 1', scheduledAt: '2026-12-30T10:00' }).success, true);
  assert.equal(inviteCollaboratorSchema.safeParse({ projectId: 'p1', inviteeEmail: 'bad' }).success, false);
});

test.after(() => {
  getLocalDb().db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
