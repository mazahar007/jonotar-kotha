import { NextRequest, NextResponse } from 'next/server';
import { ok } from './api';
import { sendEmail, sendSms } from './notify';
import { cancelOtp, issueOtp, OTP_TTL_MS, type OtpPurpose } from './otp';

/** "rahim@example.com" → "ra•••@example.com" */
export function maskEmail(email: string): string {
  const [name, host] = email.split('@');
  return `${name.slice(0, 2)}•••@${host}`;
}

const perIp = new Map<string, number[]>();
const IP_PER_MINUTE = 10;

/**
 * Too many code requests from one connection? Many people share one mobile connection in Bangladesh, so
 * the limit is generous. On Cloudflare the CODE_LIMIT rate limiter counts for everyone; elsewhere (and
 * as a second net) this server's own memory does.
 */
async function tooMany(req: NextRequest): Promise<boolean> {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] as
    | { env?: { CODE_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } } }
    | undefined;
  const cf = ctx?.env?.CODE_LIMIT;
  if (cf && !(await cf.limit({ key: ip }).catch(() => ({ success: true }))).success) return true;
  const now = Date.now();
  const recent = (perIp.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= IP_PER_MINUTE) return true;
  if (perIp.size > 5000) perIp.clear();
  perIp.set(ip, [...recent, now]);
  return false;
}

const fail = (error: string, status: number, retry_after_ms?: number) => NextResponse.json({ error, retry_after_ms }, { status });

/**
 * Make a code and send it. `destination` is what the person typed and will confirm; `mailTo` sends the
 * code to that email instead (someone who logs in with their phone number but has an email on file).
 */
export async function sendCode(req: NextRequest, destination: string, purpose: OtpPurpose, mailTo?: string) {
  if (await tooMany(req)) return fail('এই ইন্টারনেট সংযোগ থেকে অনেকবার কোড চাওয়া হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন', 429, 60_000);
  const email = mailTo ?? (destination.includes('@') ? destination : null);
  const channel = email ? 'email' : 'sms';
  const issued = await issueOtp(destination, purpose, channel);
  if (!issued.ok) return fail(issued.error, issued.retry_after_ms ? 429 : 400, issued.retry_after_ms);

  const sent = email ? await sendEmail(email, issued.code) : await sendSms(destination, issued.code);
  if (sent.delivered === 'none') {
    await cancelOtp(issued.row);
    return fail(
      channel === 'email' ? 'ইমেইলে কোড পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন' : 'মোবাইলে কোড পাঠানোর ব্যবস্থা এখনো চালু নেই। ইমেইল ব্যবহার করুন',
      503,
    );
  }
  return ok({
    ok: true,
    destination,
    channel,
    sent_to: mailTo ? maskEmail(mailTo) : destination,
    purpose,
    demo: sent.demo,
    demo_code: sent.demo ? issued.code : undefined,
    demo_reason: sent.demo ? sent.reason : undefined,
    expires_in_ms: OTP_TTL_MS,
  });
}
