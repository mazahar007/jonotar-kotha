'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { IconChevronRight } from './icons';
import SampleSectionHead from './SampleSectionHead';
import { useSeen } from './weather/ui';

// জেলা-উপজেলার তালিকাসহ বড় অংশটা আলাদা, হোমের প্রথম লোড ভারী হয় না
const HomeCard = dynamic(() => import('./weather/HomeCard'), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-3xl bg-overlay" /> });

/** হোমে ছোট আবহাওয়া: সরকারি সতর্কতা, এখনকার অবস্থা আর চার দিন। পর্দায় এলে তবেই তথ্য আনে। */
export default function HomeWeatherSection() {
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="space-y-8" data-testid="home-weather">
      <SampleSectionHead
        badge="আবহাওয়া"
        color="teal"
        title="আজকের"
        gradient="আবহাওয়া"
        size="page"
        split
        action={
          <Link href="/weather" className="group inline-flex min-h-11 items-center gap-x-1.5 rounded-xl border border-line-strong px-5 text-sm font-semibold text-ink transition-all duration-300 hover:bg-overlay">
            পুরো আবহাওয়া
            <IconChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        }
      />
      {seen ? <HomeCard /> : <div className="h-72 rounded-3xl bg-overlay" />}
    </div>
  );
}
