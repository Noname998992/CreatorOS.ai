import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb, serverTimestamp, logActivity } from '../services/firestoreService.js';

export async function listCalendarEntries(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db
      .collection('contentCalendar')
      .where('userId', '==', req.user.uid)
      .orderBy('scheduledAt', 'asc')
      .limit(200)
      .get();
    return sendSuccess(res, snap.docs.map(serializeDoc));
  } catch (error) {
    return next(error);
  }
}

export async function createCalendarEntry(req, res, next) {
  try {
    const db = requireDb();
    const ref = await db.collection('contentCalendar').add({
      ...req.validatedBody,
      userId: req.user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await ref.get();
    await logActivity({
      userId: req.user.uid,
      type: 'calendar',
      action: 'scheduled_content',
      title: req.validatedBody.title,
      metadata: { entryId: ref.id, platform: req.validatedBody.platform },
    });
    return sendSuccess(res, serializeDoc(snap), 'Content entry scheduled.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function updateCalendarEntry(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('contentCalendar').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Calendar entry not found.', 404, 'ENTRY_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const updates = { ...req.validatedBody, updatedAt: serverTimestamp() };
    delete updates.userId;
    await ref.update(updates);
    const updated = await ref.get();
    return sendSuccess(res, serializeDoc(updated), 'Calendar entry updated.');
  } catch (error) {
    return next(error);
  }
}

export async function deleteCalendarEntry(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('contentCalendar').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Calendar entry not found.', 404, 'ENTRY_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    await ref.delete();
    return sendSuccess(res, { id: req.params.id }, 'Calendar entry deleted.');
  } catch (error) {
    return next(error);
  }
}
