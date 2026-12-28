'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import Scene3D, { type Label3D } from './three/Scene3D';
import type { HomeTownData } from './three/homeTown';
import type { Service } from '@/lib/services-catalog';

const load = () => import('./three/homeTown');
const SHORT: Record<string, string> = { '/health': 'হাসপাতাল', '/reports': 'রিপোর্ট', '/jobs': 'চাকরি', '/blood': 'রক্ত', '/bazar': 'হাট-বাজার', '/roads': 'রাস্তা', '/agro': 'কৃষি', '/travel': 'ভ্রমণ' };

/** Where each name sits on the still picture, in percent (same camera as the 3D view on a wide screen). */
const ON_PICTURE: Record<string, [number, number]> = { '/health': [28.4, 12.5], '/bazar': [14.8, 36.6], '/roads': [30.9, 42], '/reports': [42.7, 18.6], '/jobs': [64.9, 16.5], '/agro': [55.9, 51.9], '/travel': [75.6, 52.5], '/blood': [81, 28.8] };

/** The same town as a still picture, for browsers without 3D and for anyone who picks "সাধারণ". */
function StillTown({ on }: { on: string[] }) {
  return (
    <div className="relative aspect-[946/694] w-full overflow-hidden rounded-3xl border border-line">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/town-light.webp" alt="" loading="lazy" className="h-full w-full object-cover [.dark_&]:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/town-dark.webp" alt="" loading="lazy" className="hidden h-full w-full object-cover [.dark_&]:block" />
      {on.map((h) => (
        <Link key={h} href={h} style={{ left: `${ON_PICTURE[h][0]}%`, top: `${ON_PICTURE[h][1]}%` }} className="absolute -translate-x-1/2 -translate-y-1/2 p-1.5">
          <span className="block whitespace-nowrap rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-bold text-ink shadow-sm">{SHORT[h]}</span>
        </Link>
      ))}
    </div>
  );
}

/** A small living neighbourhood: every building is a part of the site. The same links are in the grid beside it. */
export default function HomeTown({ services, className = '' }: { services: Service[]; className?: string }) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const on = useMemo(() => services.map((s) => s.href).filter((h) => h in SHORT), [services]);
  const data = useMemo<HomeTownData>(() => ({ on, sel }), [on, sel]);
  const labels = useMemo<Label3D[]>(() => on.map((id) => ({ id, rank: sel === id ? 0 : 1, tone: sel === id ? 'on' : 'plain', text: SHORT[id] })), [on, sel]);
  return (
    <div className={className} data-testid="home-town">
      <Scene3D
        load={load}
        data={data}
        labels={labels}
        label="ছোট একটা এলাকার থ্রিডি ছবি: হাসপাতাল, বাজার, রাস্তা, অফিস, ক্ষেত আর নদী। একেকটা একেক সেবার পাতা খোলে।"
        hint="যেকোনো জায়গায় চাপ দিয়ে ঢুকে পড়ুন"
        height="h-[300px] sm:h-[400px] lg:h-[470px]"
        flat={<StillTown on={on} />}
        onPick={(id) => {
          setSel(id);
          router.push(id);
        }}
      />
    </div>
  );
}
