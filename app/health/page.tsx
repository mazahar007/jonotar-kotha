import type { Metadata } from 'next';
import { Suspense } from 'react';
import HealthClient from '@/components/HealthClient';

export const metadata: Metadata = {
  title: 'স্বাস্থ্য সেবা — হাসপাতাল, ডাক্তার ও টেস্টের খরচ · জনতার কথা',
  description: 'হাসপাতাল ও ক্লিনিক, ডাক্তারের চেম্বার ও ফি, কোন সেন্টারে কোন টেস্টের খরচ কত, রাতে খোলা ফার্মেসি আর অ্যাম্বুলেন্স — এক জায়গায়।',
};

export default function HealthPage() {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-7xl px-4 py-16 text-center text-sm text-ink-soft">লোড হচ্ছে…</main>}>
      <HealthClient />
    </Suspense>
  );
}
