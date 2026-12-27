import admin from 'firebase-admin';
import { env, isFirebaseAdminConfigured } from './env.js';

let initialized = false;
let initError = null;

export function getFirebaseAdmin() {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  if (initialized && admin.apps.length > 0) {
    return admin;
  }

  try {
    const credential = admin.credential.cert({
      projectId: env.firebaseProjectId,
      clientEmail: env.firebaseClientEmail,
      privateKey: env.firebasePrivateKey,
    });

    const config = { credential };
    if (env.firebaseStorageBucket) {
      config.storageBucket = env.firebaseStorageBucket;
    }

    admin.initializeApp(config);
    initialized = true;
    initError = null;
    return admin;
  } catch (error) {
    initError = error.message;
    console.error('[Firebase Admin] Initialization failed:', error.message);
    return null;
  }
}

export function getFirestore() {
  const instance = getFirebaseAdmin();
  return instance ? instance.firestore() : null;
}

export function getAuth() {
  const instance = getFirebaseAdmin();
  return instance ? instance.auth() : null;
}

export function getStorageBucket() {
  const instance = getFirebaseAdmin();
  if (!instance || !env.firebaseStorageBucket) return null;
  return instance.storage().bucket();
}

export function getFirebaseStatus() {
  return {
    configured: isFirebaseAdminConfigured(),
    initialized: initialized && admin.apps.length > 0,
    storageConfigured: Boolean(env.firebaseStorageBucket),
    error: initError,
  };
}
