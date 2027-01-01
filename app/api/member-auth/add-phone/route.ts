import { NextRequest } from 'next/server';
import { err } from '@/lib/api';
import { normalizeDestination, validPhone } from '@/lib/otp';
import { sendCode } from '@/lib/otp-send';
import { getSessionMemberRowAnyStatus } from '@/lib/member-session';
import { getMemberRowByPhone } from '@/lib/members-store';

/**
 * Phase 13 — add a phone to a logged-in account (email-only → verified).
 * POST /api/member-auth/add-phone { phone }
 * Issues a 'verify_phone' OTP; the client verifies it via /verify-otp
 * with purpose='verify_phone' (session required there too).
 */
export async function POST(req: NextRequest) {
  const sessionRow = await getSessionMemberRowAnyStatus();
  if (!sessionRow) return err('লগইন করা নেই', 401);

  const body = await req.json().catch(() => ({}));
  const phone = normalizeDestination(body.phone);
  if (!phone) return err('মোবাইল নম্বর দিন');
  if (!validPhone(phone)) return err('সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)');

  const other = await getMemberRowByPhone(phone);
  if (other && other.id !== sessionRow.id) {
    return err('এই নম্বর অন্য একটি অ্যাকাউন্টে ব্যবহার করা হয়েছে', 409);
  }

  return sendCode(req, phone, 'verify_phone');
}
