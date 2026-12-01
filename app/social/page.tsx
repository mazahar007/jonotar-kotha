import type { Metadata } from 'next';
import { Suspense } from 'react';
import SocialFeedClient from '@/components/SocialFeedClient';

export const metadata: Metadata = {
  title: 'সোশ্যাল মিডিয়া লাইভ পোস্ট — জনতার কথা',
  description: 'এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ ও ভাইরাল পোস্ট — ট্রেন আপডেট, তথ্য জানতে চাওয়া, রক্তের প্রয়োজন — জেলা ও ক্যাটাগরি অনুযায়ী।',
};

export default function SocialPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-7xl px-4 py-16 text-center text-sm text-ink-soft">লোড হচ্ছে…</main>}>
      <SocialFeedClient />
    </Suspense>
  );
}
