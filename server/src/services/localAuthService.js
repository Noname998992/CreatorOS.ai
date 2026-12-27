import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env, isLocalAdminConfigured } from '../config/env.js';
import { getLocalDb } from '../config/sqlite.js';
import { AppError } from '../utils/appError.js';

const BCRYPT_ROUNDS = 12;

function getSecret() {
  if (!env.jwtSecret) {
    throw new AppError(
      'JWT_SECRET is required in production when using local auth mode.',
      503,
      'JWT_SECRET_MISSING'
    );
  }
  return env.jwtSecret;
}

export async function ensureLocalAdminSeeded() {
  if (!isLocalAdminConfigured()) return false;
  const db = getLocalDb();
  const email = env.adminEmail.toLowerCase();

  const existing = await db.collection('users').where('email', '==', email).limit(1).get();
  const passwordHash =
    env.adminPasswordHash || (await bcrypt.hash(env.adminPassword, BCRYPT_ROUNDS));

  if (!existing.empty) {
    const doc = existing.docs[0];
    const data = doc.data();
    const updates = { role: 'admin', status: 'active' };
    if (env.adminPasswordHash && data.passwordHash !== env.adminPasswordHash) {
      updates.passwordHash = env.adminPasswordHash;
    }
    await doc.ref.update(updates);
    return true;
  }

  const uid = env.adminUid || `admin-${crypto.randomUUID().slice(0, 8)}`;
  await db.collection('users').doc(uid).set({
    uid,
    email,
    displayName: 'Administrator',
    photoURL: '',
    niche: 'Platform Admin',
    bio: 'Designated primary administrator account.',
    role: 'admin',
    status: 'active',
    passwordHash,
    tokenVersion: 1,
    preferences: {
      theme: 'dark',
      language: 'English',
      defaultPlatform: 'Instagram',
      defaultTone: 'Professional',
      notificationsEnabled: true,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  return true;
}

export function sanitizeLocalUser(data) {
  if (!data) return null;
  const { passwordHash: _removed, tokenVersion: _tv, ...safe } = data;
  return {
    ...safe,
    isAdmin: safe.role === 'admin',
  };
}

export function signLocalToken(user) {
  return jwt.sign(
    {
      sub: user.uid,
      email: user.email,
      name: user.displayName,
      role: user.role === 'admin' ? 'admin' : 'user',
      tv: user.tokenVersion || 1,
      mode: 'local',
    },
    getSecret(),
    { expiresIn: env.jwtExpiresIn }
  );
}

export function verifyLocalToken(token) {
  return jwt.verify(token, getSecret());
}

export async function registerLocalUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (env.adminEmail && normalizedEmail === env.adminEmail.toLowerCase()) {
    throw new AppError(
      'This email is reserved for the designated administrator account.',
      403,
      'RESERVED_ADMIN_EMAIL'
    );
  }

  const db = getLocalDb();
  const existing = await db.collection('users').where('email', '==', normalizedEmail).limit(1).get();
  if (!existing.empty) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const uid = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const now = new Date().toISOString();

  const user = {
    uid,
    email: normalizedEmail,
    displayName: name.trim(),
    photoURL: '',
    niche: '',
    bio: '',
    role: 'user', // Strictly non-admin for all public sign-ups
    status: 'active',
    passwordHash,
    tokenVersion: 1,
    emailVerified: true,
    preferences: {
      theme: 'dark',
      language: 'English',
      defaultPlatform: 'Instagram',
      defaultTone: 'Casual',
      notificationsEnabled: true,
      emailUpdates: false,
    },
    createdAt: now,
    updatedAt: now,
  };

  await db.collection('users').doc(uid).set(user);
  const token = signLocalToken(user);
  return { token, user: sanitizeLocalUser(user) };
}

export async function loginLocalUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  await ensureLocalAdminSeeded();

  const db = getLocalDb();
  const snap = await db.collection('users').where('email', '==', normalizedEmail).limit(1).get();
  if (snap.empty) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const doc = snap.docs[0];
  const user = doc.data();

  if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'disabled') {
    throw new AppError('Your account has been disabled by an administrator.', 403, 'ACCOUNT_DISABLED');
  }

  // Re-verify single admin privilege strictly against env ADMIN_EMAIL if configured
  const isAdmin =
    user.role === 'admin' &&
    (!env.adminEmail || normalizedEmail === env.adminEmail.toLowerCase());

  const token = signLocalToken({ ...user, role: isAdmin ? 'admin' : 'user' });
  return { token, user: sanitizeLocalUser({ ...user, role: isAdmin ? 'admin' : 'user' }) };
}

export async function revokeLocalSessions(uid) {
  const db = getLocalDb();
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) return;
  const currentTv = snap.data().tokenVersion || 1;
  await ref.update({ tokenVersion: currentTv + 1, updatedAt: new Date().toISOString() });
}

export async function changeLocalPassword(uid, currentPassword, newPassword) {
  const db = getLocalDb();
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new AppError('Account not found.', 404, 'USER_NOT_FOUND');

  const user = snap.data();
  const matches = user.passwordHash && (await bcrypt.compare(currentPassword, user.passwordHash));
  if (!matches) {
    throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await ref.update({
    passwordHash,
    tokenVersion: (user.tokenVersion || 1) + 1,
    updatedAt: new Date().toISOString(),
  });
  return signLocalToken({ ...user, tokenVersion: (user.tokenVersion || 1) + 1 });
}
