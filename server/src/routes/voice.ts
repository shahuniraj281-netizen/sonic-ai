import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { synthesizeSpeech, getElevenLabsConfig } from '../services/elevenlabs.js';
import { aiLimiter } from '../middleware/rateLimit.js';

const router = Router();

const ttsSchema = z.object({
  text: z.string().min(1).max(2500),
  speed: z.number().min(0.7).max(1.2).optional(),
});

router.get('/status', (_req: Request, res: Response) => {
  res.json(getElevenLabsConfig());
});

router.post('/speak', aiLimiter, async (req: Request, res: Response) => {
  const parsed = ttsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid text is required for speech synthesis.' });
    return;
  }

  try {
    const { audioBuffer, contentType } = await synthesizeSpeech({
      text: parsed.data.text,
      speed: parsed.data.speed,
    });
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'no-store');
    res.send(audioBuffer);
  } catch (err) {
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Speech synthesis unavailable.',
      fallbackToBrowserSpeech: true,
    });
  }
});

export default router;
