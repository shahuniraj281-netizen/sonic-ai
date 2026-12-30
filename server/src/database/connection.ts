import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  preferredLanguage: 'auto' | 'hi' | 'en' | 'hinglish';
  memoryEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ConnectionStatus = 'not_connected' | 'connecting' | 'connected' | 'expired' | 'error';

export interface AppConnectionRecord {
  id: string;
  userId: string;
  appId: string;
  status: ConnectionStatus;
  accessTokenEnc?: string;
  refreshTokenEnc?: string;
  tokenExpiresAt?: string;
  scopes: string[];
  accountLabel?: string;
  lastSyncedAt?: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  language?: 'hi' | 'en' | 'hinglish';
  actionAppId?: string;
  actionStatus?: string;
  createdAt: string;
}

export interface MemoryRecord {
  id: string;
  userId: string;
  category: 'preference' | 'note' | 'context' | 'language';
  key: string;
  value: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId?: string;
  action: string;
  appId?: string;
  status: 'success' | 'denied' | 'pending_confirmation' | 'error';
  details: Record<string, unknown>;
  createdAt: string;
}

interface DatabaseState {
  users: UserRecord[];
  appConnections: AppConnectionRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  memories: MemoryRecord[];
  auditLogs: AuditLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'sonic_db.json');

const EMPTY_STATE: DatabaseState = {
  users: [],
  appConnections: [],
  conversations: [],
  messages: [],
  memories: [],
  auditLogs: [],
};

let state: DatabaseState = structuredClone(EMPTY_STATE);

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function initDatabase() {
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      state = {
        users: parsed.users ?? [],
        appConnections: parsed.appConnections ?? [],
        conversations: parsed.conversations ?? [],
        messages: parsed.messages ?? [],
        memories: parsed.memories ?? [],
        auditLogs: parsed.auditLogs ?? [],
      };
    } catch {
      state = structuredClone(EMPTY_STATE);
      persistDatabase();
    }
  } else {
    persistDatabase();
  }
}

export function persistDatabase() {
  ensureDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf8');
}

export function getDb(): DatabaseState {
  return state;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function addAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>) {
  state.auditLogs.unshift({
    id: newId(),
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 500) {
    state.auditLogs = state.auditLogs.slice(0, 500);
  }
  persistDatabase();
}
