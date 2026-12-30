import { Router, Response } from 'express';
import { z } from 'zod';
import { optionalAuth, AuthRequest } from '../middleware/authentication.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { detectLanguage } from '../services/languageDetection.js';
import { generateGroqReply } from '../services/groq.js';
import { getConnectedAppNames, listAppsForUser } from '../services/appManager.js';
import { getDb, newId, persistDatabase, addAuditLog } from '../database/connection.js';

const router = Router();

const chatSchema = z.object({
  message: z.string().min(1).max(4000),
  conversationId: z.string().optional(),
  languagePreference: z.enum(['auto', 'hi', 'en', 'hinglish']).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional(),
});

// Detect if user asks to interact with a known app so we report REAL connection status
function detectAppIntent(message: string): { appId: string; appName: string } | null {
  const lower = message.toLowerCase();
  const checks: Array<{ keywords: string[]; appId: string; appName: string }> = [
    { keywords: ['gmail', 'email', 'ईमेल', 'mail'], appId: 'gmail', appName: 'Gmail' },
    { keywords: ['calendar', 'meeting', 'schedule', 'कैलेंडर'], appId: 'google-calendar', appName: 'Google Calendar' },
    { keywords: ['drive', 'google drive'], appId: 'google-drive', appName: 'Google Drive' },
    { keywords: ['google doc', 'docs'], appId: 'google-docs', appName: 'Google Docs' },
    { keywords: ['sheet', 'spreadsheet'], appId: 'google-sheets', appName: 'Google Sheets' },
    { keywords: ['todoist', 'task'], appId: 'todoist', appName: 'Todoist' },
    { keywords: ['notion', 'notes'], appId: 'notion', appName: 'Notion' },
    { keywords: ['github', 'repo', 'repository', 'pull request'], appId: 'github', appName: 'GitHub' },
    { keywords: ['slack'], appId: 'slack', appName: 'Slack' },
    { keywords: ['zoom'], appId: 'zoom', appName: 'Zoom' },
    { keywords: ['youtube'], appId: 'youtube', appName: 'YouTube' },
    { keywords: ['spotify', 'music', 'song'], appId: 'spotify', appName: 'Spotify' },
    { keywords: ['outlook'], appId: 'outlook', appName: 'Outlook' },
    { keywords: ['whatsapp'], appId: 'whatsapp-business', appName: 'WhatsApp Business' },
  ];

  for (const c of checks) {
    if (c.keywords.some((kw) => lower.includes(kw))) {
      return { appId: c.appId, appName: c.appName };
    }
  }
  return null;
}

router.post('/', aiLimiter, optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message is required.' });
    return;
  }

  const user = req.user;
  const preferredLanguage =
    parsed.data.languagePreference ?? user?.preferredLanguage ?? 'auto';
  const detectedLanguage = detectLanguage(parsed.data.message);
  const connectedApps = getConnectedAppNames(user?.id);

  // Check app intent against real connection state
  const appIntent = detectAppIntent(parsed.data.message);
  let appContextNote: string | undefined;
  let activeAction: { appId: string; appName: string; status: string } | undefined;

  if (appIntent) {
    const apps = listAppsForUser(user?.id);
    const target = apps.find((a) => a.id === appIntent.appId);
    if (!target || target.status !== 'connected') {
      appContextNote = `The user referenced ${appIntent.appName}, but ${appIntent.appName} is currently NOT CONNECTED (status: ${target?.status ?? 'not_connected'}). Honestly tell the user it is not connected yet and invite them to connect it in the SONIC App Center via OAuth 2.0. Do NOT pretend you checked or accessed it.`;
      activeAction = { appId: appIntent.appId, appName: appIntent.appName, status: 'not_connected' };
    } else {
      appContextNote = `The user referenced ${appIntent.appName}, which IS connected. Confirm before performing any sensitive action like sending emails, sending messages, or deleting records.`;
      activeAction = { appId: appIntent.appId, appName: appIntent.appName, status: 'connected' };
    }
  }

  const db = getDb();
  const memories =
    user && user.memoryEnabled
      ? db.memories.filter((m) => m.userId === user.id)
      : [];

  const history = (parsed.data.history ?? []).map((h) => ({
    role: h.role,
    content: h.content,
  }));

  try {
    const aiResult = await generateGroqReply({
      messages: [...history, { role: 'user', content: parsed.data.message }],
      preferredLanguage,
      detectedLanguage,
      connectedApps,
      memories,
      appContextNote,
    });

    // Save conversation history if authenticated
    let conversationId = parsed.data.conversationId;
    if (user) {
      const now = new Date().toISOString();
      if (!conversationId) {
        conversationId = newId();
        db.conversations.unshift({
          id: conversationId,
          userId: user.id,
          title: parsed.data.message.slice(0, 60),
          createdAt: now,
          updatedAt: now,
        });
      }
      db.messages.push(
        {
          id: newId(),
          conversationId,
          userId: user.id,
          role: 'user',
          content: parsed.data.message,
          language: detectedLanguage,
          createdAt: now,
        },
        {
          id: newId(),
          conversationId,
          userId: user.id,
          role: 'assistant',
          content: aiResult.reply,
          language: detectedLanguage,
          actionAppId: activeAction?.appId,
          actionStatus: activeAction?.status,
          createdAt: new Date().toISOString(),
        }
      );
      persistDatabase();

      addAuditLog({
        userId: user.id,
        action: 'chat_message',
        appId: activeAction?.appId,
        status: 'success',
        details: { detectedLanguage, model: aiResult.usedModel, isConfigured: aiResult.isConfigured },
      });
    }

    res.json({
      reply: aiResult.reply,
      detectedLanguage,
      effectiveLanguage: preferredLanguage === 'auto' ? detectedLanguage : preferredLanguage,
      usedModel: aiResult.usedModel,
      isConfigured: aiResult.isConfigured,
      conversationId,
      activeAction,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to generate AI response';
    res.status(502).json({ error: msg, detectedLanguage });
  }
});

router.get('/conversations', optionalAuth, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    res.json({ conversations: [] });
    return;
  }
  const convs = getDb().conversations.filter((c) => c.userId === req.user!.id);
  res.json({ conversations: convs });
});

router.get('/conversations/:id', optionalAuth, (req: AuthRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const conv = getDb().conversations.find(
    (c) => c.id === req.params.id && c.userId === req.user!.id
  );
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }
  const messages = getDb().messages.filter((m) => m.conversationId === conv.id);
  res.json({ conversation: conv, messages });
});

export default router;
