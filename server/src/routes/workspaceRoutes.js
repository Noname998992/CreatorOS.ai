import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import {
  profileUpdateSchema,
  projectSchema,
  projectUpdateSchema,
  draftSchema,
  draftUpdateSchema,
  calendarEntrySchema,
  calendarUpdateSchema,
  inviteCollaboratorSchema,
  respondInviteSchema,
  collabMessageSchema,
  adminUserStatusSchema,
  searchQuerySchema,
} from '../validators/workspaceValidation.js';
import { getMe, updateMe, deleteMe, getDashboardSummary } from '../controllers/userController.js';
import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
} from '../controllers/projectController.js';
import {
  listDrafts,
  createDraft,
  updateDraft,
  duplicateDraft,
  deleteDraft,
} from '../controllers/draftController.js';
import {
  listCalendarEntries,
  createCalendarEntry,
  updateCalendarEntry,
  deleteCalendarEntry,
} from '../controllers/calendarController.js';
import {
  listCollaborations,
  inviteCollaborator,
  respondToInvitation,
  removeMember,
  listProjectMessages,
  sendProjectMessage,
} from '../controllers/collabController.js';
import {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from '../controllers/notificationController.js';
import { getReportAnalytics, exportReportPdf } from '../controllers/reportController.js';
import {
  getAdminOverview,
  listAdminUsers,
  updateUserStatus,
  getAdminLogs,
} from '../controllers/adminController.js';
import {
  uploadImageAsset,
  deleteImageAsset,
  MAX_UPLOAD_BYTES,
  ALLOWED_IMAGE_MIME_TYPES,
} from '../controllers/uploadController.js';
import { globalSearch } from '../controllers/searchController.js';
import { z } from 'zod';
import { getEffectiveAuthMode, isLocalAdminConfigured } from '../config/env.js';
import { isGeminiConfigured } from '../config/env.js';
import {
  registerLocalUser,
  loginLocalUser,
  revokeLocalSessions,
  changeLocalPassword,
} from '../services/localAuthService.js';
import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';

const localRegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

const localLoginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Unsupported file type. Upload JPEG, PNG, WEBP, or GIF images.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

export function buildApiRouter() {
  const router = Router();

  // Auth mode & local/Firebase endpoints
  const authRouter = Router();
  authRouter.get('/mode', (_req, res) => {
    sendSuccess(res, {
      mode: getEffectiveAuthMode(),
      geminiConfigured: isGeminiConfigured(),
      adminConfigured: isLocalAdminConfigured(),
      registerEnabled: true,
    });
  });

  authRouter.post('/register', validateBody(localRegisterSchema), async (req, res, next) => {
    try {
      if (getEffectiveAuthMode() !== 'local') {
        return next(new AppError('Use Firebase Authentication to register in firebase mode.', 400, 'FIREBASE_MODE_ACTIVE'));
      }
      const result = await registerLocalUser(req.validatedBody);
      return sendSuccess(res, result, 'Account created.', 201);
    } catch (error) {
      return next(error);
    }
  });

  authRouter.post('/login', validateBody(localLoginSchema), async (req, res, next) => {
    try {
      if (getEffectiveAuthMode() !== 'local') {
        return next(new AppError('Use Firebase Authentication to sign in in firebase mode.', 400, 'FIREBASE_MODE_ACTIVE'));
      }
      const result = await loginLocalUser(req.validatedBody);
      return sendSuccess(res, result, 'Signed in successfully.');
    } catch (error) {
      return next(error);
    }
  });

  authRouter.post('/logout', requireAuth, async (req, res, next) => {
    try {
      if (req.user.mode === 'local') {
        await revokeLocalSessions(req.user.uid);
      }
      return sendSuccess(res, null, 'Signed out.');
    } catch (error) {
      return next(error);
    }
  });

  authRouter.post('/change-password', requireAuth, validateBody(changePasswordSchema), async (req, res, next) => {
    try {
      if (req.user.mode !== 'local') {
        return next(new AppError('Use Firebase Authentication to change password in firebase mode.', 400, 'FIREBASE_MODE_ACTIVE'));
      }
      const newToken = await changeLocalPassword(
        req.user.uid,
        req.validatedBody.currentPassword,
        req.validatedBody.newPassword
      );
      return sendSuccess(res, { token: newToken }, 'Password updated.');
    } catch (error) {
      return next(error);
    }
  });

  authRouter.get('/session', requireAuth, (req, res) => {
    sendSuccess(res, {
      uid: req.user.uid,
      email: req.user.email,
      emailVerified: req.user.emailVerified,
      isAdmin: req.user.isAdmin,
      mode: req.user.mode,
    });
  });
  router.use('/auth', authRouter);

  // Users & Dashboard
  const userRouter = Router();
  userRouter.use(requireAuth);
  userRouter.get('/me', getMe);
  userRouter.patch('/me', validateBody(profileUpdateSchema), updateMe);
  userRouter.delete('/me', deleteMe);
  userRouter.get('/dashboard', getDashboardSummary);
  router.use('/users', userRouter);

  // Projects
  const projectRouter = Router();
  projectRouter.use(requireAuth);
  projectRouter.get('/', listProjects);
  projectRouter.get('/:id', getProject);
  projectRouter.post('/', validateBody(projectSchema), createProject);
  projectRouter.patch('/:id', validateBody(projectUpdateSchema), updateProject);
  projectRouter.delete('/:id', deleteProject);
  router.use('/projects', projectRouter);

  // Drafts
  const draftRouter = Router();
  draftRouter.use(requireAuth);
  draftRouter.get('/', listDrafts);
  draftRouter.post('/', validateBody(draftSchema), createDraft);
  draftRouter.patch('/:id', validateBody(draftUpdateSchema), updateDraft);
  draftRouter.post('/:id/duplicate', duplicateDraft);
  draftRouter.delete('/:id', deleteDraft);
  router.use('/drafts', draftRouter);

  // Calendar
  const calendarRouter = Router();
  calendarRouter.use(requireAuth);
  calendarRouter.get('/', listCalendarEntries);
  calendarRouter.post('/', validateBody(calendarEntrySchema), createCalendarEntry);
  calendarRouter.patch('/:id', validateBody(calendarUpdateSchema), updateCalendarEntry);
  calendarRouter.delete('/:id', deleteCalendarEntry);
  router.use('/calendar', calendarRouter);

  // Reports & PDF
  const reportRouter = Router();
  reportRouter.use(requireAuth);
  reportRouter.get('/', getReportAnalytics);
  reportRouter.get('/export/pdf', exportReportPdf);
  router.use('/reports', reportRouter);

  // Collaborations
  const collabRouter = Router();
  collabRouter.use(requireAuth);
  collabRouter.get('/', listCollaborations);
  collabRouter.post('/invite', validateBody(inviteCollaboratorSchema), inviteCollaborator);
  collabRouter.post('/invitations/:id/respond', validateBody(respondInviteSchema), respondToInvitation);
  collabRouter.delete('/projects/:projectId/members/:memberUid', removeMember);
  collabRouter.get('/projects/:projectId/messages', listProjectMessages);
  collabRouter.post('/messages', validateBody(collabMessageSchema), sendProjectMessage);
  router.use('/collaborations', collabRouter);

  // Notifications
  const notifRouter = Router();
  notifRouter.use(requireAuth);
  notifRouter.get('/', listNotifications);
  notifRouter.patch('/read-all', markAllAsRead);
  notifRouter.patch('/:id/read', markAsRead);
  notifRouter.delete('/:id', deleteNotification);
  router.use('/notifications', notifRouter);

  // Global Search
  router.get('/search', requireAuth, validateQuery(searchQuerySchema), globalSearch);

  // Uploads
  const uploadRouter = Router();
  uploadRouter.use(requireAuth);
  uploadRouter.post('/', upload.single('file'), uploadImageAsset);
  uploadRouter.delete('/:id', deleteImageAsset);
  router.use('/uploads', uploadRouter);

  // Admin (single designated primary admin account enforced server-side)
  const adminRouter = Router();
  adminRouter.use(requireAuth, requireAdmin);
  adminRouter.get('/overview', getAdminOverview);
  adminRouter.get('/users', listAdminUsers);
  adminRouter.patch('/users/:uid/status', validateBody(adminUserStatusSchema), updateUserStatus);
  adminRouter.get('/logs', getAdminLogs);
  router.use('/admin', adminRouter);

  return router;
}
