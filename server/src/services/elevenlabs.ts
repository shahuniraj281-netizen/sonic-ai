export function getElevenLabsConfig() {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim() ?? '';
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() ?? '';
  const configured = Boolean(
    apiKey && !apiKey.startsWith('YOUR_') && voiceId && !voiceId.startsWith('YOUR_')
  );
  return {
    configured,
    hasApiKey: Boolean(apiKey && !apiKey.startsWith('YOUR_')),
    hasVoiceId: Boolean(voiceId && !voiceId.startsWith('YOUR_')),
    voiceIdConfigured: configured ? `${voiceId.slice(0, 6)}...` : null,
  };
}

export async function synthesizeSpeech(params: {
  text: string;
  speed?: number;
}): Promise<{ audioBuffer: Buffer; contentType: string }> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim();

  if (!apiKey || apiKey.startsWith('YOUR_') || !voiceId || voiceId.startsWith('YOUR_')) {
    throw new Error(
      'ElevenLabs is not configured. Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in backend .env.'
    );
  }

  const speed = Math.min(1.2, Math.max(0.7, params.speed ?? 1.0));

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: params.text.slice(0, 2500),
      model_id: 'eleven_multilingual_v2', // Supports Hindi, English, and Hinglish
      voice_settings: {
        stability: 0.45,
        similarity_boost: 0.78,
        style: 0.25,
        use_speaker_boost: true,
        speed,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ElevenLabs API error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    audioBuffer: Buffer.from(arrayBuffer),
    contentType: 'audio/mpeg',
  };
}

export async function testElevenLabsConnection(): Promise<{ ok: boolean; message: string }> {
  const cfg = getElevenLabsConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      message: 'ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID is missing or placeholder.',
    };
  }

  try {
    const apiKey = process.env.ELEVENLABS_API_KEY!.trim();
    const res = await fetch('https://api.elevenlabs.io/v1/user', {
      headers: { 'xi-api-key': apiKey },
    });
    if (!res.ok) {
      return { ok: false, message: `ElevenLabs returned HTTP ${res.status}` };
    }
    return { ok: true, message: 'ElevenLabs API verified and ready.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'ElevenLabs check failed' };
  }
}
