/**
 * Phase 13 notification providers (OTP delivery).
 *
 * HONEST DESIGN: a real SMS/email is claimed ONLY when a provider was
 * actually configured and the provider call succeeded.
 *
 * Without a provider the code can be shown on the screen instead (demo), but only on a
 * local copy or with DEMO_CODES=1: on a real site that would let anyone log in as anyone.
 * Everywhere else the result is { delivered: 'none' } and the page says the code was not sent.
 *
 * Env vars:
 *  - SMS_API_URL + SMS_API_KEY (+ optional SMS_API_SENDER): generic HTTP
 *    SMS API. POST JSON { to, message, sender? } with header
 *    "Authorization: Bearer <SMS_API_KEY>". Works with SSL Wireless,
 *    D7, Twilio-style HTTP gateways (see README-SETUP-BN.md ধাপ ১.১৩ —
 *    the user must adapt per gateway docs and paste credentials in Vercel).
 *  - MAIL_FROM on Cloudflare: the sender address for Cloudflare's own Email Service (the EMAIL
 *    binding in wrangler.jsonc). Tried first; SMTP below is the fallback.
 *  - SMTP_HOST + SMTP_PORT + SMTP_USER + SMTP_PASS (+ SMTP_FROM):
 *    standard SMTP for email OTP (e.g. Gmail App Password, or any provider).
 */

export type SendResult =
  | { delivered: 'sms' | 'email'; demo: false }
  | { delivered: 'demo'; demo: true; reason?: string }
  | { delivered: 'none'; demo: false; reason: string };

/** May a code be shown on the screen when it could not be sent? Never on a real site. */
export function demoCodesAllowed(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.DEMO_CODES === '1';
}

function notSent(what: string, to: string, code: string, reason: string): SendResult {
  if (!demoCodesAllowed()) return { delivered: 'none', demo: false, reason };
  console.log(`[DEMO ${what} → ${to}] OTP কোড: ${code}`);
  return { delivered: 'demo', demo: true, reason };
}

interface CloudflareMail {
  send(m: { from: { email: string; name: string }; to: string; subject: string; text: string }): Promise<unknown>;
}
/** Cloudflare's Email Service, when the site runs there and a sender address is set. */
function cloudflareMail(): CloudflareMail | null {
  const ctx = (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] as { env?: { EMAIL?: CloudflareMail } } | undefined;
  return process.env.MAIL_FROM ? ctx?.env?.EMAIL ?? null : null;
}

const OTP_SMS_BN = (code: string) =>
  `জনতার কথা: আপনার যাচাইকরণ কোড ${code}। এটি ৫ মিনিটের জন্য বৈধ। কারো সাথে শেয়ার করবেন না।`;

export function isSmsConfigured(): boolean {
  return Boolean(process.env.SMS_API_URL && process.env.SMS_API_KEY);
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendSms(phone: string, code: string): Promise<SendResult> {
  const url = process.env.SMS_API_URL;
  const key = process.env.SMS_API_KEY;
  if (!url || !key) {
    return notSent('SMS', phone, code, 'no-sms-provider');
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        to: phone,
        message: OTP_SMS_BN(code),
        sender: process.env.SMS_API_SENDER || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`SMS API HTTP ${res.status}`);
    return { delivered: 'sms', demo: false };
  } catch (e) {
    console.error('[notify] SMS provider failed:', e);
    return notSent('SMS', phone, code, 'sms-provider-failed');
  }
}

const OTP_SUBJECT = 'জনতার কথা — যাচাইকরণ কোড';
const otpText = (code: string) =>
  `আপনার যাচাইকরণ কোড: ${code}\n\nএটি ৫ মিনিটের জন্য বৈধ। কারো সাথে শেয়ার করবেন না।\n\nআপনি কোড না চেয়ে থাকলে এই মেইলটি উপেক্ষা করুন।`;

export async function sendEmail(email: string, code: string): Promise<SendResult> {
  const cf = cloudflareMail();
  if (cf) {
    try {
      await cf.send({ from: { email: process.env.MAIL_FROM!, name: 'জনতার কথা' }, to: email, subject: OTP_SUBJECT, text: otpText(code) });
      return { delivered: 'email', demo: false };
    } catch (e) {
      // e.g. E_DAILY_LIMIT_EXCEEDED, or a free plan: try SMTP below if it is set up
      console.error('[notify] Cloudflare email failed:', (e as { code?: string }).code ?? '', e instanceof Error ? e.message : e);
    }
  }
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    return notSent('EMAIL', email, code, cf ? 'cloudflare-mail-failed' : 'no-mail-provider');
  }
  try {
    const nodemailer = (await import('nodemailer')).default;
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || user,
      to: email,
      subject: OTP_SUBJECT,
      text: otpText(code),
    });
    return { delivered: 'email', demo: false };
  } catch (e) {
    console.error('[notify] SMTP failed:', e);
    return notSent('EMAIL', email, code, 'smtp-failed');
  }
}
