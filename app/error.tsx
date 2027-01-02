'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/**
 * Friendly error screen for any page that throws while rendering
 * (instead of the bare "Application error" text). Shows the error digest so
 * it can be matched with the server log in Vercel.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/river/safety-light.webp" alt="" width={476} height={306} className="h-auto w-64 [.dark_&]:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/river/safety-dark.webp" alt="" width={476} height={306} className="hidden h-auto w-64 [.dark_&]:block" />
      <h1 className="mt-2 text-2xl font-bold text-ink">কিছু একটা সমস্যা হয়েছে</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        পেজটি এই মুহূর্তে লোড করা যায়নি। একটু পরে আবার চেষ্টা করুন — সমস্যা থাকলে আমাদের জানান।
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => reset()} className="btn-gradient min-h-12 rounded-xl px-6 text-sm font-semibold">
          আবার চেষ্টা করুন
        </button>
        <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line-strong px-6 text-sm font-semibold text-ink">
          হোমে যান
        </Link>
      </div>
      {error.digest && <p className="mt-6 text-[13px] text-ink-soft">ত্রুটি কোড: {error.digest}</p>}
    </main>
  );
}
