import { Router, Response } from 'express';
import { z } from 'zod';
import { requireAuth, AuthRequest } from '../middleware/authentication.js';
import { getDb, newId, persistDatabase } from '../database/connection.js';

const router = Router();

const memorySchema = z.object({
  category: z.enum(['preference', 'note', 'context', 'language']).default('note'),
  key: z.string().min(1).max(120),
  value: z.string().min(1).max(1000),
});

router.get('/', requireAuth, (req: AuthRequest, res: Response) => {
  const search = (req.query.search as string | undefined)?.toLowerCase().trim();
  let items = getDb().memories.filter((m) => m.userId === req.user!.id);
  if (search) {
    items = items.filter(
      (m) => m.key.toLowerCase().includes(search) || m.value.toLowerCase().includes(search)
    );
  }
  res.json({ memories: items, memoryEnabled: req.user!.memoryEnabled });
});

router.post('/', requireAuth, (req: AuthRequest, res: Response) => {
  const parsed = memorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid memory entry.' });
    return;
  }
  const now = new Date().toISOString();
  const entry = {
    id: newId(),
    userId: req.user!.id,
    category: parsed.data.category,
    key: parsed.data.key.trim(),
    value: parsed.data.value.trim(),
    createdAt: now,
    updatedAt: now,
  };
  getDb().memories.unshift(entry);
  persistDatabase();
  res.status(201).json({ memory: entry });
});

router.put('/:id', requireAuth, (req: AuthRequest, res: Response) => {
  const parsed = memorySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload.' });
    return;
  }
  const item = getDb().memories.find((m) => m.id === req.params.id && m.userId === req.user!.id);
  if (!item) {
    res.status(404).json({ error: 'Memory not found.' });
    return;
  }
  if (parsed.data.category) item.category = parsed.data.category;
  if (parsed.data.key) item.key = parsed.data.key.trim();
  if (parsed.data.value) item.value = parsed.data.value.trim();
  item.updatedAt = new Date().toISOString();
  persistDatabase();
  res.json({ memory: item });
});

router.delete('/:id', requireAuth, (req: AuthRequest, res: Response) => {
  const db = getDb();
  const before = db.memories.length;
  db.memories = db.memories.filter((m) => !(m.id === req.params.id && m.userId === req.user!.id));
  if (db.memories.length === before) {
    res.status(404).json({ error: 'Memory not found.' });
    return;
  }
  persistDatabase();
  res.json({ ok: true });
});

export default router;
