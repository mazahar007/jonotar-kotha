'use client';

import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react';
import SampleSectionHead from './SampleSectionHead';

/**
 * A part of the page that is fetched only when the reader is about to reach it.
 * Until then its own heading (from admin) and a quiet placeholder keep the place.
 */
export default function Near<P extends object>({ load, with: props, bare = false, h = [400, 350] }: { /** about how tall it will be on a phone and on a wide screen, so nothing jumps when it comes */ h?: [number, number]; load: () => Promise<{ default: ComponentType<P> }>; with?: P; /** nothing to show while waiting */ bare?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [C, setC] = useState<ComponentType<P> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (C || failed || !ref.current) return;
    const get = () =>
      load()
        .then((m) => setC(() => m.default))
        .catch(() => setFailed(true));
    if (!('IntersectionObserver' in window)) return void get();
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && (io.disconnect(), get()), { rootMargin: '900px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [C, failed, load]);
  if (C) return <C {...(props as P)} />;
  return (
    <div ref={ref} className="flex min-w-0 flex-col" style={bare ? undefined : ({ '--h': `${h[0]}px`, '--hl': `${h[1]}px` } as CSSProperties)} data-near={bare ? undefined : ''}>
      {!bare && <SampleSectionHead badge="" title="" gradient="" size="page" />}
      {failed ? (
        <button type="button" onClick={() => setFailed(false)} className="jk-card mt-5 flex min-h-14 w-full items-center justify-center px-4 text-[15px] font-bold text-ink">
          খোলা যায়নি, আবার চেষ্টা করুন
        </button>
      ) : (
        !bare && <div aria-hidden className="mt-6 min-h-32 flex-1 animate-pulse rounded-3xl bg-overlay" />
      )}
    </div>
  );
}
