'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const BAR_H = '28px';

/**
 * A thin bar fixed above the header: date and live clock in Bangladesh time
 * (the same for every visitor). It publishes its height as --clock-h so the
 * header and the page body sit below it. Not shown in the admin panel.
 */
export default function ClockBar() {
  const pathname = usePathname() || '';
  const hidden = pathname.startsWith('/admin');
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const show = !hidden && now !== null;
  useEffect(() => {
    document.documentElement.style.setProperty('--clock-h', show ? BAR_H : '0px');
    return () => document.documentElement.style.setProperty('--clock-h', '0px');
  }, [show]);

  if (!show || !now) return null;
  const tz = 'Asia/Dhaka';
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    .format(now)
    .replace(/,/g, '')
    .toUpperCase();
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
  const dateLabel = date.replace(/^(\w+) /, '$1, ');
  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-end gap-3 bg-[#1c1c1c] px-4 text-white lg:px-6"
      style={{ height: BAR_H, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
      role="timer"
      aria-label="বাংলাদেশের সময়"
      data-testid="clock-bar"
    >
      <span className="text-[11px] font-bold tracking-[0.14em] text-neutral-400">{dateLabel}</span>
      <b className="text-[13px] tracking-[0.06em] tabular-nums">{time}</b>
    </div>
  );
}
