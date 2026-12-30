import { getDb, AppConnectionRecord, ConnectionStatus } from '../database/connection.js';
import { APP_REGISTRY, getAppById, isAppOAuthConfigured } from '../integrations/registry.js';

export interface AppStatusDTO {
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
  status: ConnectionStatus;
  accountLabel?: string;
  lastSyncedAt?: string;
  lastError?: string;
}

export function listAppsForUser(userId?: string): AppStatusDTO[] {
  const db = getDb();
  const userConnections = userId
    ? db.appConnections.filter((c) => c.userId === userId)
    : [];

  return APP_REGISTRY.map((app) => {
    const conn = userConnections.find((c) => c.appId === app.id);
    return {
      id: app.id,
      name: app.name,
      category: app.category,
      description: app.description,
      capabilities: app.capabilities,
      scopes: app.scopes,
      sensitiveActions: app.sensitiveActions,
      apiSupported: app.apiSupported,
      oauthConfigured: isAppOAuthConfigured(app),
      setupGuide: app.setupGuide,
      status: conn ? conn.status : 'not_connected',
      accountLabel: conn?.accountLabel,
      lastSyncedAt: conn?.lastSyncedAt,
      lastError: conn?.lastError,
    };
  });
}

export function getConnectedAppNames(userId?: string): string[] {
  if (!userId) return [];
  return getDb()
    .appConnections.filter((c) => c.userId === userId && c.status === 'connected')
    .map((c) => getAppById(c.appId)?.name || c.appId);
}

export function getConnection(userId: string, appId: string): AppConnectionRecord | undefined {
  return getDb().appConnections.find((c) => c.userId === userId && c.appId === appId);
}
