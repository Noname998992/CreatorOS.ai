import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb, serverTimestamp, logActivity } from '../services/firestoreService.js';

export async function listDrafts(req, res, next) {
  try {
    const db = requireDb();
    const { type, search, projectId } = req.query;
    const snap = await db
      .collection('drafts')
      .where('userId', '==', req.user.uid)
      .orderBy('updatedAt', 'desc')
      .limit(150)
      .get();

    let items = snap.docs.map(serializeDoc);
    if (type && type !== 'all') items = items.filter((d) => d.type === type);
    if (projectId) items = items.filter((d) => d.projectId === projectId);
    if (search) {
      const q = String(search).toLowerCase();
      items = items.filter(
        (d) =>
          d.title?.toLowerCase().includes(q) ||
          d.plainText?.toLowerCase().includes(q) ||
          (d.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return sendSuccess(res, items);
  } catch (error) {
    return next(error);
  }
}

export async function createDraft(req, res, next) {
  try {
    const db = requireDb();
    const { title, type, content, plainText, platform, tags, projectId } = req.validatedBody;
    const computedText =
      plainText || (typeof content === 'string' ? content : JSON.stringify(content, null, 2));

    const ref = await db.collection('drafts').add({
      userId: req.user.uid,
      title,
      type,
      content,
      plainText: computedText.slice(0, 30000),
      platform,
      tags,
      projectId: projectId || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await ref.get();
    await logActivity({
      userId: req.user.uid,
      type: 'draft',
      action: 'saved_draft',
      title,
      metadata: { draftId: ref.id, draftType: type },
    });
    return sendSuccess(res, serializeDoc(snap), 'Draft saved.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function updateDraft(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('drafts').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Draft not found.', 404, 'DRAFT_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const updates = { ...req.validatedBody, updatedAt: serverTimestamp() };
    delete updates.userId;
    await ref.update(updates);
    const updated = await ref.get();
    return sendSuccess(res, serializeDoc(updated), 'Draft updated.');
  } catch (error) {
    return next(error);
  }
}

export async function duplicateDraft(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db.collection('drafts').doc(req.params.id).get();
    if (!snap.exists) {
      return next(new AppError('Draft not found.', 404, 'DRAFT_NOT_FOUND'));
    }
    const data = snap.data();
    if (data.userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const ref = await db.collection('drafts').add({
      ...data,
      title: `${data.title} (Copy)`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await ref.get();
    return sendSuccess(res, serializeDoc(created), 'Draft duplicated.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function deleteDraft(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('drafts').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Draft not found.', 404, 'DRAFT_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    await ref.delete();
    return sendSuccess(res, { id: req.params.id }, 'Draft deleted.');
  } catch (error) {
    return next(error);
  }
}
