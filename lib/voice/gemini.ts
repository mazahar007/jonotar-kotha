// Server-only: one planning call to Google's Gemini API (free tier works).
// Plain fetch, no SDK. The API key never leaves the server.
import { buildUserMessage, GEMINI_PLAN_SCHEMA, SYSTEM_PROMPT, type Round } from './plan';

export const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type GeminiResult =
  | { ok: true; plan: unknown }
  | { ok: false; status: number; code: 'network' | 'quota' | 'bad_key' | 'bad_model' | 'ai_error' | 'blocked' | 'parse'; error: string };

export function geminiBody(command: string, snapshot: string, history: Round[]) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: buildUserMessage(command, snapshot, history) }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      responseSchema: GEMINI_PLAN_SCHEMA,
    },
  };
}

export async function planWithGemini(opts: {
  key: string;
  model: string;
  command: string;
  snapshot: string;
  history: Round[];
  base?: string;
}): Promise<GeminiResult> {
  const model = opts.model.replace(/[^a-zA-Z0-9.\-_]/g, '') || DEFAULT_MODEL;
  let res: Response;
  try {
    res = await fetch(`${opts.base ?? BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.key },
      body: JSON.stringify(geminiBody(opts.command, opts.snapshot, opts.history)),
      signal: AbortSignal.timeout(25_000),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, status: 502, code: 'network', error: 'AI-এর সাথে যোগাযোগ হয়নি, আবার বলুন' };
  }
  if (res.status === 429) {
    return {
      ok: false,
      status: 429,
      code: 'quota',
      error: 'আজকের ফ্রি AI সীমা শেষ, বা খুব দ্রুত অনেক কমান্ড গেছে। একটু পরে চেষ্টা করুন; সহজ কমান্ড AI ছাড়াই চলবে।',
    };
  }
  if (!res.ok) {
    let detail = '';
    try {
      const j = (await res.json()) as { error?: { message?: string } };
      detail = String(j.error?.message ?? '');
    } catch {
      /* ignore */
    }
    if ((res.status === 400 || res.status === 403) && /api key|api_key|permission/i.test(detail))
      return { ok: false, status: 502, code: 'bad_key', error: 'GEMINI_API_KEY ঠিক নেই। Google AI Studio থেকে নতুন চাবি নিয়ে Vercel-এ দিন।' };
    if (res.status === 404) return { ok: false, status: 502, code: 'bad_model', error: `AI মডেল “${model}” পাওয়া যায়নি। Vercel-এ GEMINI_MODEL ঠিক করুন বা মুছে দিন।` };
    return { ok: false, status: 502, code: 'ai_error', error: `AI উত্তর দেয়নি (${res.status})` };
  }
  let data: { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
  try {
    data = await res.json();
  } catch {
    return { ok: false, status: 502, code: 'parse', error: 'AI-এর উত্তর বোঝা যায়নি, আবার বলুন' };
  }
  if (data.promptFeedback?.blockReason) return { ok: false, status: 422, code: 'blocked', error: 'AI এই কমান্ডটা নিতে রাজি হয়নি' };
  const cand = data.candidates?.[0];
  const text = (cand?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  try {
    // tolerate a ```json fence just in case
    return { ok: true, plan: JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) };
  } catch {
    const cut = cand?.finishReason === 'MAX_TOKENS';
    return { ok: false, status: 502, code: 'parse', error: cut ? 'AI-এর উত্তর মাঝপথে কেটে গেছে, আবার বলুন' : 'AI-এর উত্তর বোঝা যায়নি, আবার বলুন' };
  }
}
