import Link from '@/components/ui/WarmLink';

const TABS = [
  { kind: 'travel', href: '/travel', emoji: '🧭', label: 'ভ্রমণ গাইড', text: 'দর্শনীয় স্থান' },
  { kind: 'explore', href: '/travel/explore', emoji: '📚', label: 'থ্রিডি পাঠাগার', text: '৬৪ জেলা ঘুরুন, প্ল্যান করুন' },
  { kind: 'tour', href: '/travel/tours', emoji: '🚌', label: 'ট্যুর সেবা', text: 'ট্রাভেল এজেন্ট ও ট্যুর অপারেটর' },
] as const;

/** The three parts of the travel section: places people posted, the 3D library with trip tools, and the agencies/operators who take you there. */
export default function TravelTabs({ active }: { active: 'travel' | 'explore' | 'tour' }) {
  return (
    <nav className="mt-5 grid grid-cols-3 gap-2" aria-label="ভ্রমণ বিভাগ" data-testid="travel-tabs">
      {TABS.map((t) => (
        <Link
          key={t.kind}
          href={t.href}
          aria-current={active === t.kind ? 'page' : undefined}
          className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border px-1.5 py-3 text-center transition sm:flex-row sm:gap-3 sm:p-3 sm:text-left ${active === t.kind ? 'border-brand bg-brand/10' : 'border-line bg-surface hover:bg-overlay'}`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-overlay text-xl" aria-hidden>
            {t.emoji}
          </span>
          <span className="w-full min-w-0">
            <span className={`block truncate text-[13px] font-extrabold sm:text-sm ${active === t.kind ? 'text-brand' : 'text-ink'}`}>{t.label}</span>
            <span className="hidden truncate text-[11px] text-ink-soft sm:block">{t.text}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
