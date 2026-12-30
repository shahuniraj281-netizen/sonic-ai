import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { requireAuth, AuthRequest } from '../middleware/authentication.js';
import { getAppById, isAppOAuthConfigured } from '../integrations/registry.js';
import { getDb, newId, persistDatabase, addAuditLog } from '../database/connection.js';
import { encryptToken } from '../utils/crypto.js';

const router = Router();

// Short-lived in-memory OAuth state store (use Redis in multi-instance production)
const pendingStates = new Map<string, { userId: string; appId: string; createdAt: number }>();

router.get('/:appId/start', requireAuth, (req: AuthRequest, res: Response) => {
  const app = getAppById(req.params.appId);
  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  if (!app.apiSupported || !app.authUrl || !app.envClientIdKey || !app.envClientSecretKey) {
    res.status(400).json({
      error: `${app.name} requires official API registration before it can be connected.`,
      setupGuide: app.setupGuide,
      apiSupported: false,
    });
    return;
  }

  if (!isAppOAuthConfigured(app)) {
    res.status(400).json({
      error: `${app.name} OAuth credentials (${app.envClientIdKey}, ${app.envClientSecretKey}) are not configured on the backend yet.`,
      setupGuide: app.setupGuide,
      oauthConfigured: false,
    });
    return;
  }

  const clientId = process.env[app.envClientIdKey]!.trim();
  const redirectUri =
    (app.envRedirectUriKey ? process.env[app.envRedirectUriKey]?.trim() : undefined) ||
    `http://localhost:${process.env.PORT || 5000}/api/oauth/${app.oauthProvider}/callback`;

  const state = crypto.randomBytes(24).toString('hex');
  pendingStates.set(state, { userId: req.user!.id, appId: app.id, createdAt: Date.now() });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: app.scopes.join(' '),
    state,
  });

  if (app.oauthProvider === 'google') {
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
  }

  addAuditLog({
    userId: req.user!.id,
    action: 'oauth_start',
    appId: app.id,
    status: 'pending_confirmation',
    details: { provider: app.oauthProvider, scopes: app.scopes },
  });

  res.json({
    authUrl: `${app.authUrl}?${params.toString()}`,
    appId: app.id,
    scopes: app.scopes,
  });
});

router.get('/:provider/callback', async (req: Request, res: Response) => {
  const { code, state, error } = req.query as { code?: string; state?: string; error?: string };
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

  if (error) {
    res.redirect(`${clientUrl}/?oauth_error=${encodeURIComponent(error)}`);
    return;
  }

  if (!state || !pendingStates.has(state)) {
    res.redirect(`${clientUrl}/?oauth_error=invalid_or_expired_state`);
    return;
  }

  const pending = pendingStates.get(state)!;
  pendingStates.delete(state);

  const app = getAppById(pending.appId);
  if (!app || !code || !app.tokenUrl || !app.envClientIdKey || !app.envClientSecretKey) {
    res.redirect(`${clientUrl}/?oauth_error=missing_oauth_configuration`);
    return;
  }

  try {
    const clientId = process.env[app.envClientIdKey]!.trim();
    const clientSecret = process.env[app.envClientSecretKey]!.trim();
    const redirectUri =
      (app.envRedirectUriKey ? process.env[app.envRedirectUriKey]?.trim() : undefined) ||
      `http://localhost:${process.env.PORT || 5000}/api/oauth/${app.oauthProvider}/callback`;

    const tokenRes = await fetch(app.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      throw new Error(`Token exchange failed (${tokenRes.status})`);
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!tokenData.access_token) {
      throw new Error(tokenData.error || 'No access token returned by provider.');
    }

    const db = getDb();
    const now = new Date().toISOString();
    const expiresAt = tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
      : undefined;

    const existing = db.appConnections.find(
      (c) => c.userId === pending.userId && c.appId === app.id
    );

    if (existing) {
      existing.status = 'connected';
      existing.accessTokenEnc = encryptToken(tokenData.access_token);
      if (tokenData.refresh_token) existing.refreshTokenEnc = encryptToken(tokenData.refresh_token);
      existing.tokenExpiresAt = expiresAt;
      existing.scopes = app.scopes;
      existing.lastSyncedAt = now;
      existing.lastError = undefined;
      existing.updatedAt = now;
    } else {
      db.appConnections.push({
        id: newId(),
        userId: pending.userId,
        appId: app.id,
        status: 'connected',
        accessTokenEnc: encryptToken(tokenData.access_token),
        refreshTokenEnc: tokenData.refresh_token ? encryptToken(tokenData.refresh_token) : undefined,
        tokenExpiresAt: expiresAt,
        scopes: app.scopes,
        lastSyncedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
    persistDatabase();

    addAuditLog({
      userId: pending.userId,
      action: 'oauth_connected',
      appId: app.id,
      status: 'success',
      details: { provider: app.oauthProvider },
    });

    res.redirect(`${clientUrl}/?oauth_connected=${encodeURIComponent(app.id)}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OAuth verification failed';
    addAuditLog({
      userId: pending.userId,
      action: 'oauth_failed',
      appId: app.id,
      status: 'error',
      details: { message },
    });
    res.redirect(`${clientUrl}/?oauth_error=${encodeURIComponent(message)}`);
  }
});

export default router;
