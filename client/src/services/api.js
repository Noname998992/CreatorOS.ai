import { auth } from './firebase';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
export const LOCAL_TOKEN_KEY = 'creatoros_local_token';

export class ApiError extends Error {
  constructor(message, status = 500, code = 'API_ERROR', details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredLocalToken() {
  try {
    return localStorage.getItem(LOCAL_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setStoredLocalToken(token) {
  try {
    if (token) localStorage.setItem(LOCAL_TOKEN_KEY, token);
    else localStorage.removeItem(LOCAL_TOKEN_KEY);
  } catch {
    // ignore storage quota errors
  }
}

async function getIdToken() {
  if (auth?.currentUser) {
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      // fall through
    }
  }
  return getStoredLocalToken();
}

async function request(path, options = {}) {
  const token = await getIdToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      body: isFormData || options.body === undefined ? options.body : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the CreatorOS.ai API server. Make sure the backend is running.',
      0,
      'NETWORK_ERROR'
    );
  }

  if (options.responseType === 'blob') {
    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      throw new ApiError(
        errJson?.error?.message || `Export failed (${response.status})`,
        response.status,
        errJson?.error?.code || 'EXPORT_ERROR'
      );
    }
    return response.blob();
  }

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      json?.error?.message || `Request failed (${response.status})`,
      response.status,
      json?.error?.code || 'REQUEST_ERROR',
      json?.error?.details || null
    );
  }
  return json;
}

export const api = {
  baseUrl: API_BASE_URL,
  getHealth: () => request('/health'),
  getAuthMode: () => request('/auth/mode'),

  // Local Mode Auth
  localRegister: (body) => request('/auth/register', { method: 'POST', body }),
  localLogin: (body) => request('/auth/login', { method: 'POST', body }),
  localLogout: () => request('/auth/logout', { method: 'POST' }),
  localChangePassword: (body) => request('/auth/change-password', { method: 'POST', body }),

  // Users & Dashboard
  getSession: () => request('/auth/session'),
  getMe: () => request('/users/me'),
  updateMe: (data) => request('/users/me', { method: 'PATCH', body: data }),
  deleteMe: () => request('/users/me', { method: 'DELETE' }),
  getDashboard: () => request('/users/dashboard'),

  // AI Tools
  chat: (body) => request('/ai/chat', { method: 'POST', body }),
  async chatStream(body, { onMeta, onChunk, onDone, onError }) {
    const token = await getIdToken();
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ ...body, stream: true }),
      });
    } catch {
      onError?.({ code: 'NETWORK_ERROR', message: 'Network error reaching the API server.' });
      return;
    }

    if (!response.ok || !response.body) {
      const errJson = await response.json().catch(() => ({}));
      onError?.({
        code: errJson?.error?.code || 'STREAM_ERROR',
        message: errJson?.error?.message || `Request failed (${response.status})`,
      });
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        const lines = block.split('\n');
        const eventLine = lines.find((l) => l.startsWith('event:'));
        const dataLine = lines.find((l) => l.startsWith('data:'));
        if (!eventLine || !dataLine) continue;
        const event = eventLine.replace('event:', '').trim();
        try {
          const payload = JSON.parse(dataLine.replace('data:', '').trim());
          if (event === 'meta') onMeta?.(payload);
          else if (event === 'chunk') onChunk?.(payload.text);
          else if (event === 'done') onDone?.(payload);
          else if (event === 'error') onError?.(payload);
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  },
  listConversations: () => request('/ai/conversations'),
  getConversation: (id) => request(`/ai/conversations/${id}`),
  renameConversation: (id, title) => request(`/ai/conversations/${id}`, { method: 'PATCH', body: { title } }),
  deleteConversation: (id) => request(`/ai/conversations/${id}`, { method: 'DELETE' }),
  generateCaptions: (body) => request('/ai/captions', { method: 'POST', body }),
  generateHooks: (body) => request('/ai/hooks', { method: 'POST', body }),
  generateScript: (body) => request('/ai/scripts', { method: 'POST', body }),
  generateIdeas: (body) => request('/ai/ideas', { method: 'POST', body }),
  analyzeEngagement: (body) => request('/ai/analyze', { method: 'POST', body }),

  // Projects
  listProjects: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/projects${qs ? `?${qs}` : ''}`);
  },
  getProject: (id) => request(`/projects/${id}`),
  createProject: (body) => request('/projects', { method: 'POST', body }),
  updateProject: (id, body) => request(`/projects/${id}`, { method: 'PATCH', body }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  // Drafts
  listDrafts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/drafts${qs ? `?${qs}` : ''}`);
  },
  createDraft: (body) => request('/drafts', { method: 'POST', body }),
  updateDraft: (id, body) => request(`/drafts/${id}`, { method: 'PATCH', body }),
  duplicateDraft: (id) => request(`/drafts/${id}/duplicate`, { method: 'POST' }),
  deleteDraft: (id) => request(`/drafts/${id}`, { method: 'DELETE' }),

  // Calendar
  listCalendar: () => request('/calendar'),
  createCalendarEntry: (body) => request('/calendar', { method: 'POST', body }),
  updateCalendarEntry: (id, body) => request(`/calendar/${id}`, { method: 'PATCH', body }),
  deleteCalendarEntry: (id) => request(`/calendar/${id}`, { method: 'DELETE' }),

  // Reports
  getReports: (days = 30) => request(`/reports?days=${days}`),
  downloadReportPdf: (days = 30) => request(`/reports/export/pdf?days=${days}`, { responseType: 'blob' }),

  // Collaborations
  listCollaborations: () => request('/collaborations'),
  inviteCollaborator: (body) => request('/collaborations/invite', { method: 'POST', body }),
  respondInvite: (id, status) => request(`/collaborations/invitations/${id}/respond`, { method: 'POST', body: { status } }),
  removeMember: (projectId, memberUid) => request(`/collaborations/projects/${projectId}/members/${memberUid}`, { method: 'DELETE' }),
  listProjectMessages: (projectId) => request(`/collaborations/projects/${projectId}/messages`),
  sendProjectMessage: (body) => request('/collaborations/messages', { method: 'POST', body }),

  // Notifications
  listNotifications: () => request('/notifications'),
  markNotificationRead: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
  deleteNotification: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),

  // Global search
  search: (q, type = 'all') => request(`/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`),

  // Uploads
  uploadAsset: (formData) => request('/uploads', { method: 'POST', body: formData }),
  deleteAsset: (id) => request(`/uploads/${id}`, { method: 'DELETE' }),

  // Admin
  getAdminOverview: () => request('/admin/overview'),
  listAdminUsers: (search = '') => request(`/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  updateAdminUserStatus: (uid, body) => request(`/admin/users/${uid}/status`, { method: 'PATCH', body }),
  getAdminLogs: () => request('/admin/logs'),
};
