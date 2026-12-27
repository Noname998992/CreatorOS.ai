import { AppError } from '../utils/appError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { cleanupCaptionVideoFile } from '../utils/captionVideo.js';
import {
  generateChatResponse,
  generateChatStream,
  generateCaptions,
  generateHooks,
  generateScript,
  generateIdeas,
  analyzeEngagement,
} from '../services/geminiService.js';
import {
  getActiveDb,
  requireDb,
  serverTimestamp,
  recordGeneratedContent,
  logActivity,
} from '../services/firestoreService.js';

export async function handleChat(req, res, next) {
  try {
    const { conversationId, message, history = [], stream = false } = req.validatedBody;
    const userId = req.user.uid;
    const db = getActiveDb();

    let convId = conversationId || null;
    let effectiveHistory = history;

    if (db) {
      if (convId) {
        const convRef = db.collection('conversations').doc(convId);
        const convSnap = await convRef.get();
        if (!convSnap.exists) {
          return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
        }
        if (convSnap.data().userId !== userId) {
          return next(new AppError('You do not have access to this conversation.', 403, 'FORBIDDEN'));
        }
        // Load recent conversation history from Firestore for accurate context
        const msgSnap = await db
          .collection('messages')
          .where('conversationId', '==', convId)
          .orderBy('createdAt', 'asc')
          .limitToLast(24)
          .get();
        if (!msgSnap.empty) {
          effectiveHistory = msgSnap.docs.map((d) => ({
            role: d.data().role,
            content: d.data().content,
          }));
        }
      } else {
        const newTitle = message.length > 52 ? `${message.slice(0, 49)}...` : message;
        const convRef = await db.collection('conversations').add({
          userId,
          title: newTitle,
          messageCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        convId = convRef.id;
      }

      // Persist user message
      await db.collection('messages').add({
        conversationId: convId,
        userId,
        role: 'user',
        content: message,
        createdAt: serverTimestamp(),
      });
    }

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const writeEvent = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      writeEvent('meta', { conversationId: convId });

      try {
        const result = await generateChatStream(effectiveHistory, message, (chunk) => {
          writeEvent('chunk', { text: chunk });
        });

        let assistantMsgId = null;
        if (db && convId) {
          const msgRef = await db.collection('messages').add({
            conversationId: convId,
            userId,
            role: 'assistant',
            content: result.text,
            usage: result.usage || null,
            createdAt: serverTimestamp(),
          });
          assistantMsgId = msgRef.id;
          await db.collection('conversations').doc(convId).update({
            updatedAt: serverTimestamp(),
            lastMessagePreview: result.text.slice(0, 140),
          });
          await recordGeneratedContent({
            userId,
            toolType: 'chat',
            promptSummary: message.slice(0, 140),
            output: { preview: result.text.slice(0, 400), conversationId: convId },
            usage: result.usage,
          });
        }

        writeEvent('done', { conversationId: convId, messageId: assistantMsgId, usage: result.usage });
      } catch (err) {
        writeEvent('error', {
          code: err.code || 'GEMINI_ERROR',
          message: err.isOperational ? err.message : 'Streaming failed. Please retry.',
        });
      }
      return res.end();
    }

    const result = await generateChatResponse(effectiveHistory, message);
    let assistantMessage = {
      role: 'assistant',
      content: result.text,
      createdAt: new Date().toISOString(),
    };

    if (db && convId) {
      const msgRef = await db.collection('messages').add({
        conversationId: convId,
        userId,
        role: 'assistant',
        content: result.text,
        usage: result.usage || null,
        createdAt: serverTimestamp(),
      });
      assistantMessage.id = msgRef.id;
      await db.collection('conversations').doc(convId).update({
        updatedAt: serverTimestamp(),
        lastMessagePreview: result.text.slice(0, 140),
      });
      await recordGeneratedContent({
        userId,
        toolType: 'chat',
        promptSummary: message.slice(0, 140),
        output: { preview: result.text.slice(0, 400), conversationId: convId },
        usage: result.usage,
      });
    }

    return sendSuccess(
      res,
      {
        conversationId: convId,
        message: assistantMessage,
        usage: result.usage,
      },
      'AI response generated.'
    );
  } catch (error) {
    return next(error);
  }
}

export async function listConversations(req, res, next) {
  try {
    const db = requireDb();
    const snap = await db
      .collection('conversations')
      .where('userId', '==', req.user.uid)
      .orderBy('updatedAt', 'desc')
      .limit(50)
      .get();
    return sendSuccess(res, snap.docs.map(serializeDoc));
  } catch (error) {
    return next(error);
  }
}

export async function getConversationMessages(req, res, next) {
  try {
    const db = requireDb();
    const { id } = req.params;
    const convSnap = await db.collection('conversations').doc(id).get();
    if (!convSnap.exists) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }
    if (convSnap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    const msgSnap = await db
      .collection('messages')
      .where('conversationId', '==', id)
      .orderBy('createdAt', 'asc')
      .limit(200)
      .get();
    return sendSuccess(res, {
      conversation: serializeDoc(convSnap),
      messages: msgSnap.docs.map(serializeDoc),
    });
  } catch (error) {
    return next(error);
  }
}

export async function renameConversation(req, res, next) {
  try {
    const db = requireDb();
    const { id } = req.params;
    const ref = db.collection('conversations').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    await ref.update({ title: req.validatedBody.title, updatedAt: serverTimestamp() });
    return sendSuccess(res, { id, title: req.validatedBody.title }, 'Conversation renamed.');
  } catch (error) {
    return next(error);
  }
}

export async function deleteConversation(req, res, next) {
  try {
    const db = requireDb();
    const { id } = req.params;
    const ref = db.collection('conversations').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }
    if (snap.data().userId !== req.user.uid) {
      return next(new AppError('Forbidden.', 403, 'FORBIDDEN'));
    }
    // Delete associated messages in batch
    const msgSnap = await db.collection('messages').where('conversationId', '==', id).get();
    const batch = db.batch();
    msgSnap.docs.forEach((doc) => batch.delete(doc.ref));
    batch.delete(ref);
    await batch.commit();

    await logActivity({
      userId: req.user.uid,
      type: 'ai',
      action: 'deleted_conversation',
      title: snap.data().title || 'Conversation',
    });
    return sendSuccess(res, { id }, 'Conversation deleted.');
  } catch (error) {
    return next(error);
  }
}

