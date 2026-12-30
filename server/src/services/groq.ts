import { DetectedLanguage, getLanguageInstruction } from './languageDetection.js';
import { MemoryRecord } from '../database/connection.js';

export const SONIC_SYSTEM_PERSONALITY = `You are SONIC, an advanced personal AI assistant.

You help users with their daily activities, applications, communication, education, technology, productivity, coding, and creative tasks.

You can interact with connected applications using authorized integrations.

Always understand the user's intention before performing an action.

Never claim that an application is connected unless authentication has succeeded.

Never claim an action has completed unless the connected service confirms success.

Respect privacy and ask for confirmation before sensitive or irreversible actions.`;

export interface ChatTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface GroqConfigStatus {
  configured: boolean;
  model: string;
}

export function getGroqConfig(): GroqConfigStatus {
  const key = process.env.GROQ_API_KEY?.trim() ?? '';
  const configured = Boolean(key && !key.startsWith('YOUR_'));
  return {
    configured,
    model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  };
}

export async function generateGroqReply(params: {
  messages: ChatTurn[];
  preferredLanguage: 'auto' | DetectedLanguage;
  detectedLanguage: DetectedLanguage;
  connectedApps: string[];
  memories: MemoryRecord[];
  appContextNote?: string;
}): Promise<{ reply: string; usedModel: string; isConfigured: boolean }> {
  const { configured, model } = getGroqConfig();
  const apiKey = process.env.GROQ_API_KEY?.trim();

  if (!configured || !apiKey) {
    return {
      isConfigured: false,
      usedModel: 'unconfigured',
      reply:
        params.detectedLanguage === 'hi'
          ? 'GROQ_API_KEY अभी configure नहीं है। कृपया backend `.env` फ़ाइल में अपना valid Groq API key जोड़ें और server restart करें।'
          : params.detectedLanguage === 'hinglish'
            ? 'GROQ_API_KEY abhi configure nahi hai. Kripya backend `.env` file mein apna valid Groq API key add karo aur server restart karo.'
            : 'GROQ_API_KEY is not configured yet. Please add your valid rotated Groq API key to the backend `.env` file and restart the server.',
    };
  }

  const memoryBlock =
    params.memories.length > 0
      ? `\n\nUSER SAVED MEMORIES (use only if relevant):\n${params.memories
          .slice(0, 15)
          .map((m) => `- [${m.category}] ${m.key}: ${m.value}`)
          .join('\n')}`
      : '';

  const appsBlock =
    params.connectedApps.length > 0
      ? `\n\nAUTHENTICATED CONNECTED APPS: ${params.connectedApps.join(', ')}`
      : '\n\nAUTHENTICATED CONNECTED APPS: None currently connected. Never pretend any app is connected.';

  const contextBlock = params.appContextNote ? `\n\nTOOL/ACTION STATUS: ${params.appContextNote}` : '';

  const systemMessage = [
    SONIC_SYSTEM_PERSONALITY,
    getLanguageInstruction(params.preferredLanguage, params.detectedLanguage),
    appsBlock,
    memoryBlock,
    contextBlock,
  ].join('\n');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      max_tokens: 1024,
      messages: [
        { role: 'system', content: systemMessage },
        ...params.messages.slice(-16),
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    model?: string;
  };

  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('Groq API returned an empty response.');
  }

  return {
    reply,
    usedModel: data.model || model,
    isConfigured: true,
  };
}

export async function testGroqConnection(): Promise<{ ok: boolean; message: string; model?: string }> {
  const { configured, model } = getGroqConfig();
  if (!configured) {
    return { ok: false, message: 'GROQ_API_KEY is missing or still set to placeholder.' };
  }

  try {
    const res = await generateGroqReply({
      messages: [{ role: 'user', content: 'Respond with exactly: SONIC ONLINE' }],
      preferredLanguage: 'en',
      detectedLanguage: 'en',
      connectedApps: [],
      memories: [],
    });
    return { ok: true, message: `Connected successfully (${res.usedModel})`, model: res.usedModel };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Groq connection failed' };
  }
}
