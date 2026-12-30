import { Router, Response } from 'express';
import { optionalAuth, requireAuth, AuthRequest } from '../middleware/authentication.js';
import { listAppsForUser } from '../services/appManager.js';
import { getAppById } from '../integrations/registry.js';
import { getDb, persistDatabase, addAuditLog } from '../database/connection.js';

const router = Router();

router.get('/', optionalAuth, (req: AuthRequest, res: Response) => {
  const apps = listAppsForUser(req.user?.id);
  const category = req.query.category as string | undefined;
  const search = (req.query.search as string | undefined)?.toLowerCase().trim();

  let filtered = apps;
  if (category && category !== 'all') {
    if (category === 'connected') {
      filtered = filtered.filter((a) => a.status === 'connected');
    } else if (category === 'not_connected') {
      filtered = filtered.filter((a) => a.status !== 'connected');
    } else {
      filtered = filtered.filter((a) => a.category === category);
    }
  }
  if (search) {
    filtered = filtered.filter(
      (a) =>
        a.name.toLowerCase().includes(search) ||
        a.description.toLowerCase().includes(search) ||
        a.category.toLowerCase().includes(search)
    );
  }

  res.json({
    apps: filtered,
    summary: {
      total: apps.length,
      connected: apps.filter((a) => a.status === 'connected').length,
      apiSupported: apps.filter((a) => a.apiSupported).length,
      oauthConfigured: apps.filter((a) => a.oauthConfigured).length,
    },
  });
});

router.get('/:appId', optionalAuth, (req: AuthRequest, res: Response) => {
  const apps = listAppsForUser(req.user?.id);
  const app = apps.find((a) => a.id === req.params.appId);
  if (!app) {
    res.status(404).json({ error: 'Application not found in SONIC registry.' });
    return;
  }
  res.json({ app });
});

router.post('/:appId/disconnect', requireAuth, (req: AuthRequest, res: Response) => {
  const appDef = getAppById(req.params.appId);
  if (!appDef) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const db = getDb();
  const beforeLen = db.appConnections.length;
  db.appConnections = db.appConnections.filter(
    (c) => !(c.userId === req.user!.id && c.appId === appDef.id)
  );
  persistDatabase();

  addAuditLog({
    userId: req.user!.id,
    action: 'app_disconnect',
    appId: appDef.id,
    status: 'success',
    details: { removed: beforeLen !== db.appConnections.length },
  });

  res.json({ ok: true, appId: appDef.id, status: 'not_connected' });
});

export default router;
