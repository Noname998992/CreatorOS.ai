export function stripControlChars(input) {
  if (typeof input !== 'string') return '';
  // Remove non-printable ASCII control chars except newline, carriage return, and tab
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function sanitizeFilename(name = 'file') {
  const base = String(name)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 100);
  return base || 'upload';
}

export function sanitizeText(value, maxLength = 5000) {
  return stripControlChars(String(value ?? '')).slice(0, maxLength);
}

export function parseSafeJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty AI response');
  }
  let cleaned = rawText.trim();
  // Strip optional markdown code fences
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt extracting the outermost JSON object or array
    const objStart = cleaned.indexOf('{');
    const objEnd = cleaned.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(cleaned.slice(objStart, objEnd + 1));
    }
    const arrStart = cleaned.indexOf('[');
    const arrEnd = cleaned.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      return JSON.parse(cleaned.slice(arrStart, arrEnd + 1));
    }
    throw new Error('AI response could not be parsed as valid JSON');
  }
}

export function timestampToISO(ts) {
  if (!ts) return null;
  if (typeof ts === 'string') return ts;
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
  if (ts instanceof Date) return ts.toISOString();
  if (typeof ts._seconds === 'number') return new Date(ts._seconds * 1000).toISOString();
  return null;
}

export function serializeDoc(doc) {
  const data = doc.data ? doc.data() : doc;
  const serialized = { id: doc.id, ...data };
  for (const key of ['createdAt', 'updatedAt', 'scheduledAt', 'lastLoginAt', 'expiresAt', 'respondedAt']) {
    if (serialized[key]) {
      serialized[key] = timestampToISO(serialized[key]);
    }
  }
  return serialized;
}
