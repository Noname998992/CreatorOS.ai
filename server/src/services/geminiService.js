import { getGeminiClient } from '../config/gemini.js';
import { env, isGeminiConfigured } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { parseSafeJson } from '../utils/sanitize.js';
import {
  generateOpenAICompatible,
  streamOpenAICompatible,
} from './openAICompatibleClient.js';
import {
  CREATOR_STRATEGIST_SYSTEM_PROMPT,
  buildCaptionPrompt,
  buildHookPrompt,
  buildScriptPrompt,
  buildIdeasPrompt,
  buildEngagementAnalysisPrompt,
} from './promptTemplates.js';

function ensureGeminiAvailable() {
  if (!isGeminiConfigured()) {
    throw new AppError(
      'Google Gemini API is not configured on the server. Add GEMINI_API_KEY to server/.env to enable AI generation.',
      503,
      'GEMINI_NOT_CONFIGURED'
    );
  }
}

function getProviderStatus(error) {
  const status = Number(error?.status || error?.statusCode);
  return Number.isFinite(status) ? status : null;
}

function isTransientGeminiError(error) {
  const status = getProviderStatus(error);
  const message = error?.message || '';
  return status === 429 || status === 503 ||
    /RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|overloaded|timeout|timed out|aborted/i.test(message);
}

function isTransientAIProviderError(error) {
  const status = getProviderStatus(error);
  return status === 429 || status === 503 ||
    error?.code === 'AI_PROVIDER_TIMEOUT' ||
    error?.code === 'AI_PROVIDER_CONNECTION_FAILED';
}

function toGeminiAppError(error) {
  const status = getProviderStatus(error);
  const message = error?.message || 'Gemini AI request failed.';
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    return new AppError('AI provider rate limit reached. Please retry shortly.', 429, 'GEMINI_RATE_LIMIT');
  }
  if (status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(message)) {
    return new AppError('Gemini is temporarily unavailable. Please retry shortly.', 503, 'GEMINI_UNAVAILABLE');
  }
  if (/timeout|timed out|aborted/i.test(message)) {
    return new AppError('Gemini took too long to respond. Please retry shortly.', 504, 'GEMINI_TIMEOUT');
  }
  if (status === 404 && /model/i.test(message)) {
    console.error(`[Gemini] Configured model "${env.geminiModel}" was rejected by the provider:`, message);
    return new AppError(
      'The configured Gemini model is unavailable. Set GEMINI_MODEL to a currently supported model.',
      502,
      'GEMINI_MODEL_UNAVAILABLE'
    );
  }
  if (
    /API_KEY_INVALID|API key.*(?:invalid|not valid)/i.test(message) ||
    status === 401 ||
    status === 403
  ) {
    return new AppError('Configured Gemini API key is invalid or lacks permission.', 502, 'GEMINI_AUTH_ERROR');
  }
  return new AppError('Failed to generate response from Gemini AI.', 502, 'GEMINI_ERROR');
}

function toAIProviderAppError(error) {
  const status = getProviderStatus(error);
  if (status === 429) {
    return new AppError('AI provider rate limit reached. Please retry shortly.', 429, 'AI_RATE_LIMIT');
  }
  if (status === 401 || status === 403) {
    return new AppError('Configured AI provider credentials are invalid or lack permission.', 502, 'AI_AUTH_ERROR');
  }
  if (status === 404) {
    return new AppError('Configured AI provider endpoint or model was not found.', 502, 'AI_MODEL_UNAVAILABLE');
  }
  if (status >= 500 || status === 503) {
    return new AppError('AI provider is temporarily unavailable. Please retry shortly.', 503, 'AI_UNAVAILABLE');
  }
  if (error?.code === 'AI_PROVIDER_TIMEOUT' || /timeout|timed out|aborted/i.test(error?.message || '')) {
    return new AppError('AI provider took too long to respond. Please retry shortly.', 504, 'AI_TIMEOUT');
  }
  if (error?.code === 'AI_PROVIDER_CONNECTION_FAILED') {
    return new AppError('Could not connect to the configured AI provider. Check its URL and availability.', 503, 'AI_CONNECTION_FAILED');
  }
  return new AppError('Failed to generate a response from the configured AI provider.', 502, 'AI_PROVIDER_ERROR');
}

