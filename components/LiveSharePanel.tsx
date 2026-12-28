'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import SectionHeader from '@/components/SectionHeader';
import SosAlertContacts from '@/components/SosAlertContacts';
import { IconAlert, IconCheck, IconClock, IconDroplet, IconNav, IconSend, IconUsers, IconX, IconBell, IconPhone } from '@/components/icons';
import { getStoredToken, useMember } from '@/lib/member';
import { bnNum, timeAgoBn } from '@/lib/time';
import {
  BLOOD_GROUPS,
  LIVE_PURPOSE_LABEL,
  type LiveSharePurpose,
} from '@/lib/types';

const LS_KEY = 'jk_live_share';

const PURPOSE_META: {
  id: LiveSharePurpose;
  icon: React.ReactNode;
  activeClass: string;
}[] = [
  { id: 'danger', icon: <IconAlert className="h-6 w-6" />, activeClass: 'bg-red-500 ring-white/70' },
  { id: 'blood', icon: <IconDroplet className="h-6 w-6" />, activeClass: 'bg-rose-600 ring-white/70' },
  { id: 'help', icon: <IconUsers className="h-6 w-6" />, activeClass: 'bg-amber-500 ring-white/70' },
  { id: 'general', icon: <IconNav className="h-6 w-6" />, activeClass: 'bg-blue-600 ring-white/70' },
];

const GEO_ERROR = 'লোকেশন পাওয়া যাচ্ছে না — ফোনের লোকেশন চালু করে আবার চেষ্টা করুন';

interface SharingState {
  id: string;
  ownerToken: string;
  purpose: LiveSharePurpose;
  expiresAt: string;
}

interface WakeLockLike {
  release: () => Promise<void>;
}

async function requestWakeLock(): Promise<WakeLockLike | null> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (t: 'screen') => Promise<WakeLockLike> };
    };
    return (await nav.wakeLock?.request('screen')) ?? null;
  } catch {
    return null;
  }
}

function secondsAgoLabel(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 10) return 'এইমাত্র';
  if (s < 60) return `${bnNum(s)} সেকেন্ড আগে`;
  return timeAgoBn(iso);
}

