'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconChevronLeft, IconChevronRight, IconX } from './icons';

export const isVideoUrl = (u: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u) || u.startsWith('data:video/');

/**
 * Full-screen viewer for report photos/videos: arrows + swipe + ←/→ keys,
 * Esc or the backdrop closes it.
 */
export function MediaLightbox({ urls, start, onClose }: { urls: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const n = urls.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const touchX = useRef<number | null>(null);
  const closeBtn = useRef<HTMLButtonElement | null>(null);
  useEffect(() => closeBtn.current?.focus(), []);
  const u = urls[i];
  // Portal to <body>: escapes transformed/overflow-hidden parents (the report
  // slider animates with transforms), and keys stay inside the viewer so the
  // slider behind it does not change report.
  return createPortal(
    <div
      tabIndex={-1}
      onKeyDown={(e) => {
        // Handled here (focus is inside the viewer) and kept from the report
        // slider behind it, which also listens for the arrow keys.
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
        else if (e.key === 'ArrowRight') go(1);
        else if (e.key === 'ArrowLeft') go(-1);
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="ছবি বড় করে দেখুন"
      onClick={onClose}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <button ref={closeBtn} type="button" onClick={onClose} aria-label="বন্ধ করুন" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25">
        <IconX className="h-5 w-5" />
      </button>
      {n > 1 && (
        <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold text-white">
          {i + 1} / {n}
        </span>
      )}
      <div className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        {isVideoUrl(u) ? (
          <video key={u} src={u} controls autoPlay className="max-h-[85vh] max-w-full rounded-2xl" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u} src={u} alt={`ছবি ${i + 1}`} className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl" />
        )}
      </div>
      {n > 1 && (
        <>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="আগের ছবি" className="absolute left-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:left-6">
            <IconChevronLeft className="h-6 w-6" />
          </button>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="পরের ছবি" className="absolute right-2 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 sm:right-6">
            <IconChevronRight className="h-6 w-6" />
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}

/** Row of small clickable thumbnails; tapping one opens the viewer. */
export default function MediaThumbs({ urls, size = 'aspect-video w-36 sm:w-44', max = 4 }: { urls: string[]; size?: string; max?: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = urls.filter(Boolean);
  if (!list.length) return null;
  const shown = list.slice(0, max);
  const extra = list.length - shown.length;
  const fluid = size.includes('w-full');
  return (
    <>
      {/* a fluid size ("w-full") fills the card on phones: one photo full width, more in two columns */}
      <div
        className={fluid ? `grid gap-2 ${shown.length > 1 ? 'grid-cols-2' : 'grid-cols-1'} sm:flex sm:flex-wrap` : 'flex flex-wrap gap-2'}
        data-testid="media-thumbs"
      >
        {shown.map((u, idx) => (
          <button
            key={u + idx}
            type="button"
            onClick={() => setOpen(idx)}
            aria-label={`ছবি ${idx + 1} বড় করে দেখুন`}
            className={`group relative overflow-hidden rounded-xl border border-line bg-overlay ${size}`}
          >
            {isVideoUrl(u) ? (
              <>
                <video src={u} muted preload="metadata" className="h-full w-full object-cover" />
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-lg text-white">▶</span>
              </>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={u} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-110" />
            )}
            {idx === shown.length - 1 && extra > 0 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-bold text-white">+{extra}</span>
            )}
          </button>
        ))}
      </div>
      {open !== null && <MediaLightbox urls={list} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
