import { NextRequest } from 'next/server';
import { err } from '@/lib/api';
import { normalizeDestination, validEmail } from '@/lib/otp';
import { sendCode } from '@/lib/otp-send';
import { getSessionMemberRowAnyStatus } from '@/lib/member-session';
import { getMemberRowByEmail } from '@/lib/members-store';

/**
 * Add or change the email on a logged-in account.
 * POST /api/member-auth/add-email { email } → a code is emailed; the client
 * verifies it via /verify-otp with purpose 'verify_phone' (= verify a
 * contact on my account). The email is saved only after the code matches.
 */
export async function POST(req: NextRequest) {
  const sessionRow = await getSessionMemberRowAnyStatus();
  if (!sessionRow) return err('লগইন করা নেই', 401);

  const body = await req.json().catch(() => ({}));
  const email = normalizeDestination(body.email);
  if (!email) return err('ইমেইল দিন');
  if (!validEmail(email)) return err('সঠিক ইমেইল দিন (যেমন name@gmail.com)');

  const other = await getMemberRowByEmail(email);
  if (other && other.id !== sessionRow.id) return err('এই ইমেইল অন্য একটি অ্যাকাউন্টে ব্যবহার করা হয়েছে', 409);

  return sendCode(req, email, 'verify_phone');
}
