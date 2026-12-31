'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';
import BottomNav from '../BottomNav';
import SectionHeader from '../SectionHeader';
import { IconChevronRight } from '../icons';
import { GUIDES, checkedBn, type Guide } from '@/lib/gov-guide';

/** One guide as a folder: its name on the tab, and straight links to what people come for. */
export function GuideFolder({ g }: { g: Guide }) {
  return (
    <article className="jk-folder" style={{ '--gc': g.color } as CSSProperties} data-testid={`guide-${g.slug}`}>
      <Link href={`/guide/${g.slug}`} className="jk-foldertab">
        <span className="text-2xl" aria-hidden>{g.emoji}</span>
        <span className="min-w-0 truncate">{g.name}</span>
      </Link>
      <ul>
        {g.parts.map((p) => (
          <li key={p.id}>
            <Link href={`/guide/${g.slug}?q=${p.id}`} className="jk-folderrow">
              <span className="min-w-0 flex-1">{p.name}</span>
              <IconChevronRight className="h-4 w-4 shrink-0 text-ink-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function GuideIndex() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4" data-testid="guide-index">
        <SectionHeader as="h1" gradient mark={['guide', 'green']} title="সরকারি সেবার গাইড" subtitle="কোন কাগজ লাগবে, কত টাকা, কোথায় যাবেন। আপনার কাজটা বেছে নিন।" />
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {GUIDES.map((g) => (
            <GuideFolder key={g.slug} g={g} />
          ))}
        </div>
        <p className="mt-6 rounded-2xl jk-solid border border-line px-4 py-3 text-[15px] leading-relaxed text-ink-soft">
          সব তথ্য সরকারি ওয়েবসাইট থেকে, {checkedBn()} তারিখে মিলিয়ে দেখা। আবেদন আর টাকা দেওয়া হয় সরকারি সাইটে, এখানে নয়।
        </p>
      </main>
      <BottomNav />
    </>
  );
}
