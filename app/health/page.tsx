import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/Skeleton';
import HealthClient from '@/components/HealthClient';

// Rendered per request so the page arrives with its content (not a "লোড হচ্ছে…" placeholder that waits for JavaScript).
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'স্বাস্থ্য সেবা — হাসপাতাল, ডাক্তার ও টেস্টের খরচ · জনতার কথা',
  description: 'হাসপাতাল ও ক্লিনিক, ডাক্তারের চেম্বার ও ফি, কোন সেন্টারে কোন টেস্টের খরচ কত, রাতে খোলা ফার্মেসি আর অ্যাম্বুলেন্স — এক জায়গায়।',
};

export default function HealthPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HealthClient />
    </Suspense>
  );
}
