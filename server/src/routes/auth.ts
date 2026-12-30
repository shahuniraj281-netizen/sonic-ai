import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, newId, persistDatabase, addAuditLog } from '../database/connection.js';
import { requireAuth, signToken, AuthRequest } from '../middleware/authentication.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  preferredLanguage: z.enum(['auto', 'hi', 'en', 'hinglish']).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const normalizedEmail = parsed.data.email.toLowerCase().trim();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const now = new Date().toISOString();
  const user = {
    id: newId(),
    name: parsed.data.name.trim(),
    email: normalizedEmail,
    passwordHash,
    preferredLanguage: parsed.data.preferredLanguage ?? 'auto',
    memoryEnabled: true,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(user);
  persistDatabase();

  addAuditLog({
    userId: user.id,
    action: 'user_register',
    status: 'success',
    details: { email: user.email },
  });

  const token = signToken(user.id);
  res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferredLanguage: user.preferredLanguage,
      memoryEnabled: user.memoryEnabled,
    },
  });
});

router.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const user = db.users.find((u) => u.email === parsed.data.email.toLowerCase().trim());
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  addAuditLog({
    userId: user.id,
    action: 'user_login',
    status: 'success',
    details: {},
  });

  const token = signToken(user.id);
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferredLanguage: user.preferredLanguage,
      memoryEnabled: user.memoryEnabled,
    },
  });
});

router.get('/me', requireAuth, (req: AuthRequest, res: Response) => {
  const u = req.user!;
  res.json({
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      preferredLanguage: u.preferredLanguage,
      memoryEnabled: u.memoryEnabled,
    },
  });
});

router.patch('/preferences', requireAuth, (req: AuthRequest, res: Response) => {
  const schema = z.object({
    preferredLanguage: z.enum(['auto', 'hi', 'en', 'hinglish']).optional(),
    memoryEnabled: z.boolean().optional(),
    name: z.string().min(2).max(120).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid preferences.' });
    return;
  }

  const user = req.user!;
  if (parsed.data.preferredLanguage !== undefined) user.preferredLanguage = parsed.data.preferredLanguage;
  if (parsed.data.memoryEnabled !== undefined) user.memoryEnabled = parsed.data.memoryEnabled;
  if (parsed.data.name !== undefined) user.name = parsed.data.name.trim();
  user.updatedAt = new Date().toISOString();
  persistDatabase();

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      preferredLanguage: user.preferredLanguage,
      memoryEnabled: user.memoryEnabled,
    },
  });
});

export default router;
