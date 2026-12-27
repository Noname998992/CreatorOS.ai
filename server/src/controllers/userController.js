import { getAuth } from '../config/firebase.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb, serverTimestamp, logActivity } from '../services/firestoreService.js';

function stripPrivateFields(doc) {
  const { passwordHash: _ph, tokenVersion: _tv, ...safe } = doc || {};
  return safe;
}

export async function getMe(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('users').doc(req.user.uid);
    let snap = await ref.get();

    if (!snap.exists) {
      const initialProfile = {
        uid: req.user.uid,
        email: req.user.email || '',
        displayName: req.user.name || req.user.email?.split('@')[0] || 'Creator',
        photoURL: req.user.picture || '',
        niche: '',
        bio: '',
        role: req.user.isAdmin ? 'admin' : 'user',
        status: 'active',
        preferences: {
          theme: 'dark',
          language: 'English',
          defaultPlatform: 'Instagram',
          defaultTone: 'Casual',
          notificationsEnabled: true,
          emailUpdates: false,
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await ref.set(initialProfile);
      snap = await ref.get();
    }

    const profile = stripPrivateFields(serializeDoc(snap));
    profile.isAdmin = req.user.isAdmin;
    return sendSuccess(res, profile);
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('users').doc(req.user.uid);
    const allowed = { ...req.validatedBody, updatedAt: serverTimestamp() };
    // Never allow users to escalate their own role or account status
    delete allowed.role;
    delete allowed.status;
    delete allowed.isAdmin;
    delete allowed.passwordHash;
    delete allowed.tokenVersion;

    await ref.set(allowed, { merge: true });

    if (req.user.mode !== 'local' && req.validatedBody.displayName) {
      const auth = getAuth();
      if (auth) {
        await auth.updateUser(req.user.uid, { displayName: req.validatedBody.displayName }).catch(() => {});
      }
    }

    const updated = await ref.get();
    await logActivity({
      userId: req.user.uid,
      type: 'account',
      action: 'updated_profile',
      title: 'Updated creator profile settings',
    });

    const data = stripPrivateFields(serializeDoc(updated));
    data.isAdmin = req.user.isAdmin;
    return sendSuccess(res, data, 'Profile updated.');
  } catch (error) {
    return next(error);
  }
}

export async function deleteMe(req, res, next) {
  try {
    if (req.user.isAdmin) {
      return next(new AppError('The primary administrator account cannot be self-deleted.', 400, 'ADMIN_DELETE_BLOCKED'));
    }
    const db = requireDb();
    const uid = req.user.uid;

    // Delete user-owned collections in batches
    const collections = [
      'projects',
      'drafts',
      'conversations',
      'messages',
      'generatedContent',
      'contentCalendar',
      'notifications',
      'activities',
    ];

    for (const col of collections) {
      const field = col === 'projects' ? 'ownerId' : 'userId';
      const snap = await db.collection(col).where(field, '==', uid).limit(400).get();
      if (!snap.empty) {
        const batch = db.batch();
        snap.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }

    await db.collection('users').doc(uid).delete();
    if (req.user.mode !== 'local') {
      const auth = getAuth();
      if (auth) await auth.deleteUser(uid);
    }

    return sendSuccess(res, null, 'Account and personal workspace data deleted.');
  } catch (error) {
    return next(new AppError('Failed to delete account. Please re-authenticate and try again.', 500, 'ACCOUNT_DELETE_FAILED'));
  }
}

export async function getDashboardSummary(req, res, next) {
  try {
    const db = requireDb();
    const uid = req.user.uid;

    const [genSnap, draftsSnap, projectsSnap, calendarSnap, activitiesSnap] = await Promise.all([
      db.collection('generatedContent').where('userId', '==', uid).orderBy('createdAt', 'desc').limit(100).get(),
      db.collection('drafts').where('userId', '==', uid).orderBy('updatedAt', 'desc').limit(100).get(),
      db.collection('projects').where('memberIds', 'array-contains', uid).orderBy('updatedAt', 'desc').limit(50).get(),
      db.collection('contentCalendar').where('userId', '==', uid).orderBy('scheduledAt', 'asc').limit(50).get(),
      db.collection('activities').where('userId', '==', uid).orderBy('createdAt', 'desc').limit(12).get(),
    ]);

    const generations = genSnap.docs.map(serializeDoc);
    const drafts = draftsSnap.docs.map(serializeDoc);
    const projects = projectsSnap.docs.map(serializeDoc);
    const calendar = calendarSnap.docs.map(serializeDoc);
    const activities = activitiesSnap.docs.map(serializeDoc);

    // Build category distribution
    const categoryCounts = {};
    for (const item of generations) {
      const key = item.toolType || 'other';
      categoryCounts[key] = (categoryCounts[key] || 0) + 1;
    }

    // Build last 7 days productivity series
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ date: key, day: label, generations: 0, drafts: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.date, d]));
    for (const item of generations) {
      const k = item.createdAt?.slice(0, 10);
      if (dayMap.has(k)) dayMap.get(k).generations += 1;
    }
    for (const item of drafts) {
      const k = item.createdAt?.slice(0, 10);
      if (dayMap.has(k)) dayMap.get(k).drafts += 1;
    }

    const upcoming = calendar
      .filter((entry) => entry.status !== 'Published' && entry.scheduledAt >= new Date().toISOString().slice(0, 10))
      .slice(0, 5);

    return sendSuccess(res, {
      totals: {
        generations: generations.length,
        drafts: drafts.length,
        projects: projects.length,
        scheduled: upcoming.length,
      },
      categoryDistribution: Object.entries(categoryCounts).map(([name, value]) => ({ name, value })),
      weeklyProductivity: days,
      recentProjects: projects.slice(0, 4),
      recentDrafts: drafts.slice(0, 4),
      upcomingCalendar: upcoming,
      recentActivities: activities,
    });
  } catch (error) {
    return next(error);
  }
}
