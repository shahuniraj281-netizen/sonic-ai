import { Router, Request, Response } from 'express';
import { getGroqConfig, testGroqConnection } from '../services/groq.js';
import { getElevenLabsConfig, testElevenLabsConnection } from '../services/elevenlabs.js';
import { requireAuth, AuthRequest } from '../middleware/authentication.js';
import { getDb } from '../database/connection.js';

const router = Router();

router.get('/status', (_req: Request, res: Response) => {
  res.json({
    service: 'SONIC AI Backend',
    status: 'online',
    timestamp: new Date().toISOString(),
    groq: getGroqConfig(),
    elevenlabs: getElevenLabsConfig(),
    environment: process.env.NODE_ENV || 'development',
  });
});

router.post('/test-apis', async (_req: Request, res: Response) => {
  const [groq, elevenlabs] = await Promise.all([
    testGroqConnection(),
    testElevenLabsConnection(),
  ]);
  res.json({ groq, elevenlabs });
});

router.get('/audit-logs', requireAuth, (req: AuthRequest, res: Response) => {
  const logs = getDb()
    .auditLogs.filter((l) => l.userId === req.user!.id)
    .slice(0, 50);
  res.json({ logs });
});

export default router;
