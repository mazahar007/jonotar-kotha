import { NextRequest } from 'next/server';
import { err } from '@/lib/api';
import { normalizeDestination, validEmail, validPhone } from '@/lib/otp';
import { sendCode } from '@/lib/otp-send';
import { getMemberRowByEmail, getMemberRowByPhone } from '@/lib/members-store';

/**
 * Phase 13 — OTP login (password-free).
 * POST /api/member-auth/login { destination } (phone or email)
 * The code goes by email whenever the member has one, also when they typed their phone number.
 * Sends a login OTP; the client verifies it via /verify-otp purpose='login'.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = body.destination ?? body.phone ?? body.email;
  const destination = normalizeDestination(raw);
  if (!destination) return err('মোবাইল নম্বর অথবা ইমেইল দিন');

  const isEmail = destination.includes('@');
  if (isEmail ? !validEmail(destination) : !validPhone(destination)) {
    return err(isEmail ? 'সঠিক ইমেইল ঠিকানা দিন' : 'সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)');
  }

  const row = isEmail ? await getMemberRowByEmail(destination) : await getMemberRowByPhone(destination);
  if (!row) return err('এই ঠিকানায় কোনো নিবন্ধন পাওয়া যায়নি — আগে নিবন্ধন করুন', 404);

  // Typed a phone number: the code goes to the email on that account, if there is one. Only members
  // who never gave an email need an SMS.
  return sendCode(req, destination, 'login', !isEmail && row.email ? row.email : undefined);
}
