export type LanguageMode = 'auto' | 'hi' | 'en' | 'hinglish';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  preferredLanguage: LanguageMode;
  memoryEnabled: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language?: 'hi' | 'en' | 'hinglish';
  usedModel?: string;
  isConfigured?: boolean;
  activeAction?: {
    appId: string;
    appName: string;
    status: string;
  };
  timestamp: string;
}

export interface AppItem {
  id: string;
  name: string;
  category: string;
  description: string;
  capabilities: string[];
  scopes: string[];
  sensitiveActions: string[];
  apiSupported: boolean;
  oauthConfigured: boolean;
  setupGuide: string;
  status: 'not_connected' | 'connecting' | 'connected' | 'expired' | 'error';
  accountLabel?: string;
  lastSyncedAt?: string;
  lastError?: string;
}

export interface MemoryItem {
  id: string;
  category: 'preference' | 'note' | 'context' | 'language';
  key: string;
  value: string;
  createdAt: string;
  updatedAt: string;
}

export interface SystemStatus {
  service: string;
  status: string;
  groq: { configured: boolean; model: string };
  elevenlabs: {
    configured: boolean;
    hasApiKey: boolean;
    hasVoiceId: boolean;
    voiceIdConfigured: string | null;
  };
}