export async function handleCaptions(req, res, next) {
  let result;
  let contentId = null;
  let requestError;
  try {
    result = await generateCaptions(req.validatedBody, req.file || null);
    if (req.validatedBody.saveToHistory && getActiveDb()) {
      contentId = await recordGeneratedContent({
        userId: req.user.uid,
        toolType: 'caption',
        promptSummary: `${req.validatedBody.platform}: ${req.validatedBody.topic || 'Video caption'}`,
        output: result.variations,
        usage: result.usage,
      });
    }
  } catch (error) {
    requestError = error;
  }

  try {
    await cleanupCaptionVideoFile(req.file?.path);
  } catch (error) {
    console.error('[Caption Upload] Failed to remove temporary video:', error);
    return next(new AppError('Could not remove the temporary video upload.', 500, 'VIDEO_CLEANUP_FAILED'));
  }

  if (requestError) return next(requestError);
  return sendSuccess(res, { ...result, contentId }, 'Captions generated.');
}

export async function handleHooks(req, res, next) {
  try {
    const result = await generateHooks(req.validatedBody);
    let contentId = null;
    if (req.validatedBody.saveToHistory && getActiveDb()) {
      contentId = await recordGeneratedContent({
        userId: req.user.uid,
        toolType: 'hook',
        promptSummary: `${req.validatedBody.platform}: ${req.validatedBody.topic}`,
        output: result.hooks,
        usage: result.usage,
      });
    }
    return sendSuccess(res, { ...result, contentId }, 'Hooks generated.');
  } catch (error) {
    return next(error);
  }
}

export async function handleScripts(req, res, next) {
  try {
    const result = await generateScript(req.validatedBody);
    let contentId = null;
    if (!req.validatedBody.regenerateSection && req.validatedBody.saveToHistory && getActiveDb()) {
      contentId = await recordGeneratedContent({
        userId: req.user.uid,
        toolType: 'script',
        promptSummary: `${req.validatedBody.scriptType}: ${req.validatedBody.topic}`,
        output: result.script,
        usage: result.usage,
      });
    }
    return sendSuccess(res, { ...result, contentId }, 'Script generated.');
  } catch (error) {
    return next(error);
  }
}

export async function handleIdeas(req, res, next) {
  try {
    const result = await generateIdeas(req.validatedBody);
    let contentId = null;
    if (req.validatedBody.saveToHistory && getActiveDb()) {
      contentId = await recordGeneratedContent({
        userId: req.user.uid,
        toolType: 'idea',
        promptSummary: `${req.validatedBody.niche} (${req.validatedBody.platform})`,
        output: result.ideas,
        usage: result.usage,
      });
    }
    return sendSuccess(res, { ...result, contentId }, 'Content ideas generated.');
  } catch (error) {
    return next(error);
  }
}

export async function handleAnalyze(req, res, next) {
  try {
    const result = await analyzeEngagement(req.validatedBody);
    let contentId = null;
    if (req.validatedBody.saveToHistory && getActiveDb()) {
      contentId = await recordGeneratedContent({
        userId: req.user.uid,
        toolType: 'analysis',
        promptSummary: `Quality check (${req.validatedBody.platform}): ${req.validatedBody.caption.slice(0, 80)}`,
        output: {
          overallScore: result.overallScore,
          scores: result.scores,
          strengths: result.strengths,
          weaknesses: result.weaknesses,
          recommendations: result.recommendations,
        },
        usage: result.usage,
      });
    }
    return sendSuccess(res, { ...result, contentId }, 'Content quality analysis completed.');
  } catch (error) {
    return next(error);
  }
}
