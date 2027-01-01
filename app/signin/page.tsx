'use client';

import Link from 'next/link';
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import MemberOtpLogin from '@/components/MemberOtpLogin';
import { IconCheck, IconUser } from '@/components/icons';
import { useMember } from '@/lib/member';

/** Same-site paths only (no open redirect). */
function safeReturnTo(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('://')) return raw;
  return '/dashboard';
}

/** সদস্য লগইন — code to phone/email, then straight to the member dashboard. */
function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const { member } = useMember();

  // Already logged in → nothing to do here.
  useEffect(() => {
    if (member) router.replace(returnTo);
  }, [member, returnTo, router]);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-5xl items-center px-4 py-8">
      <div className="grid w-full overflow-hidden rounded-[2rem] border border-line bg-surface shadow-xl lg:grid-cols-2">
        <div className="force-dark relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
          <div aria-hidden className="absolute inset-0 btn-gradient opacity-90" />
          <div aria-hidden className="noise absolute inset-0" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold">
              <IconUser className="h-3.5 w-3.5" /> সদস্য এলাকা
            </span>
            <h2 className="mt-6 text-3xl font-bold leading-snug">জনতার কথা-য় স্বাগতম</h2>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/80">
              লগইন করে নিজের ড্যাশবোর্ডে আপনার রিপোর্ট, এলাকা আর প্রোফাইল এক জায়গায় দেখুন।
            </p>
          </div>
          <ul className="relative space-y-2 text-sm text-white/85">
            {['নিজের সব রিপোর্টের অবস্থা দেখুন', 'এলাকার জরিপে ভোট দিন', 'পয়েন্ট ও ব্যাজ অর্জন করুন'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <IconCheck className="h-4 w-4" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="p-6 sm:p-10">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl btn-gradient text-white">
            <IconUser className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-ink">সদস্য লগইন</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            আপনার মোবাইল নম্বর বা ইমেইল দিন — একটা ৬ সংখ্যার কোড যাবে। কোনো পাসওয়ার্ড লাগে না।
          </p>

          <div className="mt-6">
            {member === undefined ? (
              <p className="py-6 text-sm text-ink-soft">লোড হচ্ছে…</p>
            ) : (
              <MemberOtpLogin redirectTo={returnTo} />
            )}
          </div>

          <div className="mt-6 rounded-2xl bg-overlay p-4">
            <p className="text-sm font-bold text-ink">নতুন? এখনো সদস্য নন?</p>
            <p className="mt-0.5 text-[13px] text-ink-soft">এক মিনিটে নিবন্ধন করুন — শুধু নাম আর মোবাইল নম্বর লাগবে।</p>
            <Link
              href={`/register?returnTo=${encodeURIComponent(returnTo)}`}
              className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-brand/40 px-4 text-sm font-bold text-brand transition hover:bg-brand/10"
            >
              সদস্য হোন →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function SignInPage() {
  return (
    <>
      <Suspense fallback={<main className="py-16 text-center text-sm text-ink-soft">লোড হচ্ছে…</main>}>
        <SignIn />
      </Suspense>
      <BottomNav />
    </>
  );
}
