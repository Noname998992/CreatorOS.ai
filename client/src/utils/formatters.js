import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';

export function safeDate(value) {
  if (!value) return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  const parsed = typeof value === 'string' ? parseISO(value) : new Date(value);
  return isValid(parsed) ? parsed : null;
}

export function formatShortDate(value) {
  const d = safeDate(value);
  return d ? format(d, 'MMM d, yyyy') : '—';
}

export function formatDateTime(value) {
  const d = safeDate(value);
  return d ? format(d, 'MMM d, yyyy · h:mm a') : '—';
}

export function formatRelative(value) {
  const d = safeDate(value);
  return d ? formatDistanceToNow(d, { addSuffix: true }) : 'just now';
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function countWords(text = '') {
  const cleaned = String(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateSpeakingDuration(words, wpm = 145) {
  if (!words) return '0s';
  const totalSeconds = Math.round((words / wpm) * 60);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function getInitials(name = '', email = '') {
  const source = name.trim() || email.split('@')[0] || 'C';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function mapFirebaseAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/profile-setup-failed':
      return error.message;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before completing this action.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}
