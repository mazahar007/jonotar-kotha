import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'টিউশন: শিক্ষক বা ছাত্র খুঁজুন · জনতার কথা',
  description: 'এলাকা ধরে টিউশনের খবর: শ্রেণি, বিষয়, সপ্তাহে কয় দিন আর বেতনসহ।',
};

export default function TuitionPage() {
  return <ListingsClient kind="tuition" />;
}
