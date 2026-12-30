import { AppItem, LanguageMode, MemoryItem, SystemStatus, UserProfile } from '../types';

const TOKEN_KEY = 'sonic_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSystemStatus: () => apiFetch<SystemStatus>('/api/system/status'),
  testApis: () =>
    apiFetch<{ groq: { ok: boolean; message: string }; elevenlabs: { ok: boolean; message: string } }>(
      '/api/system/test-apis',
      { method: 'POST' }
    ),

  register: (payload: { name: string; email: string; password: string; preferredLanguage?: LanguageMode }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiFetch<{ user: UserProfile }>('/api/auth/me'),
  updatePreferences: (payload: { preferredLanguage?: LanguageMode; memoryEnabled?: boolean; name?: string }) =>
    apiFetch<{ user: UserProfile }>('/api/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sendChat: (payload: {
    message: string;
    conversationId?: string;
    languagePreference: LanguageMode;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
  }) =>
    apiFetch<{
      reply: string;
      detectedLanguage: 'hi' | 'en' | 'hinglish';
      effectiveLanguage: 'hi' | 'en' | 'hinglish';
      usedModel: string;
      isConfigured: boolean;
      conversationId?: string;
      activeAction?: { appId: string; appName: string; status: string };
    }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listApps: (params?: { category?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    return apiFetch<{
      apps: AppItem[];
      summary: { total: number; connected: number; apiSupported: number; oauthConfigured: number };
    }>(`/api/apps?${qs.toString()}`);
  },
  startOAuth: (appId: string) =>
    apiFetch<{ authUrl: string; appId: string; scopes: string[] }>(`/api/oauth/${appId}/start`),
  disconnectApp: (appId: string) =>
    apiFetch<{ ok: boolean }>(`/api/apps/${appId}/disconnect`, { method: 'POST' }),

  listMemories: (search?: string) =>
    apiFetch<{ memories: MemoryItem[]; memoryEnabled: boolean }>(
      `/api/memory${search ? `?search=${encodeURIComponent(search)}` : ''}`
    ),
  createMemory: (payload: { category: MemoryItem['category']; key: string; value: string }) =>
    apiFetch<{ memory: MemoryItem }>('/api/memory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteMemory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/memory/${id}`, { method: 'DELETE' }),

  speak: async (text: string, speed = 1.0): Promise<Blob> => {
    const res = await fetch('/api/voice/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speed }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Voice synthesis unavailable' }));
      throw new Error(err.error || 'Voice synthesis failed');
    }
    return res.blob();
  },
};
