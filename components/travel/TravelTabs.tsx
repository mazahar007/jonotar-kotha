import Link from 'next/link';

const TABS = [
  { kind: 'travel', href: '/travel', emoji: '🧭', label: 'ভ্রমণ গাইড', text: 'দর্শনীয় স্থান' },
  { kind: 'tour', href: '/travel/tours', emoji: '🚌', label: 'ট্যুর সেবা', text: 'ট্রাভেল এজেন্ট ও ট্যুর অপারেটর' },
] as const;

/** The two parts of the travel section: places to see, and the agencies/operators who take you there. */
export default function TravelTabs({ active }: { active: 'travel' | 'tour' }) {
  return (
    <nav className="mt-5 grid grid-cols-2 gap-2" aria-label="ভ্রমণ বিভাগ" data-testid="travel-tabs">
      {TABS.map((t) => (
        <Link
          key={t.kind}
          href={t.href}
          aria-current={active === t.kind ? 'page' : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-2xl border p-3 transition ${active === t.kind ? 'border-brand bg-brand/10' : 'border-line bg-surface hover:bg-overlay'}`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-overlay text-xl" aria-hidden>
            {t.emoji}
          </span>
          <span className="min-w-0">
            <span className={`block truncate text-sm font-extrabold ${active === t.kind ? 'text-brand' : 'text-ink'}`}>{t.label}</span>
            <span className="block truncate text-[11px] text-ink-soft">{t.text}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
