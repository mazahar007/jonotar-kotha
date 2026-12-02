'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WelcomeConfig } from '@/lib/settings';
import { IconX } from './icons';

const SEEN_KEY = 'jk-welcome-seen';
const SECS_KEY = 'jk-welcome-secs';
/** Emergency / admin screens are never interrupted (and the clock pauses there). */
const QUIET = ['/sos', '/admin', '/login', '/offline', '/live'];

type Config = WelcomeConfig & { visitor: string };

/** The card itself — also used by the admin "প্রিভিউ". */
export function WelcomeCard({ cfg, onClose }: { cfg: Pick<WelcomeConfig, 'title' | 'message' | 'button' | 'image_url'>; onClose: () => void }) {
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
          <button ref={btn} type="button" onClick={onClose} className="btn-gradient mt-6 min-h-12 w-full rounded-2xl text-base font-semibold">
            {cfg.button}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Phase 31 — "ধন্যবাদ" popup for visitors. Shows after the admin-set number of
 * seconds actually spent on the site (the clock pauses while the tab is hidden
 * or on emergency/admin screens and survives page changes), once per IP: the
 * server sends a hash of the visitor's IP, the browser remembers the last hash
 * it showed the popup for, and a different hash (= new IP) shows it again.
 */
export default function WelcomePopup() {
  const pathname = usePathname();
  const quiet = QUIET.some((p) => pathname === p || pathname.startsWith(p + '/'));
  const [cfg, setCfg] = useState<Config | null>(null);
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  // Load the settings once; skip everything if this IP has already seen it.
  useEffect(() => {
    let alive = true;
    fetch('/api/welcome', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((c: Config | null) => {
        if (!alive || !c || !c.enabled) return;
        let seen: string | null = null;
        try {
          seen = localStorage.getItem(SEEN_KEY);
        } catch {
          /* storage blocked — falls back to once per page load via `shown` */
        }
        if (seen === c.visitor) return;
        setCfg(c);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // The visible-time clock.
  useEffect(() => {
    if (!cfg || shown.current) return;
    const tick = () => {
      if (document.visibilityState !== 'visible' || quiet || shown.current) return;
      let secs = 0;
      try {
        secs = Number(sessionStorage.getItem(SECS_KEY)) || 0;
      } catch {
        /* ignore */
      }
      secs += 1;
      try {
        sessionStorage.setItem(SECS_KEY, String(secs));
      } catch {
        /* ignore */
      }
      if (secs >= cfg.seconds) {
        shown.current = true;
        try {
          localStorage.setItem(SEEN_KEY, cfg.visitor); // remembered the moment it is shown
          sessionStorage.removeItem(SECS_KEY);
        } catch {
          /* ignore */
        }
        setOpen(true);
      }
    };
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [cfg, quiet]);

  const close = useCallback(() => setOpen(false), []);
  if (!open || !cfg || quiet) return null;
  return <WelcomeCard cfg={cfg} onClose={close} />;
}
