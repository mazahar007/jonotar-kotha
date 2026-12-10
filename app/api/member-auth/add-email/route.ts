import { NextRequest, NextResponse } from 'next/server';
import { err, ok } from '@/lib/api';
import { issueOtp, normalizeDestination, validEmail } from '@/lib/otp';
import { sendEmail } from '@/lib/notify';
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

  const issued = await issueOtp(email, 'verify_phone');
  if (!issued.ok) {
    return NextResponse.json(
      { error: issued.error, retry_after_ms: issued.retry_after_ms },
      { status: issued.retry_after_ms ? 429 : 400 }
    );
  }
  const sent = await sendEmail(email, issued.code);
  return ok({
    ok: true,
    destination: email,
    channel: 'email',
    purpose: 'verify_phone',
    demo: sent.demo,
    demo_code: sent.demo ? issued.code : undefined,
    demo_reason: sent.demo ? sent.reason : undefined,
    expires_in_ms: 5 * 60 * 1000,
  });
}