function ensureOpenAICompatibleAvailable() {
  if (env.aiProvider !== 'openai-compatible') {
    throw new AppError(`Unsupported AI_PROVIDER "${env.aiProvider}".`, 503, 'AI_PROVIDER_UNSUPPORTED');
  }
  try {
    const url = new URL(env.aiBaseUrl);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported protocol');
  } catch {
    throw new AppError('AI_BASE_URL must be a valid HTTP or HTTPS URL.', 503, 'AI_PROVIDER_CONFIG');
  }
  if (!env.aiModel) {
    throw new AppError('Set AI_MODEL to the model served by your AI provider.', 503, 'AI_PROVIDER_CONFIG');
  }
}

function getOpenAICompatibleConfig() {
  return {
    baseUrl: env.aiBaseUrl,
    apiKey: env.aiApiKey,
    model: env.aiModel,
    timeoutMs: 120_000,
  };
}

function buildOpenAICompatibleChatMessages(history, userMessage) {
  return [
    { role: 'system', content: CREATOR_STRATEGIST_SYSTEM_PROMPT },
    ...history
      .filter((item) => item?.content && item.content.trim().length > 0)
      .map((item) => ({
        role: item.role === 'user' ? 'user' : 'assistant',
        content: item.content,
      })),
    { role: 'user', content: userMessage },
  ];
}

function getRetryDelayMs(error, attempt) {
  if (error?.retryAfterMs) return error.retryAfterMs;
  return Math.min(1000 * (2 ** attempt), 10_000);
}

async function callWithRetry(fn, retries = 2, errorMapper = toGeminiAppError) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const isTransient = errorMapper === toGeminiAppError
        ? isTransientGeminiError(error)
        : isTransientAIProviderError(error);
      if (!isTransient || attempt === retries) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, getRetryDelayMs(error, attempt)));
    }
  }

  console.error(`[AI] ${env.aiProvider} request failed after retries (HTTP ${getProviderStatus(lastError) || 'unknown'}).`);
  throw errorMapper(lastError);
}

function getThinkingConfig() {
  return /^gemini-(3\.|4-)/.test(env.geminiModel)
    ? { thinkingLevel: 'low' }
    : undefined;
}

function formatChatHistory(history) {
  const formattedHistory = history
    .filter((item) => item?.content && item.content.trim().length > 0)
    .map((item) => ({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.content }],
    }));

  while (formattedHistory.length > 0 && formattedHistory[0].role !== 'user') {
    formattedHistory.shift();
  }
  return formattedHistory;
}

function buildChatContents(history, userMessage) {
  return [
    ...formatChatHistory(history),
    { role: 'user', parts: [{ text: userMessage }] },
  ];
}

function getChatGenerationConfig() {
  const thinkingConfig = getThinkingConfig();
  return {
    systemInstruction: CREATOR_STRATEGIST_SYSTEM_PROMPT,
    temperature: 0.7,
    httpOptions: { timeout: 90 * 1000 },
    ...(thinkingConfig ? { thinkingConfig } : {}),
  };
}

export async function generateStructuredJson(prompt, temperature = 0.75, media = null) {
  if (!media && env.aiProvider !== 'gemini') {
    ensureOpenAICompatibleAvailable();
    return callWithRetry(async () => {
      const response = await generateOpenAICompatible(
        getOpenAICompatibleConfig(),
        [
          { role: 'system', content: CREATOR_STRATEGIST_SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        temperature,
        { json: true }
      );
      return {
        parsed: parseSafeJson(response.text || ''),
        usage: response.usage,
      };
    }, 2, toAIProviderAppError);
  }

  ensureGeminiAvailable();
  const ai = getGeminiClient();
  const thinkingConfig = getThinkingConfig();
  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: media
        ? [{
            role: 'user',
            parts: [
              { text: prompt },
              { fileData: { fileUri: media.uri, mimeType: media.mimeType } },
            ],
          }]
        : prompt,
      config: {
        systemInstruction: CREATOR_STRATEGIST_SYSTEM_PROMPT,
        temperature,
        responseMimeType: 'application/json',
        httpOptions: { timeout: media ? 10 * 60 * 1000 : 90 * 1000 },
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    });
    return {
      parsed: parseSafeJson(response.text || ''),
      usage: response.usageMetadata || null,
    };
  });
}

