'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { IconEye, IconLock, IconShield, IconUser } from './icons';
import ForceLightTheme from './ForceLightTheme';

const fieldCls =
  'w-full rounded-2xl border border-line bg-overlay py-3.5 pl-11 pr-4 text-[15px] text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-brand focus:bg-surface';

/** Admin login: username + password (mzsalumni-style split card). */
export default function AdminLoginForm({ siteName, demoHint }: { siteName: string; demoHint: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get('next') || '/admin';
  // Only same-site paths (no open redirect).
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/admin';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'লগইন করা যায়নি');
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'লগইন করা যায়নি');
      setBusy(false);
    }
  }

  return (
    <main className="noise relative flex min-h-dvh items-center justify-center overflow-hidden bg-cream px-4 py-10">
      <ForceLightTheme />
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-violet-500/20 blur-3xl" />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-[2rem] border border-line bg-surface shadow-2xl lg:grid-cols-2">
        {/* Brand side */}
        <div className="force-dark relative hidden flex-col justify-between overflow-hidden bg-[#0d1424] p-10 text-white lg:flex">
          <div aria-hidden className="absolute inset-0 btn-gradient opacity-90" />
          <div aria-hidden className="noise absolute inset-0" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <IconShield className="h-3.5 w-3.5" /> নিরাপদ অ্যাডমিন প্যানেল
            </span>
            <h2 className="mt-6 text-3xl font-bold leading-snug">{siteName}</h2>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/80">
              রিপোর্ট অনুমোদন, ঘোষণা, জরিপ, রোড আপডেট আর সাইটের সব সেটিংস এক জায়গা থেকে পরিচালনা করুন।
            </p>
          </div>
          <ul className="relative space-y-2 text-sm text-white/85">
            <li>✓ প্রত্যেক অ্যাডমিনের আলাদা ইউজারনেম ও পাসওয়ার্ড</li>
            <li>✓ পাসওয়ার্ড এনক্রিপ্ট করে রাখা হয়</li>
            <li>✓ বারবার ভুল দিলে লগইন সাময়িক বন্ধ</li>
          </ul>
        </div>

        {/* Form side */}
        <div className="p-7 sm:p-10">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl btn-gradient text-white">
            <IconLock className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-bold text-ink">অ্যাডমিন লগইন</h1>
          <p className="mt-1 text-sm text-ink-soft">আপনার ইউজারনেম ও পাসওয়ার্ড দিয়ে প্রবেশ করুন</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">ইউজারনেম</span>
              <span className="relative block">
                <IconUser className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="যেমন: admin"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  required
                  className={fieldCls}
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-ink-soft">পাসওয়ার্ড</span>
              <span className="relative block">
                <IconLock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                <input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  className={`${fieldCls} !pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  aria-pressed={show}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-2 transition hover:bg-overlay-strong ${show ? 'text-brand' : 'text-ink-soft'}`}
                >
                  <IconEye className="h-5 w-5" />
                </button>
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-300">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="min-h-12 w-full rounded-2xl btn-gradient font-bold text-white disabled:opacity-60">
              {busy ? 'যাচাই হচ্ছে…' : 'প্রবেশ করুন'}
            </button>
          </form>

          {demoHint && (
            <p className="mt-4 rounded-xl bg-overlay px-3.5 py-2.5 text-xs text-ink-soft">
              ডেমো: ইউজারনেম <b>admin</b>, পাসওয়ার্ড <b>{demoHint}</b>
            </p>
          )}

          <Link href="/" className="mt-6 inline-block text-sm font-semibold text-brand hover:underline">
            ← সাইটে ফিরে যান
          </Link>
        </div>
      </div>
    </main>
  );
}
