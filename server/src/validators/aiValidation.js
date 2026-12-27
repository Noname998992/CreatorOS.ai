import { z } from 'zod';

const PLATFORMS = ['Instagram', 'YouTube', 'YouTube Shorts', 'Instagram Reels', 'Facebook', 'LinkedIn', 'X'];
const TONES = ['Professional', 'Funny', 'Emotional', 'Motivational', 'Educational', 'Casual', 'Storytelling', 'Promotional'];
export const INFLUENCER_FRAMEWORKS = ['Open', 'PAS', 'AIDA', 'Contrarian', 'Story-Loop', 'POV', 'Listicle'];

export const chatRequestSchema = z.object({
  conversationId: z.string().max(128).optional().nullable(),
  message: z.string().trim().min(1, 'Message cannot be empty').max(4000, 'Message is too long (max 4,000 characters)'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant', 'model']),
        content: z.string().max(8000),
      })
    )
    .max(30)
    .optional(),
  stream: z.boolean().optional().default(false),
});

export const captionRequestSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  videoNotes: z.string().trim().max(1000).optional().default(''),
  platform: z.enum(PLATFORMS).default('Instagram'),
  audience: z.string().trim().min(2).max(200).default('General audience'),
  niche: z.string().trim().min(2).max(120).default('Creator & Lifestyle'),
  tone: z.enum(TONES).default('Casual'),
  language: z.string().trim().min(2).max(60).default('English'),
  length: z.enum(['Short', 'Medium', 'Long']).default('Medium'),
  includeHashtags: z.boolean().default(true),
  hashtagCount: z.number().int().min(0).max(25).default(8),
  includeCTA: z.boolean().default(true),
  ctaStyle: z.string().trim().max(160).optional().default(''),
  variations: z.number().int().min(1).max(5).default(3),
  saveToHistory: z.boolean().optional().default(true),
});

export const hookRequestSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  audience: z.string().trim().min(2).max(200).default('Young adults & creators'),
  platform: z.enum(PLATFORMS).default('Instagram Reels'),
  category: z.string().trim().min(2).max(100).default('Educational'),
  framework: z.enum(INFLUENCER_FRAMEWORKS).optional().default('Open'),
  tone: z.enum(TONES).default('Motivational'),
  duration: z.string().trim().max(40).default('30-60 seconds'),
  variations: z.number().int().min(1).max(8).default(5),
  saveToHistory: z.boolean().optional().default(true),
});

export const scriptRequestSchema = z.object({
  topic: z.string().trim().min(3, 'Topic must be at least 3 characters').max(500),
  scriptType: z
    .enum([
      'Instagram Reels',
      'YouTube Shorts',
      'Long-form YouTube Video',
      'Educational Video',
      'Personal Vlog',
      'Product Promotion',
      'Storytelling Video',
    ])
    .default('Instagram Reels'),
  framework: z.enum(INFLUENCER_FRAMEWORKS).optional().default('Open'),
  platform: z.enum(PLATFORMS).default('Instagram Reels'),
  duration: z.string().trim().min(2).max(40).default('60 seconds'),
  language: z.string().trim().min(2).max(60).default('English'),
  tone: z.enum(TONES).default('Storytelling'),
  audience: z.string().trim().min(2).max(200).default('Content creators'),
  objective: z.string().trim().min(2).max(300).default('Educate and inspire viewers to save the post'),
  regenerateSection: z
    .enum(['hook', 'intro', 'mainContent', 'supportingPoints', 'transitions', 'cta', 'ending'])
    .optional(),
  existingScript: z.record(z.any()).optional(),
  saveToHistory: z.boolean().optional().default(true),
});

export const ideasRequestSchema = z.object({
  niche: z.string().trim().min(2, 'Niche is required').max(150),
  audience: z.string().trim().min(2).max(200).default('Creators and learners'),
  platform: z.enum(PLATFORMS).default('Instagram'),
  topic: z.string().trim().max(300).optional().default(''),
  format: z.string().trim().max(100).default('Short-form video & carousels'),
  language: z.string().trim().max(60).default('English'),
  count: z.number().int().min(3).max(12).default(6),
  saveToHistory: z.boolean().optional().default(true),
});

export const analyzeRequestSchema = z.object({
  caption: z.string().trim().min(10, 'Caption must be at least 10 characters').max(5000),
  hashtags: z.string().trim().max(1000).optional().default(''),
  platform: z.enum(PLATFORMS).default('Instagram'),
  category: z.string().trim().max(120).default('General'),
  audience: z.string().trim().max(200).default('General audience'),
  hook: z.string().trim().max(500).optional().default(''),
  saveToHistory: z.boolean().optional().default(true),
});
