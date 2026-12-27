import { getAuth, getFirestore } from '../config/firebase.js';
import { env, getEffectiveAuthMode } from '../config/env.js';
import { getLocalDb } from '../config/sqlite.js';
import { verifyLocalToken } from '../services/localAuthService.js';
import { AppError } from '../utils/appError.js';

export function isDesignatedAdmin(decodedToken) {
  if (!decodedToken) return false;
  if (decodedToken.role === 'admin' || decodedToken.admin === true) return true;
  if (env.adminUid && (decodedToken.uid === env.adminUid || decodedToken.sub === env.adminUid)) return true;
  if (env.adminEmail && decodedToken.email?.toLowerCase() === env.adminEmail) return true;
  return false;
}

export async function requireAuth(req, _res, next) {
  try {
    const mode = getEffectiveAuthMode();
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required.', 401, 'AUTH_TOKEN_MISSING'));
    }

    const token = header.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is empty.', 401, 'AUTH_TOKEN_INVALID'));
    }

    if (mode === 'local') {
      let decoded;
      try {
        decoded = verifyLocalToken(token);
      } catch (err) {
        if (err.name === 'TokenExpiredError') {
          return next(new AppError('Session expired. Please sign in again.', 401, 'AUTH_TOKEN_EXPIRED'));
        }
        return next(new AppError('Invalid authentication token.', 401, 'AUTH_TOKEN_INVALID'));
      }

      const db = getLocalDb();
      const userSnap = await db.collection('users').doc(decoded.sub).get();
      if (!userSnap.exists) {
        return next(new AppError('Account no longer exists.', 401, 'USER_NOT_FOUND'));
      }
      const user = userSnap.data();
      if (user.status === 'disabled') {
        return next(new AppError('Your account has been disabled by an administrator.', 403, 'ACCOUNT_DISABLED'));
      }
      if ((user.tokenVersion || 1) !== (decoded.tv || 1)) {
        return next(new AppError('Session invalidated. Please sign in again.', 401, 'AUTH_TOKEN_REVOKED'));
      }

      const isAdmin =
        user.role === 'admin' &&
        (!env.adminEmail || user.email?.toLowerCase() === env.adminEmail);

      req.user = {
        uid: user.uid,
        email: user.email || null,
        emailVerified: true,
        name: user.displayName || null,
        picture: user.photoURL || null,
        isAdmin,
        mode: 'local',
        claims: decoded,
      };
      return next();
    }

    // Firebase Auth Mode
    const auth = getAuth();
    if (!auth) {
      return next(
        new AppError(
          'Firebase Admin SDK is not configured on the server. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in server/.env, or switch to AUTH_MODE=local.',
          503,
          'FIREBASE_ADMIN_NOT_CONFIGURED'
        )
      );
    }

    let decoded;
    try {
      decoded = await auth.verifyIdToken(token, true);
    } catch (error) {
      console.error('[Auth] Firebase ID-token verification failed:', {
        code: error.code || null,
        message: error.message || null,
      });
      if (error.code === 'auth/id-token-expired') {
        return next(new AppError('Session expired. Please sign in again.', 401, 'AUTH_TOKEN_EXPIRED'));
      }
      if (error.code === 'auth/id-token-revoked') {
        return next(new AppError('Session revoked. Please sign in again.', 401, 'AUTH_TOKEN_REVOKED'));
      }
      return next(
        new AppError('Invalid authentication token.', 401, 'AUTH_TOKEN_INVALID', {
          firebaseCode: error.code || null,
        })
      );
    }

    const db = getFirestore();
    if (db) {
      try {
        const userSnap = await db.collection('users').doc(decoded.uid).get();
        if (userSnap.exists && userSnap.data()?.status === 'disabled') {
          return next(new AppError('Your account has been disabled by an administrator.', 403, 'ACCOUNT_DISABLED'));
        }
      } catch (error) {
        console.error('[Auth] Unable to check Firebase account status:', error.message);
        return next(
          new AppError(
            'Firebase account status is temporarily unavailable. Check that Cloud Firestore is enabled.',
            503,
            'FIRESTORE_UNAVAILABLE'
          )
        );
      }
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email || null,
      emailVerified: Boolean(decoded.email_verified),
      name: decoded.name || null,
      picture: decoded.picture || null,
      isAdmin: isDesignatedAdmin(decoded),
      mode: 'firebase',
      claims: decoded,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
  }
  if (!req.user.isAdmin) {
    return next(new AppError('Administrator privileges are required for this action.', 403, 'FORBIDDEN_ADMIN_ONLY'));
  }
  return next();
}