export async function generateChatResponse(history = [], userMessage) {
  if (env.aiProvider !== 'gemini') {
    ensureOpenAICompatibleAvailable();
    return callWithRetry(async () => {
      const response = await generateOpenAICompatible(
        getOpenAICompatibleConfig(),
        buildOpenAICompatibleChatMessages(history, userMessage),
        0.7
      );
      return { text: response.text || '', usage: response.usage };
    }, 2, toAIProviderAppError);
  }

  ensureGeminiAvailable();
  const ai = getGeminiClient();
  const contents = buildChatContents(history, userMessage);

  return callWithRetry(async () => {
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents,
      config: getChatGenerationConfig(),
    });
    return { text: response.text || '', usage: response.usageMetadata || null };
  });
}

export async function generateChatStream(history = [], userMessage, onChunk) {
  if (env.aiProvider !== 'gemini') {
    ensureOpenAICompatibleAvailable();
    const messages = buildOpenAICompatibleChatMessages(history, userMessage);

    for (let attempt = 0; attempt <= 2; attempt++) {
      let attemptText = '';
      try {
        return await streamOpenAICompatible(
          getOpenAICompatibleConfig(),
          messages,
          0.7,
          (chunk) => {
            attemptText += chunk;
            onChunk(chunk);
          }
        );
      } catch (error) {
        if (attemptText || !isTransientAIProviderError(error)) {
          throw toAIProviderAppError(error);
        }
        if (attempt === 2) {
          try {
            const response = await generateChatResponse(history, userMessage);
            if (response.text) onChunk(response.text);
            return response;
          } catch (fallbackError) {
            console.error('[AI] Streaming and non-streaming chat attempts both failed.');
            throw toAIProviderAppError(fallbackError);
          }
        }
        await new Promise((resolve) => setTimeout(resolve, getRetryDelayMs(error, attempt)));
      }
    }

    throw new AppError('AI provider is temporarily unavailable. Please retry shortly.', 503, 'AI_UNAVAILABLE');
  }

  ensureGeminiAvailable();
  const ai = getGeminiClient();
  const contents = buildChatContents(history, userMessage);

  for (let attempt = 0; attempt <= 2; attempt++) {
    let attemptText = '';
    try {
      const stream = await ai.models.generateContentStream({
        model: env.geminiModel,
        contents,
        config: getChatGenerationConfig(),
      });
      let fullText = '';
      let usage = null;
      for await (const chunk of stream) {
        const chunkText = chunk.text || '';
        if (chunkText) {
          attemptText += chunkText;
          fullText += chunkText;
          onChunk(chunkText);
        }
        usage = chunk.usageMetadata || usage;
      }
      return { text: fullText, usage };
    } catch (error) {
      if (attemptText || !isTransientGeminiError(error)) {
        throw toGeminiAppError(error);
      }
      if (attempt === 2) {
        try {
          const response = await generateChatResponse(history, userMessage);
          if (response.text) onChunk(response.text);
          return response;
        } catch (fallbackError) {
          console.error('[Gemini] Streaming and non-streaming chat attempts both failed.');
          throw toGeminiAppError(fallbackError);
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }

  throw new AppError('Gemini is temporarily unavailable. Please retry shortly.', 503, 'GEMINI_UNAVAILABLE');
}

export async function withTemporaryGeminiVideo(filesClient, video, processFile) {
  let uploadedFile = null;
  let result;
  let operationError;

  try {
    uploadedFile = await filesClient.files.upload({
      file: video.path,
      config: { mimeType: video.mimetype },
    });
    if (!uploadedFile.name || !uploadedFile.uri) {
      throw new AppError('Gemini did not return a usable video file reference.', 502, 'GEMINI_VIDEO_UPLOAD_FAILED');
    }

    const deadline = Date.now() + 10 * 60 * 1000;
    let delayMs = 1000;
    while (true) {
      const currentFile = await filesClient.files.get({ name: uploadedFile.name });
      if (currentFile.state === 'ACTIVE') {
        uploadedFile = {
          ...uploadedFile,
          ...currentFile,
          uri: currentFile.uri || uploadedFile.uri,
          mimeType: currentFile.mimeType || uploadedFile.mimeType,
        };
        break;
      }
      if (currentFile.state === 'FAILED') {
        throw new AppError('Gemini could not process the uploaded video.', 502, 'GEMINI_VIDEO_PROCESSING_FAILED');
      }
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) {
        throw new AppError('Gemini video processing timed out. Please try again.', 504, 'GEMINI_VIDEO_PROCESSING_TIMEOUT');
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(delayMs, remainingMs)));
      delayMs = Math.min(delayMs * 2, 10000);
    }

    result = await processFile({
      uri: uploadedFile.uri,
      mimeType: uploadedFile.mimeType || video.mimetype,
    });
  } catch (error) {
    operationError = error;
  }

  if (uploadedFile?.name) {
    try {
      await filesClient.files.delete({ name: uploadedFile.name });
    } catch (error) {
      console.error('[Gemini] Failed to delete temporary caption video:', error);
      if (operationError) {
        console.error('[Gemini] Caption generation also failed:', operationError);
      }
      throw new AppError(
        'Gemini could not confirm removal of the temporary video. Please retry.',
        502,
        'GEMINI_VIDEO_CLEANUP_FAILED'
      );
    }
  }

  if (operationError) {
    throw operationError.isOperational ? operationError : toGeminiAppError(operationError);
  }
  return result;
}

export async function generateCaptions(input, video = null) {
  ensureGeminiAvailable();
  const prompt = buildCaptionPrompt({ ...input, hasVideo: Boolean(video) });
  const filesClient = video ? getGeminiClient() : null;
  const processVideo = (media) => generateStructuredJson(prompt, 0.8, media);
  const { parsed, usage } = video
    ? await withTemporaryGeminiVideo(filesClient, video, processVideo)
    : await processVideo(null);
  if (!parsed || !Array.isArray(parsed.variations) || parsed.variations.length === 0) {
    throw new AppError('Gemini returned an unexpected caption format. Please retry.', 502, 'GEMINI_BAD_OUTPUT');
  }
  return {
    variations: parsed.variations.slice(0, input.variations).map((v, idx) => ({
      id: `cap-${idx + 1}`,
      label: String(v.label || `Variation ${idx + 1}`),
      caption: String(v.caption || ''),
      hashtags: Array.isArray(v.hashtags) ? v.hashtags.map(String) : [],
      cta: String(v.cta || ''),
      explanation: String(v.explanation || ''),
    })),
    usage,
  };
}

export async function generateHooks(input) {
  const prompt = buildHookPrompt(input);
  const { parsed, usage } = await generateStructuredJson(prompt, 0.85);
  if (!parsed || !Array.isArray(parsed.hooks) || parsed.hooks.length === 0) {
    throw new AppError('Gemini returned an unexpected hook format. Please retry.', 502, 'GEMINI_BAD_OUTPUT');
  }
  return {
    hooks: parsed.hooks.slice(0, input.variations).map((h, idx) => ({
      id: `hook-${idx + 1}`,
      hook: String(h.hook || ''),
      category: String(h.category || 'Curiosity'),
      openingLine: String(h.openingLine || ''),
      transition: String(h.transition || ''),
      explanation: String(h.explanation || ''),
    })),
    usage,
  };
}

export async function generateScript(input) {
  const prompt = buildScriptPrompt(input);
  const { parsed, usage } = await generateStructuredJson(prompt, 0.72);
  if (input.regenerateSection) {
    return {
      section: input.regenerateSection,
      content: parsed?.content ?? '',
      usage,
    };
  }
  if (!parsed || typeof parsed !== 'object' || !parsed.hook) {
    throw new AppError('Gemini returned an unexpected script format. Please retry.', 502, 'GEMINI_BAD_OUTPUT');
  }
  return {
    script: {
      title: String(parsed.title || input.topic),
      hook: String(parsed.hook || ''),
      intro: String(parsed.intro || ''),
      mainContent: String(parsed.mainContent || ''),
      supportingPoints: Array.isArray(parsed.supportingPoints) ? parsed.supportingPoints.map(String) : [],
      transitions: String(parsed.transitions || ''),
      cta: String(parsed.cta || ''),
      ending: String(parsed.ending || ''),
    },
    usage,
  };
}

export async function generateIdeas(input) {
  const prompt = buildIdeasPrompt(input);
  const { parsed, usage } = await generateStructuredJson(prompt, 0.88);
  if (!parsed || !Array.isArray(parsed.ideas) || parsed.ideas.length === 0) {
    throw new AppError('Gemini returned an unexpected content ideas format. Please retry.', 502, 'GEMINI_BAD_OUTPUT');
  }
  return {
    ideas: parsed.ideas.slice(0, input.count).map((item, idx) => ({
      id: `idea-${idx + 1}`,
      title: String(item.title || `Idea ${idx + 1}`),
      concept: String(item.concept || ''),
      description: String(item.description || ''),
      format: String(item.format || input.format),
      hookIdea: String(item.hookIdea || ''),
      theme: String(item.theme || 'Education'),
    })),
    disclaimer:
      'These concepts are AI-generated strategic ideas, not verified real-time trending data.',
    usage,
  };
}

export function computeTextSignals(input) {
  const words = input.caption.trim().split(/\s+/).filter(Boolean);
  const sentences = input.caption.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const hashtagList = (input.hashtags || '')
    .split(/[\s,]+/)
    .filter((tag) => tag.startsWith('#') && tag.length > 1);
  const hasQuestion = input.caption.includes('?');
  const hasCTAKeyword = /\b(comment|save|share|follow|subscribe|link in bio|dm|check out|click|tell me|let me know|join|try|read)\b/i.test(
    input.caption
  );
  const hasLineBreaks = input.caption.includes('\n');

  return {
    wordCount: words.length,
    characterCount: input.caption.length,
    sentenceCount: Math.max(sentences.length, 1),
    avgWordsPerSentence: Math.round(words.length / Math.max(sentences.length, 1)),
    hashtagCount: hashtagList.length,
    hasQuestion,
    hasCTAKeyword,
    hasLineBreaks,
    hasExplicitHook: Boolean(input.hook && input.hook.trim().length > 0),
  };
}

function clampScore(value, fallback = 60) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export async function analyzeEngagement(input) {
  const signals = computeTextSignals(input);
  const prompt = buildEngagementAnalysisPrompt(input, signals);
  const { parsed, usage } = await generateStructuredJson(prompt, 0.35);

  const scores = {
    hookStrength: clampScore(parsed?.scores?.hookStrength),
    readability: clampScore(parsed?.scores?.readability),
    audienceRelevance: clampScore(parsed?.scores?.audienceRelevance),
    hashtagRelevance: clampScore(parsed?.scores?.hashtagRelevance),
    ctaQuality: clampScore(parsed?.scores?.ctaQuality),
    contentClarity: clampScore(parsed?.scores?.contentClarity),
    contentStructure: clampScore(parsed?.scores?.contentStructure),
  };

  const scoreValues = Object.values(scores);
  const calculatedOverall = Math.round(
    scoreValues.reduce((sum, val) => sum + val, 0) / scoreValues.length
  );

  return {
    overallScore: clampScore(parsed?.overallScore, calculatedOverall),
    scores,
    signals,
    strengths: Array.isArray(parsed?.strengths) ? parsed.strengths.map(String) : [],
    weaknesses: Array.isArray(parsed?.weaknesses) ? parsed.weaknesses.map(String) : [],
    recommendations: Array.isArray(parsed?.recommendations) ? parsed.recommendations.map(String) : [],
    revisedCaption: String(parsed?.revisedCaption || ''),
    methodology:
      'Transparent heuristic estimate combining deterministic text signals (length, structure, hashtag count, CTA detection) with AI-assisted rubric review across 7 dimensions. Scores are content-quality estimates — NOT guaranteed predictions of views, likes, shares, or virality.',
    usage,
  };
}
