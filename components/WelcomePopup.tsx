'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WelcomeConfig } from '@/lib/settings';
import { IconX } from './icons';
import SocialIconRow from './SocialIcons';

const SEEN_KEY = 'jk-welcome-seen';
/** Emergency / admin screens are never interrupted (and the clock pauses there). */
const QUIET = ['/sos', '/admin', '/login', '/offline', '/live'];

type Config = WelcomeConfig & { visitor: string };

const KEEP_KEY = 'jk-welcome-cfg';
const KEEP_MS = 30 * 60_000;
/** The popup settings, asked for once in half an hour per tab instead of on every page. */
async function loadWelcome(): Promise<Config | null> {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEEP_KEY) ?? 'null') as { at: number; c: Config } | null;
    if (k && Date.now() - k.at < KEEP_MS) return k.c;
  } catch {
    /* storage blocked: ask the server */
  }
  const r = await fetch('/api/welcome', { cache: 'no-store' });
  const c = r.ok ? ((await r.json()) as Config) : null;
  try {
    if (c) sessionStorage.setItem(KEEP_KEY, JSON.stringify({ at: Date.now(), c }));
  } catch {
    /* ignore */
  }
  return c;
}

/** The card itself — also used by the admin "প্রিভিউ". */
export function WelcomeCard({
  cfg,
  onClose,
}: {
  cfg: Pick<WelcomeConfig, 'title' | 'message' | 'button' | 'image_url'> & Partial<Pick<WelcomeConfig, 'social_title' | 'social_links'>>;
  onClose: () => void;
}) {
  const btn = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="বন্ধ করুন"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60"
        >
          <IconX className="h-4 w-4" />
        </button>
        {cfg.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cfg.image_url} alt="" className="max-h-64 w-full object-cover" />
        ) : (
          <div aria-hidden className="h-24 bg-gradient-to-br from-brand/30 via-brand-dark/20 to-emerald-500/20" />
        )}
        <div className="p-6 text-center sm:p-7">
          <h2 id="welcome-title" className="text-2xl font-bold text-ink">
            {cfg.title}
          </h2>
          {cfg.message && <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{cfg.message}</p>}
          {cfg.social_links && cfg.social_links.length > 0 && (
            <div className="mt-5 rounded-2xl bg-overlay p-4" data-testid="welcome-social">
              {cfg.social_title && <p className="mb-3 text-sm font-bold text-ink">{cfg.social_title}</p>}
              <SocialIconRow links={cfg.social_links} />
            </div>
          )}
          <button ref={btn} type="button" onClick={onClose} className="btn-gradient mt-6 min-h-12 w-full rounded-2xl text-base font-semibold">
            {cfg.button}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * "ধন্যবাদ" popup for visitors.
 * - First visit in this browser (or from a new IP): appears `seconds` after
 *   the page loads (default 20).
 * - Once it has been shown, every later page load in the same browser shows
 *   it again after `repeat_seconds` (default 50) — unless the admin switched
 *   the repeat off, then it stays hidden until the IP changes.
 * Only time the tab is actually visible counts; emergency/admin screens are
 * never interrupted. It appears at most once per page load.
 */
export default function WelcomePopup() {
  const pathname = usePathname();
  const quiet = QUIET.some((p) => pathname === p || pathname.startsWith(p + '/'));
  const [cfg, setCfg] = useState<Config | null>(null);
  const [delay, setDelay] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const shown = useRef(false);
  const secs = useRef(0);

  // Load the settings once per page load and decide the delay.
  useEffect(() => {
    let alive = true;
    loadWelcome()
      .then((c) => {
        if (!alive || !c || !c.enabled) return;
        let seen: string | null = null;
        try {
          seen = localStorage.getItem(SEEN_KEY);
        } catch {
          /* storage blocked — treated as a first visit */
        }
        if (seen !== c.visitor) setDelay(c.seconds);
        else if (c.repeat_enabled) setDelay(c.repeat_seconds);
        else return;
        setCfg(c);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // The visible-time clock for this page load.
  useEffect(() => {
    if (!cfg || delay === null || shown.current) return;
    const id = window.setInterval(() => {
      // the full-screen 3D library (data-immersive) isn't interrupted either
      if (document.visibilityState !== 'visible' || quiet || shown.current || document.documentElement.dataset.immersive) return;
      secs.current += 1;
      if (secs.current >= delay) {
        shown.current = true;
        try {
          localStorage.setItem(SEEN_KEY, cfg.visitor); // remembered the moment it is shown
        } catch {
          /* ignore */
        }
        setOpen(true);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [cfg, delay, quiet]);

  const close = useCallback(() => setOpen(false), []);
  if (!open || !cfg || quiet) return null;
  return <WelcomeCard cfg={cfg} onClose={close} />;
}
