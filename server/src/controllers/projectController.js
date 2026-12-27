import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb, serverTimestamp, logActivity } from '../services/firestoreService.js';

function canAccessProject(project, uid) {
  return project.ownerId === uid || (Array.isArray(project.memberIds) && project.memberIds.includes(uid));
}

export async function listProjects(req, res, next) {
  try {
    const db = requireDb();
    const { status, search } = req.query;
    const snap = await db
      .collection('projects')
      .where('memberIds', 'array-contains', req.user.uid)
      .orderBy('updatedAt', 'desc')
      .limit(100)
      .get();

    let items = snap.docs.map(serializeDoc);
    if (status && status !== 'All') {
      items = items.filter((p) => p.status === status);
    }
    if (search) {
      const q = String(search).toLowerCase();
      items = items.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.category?.toLowerCase().includes(q)
      );
    }
    return sendSuccess(res, items);
  } catch (error) {
    return next(error);
  }
}

export async function getProject(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db.collection('projects').doc(req.params.id).get();
    if (!snap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    const project = serializeDoc(snap);
    if (!canAccessProject(project, req.user.uid)) {
      return next(new AppError('You do not have access to this project.', 403, 'FORBIDDEN'));
    }

    const draftsSnap = await db
      .collection('drafts')
      .where('projectId', '==', req.params.id)
      .orderBy('updatedAt', 'desc')
      .limit(50)
      .get();

    return sendSuccess(res, {
      ...project,
      drafts: draftsSnap.docs.map(serializeDoc),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createProject(req, res, next) {
  try {
    const db = requireDb();
    const payload = {
      ...req.validatedBody,
      ownerId: req.user.uid,
      ownerEmail: req.user.email || '',
      memberIds: [req.user.uid],
      members: [
        {
          uid: req.user.uid,
          email: req.user.email || '',
          role: 'owner',
        },
      ],
      assets: [],
      version: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const ref = await db.collection('projects').add(payload);
    const created = await ref.get();

    await logActivity({
      userId: req.user.uid,
      type: 'project',
      action: 'created_project',
      title: payload.title,
      metadata: { projectId: ref.id },
    });

    return sendSuccess(res, serializeDoc(created), 'Project created.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function updateProject(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('projects').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    const existing = snap.data();
    const member = (existing.members || []).find((m) => m.uid === req.user.uid);
    const isOwner = existing.ownerId === req.user.uid;
    if (!isOwner && (!member || member.role === 'viewer')) {
      return next(new AppError('You do not have permission to edit this project.', 403, 'FORBIDDEN'));
    }

    // Optimistic concurrency check when version is supplied
    const clientVersion = req.body.expectedVersion;
    if (clientVersion && existing.version && Number(clientVersion) !== Number(existing.version)) {
      return next(
        new AppError(
          'This project was updated by a collaborator. Please refresh to resolve changes.',
          409,
          'VERSION_CONFLICT',
          { serverVersion: existing.version }
        )
      );
    }

    const updates = {
      ...req.validatedBody,
      version: (existing.version || 1) + 1,
      updatedAt: serverTimestamp(),
    };
    delete updates.ownerId;
    delete updates.memberIds;
    delete updates.members;

    await ref.update(updates);
    const updated = await ref.get();
    await logActivity({
      userId: req.user.uid,
      type: 'project',
      action: 'updated_project',
      title: updated.data().title,
      metadata: { projectId: req.params.id },
    });
    return sendSuccess(res, serializeDoc(updated), 'Project updated.');
  } catch (error) {
    return next(error);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const db = requireDb();
    const ref = db.collection('projects').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    if (snap.data().ownerId !== req.user.uid) {
      return next(new AppError('Only the project owner can delete this project.', 403, 'FORBIDDEN'));
    }
    await ref.delete();
    await logActivity({
      userId: req.user.uid,
      type: 'project',
      action: 'deleted_project',
      title: snap.data().title,
    });
    return sendSuccess(res, { id: req.params.id }, 'Project deleted.');
  } catch (error) {
    return next(error);
  }
}
