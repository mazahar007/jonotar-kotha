import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'চাকরির বাজার — বিভাগ, জেলা, উপজেলা ভিত্তিক চাকরির খবর · জনতার কথা',
  description: 'এলাকা ধরে সরকারি, বেসরকারি, এনজিও, শিক্ষকতা, কারখানা ও খণ্ডকালীন চাকরির খবর — বেতন আর আবেদনের শেষ তারিখসহ।',
};

export default function JobsPage() {
  return <ListingsClient kind="job" />;
}
