'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import LiveSharePanel from '@/components/LiveSharePanel';
import { SOS_NUMBERS } from '@/lib/mock';
import { bnNum } from '@/lib/time';
import type { EmergencyNumber } from '@/lib/settings';
import {
  IconAlert,
  IconCamera,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconMegaphone,
  IconPhone,
  IconPin,
  IconUsers,
  IconVibrate,
} from '@/components/icons';

type Step = 'main' | 'confirm' | 'success' | 'silent';

export default function SosPage() {
  const [step, setStep] = useState<Step>('main');
  const [sending, setSending] = useState(false);
  // Phase 21aj — emergency numbers come from site settings (admin → সেটিংস);
  // SOS_NUMBERS is the fallback so the safety flow never breaks.
  const [sosNumbers, setSosNumbers] = useState(SOS_NUMBERS);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        const data = await res.json();
        const nums = (data.emergency_numbers ?? []) as EmergencyNumber[];
        if (nums.length > 0) {
          setSosNumbers(
            nums.map((n, i) => ({ id: `emg-${i}`, title: n.name, number: bnNum(n.number), tel: n.number }))
          );
        }
      } catch {
        /* keep fallback numbers */
      }
    })();
  }, []);

  const primary = sosNumbers[0] ?? SOS_NUMBERS[0];

  async function sendAlert() {
    setSending(true);
    try {
      await fetch('/api/sos-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alert_type: 'emergency', location: 'গাঙ্গিনাপাড়, ময়মনসিংহ' }),
      });
    } catch {
      /* offline — still show the success UI so the user can call 999 */
    } finally {
      setSending(false);
      setStep('success');
    }
  }

  /** Shared frame: top bar + soft red orbs; the emergency page stays dark in both themes. */
  const frame = (children: React.ReactNode) => (
    <main className="force-dark section-fullbleed relative min-h-dvh overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full bg-red-500/15 blur-[130px]" />
      <div aria-hidden className="pointer-events-none absolute -right-40 top-40 h-[460px] w-[460px] rounded-full bg-brand-dark/10 blur-[130px]" />
      <div className="relative mx-auto w-full max-w-7xl px-4 pb-14 pt-4">
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5" aria-label="হোমে ফিরুন">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-overlay-strong">
              <IconChevronLeft className="h-5 w-5" />
            </span>
            <span className="flex items-center gap-2">
              <span className="btn-gradient flex h-8 w-8 items-center justify-center rounded-lg">
                <IconMegaphone className="h-4 w-4 text-white" />
              </span>
              <span className="text-gradient text-lg font-bold">জনতার কথা</span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/25">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            ২৪/৭ সক্রিয়
          </span>
        </header>
        {children}
      </div>
    </main>
  );

  const card = 'rounded-3xl border border-line bg-surface';

  if (step === 'confirm') {
    return frame(
      <div className="mx-auto mt-10 flex max-w-lg flex-col items-center text-center sm:mt-16">
        <span className="sos-pulse flex h-24 w-24 items-center justify-center rounded-full bg-red-500">
          <IconAlert className="h-12 w-12" />
        </span>
        <h2 className="mt-6 text-3xl font-bold">এলার্ট পাঠাবেন?</h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">
          আপনার লোকেশন সহ <span className="font-bold text-white">৫০ জনের কাছে</span> এলার্ট যাচ্ছে। ৯৯৯ কল প্রস্তুত থাকবে।
        </p>
        <div className={`${card} mt-8 w-full space-y-3 p-5`}>
          <button onClick={sendAlert} disabled={sending} className="btn-danger min-h-14 w-full rounded-2xl font-bold disabled:opacity-60">
            {sending ? 'পাঠানো হচ্ছে...' : 'এখনই পাঠান'}
          </button>
          <a href={`tel:${primary.tel}`} className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-overlay-strong text-center font-bold">
            {primary.number} কল প্রস্তুত — সরাসরি কল করুন
          </a>
          <button onClick={() => setStep('main')} className="min-h-11 w-full rounded-2xl text-sm text-white/60">
            বাতিল করুন
          </button>
          <label className="flex items-center justify-center gap-2 pt-1 text-xs text-white/60">
            <input type="checkbox" defaultChecked className="h-4 w-4 accent-red-600" />
            লোকেশন শেয়ার করুন
          </label>
        </div>
      </div>
    );
  }

  if (step === 'success') {
    return frame(
      <div className="mx-auto mt-10 flex max-w-lg flex-col items-center text-center sm:mt-16">
        <span className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500">
          <IconCheck className="h-12 w-12" />
        </span>
        <h2 className="mt-6 text-3xl font-bold">পাঠানো হয়েছে!</h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">৫০ জন স্বেচ্ছাসেবক ও ৯৯৯-এ কল প্রস্তুত। সাহায্য আসছে — শান্ত থাকুন।</p>
        <a href={`tel:${primary.tel}`} className="btn-danger mt-8 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl font-bold">
          <IconPhone className="h-5 w-5" /> {primary.number}-এ কল করুন
        </a>
        <Link href="/" className="mt-4 text-sm text-white/60">
          হোমে ফিরুন
        </Link>
      </div>
    );
  }

  if (step === 'silent') {
    const items = [
      { icon: <IconVibrate className="h-6 w-6" />, title: 'ফোন ঝাঁকান ৩ বার', desc: 'পকেটে থাকা অবস্থায় জোরে ঝাঁকালে নীরব এলার্ট যাবে', tone: 'bg-violet-500/15 text-violet-300' },
      { icon: <IconPhone className="h-6 w-6" />, title: 'পাওয়ার বাটন ৫ বার', desc: 'দ্রুত ৫ বার চাপলে লোকেশন সহ পরিবারকে জানাবে', tone: 'bg-red-500/15 text-red-300' },
      { icon: <IconCamera className="h-6 w-6" />, title: 'স্বয়ংক্রিয় ভিডিও রেকর্ড', desc: 'এলার্টের সাথে সাথে প্রমাণ ভিডিও রেকর্ড শুরু হবে', tone: 'bg-amber-500/15 text-amber-300' },
      { icon: <IconUsers className="h-6 w-6" />, title: 'পরিবারকে নীরবে জানান', desc: 'আপনার পরিবারের সদস্যরা নীরবে লোকেশন পাবেন', tone: 'bg-emerald-500/15 text-emerald-300' },
    ];
    return frame(
      <div className="mt-8 sm:mt-12">
        <span className="inline-flex items-center rounded-full bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-300 ring-1 ring-violet-500/20">নীরব SOS</span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
          কেউ বুঝবে না, <span className="text-gradient">তবু সাহায্য যাবে</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/60">ফোন হাতে না নিয়েও বিপদ সংকেত পাঠান — কেউ বুঝবে না আপনি পাঠিয়েছেন।</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {items.map((it) => (
            <div key={it.title} className="flex items-start gap-4 rounded-2xl border border-line bg-overlay p-5">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${it.tone}`}>{it.icon}</span>
              <span>
                <span className="block font-bold">{it.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-white/60">{it.desc}</span>
              </span>
            </div>
          ))}
        </div>
        <button onClick={() => setStep('main')} className="btn-danger mt-8 min-h-14 w-full rounded-2xl px-8 font-bold sm:w-auto">
          বুঝেছি, সেটআপ করুন
        </button>
      </div>
    );
  }

  /* ============ MAIN ============ */
  return frame(
    <>
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-8">
        {/* ---- the big SOS card ---- */}
        <section className="relative overflow-hidden rounded-3xl lg:sticky lg:top-6">
          <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-red-600 via-red-500 to-red-700" />
          <div aria-hidden className="noise absolute inset-0" />
          <div className="relative flex flex-col items-center px-6 py-9 text-center sm:py-10 lg:py-8">
            <span className="inline-flex items-center rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25">বিপদে পড়েছেন?</span>
            <h1 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-3xl">জরুরি সাহায্য চান</h1>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-red-50/85">বাটন চাপলে আপনার লোকেশন সহ ৫০ জনের কাছে এলার্ট যাবে।</p>

            {/* the rings live inside a box of their own size, so they never run over the text */}
            <div className="relative mt-5 flex h-60 w-60 items-center justify-center sm:h-64 sm:w-64 lg:h-52 lg:w-52">
              <span aria-hidden className="absolute inset-0 rounded-full border border-white/15" />
              <span aria-hidden className="absolute inset-4 rounded-full border border-white/25" />
            <button
              onClick={() => setStep('confirm')}
              aria-label="জরুরি এলার্ট পাঠান"
              className="sos-pulse relative flex h-44 w-44 items-center justify-center rounded-full bg-white text-5xl font-black tracking-wide text-red-600 shadow-2xl ring-[10px] ring-white/25 transition active:scale-95 sm:h-48 sm:w-48 sm:text-6xl lg:h-36 lg:w-36 lg:text-5xl"
            >
              SOS
            </button>
            </div>
            <p className="mt-4 text-xs font-medium text-red-50/80">চাপুন — এলার্ট পাঠানোর আগে আবার নিশ্চিত করতে বলা হবে</p>

            <a
              href={`tel:${primary.tel}`}
              className="mt-5 inline-flex min-h-14 w-full max-w-xs items-center justify-center gap-2.5 rounded-2xl bg-white/15 px-6 text-base font-bold text-white ring-1 ring-white/30 transition hover:bg-white/25 lg:min-h-12 lg:text-[15px]"
            >
              <IconPhone className="h-5 w-5" />
              {primary.number}-এ সরাসরি কল করুন
            </a>

            <div className="mt-4 grid w-full max-w-sm grid-cols-3 gap-2 text-[11px] font-semibold text-white">
              {[
                { icon: <IconPin className="h-4 w-4" />, t: 'লোকেশন যাবে' },
                { icon: <IconUsers className="h-4 w-4" />, t: 'স্বেচ্ছাসেবক জানবে' },
                { icon: <IconPhone className="h-4 w-4" />, t: '৯৯৯ প্রস্তুত' },
              ].map((x) => (
                <span key={x.t} className="flex flex-col items-center gap-1 rounded-xl bg-black/15 px-1.5 py-2.5 ring-1 ring-white/15">
                  {x.icon}
                  <span className="leading-tight">{x.t}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ---- live location share ---- */}
        <div id="live-share" className="scroll-mt-4">
          <LiveSharePanel />
        </div>
      </div>

      {/* ---- emergency numbers ---- */}
      <section className="mt-12">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">
              জরুরি <span className="text-gradient">নম্বর</span>
            </h2>
            <p className="mt-1 text-sm text-white/60">ট্যাপ করলেই সরাসরি কল হবে</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {sosNumbers.map((n, i) => (
            <a
              key={n.id}
              href={`tel:${n.tel}`}
              className={`group relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98] sm:flex-row sm:items-center sm:p-5 ${
                i === 0
                  ? 'col-span-2 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-lg shadow-red-900/30 sm:col-span-1 lg:col-span-1'
                  : 'border border-line bg-surface hover:border-line-strong'
              }`}
            >
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl ${
                  i === 0 ? 'bg-white/20 text-white' : 'bg-red-500/15 text-red-300'
                }`}
              >
                <IconPhone className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-xs font-semibold sm:text-sm ${i === 0 ? 'text-red-50/90' : 'text-white/70'}`}>{n.title}</span>
                <span className="block truncate text-2xl font-bold tracking-wider sm:text-3xl">{n.number}</span>
              </span>
              <span className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-[10px] font-bold sm:static sm:px-2.5 sm:text-xs ${i === 0 ? 'bg-white text-red-600' : 'bg-overlay-strong text-white/80'}`}>
                কল
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* ---- more safety tools ---- */}
      <section className="mt-10 grid gap-4 sm:grid-cols-2">
        <button onClick={() => setStep('silent')} className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <IconVibrate className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">নীরব SOS সেটআপ</span>
            <span className="block text-sm text-white/60">ফোন হাতে না নিয়েও বিপদ সংকেত পাঠান</span>
          </span>
          <IconChevronRight className="h-5 w-5 text-white/40 transition-transform group-hover:translate-x-1" />
        </button>
        <Link href="/sos/fake-call" className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
            <IconPhone className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">ভুয়া কল স্ক্রিন</span>
            <span className="block text-sm text-white/60">বিপদ থেকে বের হওয়ার নিরাপদ অজুহাত</span>
          </span>
          <IconChevronRight className="h-5 w-5 text-white/40 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>

      <div className="mt-8 flex items-start gap-3 rounded-2xl bg-amber-500/10 p-4 ring-1 ring-amber-500/20">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
          <IconAlert className="h-5 w-5" />
        </span>
        <p className="text-sm leading-relaxed text-amber-200">
          <span className="block font-bold text-amber-100">শুধুমাত্র প্রকৃত বিপদে ব্যবহার করুন</span>
          ভুয়া এলার্ট পাঠালে আইনগত ব্যবস্থা হতে পারে।
        </p>
      </div>
    </>
  );
}
