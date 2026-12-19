import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'সমবায় ও যৌথ বিক্রি — একই ইউনিয়নের কৃষকরা মিলে বড় চালান · জনতার কথা',
  description: 'যৌথ বিক্রির গ্রুপ খুলুন বা যোগ দিন — নিজের পরিমাণ জানান, লক্ষ্য পূরণের অগ্রগতি দেখুন।',
};

export default function CoopPage() {
  return <ListingsClient kind="coop" backTo={{ href: '/agro', label: 'এগ্রো বিজনেস হাব' }} />;
}
