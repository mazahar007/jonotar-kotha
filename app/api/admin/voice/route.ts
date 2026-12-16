import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { DEFAULT_MODEL, planWithGemini } from '@/lib/voice/gemini';
import type { Round } from '@/lib/voice/plan';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const env = (k: string) => (process.env[k] ?? '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();

/** GET: is the AI part set up? (The key itself never leaves the server.) */
export async function GET() {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  return ok({ ai: !!env('GEMINI_API_KEY'), model: env('GEMINI_MODEL') || DEFAULT_MODEL });
}

/**
 * POST { command, snapshot, history } → a plan of page steps from Gemini.
 * Admin session required. The browser runs the steps and asks the admin
 * before anything that saves, deletes or sends.
 */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const key = env('GEMINI_API_KEY');
  if (!key) return Response.json({ error: 'AI চালু নেই (Vercel-এ GEMINI_API_KEY দেওয়া হয়নি)', code: 'no_key' }, { status: 503 });

  let body: { command?: unknown; snapshot?: unknown; history?: unknown };
  try {
    body = await req.json();
  } catch {
    return err('ভুল অনুরোধ');
  }
  const command = String(body.command ?? '').trim().slice(0, 500);
  const snapshot = String(body.snapshot ?? '').slice(0, 24000);
  if (!command || !snapshot) return err('কমান্ড বা পাতার তথ্য নেই');
  const history: Round[] = (Array.isArray(body.history) ? body.history : []).slice(0, 6).map((r) => {
    const x = (r ?? {}) as { steps?: unknown; results?: unknown };
    return {
      steps: (Array.isArray(x.steps) ? x.steps : []).slice(0, 10).map((s) => {
        const y = (s ?? {}) as Record<string, unknown>;
        return { action: String(y.action ?? '').slice(0, 20), target: String(y.target ?? '').slice(0, 20), value: String(y.value ?? '').slice(0, 200) };
      }),
      results: (Array.isArray(x.results) ? x.results : []).slice(0, 10).map((v) => String(v ?? '').slice(0, 120)),
    };
  });

  const r = await planWithGemini({ key, model: env('GEMINI_MODEL') || DEFAULT_MODEL, command, snapshot, history });
  if (!r.ok) return Response.json({ error: r.error, code: r.code }, { status: r.status });
  return ok({ plan: r.plan });
}
