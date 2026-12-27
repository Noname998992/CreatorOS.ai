import { getAuth, getFirebaseStatus } from '../config/firebase.js';
import { getGeminiStatus as readGeminiStatus } from '../config/gemini.js';
import { getEffectiveAuthMode, isLocalAdminConfigured } from '../config/env.js';
import { revokeLocalSessions } from '../services/localAuthService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb, serverTimestamp, logAdminAction } from '../services/firestoreService.js';

export async function getAdminOverview(req, res, next) {
  try {
    const db = requireDb();
    const [usersSnap, projectsSnap, genSnap, draftsSnap, logsSnap] = await Promise.all([
      db.collection('users').limit(500).get(),
      db.collection('projects').limit(500).get(),
      db.collection('generatedContent').orderBy('createdAt', 'desc').limit(500).get(),
      db.collection('drafts').limit(500).get(),
      db.collection('adminLogs').orderBy('createdAt', 'desc').limit(20).get(),
    ]);

    const users = usersSnap.docs.map(serializeDoc);
    const activeUsers = users.filter((u) => u.status !== 'disabled').length;
    const disabledUsers = users.filter((u) => u.status === 'disabled').length;

    const toolBreakdown = {};
    genSnap.docs.forEach((doc) => {
      const t = doc.data().toolType || 'other';
      toolBreakdown[t] = (toolBreakdown[t] || 0) + 1;
    });

    return sendSuccess(res, {
      metrics: {
        totalUsers: users.length,
        activeUsers,
        disabledUsers,
        totalProjects: projectsSnap.size,
        totalGenerations: genSnap.size,
        totalDrafts: draftsSnap.size,
      },
      toolBreakdown: Object.entries(toolBreakdown).map(([name, count]) => ({ name, count })),
      systemHealth: {
        authMode: getEffectiveAuthMode(),
        localAdminConfigured: isLocalAdminConfigured(),
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        firebase: getFirebaseStatus(),
        gemini: readGeminiStatus(),
        timestamp: new Date().toISOString(),
      },
      recentAdminLogs: logsSnap.docs.map(serializeDoc),
    });
  } catch (error) {
    return next(error);
  }
}

export async function listAdminUsers(req, res, next) {
  try {
    const db = requireDb();
    const search = String(req.query.search || '').trim().toLowerCase();
    const snap = await db.collection('users').orderBy('createdAt', 'desc').limit(200).get();

    // Return only legitimate administrative fields (no private conversations/content)
    let users = snap.docs.map((doc) => {
      const d = serializeDoc(doc);
      return {
        uid: d.uid || d.id,
        email: d.email || '',
        displayName: d.displayName || '',
        niche: d.niche || '',
        role: d.role || 'user',
        status: d.status || 'active',
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      };
    });

    if (search) {
      users = users.filter(
        (u) =>
          u.email.toLowerCase().includes(search) ||
          u.displayName.toLowerCase().includes(search) ||
          u.uid.toLowerCase().includes(search)
      );
    }

    return sendSuccess(res, users);
  } catch (error) {
    return next(error);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const db = requireDb();
    const { uid } = req.params;
    const { status, reason } = req.validatedBody;

    if (uid === req.user.uid) {
      return next(new AppError('Administrators cannot disable their own account.', 400, 'SELF_ACTION_BLOCKED'));
    }

    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    }

    await userRef.update({ status, updatedAt: serverTimestamp() });
    if (req.user.mode === 'local') {
      if (status === 'disabled') {
        await revokeLocalSessions(uid);
      }
    } else {
      const auth = getAuth();
      if (auth) {
        await auth.updateUser(uid, { disabled: status === 'disabled' });
        if (status === 'disabled') {
          await auth.revokeRefreshTokens(uid);
        }
      }
    }

    await logAdminAction({
      adminUid: req.user.uid,
      adminEmail: req.user.email,
      action: status === 'disabled' ? 'DISABLE_USER' : 'ENABLE_USER',
      targetUid: uid,
      details: { reason },
    });

    return sendSuccess(res, { uid, status }, `User account ${status === 'disabled' ? 'disabled' : 're-enabled'}.`);
  } catch (error) {
    return next(error);
  }
}

export async function getAdminLogs(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db.collection('adminLogs').orderBy('createdAt', 'desc').limit(100).get();
    return sendSuccess(res, snap.docs.map(serializeDoc));
  } catch (error) {
    return next(error);
  }
}
