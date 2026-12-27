import { z } from 'zod';

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  niche: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(500).optional(),
  photoURL: z.string().url().max(1000).optional().or(z.literal('')),
  preferences: z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      language: z.string().trim().max(60).optional(),
      defaultPlatform: z.string().trim().max(60).optional(),
      defaultTone: z.string().trim().max(60).optional(),
      notificationsEnabled: z.boolean().optional(),
      emailUpdates: z.boolean().optional(),
    })
    .optional(),
});

export const projectSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(150),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.string().trim().max(80).optional().default('General'),
  platform: z.string().trim().max(60).optional().default('Instagram'),
  status: z.enum(['Planning', 'In Progress', 'Review', 'Completed', 'Archived']).default('Planning'),
  tags: z.array(z.string().trim().max(40)).max(15).optional().default([]),
  isShared: z.boolean().optional().default(false),
  dueDate: z.string().max(40).optional().nullable(),
});

export const projectUpdateSchema = projectSchema.partial();

export const draftSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  type: z.enum(['caption', 'hook', 'script', 'idea', 'chat', 'analysis', 'asset']),
  content: z.any(),
  plainText: z.string().max(30000).optional().default(''),
  platform: z.string().trim().max(60).optional().default('Instagram'),
  tags: z.array(z.string().trim().max(40)).max(15).optional().default([]),
  projectId: z.string().max(128).optional().nullable(),
});

export const draftUpdateSchema = draftSchema.partial();

export const calendarEntrySchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(160),
  description: z.string().trim().max(1500).optional().default(''),
  platform: z.string().trim().max(60).default('Instagram'),
  category: z.string().trim().max(80).default('Reel / Short'),
  status: z.enum(['Draft', 'Planned', 'Published']).default('Planned'),
  scheduledAt: z.string().min(8, 'Scheduled date/time is required').max(50),
  reminderEnabled: z.boolean().optional().default(false),
  projectId: z.string().max(128).optional().nullable(),
  draftId: z.string().max(128).optional().nullable(),
});

export const calendarUpdateSchema = calendarEntrySchema.partial();

export const inviteCollaboratorSchema = z.object({
  projectId: z.string().trim().min(1, 'Project ID is required').max(128),
  inviteeEmail: z.string().trim().email('Valid email address is required').max(200),
  role: z.enum(['editor', 'viewer']).default('editor'),
});

export const respondInviteSchema = z.object({
  status: z.enum(['accepted', 'rejected']),
});

export const collabMessageSchema = z.object({
  projectId: z.string().trim().min(1).max(128),
  text: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});

export const renameConversationSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(120),
});

export const adminUserStatusSchema = z.object({
  status: z.enum(['active', 'disabled']),
  reason: z.string().trim().max(400).optional().default(''),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
  type: z.enum(['all', 'projects', 'drafts', 'conversations', 'calendar']).optional().default('all'),
});