export default function LiveSharePanel() {
  const { member } = useMember();
  const [purpose, setPurpose] = useState<LiveSharePurpose>('danger');
  const [bloodGroup, setBloodGroup] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPhone, setShowPhone] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [sharing, setSharing] = useState<SharingState | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, setTick] = useState(0);

  const showPhoneTouched = useRef(false);
  const sharingRef = useRef<SharingState | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wakeLockRef = useRef<WakeLockLike | null>(null);
  const lastPosRef = useRef<{ lat: number; lng: number; accuracy: number | null } | null>(null);
  const lastPingRef = useRef(0);

  /* ---------- watcher plumbing ---------- */

  const clearWatchers = useCallback(() => {
    if (watchIdRef.current != null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const endLocal = useCallback(
    (msg: string) => {
      clearWatchers();
      sharingRef.current = null;
      setSharing(null);
      setLastUpdated(null);
      try {
        localStorage.removeItem(LS_KEY);
      } catch {
        /* ignore */
      }
      setInfo(msg);
    },
    [clearWatchers]
  );

  const ping = useCallback(
    async (pos: { lat: number; lng: number; accuracy: number | null }) => {
      const s = sharingRef.current;
      if (!s) return;
      lastPingRef.current = Date.now();
      try {
        const res = await fetch(`/api/live-shares/${s.id}/ping`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner_token: s.ownerToken,
            lat: pos.lat,
            lng: pos.lng,
            accuracy: pos.accuracy,
          }),
        });
        if (res.status === 409) {
          endLocal('শেয়ারের মেয়াদ শেষ হয়ে গেছে (১ ঘণ্টা)। প্রয়োজনে আবার শুরু করুন।');
          return;
        }
        if (res.status === 403 || res.status === 404) {
          endLocal('শেয়ারটি বন্ধ হয়ে গেছে।');
          return;
        }
        if (res.ok) {
          const d = await res.json().catch(() => ({}));
          setLastUpdated(d.updated_at ?? new Date().toISOString());
        }
      } catch {
        /* network blip — the next tick retries */
      }
    },
    [endLocal]
  );

  const startWatchers = useCallback(() => {
    clearWatchers();
    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const p = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy ?? null,
          };
          lastPosRef.current = p;
          if (Date.now() - lastPingRef.current >= 10_000) void ping(p);
        },
        () => {
          /* transient GPS errors — interval fallback keeps trying */
        },
        { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 }
      );
    }
    intervalRef.current = setInterval(() => {
      const p = lastPosRef.current;
      if (p && Date.now() - lastPingRef.current >= 10_000) void ping(p);
    }, 20_000);
    void requestWakeLock().then((lock) => {
      wakeLockRef.current = lock;
    });
  }, [clearWatchers, ping]);

  /* ---------- resume an in-progress share (this browser) ---------- */

  useEffect(() => {
    let stored: { id?: string; owner_token?: string } | null = null;
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch {
      stored = null;
    }
    if (!stored?.id || !stored?.owner_token) return;
    const { id, owner_token } = stored as { id: string; owner_token: string };
    (async () => {
      try {
        const res = await fetch(`/api/live-shares/${id}`, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const d = await res.json();
        if (!d.is_active) throw new Error();
        const s: SharingState = {
          id,
          ownerToken: owner_token,
          purpose: d.purpose,
          expiresAt: d.expires_at,
        };
        sharingRef.current = s;
        setSharing(s);
        setLastUpdated(d.updated_at);
        lastPosRef.current = { lat: d.lat, lng: d.lng, accuracy: d.accuracy ?? null };
        startWatchers();
      } catch {
        try {
          localStorage.removeItem(LS_KEY);
        } catch {
          /* ignore */
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* wake lock re-acquire + 5s ticker for "x সেকেন্ড আগে" */
  useEffect(() => {
    if (!sharing) return;
    const t = setInterval(() => setTick((x) => x + 1), 5000);
    const onVis = () => {
      if (document.visibilityState === 'visible' && sharingRef.current) {
        void requestWakeLock().then((lock) => {
          if (lock) wakeLockRef.current = lock;
        });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [sharing]);

  /* unmount cleanup */
  useEffect(() => clearWatchers, [clearWatchers]);

  /* ---------- prefill identity from the member session ---------- */

  useEffect(() => {
    if (member) {
      setName((v) => v || member.name);
      setPhone((v) => v || member.phone || '');
    }
  }, [member]);

  // /blood থেকে এলে উদ্দেশ্য আর গ্রুপ আগে থেকেই বাছা থাকে; শেয়ার শুরু করেন ব্যবহারকারী নিজে
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    if (u.get('purpose') !== 'blood') return;
    setPurpose('blood');
    const g = u.get('group') ?? '';
    if ((BLOOD_GROUPS as readonly string[]).includes(g)) setBloodGroup(g);
    document.getElementById('live-share')?.scrollIntoView({ block: 'start' });
  }, []);

  function choosePurpose(p: LiveSharePurpose) {
    setPurpose(p);
    if (!showPhoneTouched.current) setShowPhone(p === 'danger' || p === 'blood');
  }

  /* ---------- start / stop ---------- */

  async function start() {
    setError('');
    setInfo('');
    if (!name.trim()) {
      setError('আপনার নাম লিখুন');
      return;
    }
    if (purpose === 'blood' && !bloodGroup) {
      setError('রক্তের গ্রুপ বেছে নিন');
      return;
    }
    if (!('geolocation' in navigator)) {
      setError(GEO_ERROR);
      return;
    }
    setStarting(true);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15_000,
          maximumAge: 0,
        })
      );
      const token = getStoredToken();
      const res = await fetch('/api/live-shares', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-member-token': token } : {}),
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
          show_phone: showPhone,
          purpose,
          blood_group: purpose === 'blood' ? bloodGroup : null,
          note: purpose === 'blood' ? note.trim() || null : null,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'শেয়ার শুরু করা যায়নি');
      const s: SharingState = {
        id: data.id,
        ownerToken: data.owner_token,
        purpose,
        expiresAt: data.expires_at,
      };
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ id: s.id, owner_token: s.ownerToken }));
      } catch {
        /* ignore */
      }
      sharingRef.current = s;
      lastPosRef.current = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? null,
      };
      lastPingRef.current = Date.now();
      setSharing(s);
      setLastUpdated(new Date().toISOString());
      startWatchers();
    } catch (e) {
      const isGeoErr =
        typeof e === 'object' && e !== null && 'code' in e && typeof (e as { code: unknown }).code === 'number';
      if (isGeoErr) {
        setError(GEO_ERROR);
      } else {
        setError(e instanceof Error ? e.message : 'শেয়ার শুরু করা যায়নি');
      }
    } finally {
      setStarting(false);
    }
  }

  async function stop() {
    const s = sharingRef.current;
    if (s) {
      try {
        await fetch(`/api/live-shares/${s.id}/stop`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ owner_token: s.ownerToken }),
        });
      } catch {
        /* stopping locally regardless */
      }
    }
    endLocal('লাইভ শেয়ার বন্ধ করা হয়েছে।');
  }

  /* ---------- sharing-state card ---------- */

  const shareUrl = sharing
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/live/${sharing.id}`
    : '';
  const shareText = sharing
    ? `${LIVE_PURPOSE_LABEL[sharing.purpose]} — আমার লাইভ লোকেশন দেখুন: ${shareUrl}`
    : '';
  const minutesLeft = sharing
    ? Math.max(0, Math.round((new Date(sharing.expiresAt).getTime() - Date.now()) / 60000))
    : 0;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the link is visible to copy manually */
    }
  }

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-[15px] text-white placeholder:text-white/40 outline-none transition focus:border-red-400/70 focus:bg-black/35';
  const progress = Math.min(100, Math.max(0, (minutesLeft / 60) * 100));

  return (
    <section className="jk-card relative min-w-0 overflow-hidden">
      {/* thin red accent along the top */}
      <div aria-hidden className="h-1 w-full bg-gradient-to-r from-red-600 via-rose-500 to-orange-400" />
      <div className="p-5 sm:p-6">
        <SectionHeader
          icon={<IconNav className="h-6 w-6" />}
          tileClassName="bg-red-500 text-white"
          title="লাইভ লোকেশন শেয়ার করুন"
          subtitle="এক ট্যাপে আপনার লাইভ অবস্থান পরিচিতদের কাছে পাঠান"
        />

        {info && (
          <p className="mt-4 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white/85">
            {info}
          </p>
        )}

        {!sharing ? (
          <div className="mt-5 space-y-5">
            {/* step 1 — purpose */}
            <div>
              <StepLabel n={1} text="কেন শেয়ার করছেন?" />
              <div className="grid grid-cols-2 gap-2.5">
                {PURPOSE_META.map((p) => {
                  const active = purpose === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => choosePurpose(p.id)}
                      aria-pressed={active}
                      className={`relative flex min-h-14 min-w-0 items-center gap-2.5 rounded-2xl px-3 py-3 text-left font-bold transition active:scale-[0.98] ${
                        active
                          ? `${p.activeClass} text-white shadow-lg ring-2`
                          : 'bg-white/[0.06] text-white/75 ring-1 ring-white/10 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          active ? 'bg-white/20' : 'bg-white/10'
                        }`}
                      >
                        {p.icon}
                      </span>
                      <span className="min-w-0 text-[15px] leading-tight">{LIVE_PURPOSE_LABEL[p.id]}</span>
                      {active && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-red-600">
                          <IconCheck className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {purpose === 'blood' && (
              <div className="space-y-3 rounded-2xl bg-rose-500/[0.08] p-3.5 ring-1 ring-rose-400/20">
                <p className="text-sm font-bold text-rose-200">রক্তের গ্রুপ</p>
                <div className="grid grid-cols-4 gap-2">
                  {BLOOD_GROUPS.map((gr) => (
                    <button
                      key={gr}
                      type="button"
                      onClick={() => setBloodGroup(gr)}
                      className={`min-h-11 rounded-xl text-sm font-bold transition ${
                        bloodGroup === gr ? 'bg-rose-600 text-white shadow' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {gr}
                    </button>
                  ))}
                </div>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="কোন হাসপাতালে? (ঐচ্ছিক)"
                  className={inputCls}
                />
              </div>
            )}

            {/* step 2 — who you are */}
            <div>
              <StepLabel n={2} text="আপনার পরিচয়" />
              <div className="space-y-2.5">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="আপনার নাম" className={inputCls} />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="ফোন নম্বর (ঐচ্ছিক)"
                  className={inputCls}
                />
                <button
                  type="button"
                  role="switch"
                  aria-checked={showPhone}
                  onClick={() => {
                    showPhoneTouched.current = true;
                    setShowPhone((v) => !v);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/[0.06] px-4 py-3 text-left ring-1 ring-white/10"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-white/90">আমার ফোন নম্বর দেখাবে</span>
                    <span className="block text-[13px] text-white/50">
                      {showPhone ? 'লিংক যারা দেখবে তারা কল করতে পারবে' : 'নম্বর গোপন থাকবে'}
                    </span>
                  </span>
                  <span
                    className={`relative h-7 w-12 shrink-0 rounded-full transition ${showPhone ? 'bg-emerald-500' : 'bg-white/20'}`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                        showPhone ? 'left-6' : 'left-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 ring-1 ring-red-500/25">
                {error}
              </p>
            )}

            <button
              onClick={start}
              disabled={starting}
              className="btn-danger flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold shadow-lg shadow-red-900/30 disabled:opacity-60"
            >
              {starting ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <IconSend className="h-5 w-5" />
              )}
              {starting ? 'লোকেশন নেওয়া হচ্ছে...' : 'লাইভ শেয়ার শুরু করুন'}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center text-[13px] leading-relaxed text-white/45">
              <IconClock className="h-3.5 w-3.5 shrink-0" />
              ১ ঘণ্টা পর্যন্ত চলবে · পেজ খোলা থাকলে লাইভ আপডেট হবে
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* status hero */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-600 to-rose-700 p-4 text-white">
              <div aria-hidden className="noise absolute inset-0 opacity-60" />
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="relative flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-3 w-3 rounded-full bg-white" />
                  </span>
                  <p className="text-lg font-bold">লাইভ শেয়ার চলছে</p>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[13px] font-bold ring-1 ring-white/30">
                    {LIVE_PURPOSE_LABEL[sharing.purpose]}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 text-[13px] text-red-50/90">
                  <span>আপডেট: {lastUpdated ? secondsAgoLabel(lastUpdated) : '...'}</span>
                  <span className="font-bold">বাকি {bnNum(minutesLeft)} মিনিট</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/25">
                  <div className="h-full rounded-full bg-white transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>

            {/* link — never widens the page: cut with … (copy gets the full link) */}
            <div>
              <p className="mb-2 text-sm font-bold text-white/85">শেয়ার লিংক</p>
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-black/30 py-1.5 pl-3 pr-1.5">
                <IconNav className="h-4 w-4 shrink-0 text-red-300" />
                <span className="block w-0 min-w-0 flex-1 truncate text-sm text-white/85" dir="ltr" title={shareUrl}>
                  {shareUrl.replace(/^https?:\/\//, '')}
                </span>
                <button
                  onClick={copyLink}
                  className={`flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-xs font-bold transition ${
                    copied ? 'bg-emerald-500 text-white' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {copied ? (
                    <>
                      <IconCheck className="h-3.5 w-3.5" /> কপি হয়েছে
                    </>
                  ) : (
                    'কপি করুন'
                  )}
                </button>
              </div>
            </div>

            <div className="grid auto-cols-fr grid-flow-col gap-2">
              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  onClick={() => navigator.share({ title: 'জনতার কথা — লাইভ লোকেশন', text: shareText }).catch(() => {})}
                  className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/10 px-2 py-2 text-[13px] font-bold ring-1 ring-white/10 transition hover:bg-white/15"
                >
                  <IconSend className="h-4 w-4 shrink-0" /> শেয়ার
                </button>
              )}
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2 py-2 text-[13px] font-bold text-white transition hover:bg-emerald-400"
              >
                <IconPhone className="h-4 w-4 shrink-0" /> WhatsApp
              </a>
              <a
                href={`sms:?&body=${encodeURIComponent(shareText)}`}
                className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-white/10 px-2 py-2 text-[13px] font-bold ring-1 ring-white/10 transition hover:bg-white/15"
              >
                <IconBell className="h-4 w-4 shrink-0" /> SMS
              </a>
            </div>

            {/* Phase 11 — alert trusted contacts one-tap per contact */}
            <SosAlertContacts shareUrl={shareUrl} />

            <button
              onClick={stop}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl font-bold text-red-300 ring-1 ring-red-400/40 transition hover:bg-red-500/10"
            >
              <IconX className="h-4 w-4" /> শেয়ার বন্ধ করুন
            </button>
            <p className="text-center text-[13px] leading-relaxed text-white/45">
              এই পেজটি খোলা রাখুন — লোকেশন লাইভ আপডেট হতে থাকবে। পেজ বন্ধ করলে শেষ অবস্থানটাই
              থেকে যাবে।
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function StepLabel({ n, text }: { n: number; text: string }) {
  return (
    <p className="mb-2.5 flex items-center gap-2 text-sm font-bold text-white/85">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500/20 text-[13px] text-red-200 ring-1 ring-red-400/30">
        {bnNum(n)}
      </span>
      {text}
    </p>
  );
}
