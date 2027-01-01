import { NextRequest, NextResponse } from 'next/server';
import { err } from '@/lib/api';
import { normalizeDestination, validEmail, validPhone } from '@/lib/otp';
import { sendCode } from '@/lib/otp-send';
import { createAuthMemberRow, getMemberRowByEmail, getMemberRowByPhone } from '@/lib/members-store';

/**
 * Phase 13 — OTP registration.
 * POST /api/member-auth/register { name, phone?, email? }
 * The email is required, the code is sent there; the phone is optional and only saved.
 * Creates an UNVERIFIED member. Someone who never finished (no code ever confirmed) can
 * ask again with the same email instead of being told that they already have an account.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const phone = body.phone != null && String(body.phone).trim() !== '' ? normalizeDestination(String(body.phone)) : null;
  const email = body.email != null && String(body.email).trim() !== '' ? String(body.email).trim().toLowerCase() : null;

  if (!name) return err('আপনার নাম লিখুন');
  if (!email) return err('ইমেইল দিন, কোড সেখানেই যাবে');
  if (phone && !validPhone(phone)) return err('সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)');
  if (!validEmail(email)) return err('সঠিক ইমেইল ঠিকানা দিন');

  const old = await getMemberRowByEmail(email);
  if (old && !old.email_verified && !old.phone_verified) return sendCode(req, email, 'register');
  if (old) {
    return NextResponse.json(
      { error: 'এই ইমেইল দিয়ে আগেই নিবন্ধন করা হয়েছে — কোড দিয়ে প্রবেশ করুন', code: 'exists' },
      { status: 409 }
    );
  }
  if (phone && (await getMemberRowByPhone(phone))) {
    return NextResponse.json(
      { error: 'এই নম্বর দিয়ে আগেই নিবন্ধন করা হয়েছে। নিচের ঘর থেকে প্রবেশ করুন, অথবা নম্বর ছাড়াই নিবন্ধন করুন', code: 'exists' },
      { status: 409 }
    );
  }

  await createAuthMemberRow({ name, phone, email });

  // The code goes to the email; the phone is only saved.
  return sendCode(req, email, 'register');
}
