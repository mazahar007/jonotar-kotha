'use client';

import Link from '@/components/ui/WarmLink';
import SampleSectionHead from './SampleSectionHead';
import { GuideFolder } from './guide/GuideIndex';
import { IconChevronRight } from './icons';
import { GUIDES } from '@/lib/gov-guide';

/** Home: the three guides as folders; each row goes straight to that job. */
export default function HomeGuideSection() {
  return (
    <section className="space-y-4" data-testid="home-guide">
      <SampleSectionHead badge="সরকারি সেবা" title="কাগজ, ফি আর ধাপ" gradient="এক জায়গায়" size="page" action={<Link href="/guide" className="jk-more">সব গাইড<IconChevronRight className="h-4 w-4" /></Link>} />
      <div className="grid gap-4 md:grid-cols-3">
        {GUIDES.map((g) => (
          <GuideFolder key={g.slug} g={g} />
        ))}
      </div>
    </section>
  );
}
