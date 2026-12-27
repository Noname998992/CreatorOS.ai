import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb } from '../services/firestoreService.js';

export async function globalSearch(req, res, next) {
  try {
    const db = requireDb();
    const q = req.validatedQuery.q.toLowerCase();
    const type = req.validatedQuery.type || 'all';
    const uid = req.user.uid;

    const results = {
      projects: [],
      drafts: [],
      conversations: [],
      calendar: [],
    };

    const tasks = [];

    if (type === 'all' || type === 'projects') {
      tasks.push(
        db
          .collection('projects')
          .where('memberIds', 'array-contains', uid)
          .limit(50)
          .get()
          .then((snap) => {
            results.projects = snap.docs
              .map(serializeDoc)
              .filter(
                (p) =>
                  p.title?.toLowerCase().includes(q) ||
                  p.description?.toLowerCase().includes(q) ||
                  p.category?.toLowerCase().includes(q)
              )
              .slice(0, 10);
          })
      );
    }

    if (type === 'all' || type === 'drafts') {
      tasks.push(
        db
          .collection('drafts')
          .where('userId', '==', uid)
          .limit(80)
          .get()
          .then((snap) => {
            results.drafts = snap.docs
              .map(serializeDoc)
              .filter(
                (d) =>
                  d.title?.toLowerCase().includes(q) ||
                  d.plainText?.toLowerCase().includes(q) ||
                  d.type?.toLowerCase().includes(q)
              )
              .slice(0, 12);
          })
      );
    }

    if (type === 'all' || type === 'conversations') {
      tasks.push(
        db
          .collection('conversations')
          .where('userId', '==', uid)
          .limit(50)
          .get()
          .then((snap) => {
            results.conversations = snap.docs
              .map(serializeDoc)
              .filter(
                (c) =>
                  c.title?.toLowerCase().includes(q) ||
                  c.lastMessagePreview?.toLowerCase().includes(q)
              )
              .slice(0, 10);
          })
      );
    }

    if (type === 'all' || type === 'calendar') {
      tasks.push(
        db
          .collection('contentCalendar')
          .where('userId', '==', uid)
          .limit(60)
          .get()
          .then((snap) => {
            results.calendar = snap.docs
              .map(serializeDoc)
              .filter(
                (e) =>
                  e.title?.toLowerCase().includes(q) ||
                  e.description?.toLowerCase().includes(q) ||
                  e.platform?.toLowerCase().includes(q)
              )
              .slice(0, 10);
          })
      );
    }

    await Promise.all(tasks);

    const total =
      results.projects.length +
      results.drafts.length +
      results.conversations.length +
      results.calendar.length;

    return sendSuccess(res, { query: req.validatedQuery.q, total, results });
  } catch (error) {
    return next(error);
  }
}
