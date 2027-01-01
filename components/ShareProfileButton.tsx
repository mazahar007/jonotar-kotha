'use client';

import { useState } from 'react';

/** Share a member's public profile link (phone share sheet, else copy). */
export default function ShareProfileButton({ path, name, compact = false, wide = false, outline = false }: { path: string; name: string; compact?: boolean; wide?: boolean; outline?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}${path}`;
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
      try {
        await nav.share({ title: `${name} · জনতার কথা`, url });
        return;
      } catch {
        /* cancelled → fall back to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('লিংকটি কপি করুন', url);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <button
      type="button"
      onClick={share}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold transition ${
        outline
          ? 'min-h-11 whitespace-nowrap border border-line px-3.5 text-[13px] text-ink-soft hover:bg-overlay hover:text-ink'
          : wide
          ? 'min-h-11 w-full justify-center rounded-xl bg-overlay-strong text-sm text-ink'
          : compact
            ? 'bg-black/55 px-3 py-1.5 text-[13px] text-white backdrop-blur hover:bg-black/70'
            : 'btn-gradient min-h-11 px-4 text-sm text-white'
      }`}
    >
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.2 10.9l9.6-4.8M7.2 13.1l9.6 4.8M21 5a3 3 0 11-6 0 3 3 0 016 0zM21 19a3 3 0 11-6 0 3 3 0 016 0zM9 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
      {copied ? (
        'লিংক কপি হয়েছে ✓'
      ) : compact ? (
        <>
          <span className="sm:hidden">শেয়ার</span>
          <span className="hidden sm:inline">প্রোফাইল শেয়ার করুন</span>
        </>
      ) : (
        'প্রোফাইল শেয়ার করুন'
      )}
    </button>
  );
}
