import type { Metadata } from 'next';
import { Suspense } from 'react';
import ExploreClient from '@/components/explore/ExploreClient';

export const metadata: Metadata = {
  title: 'থ্রিডি ভ্রমণ পাঠাগার: ৬৪ জেলার দর্শনীয় স্থান, খরচ ও ট্রিপ প্ল্যান · জনতার কথা',
  description: 'হেঁটে ঘুরে দেখুন থ্রিডি পাঠাগার, প্রতিটা বই একেকটা দর্শনীয় স্থান। কোন মাসে কোথায় যাবেন, কত খরচ হতে পারে আর দিন ধরে প্ল্যান, সব এক জায়গায়।',
  alternates: { canonical: '/travel/explore' },
};

export default function ExplorePage() {
  return (
    <Suspense fallback={null}>
      <ExploreClient />
    </Suspense>
  );
}
