import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb } from '../services/firestoreService.js';

export async function listNotifications(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db
      .collection('notifications')
      .where('userId', '==', req.user.uid)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    const items = snap.docs.map(serializeDoc);
    const unreadCount = items.filter((n) => !n.read).length;
    return sendSuccess(res, { items, unreadCount });
  } catch (error) {
    return next(error);
  }
}

export async function markAsRead(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('notifications').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    await ref.update({ read: true });
    return sendSuccess(res, { id: req.params.id, read: true }, 'Marked as read.');
  } catch (error) {
    return next(error);
  }
}

export async function markAllAsRead(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db
      .collection('notifications')
      .where('userId', '==', req.user.uid)
      .where('read', '==', false)
      .limit(200)
      .get();
    if (!snap.empty) {
      const batch = db.batch();
      snap.docs.forEach((doc) => batch.update(doc.ref, { read: true }));
      await batch.commit();
    }
    return sendSuccess(res, { updated: snap.size }, 'All notifications marked as read.');
  } catch (error) {
    return next(error);
  }
}

export async function deleteNotification(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('notifications').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    await ref.delete();
    return sendSuccess(res, { id: req.params.id }, 'Notification deleted.');
  } catch (error) {
    return next(error);
  }
}
