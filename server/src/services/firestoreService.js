import admin from 'firebase-admin';
import { getFirestore } from '../config/firebase.js';
import { getEffectiveAuthMode } from '../config/env.js';
import {
  getLocalDb,
  SERVER_TIMESTAMP_SENTINEL,
  makeArrayUnion,
  makeArrayRemove,
} from '../config/sqlite.js';
import { AppError } from '../utils/appError.js';

export function getActiveDb() {
  if (getEffectiveAuthMode() === 'local') {
    return getLocalDb();
  }
  return getFirestore();
}

export function requireDb() {
  const db = getActiveDb();
  if (!db) {
    throw new AppError(
      'Firebase Firestore is not configured on the server. Add Firebase Admin credentials to server/.env or set AUTH_MODE=local.',
      503,
      'FIREBASE_ADMIN_NOT_CONFIGURED'
    );
  }
  return db;
}

export function serverTimestamp() {
  if (getEffectiveAuthMode() === 'local') {
    return SERVER_TIMESTAMP_SENTINEL;
  }
  return admin.firestore.FieldValue.serverTimestamp();
}

export function arrayUnion(...values) {
  if (getEffectiveAuthMode() === 'local') {
    return makeArrayUnion(values);
  }
  return admin.firestore.FieldValue.arrayUnion(...values);
}

export function arrayRemove(...values) {
  if (getEffectiveAuthMode() === 'local') {
    return makeArrayRemove(values);
  }
  return admin.firestore.FieldValue.arrayRemove(...values);
}

export async function logActivity({ userId, type, action, title, metadata = {} }) {
  try {
    const db = getActiveDb();
    if (!db || !userId) return;
    await db.collection('activities').add({
      userId,
      type,
      action,
      title: String(title || '').slice(0, 180),
      metadata,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[ActivityLog] Failed to record activity:', err.message);
  }
}

export async function createNotification({ userId, type, title, message, link = null, metadata = {} }) {
  try {
    const db = getActiveDb();
    if (!db || !userId) return;
    await db.collection('notifications').add({
      userId,
      type,
      title: String(title || '').slice(0, 140),
      message: String(message || '').slice(0, 500),
      link,
      metadata,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[Notification] Failed to create notification:', err.message);
  }
}

export async function recordGeneratedContent({ userId, toolType, promptSummary, output, usage = null }) {
  const db = requireDb();
  const ref = await db.collection('generatedContent').add({
    userId,
    toolType,
    promptSummary: String(promptSummary || '').slice(0, 300),
    output,
    usage: usage
      ? {
          promptTokenCount: usage.promptTokenCount ?? null,
          candidatesTokenCount: usage.candidatesTokenCount ?? null,
          totalTokenCount: usage.totalTokenCount ?? null,
        }
      : null,
    createdAt: serverTimestamp(),
  });
  await logActivity({
    userId,
    type: 'ai',
    action: `generated_${toolType}`,
    title: String(promptSummary || `Generated ${toolType}`).slice(0, 120),
    metadata: { toolType, contentId: ref.id },
  });
  return ref.id;
}

export async function logAdminAction({ adminUid, adminEmail, action, targetUid = null, details = {} }) {
  try {
    const db = getActiveDb();
    if (!db) return;
    await db.collection('adminLogs').add({
      adminUid,
      adminEmail,
      action,
      targetUid,
      details,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[AdminLog] Failed to record admin action:', err.message);
  }
}
