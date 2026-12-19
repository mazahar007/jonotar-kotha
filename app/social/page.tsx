import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/Skeleton';
import SocialFeedClient from '@/components/SocialFeedClient';

// Rendered per request so the page arrives with its content (not a "লোড হচ্ছে…" placeholder that waits for JavaScript).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'সোশ্যাল মিডিয়া লাইভ পোস্ট — জনতার কথা',
  description: 'এলাকার ফেসবুক গ্রুপ ও পেজের গুরুত্বপূর্ণ ও ভাইরাল পোস্ট — ট্রেন আপডেট, তথ্য জানতে চাওয়া, রক্তের প্রয়োজন — জেলা ও ক্যাটাগরি অনুযায়ী।',
};

export default function SocialPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SocialFeedClient />
    </Suspense>
  );
}
