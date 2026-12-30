export type DetectedLanguage = 'hi' | 'en' | 'hinglish';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_KEYWORDS = new Set([
  'mera', 'meri', 'mere', 'mujhe', 'mujhko', 'humara', 'tumhara', 'aapka', 'apna',
  'karo', 'kardo', 'karna', 'karni', 'karte', 'karti', 'kiya', 'karunga', 'karungi',
  'batao', 'bata', 'dikhao', 'dikha', 'bhejo', 'bhej', 'likho', 'likh', 'banado', 'banao',
  'kya', 'kaise', 'kaisa', 'kaisi', 'kahan', 'kab', 'kyun', 'kyu', 'kaun', 'kitna',
  'hai', 'hain', 'hoon', 'hun', 'tha', 'thi', 'the', 'hoga', 'hogi', 'honge',
  'nahi', 'nahin', 'nhi', 'mat', 'aur', 'lekin', 'magar', 'phir', 'abhi', 'aaj', 'kal',
  'bhai', 'yaar', 'dost', 'namaste', 'shukriya', 'dhanyawad', 'theek', 'thik', 'accha', 'achha',
  'zaroor', 'bilkul', 'samjho', 'dekho', 'sunno', 'suno', 'chahiye', 'chahta', 'chahti',
  'wala', 'wali', 'wale', 'se', 'mein', 'me', 'ko', 'ka', 'ki', 'ke', 'par', 'pe',
]);

export function detectLanguage(text: string): DetectedLanguage {
  const trimmed = text.trim();
  if (!trimmed) return 'en';

  // Count Devanagari characters
  const hasDevanagari = DEVANAGARI_REGEX.test(trimmed);
  const latinWords = trimmed.match(/[a-zA-Z]+/g) ?? [];

  if (hasDevanagari) {
    // Mixed Devanagari + significant English words -> hinglish
    if (latinWords.length >= 2) {
      return 'hinglish';
    }
    return 'hi';
  }

  // Check for Roman Hindi (Hinglish) markers
  const lowerWords = trimmed.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  let hinglishHits = 0;
  for (const w of lowerWords) {
    if (HINGLISH_KEYWORDS.has(w)) {
      hinglishHits++;
    }
  }

  if (hinglishHits >= 2 || (lowerWords.length <= 4 && hinglishHits >= 1)) {
    return 'hinglish';
  }

  return 'en';
}

export function getLanguageInstruction(
  preferred: 'auto' | DetectedLanguage,
  detected: DetectedLanguage
): string {
  const effective = preferred === 'auto' ? detected : preferred;

  if (effective === 'hi') {
    return 'IMPORTANT: Respond naturally in Hindi (Devanagari script). Keep technical terms or app names in English where natural.';
  }
  if (effective === 'hinglish') {
    return 'IMPORTANT: Respond in natural conversational Hinglish (Hindi mixed with English, using Roman script or natural light Devanagari mix matching the user). Friendly, energetic Indian tone.';
  }
  return 'IMPORTANT: Respond in clear, natural, friendly English.';
}
