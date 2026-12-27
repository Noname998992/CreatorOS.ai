import { getAuth } from '../config/firebase.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import {
  requireDb,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  createNotification,
} from '../services/firestoreService.js';

export async function listCollaborations(req, res, next) {
  try {
    const db = requireDb();
    const [sentSnap, receivedSnap, sharedProjSnap] = await Promise.all([
      db.collection('collaborations').where('inviterUid', '==', req.user.uid).orderBy('createdAt', 'desc').limit(50).get(),
      db.collection('collaborations').where('inviteeEmail', '==', (req.user.email || '').toLowerCase()).orderBy('createdAt', 'desc').limit(50).get(),
      db.collection('projects').where('memberIds', 'array-contains', req.user.uid).orderBy('updatedAt', 'desc').limit(50).get(),
    ]);

    return sendSuccess(res, {
      sentInvitations: sentSnap.docs.map(serializeDoc),
      receivedInvitations: receivedSnap.docs.map(serializeDoc),
      projects: sharedProjSnap.docs.map(serializeDoc),
    });
  } catch (error) {
    return next(error);
  }
}

export async function inviteCollaborator(req, res, next) {
  try {
    const db = requireDb();
    const { projectId, inviteeEmail, role } = req.validatedBody;
    const email = inviteeEmail.toLowerCase();

    if (email === req.user.email?.toLowerCase()) {
      return next(new AppError('You cannot invite yourself to a project.', 400, 'INVALID_INVITE'));
    }

    const projRef = db.collection('projects').doc(projectId);
    const projSnap = await projRef.get();
    if (!projSnap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    const project = projSnap.data();
    if (project.ownerId !== req.user.uid) {
      return next(new AppError('Only the project owner can invite collaborators.', 403, 'FORBIDDEN'));
    }

    const existing = await db
      .collection('collaborations')
      .where('projectId', '==', projectId)
      .where('inviteeEmail', '==', email)
      .where('status', '==', 'pending')
      .limit(1)
      .get();
    if (!existing.empty) {
      return next(new AppError('An invitation is already pending for this email.', 409, 'INVITE_EXISTS'));
    }

    let inviteeUid = null;
    if (req.user.mode === 'local') {
      const localUserSnap = await db.collection('users').where('email', '==', email).limit(1).get();
      if (!localUserSnap.empty) inviteeUid = localUserSnap.docs[0].data().uid;
    } else {
      try {
        const userRecord = await getAuth().getUserByEmail(email);
        inviteeUid = userRecord.uid;
      } catch {
        // User may sign up later with this email
      }
    }

    const ref = await db.collection('collaborations').add({
      projectId,
      projectTitle: project.title,
      inviterUid: req.user.uid,
      inviterEmail: req.user.email || '',
      inviteeEmail: email,
      inviteeUid,
      role,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (inviteeUid) {
      await createNotification({
        userId: inviteeUid,
        type: 'collaboration_invite',
        title: 'Project collaboration invite',
        message: `${req.user.email || 'A creator'} invited you to collaborate on "${project.title}" as ${role}.`,
        link: '/collaboration',
        metadata: { inviteId: ref.id, projectId },
      });
    }

    const created = await ref.get();
    return sendSuccess(res, serializeDoc(created), 'Invitation sent.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function respondToInvitation(req, res, next) {
  try {
    const db = requireDb();
    const { status } = req.validatedBody;
    const ref = db.collection('collaborations').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Invitation not found.', 404, 'INVITE_NOT_FOUND'));
    }
    const invite = snap.data();
    if (invite.inviteeEmail !== req.user.email?.toLowerCase() && invite.inviteeUid !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }

    await ref.update({
      status,
      inviteeUid: req.user.uid,
      respondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (status === 'accepted') {
      const projRef = db.collection('projects').doc(invite.projectId);
      const projSnap = await projRef.get();
      if (projSnap.exists) {
        const members = projSnap.data().members || [];
        const alreadyMember = members.some((m) => m.uid === req.user.uid);
        if (!alreadyMember) {
          members.push({
            uid: req.user.uid,
            email: req.user.email || invite.inviteeEmail,
            role: invite.role || 'editor',
          });
        }
        await projRef.update({
          isShared: true,
          memberIds: arrayUnion(req.user.uid),
          members,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await createNotification({
      userId: invite.inviterUid,
      type: 'collaboration_update',
      title: `Invitation ${status}`,
      message: `${req.user.email} ${status} your invitation to "${invite.projectTitle}".`,
      link: '/collaboration',
    });

    return sendSuccess(res, { id: req.params.id, status }, `Invitation ${status}.`);
  } catch (error) {
    return next(error);
  }
}

export async function removeMember(req, res, next) {
  try {
    const db = requireDb();
    const { projectId, memberUid } = req.params;
    const projRef = db.collection('projects').doc(projectId);
    const projSnap = await projRef.get();
    if (!projSnap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    const project = projSnap.data();
    if (project.ownerId !== req.user.uid && memberUid !== req.user.uid) {
      return next(new AppError('Only the owner can remove other collaborators.', 403, 'FORBIDDEN'));
    }
    if (memberUid === project.ownerId) {
      return next(new AppError('The project owner cannot be removed.', 400, 'CANNOT_REMOVE_OWNER'));
    }
    const updatedMembers = (project.members || []).filter((m) => m.uid !== memberUid);
    await projRef.update({
      members: updatedMembers,
      memberIds: arrayRemove(memberUid),
      isShared: updatedMembers.length > 1,
      updatedAt: serverTimestamp(),
    });
    return sendSuccess(res, { projectId, memberUid }, 'Collaborator removed.');
  } catch (error) {
    return next(error);
  }
}

export async function listProjectMessages(req, res, next) {
  try {
    const db = requireDb();
    const { projectId } = req.params;
    const projSnap = await db.collection('projects').doc(projectId).get();
    if (!projSnap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    if (!(projSnap.data().memberIds || []).includes(req.user.uid)) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const snap = await db
      .collection('collaborationMessages')
      .where('projectId', '==', projectId)
      .orderBy('createdAt', 'asc')
      .limit(150)
      .get();
    return sendSuccess(res, snap.docs.map(serializeDoc));
  } catch (error) {
    return next(error);
  }
}

export async function sendProjectMessage(req, res, next) {
  try {
    const db = requireDb();
    const { projectId, text } = req.validatedBody;
    const projSnap = await db.collection('projects').doc(projectId).get();
    if (!projSnap.exists) {
      return next(new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND'));
    }
    const project = projSnap.data();
    if (!(project.memberIds || []).includes(req.user.uid)) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const ref = await db.collection('collaborationMessages').add({
      projectId,
      senderUid: req.user.uid,
      senderEmail: req.user.email || '',
      senderName: req.user.name || req.user.email?.split('@')[0] || 'Creator',
      text,
      createdAt: serverTimestamp(),
    });
    const created = await ref.get();
    return sendSuccess(res, serializeDoc(created), 'Message sent.', 201);
  } catch (error) {
    return next(error);
  }
}
