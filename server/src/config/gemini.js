import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from './env.js';

const GEMINI_REQUEST_TIMEOUT_MS = 5 * 60 * 1000;
let client = null;
let clientApiKey = '';

export function getGeminiClient() {
  if (!isGeminiConfigured()) return null;
  if (!client || clientApiKey !== env.geminiApiKey) {
    client = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { timeout: GEMINI_REQUEST_TIMEOUT_MS },
    });
    clientApiKey = env.geminiApiKey;
  }
  return client;
}

export function getGeminiStatus() {
  return {
    configured: isGeminiConfigured(),
    model: env.geminiModel,
  };
}
