'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import MemberOtpLogin from '@/components/MemberOtpLogin';
import OtpStep from '@/components/OtpStep';
import { registerWithOtp, useMember, type OtpSendResponse } from '@/lib/member';
import { IconCheck, IconUsers } from '@/components/icons';

const inputCls =
  'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none focus:border-brand';

/** Phase 17 — safe post-login destination: only same-origin paths allowed. */
function safeReturnTo(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('://')) return raw;
  // After registering, members land on their dashboard.
  return '/dashboard';
}

function RegisterForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const { member, setMember } = useMember();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<OtpSendResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (member) router.replace(returnTo);
  }, [member, returnTo, router]);

  async function sendCode() {
    setError('');
    if (!name.trim()) return setError('আপনার নাম লিখুন');
    if (!email.trim()) return setError('ইমেইল দিন, কোড সেখানেই যাবে');
    setBusy(true);
    try {
      setSent(await registerWithOtp({ name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'নিবন্ধন করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <div className="jk-card p-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/15 text-sky-300">
          <IconUsers className="h-6 w-6" />
        </span>
        <h1 className="mt-3 text-xl font-bold text-ink">সদস্য নিবন্ধন</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          নাম ও ইমেইল দিন। ইমেইলে যাওয়া ৬ সংখ্যার কোড দিলেই নিবন্ধন শেষ, কোনো পাসওয়ার্ড লাগে না।
        </p>

        {!sent ? (
          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-bold text-ink">আপনার নাম</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: মোঃ আরিফুল ইসলাম" className={inputCls} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-ink">ইমেইল</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                type="email"
                inputMode="email"
                autoComplete="email"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-bold text-ink">মোবাইল নম্বর (ঐচ্ছিক)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                inputMode="tel"
                autoComplete="tel"
                className={inputCls}
              />
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-[13px] text-emerald-300">
              <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>কোডটি আপনার ইমেইলে যাবে। ইনবক্সে না পেলে স্প্যাম ফোল্ডার দেখুন। নম্বর ও ইমেইল কখনো অন্য সদস্যদের দেখানো হয় না।</span>
            </p>

            {error && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">{error}</p>}

            <button
              onClick={sendCode}
              disabled={busy}
              className="min-h-[52px] w-full rounded-2xl btn-gradient py-4 font-bold text-white disabled:opacity-50"
            >
              {busy ? 'কোড পাঠানো হচ্ছে...' : 'কোড পাঠাও'}
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <OtpStep
              destination={sent.destination}
              channel={sent.channel}
              purpose="register"
              initialDemo={sent.demo}
              initialDemoCode={sent.demo_code}
              sentTo={sent.sent_to}
              onResend={() => registerWithOtp({ name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined })}
              onCancel={() => setSent(null)}
              onVerified={(m) => {
                setMember(m);
                router.push(returnTo);
              }}
            />
          </div>
        )}
      </div>

      <div className="jk-card mt-4 p-5">
        <h2 className="font-bold text-ink">আগে থেকে নিবন্ধিত?</h2>
        <p className="mt-1 text-sm text-ink-soft">আপনার ইমেইল বা মোবাইল নম্বর দিন, ইমেইলে একটা কোড যাবে।</p>
        <div className="mt-3">
          <MemberOtpLogin redirectTo={returnTo} />
        </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <>
      <Suspense fallback={<main className="mx-auto w-full max-w-2xl px-4 py-16 text-center"><p className="text-sm text-ink-soft">লোড হচ্ছে...</p></main>}>
        <RegisterInner />
      </Suspense>
      <BottomNav />
    </>
  );
}

function RegisterInner() {
  const searchParams = useSearchParams();
  return <RegisterForm returnTo={safeReturnTo(searchParams.get('returnTo'))} />;
}
