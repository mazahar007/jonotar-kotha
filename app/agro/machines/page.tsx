import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'কৃষি যন্ত্র ভাড়া ও বুকিং — ট্রাক্টর, পাওয়ার টিলার, হারভেস্টার · জনতার কথা',
  description: 'এলাকার কৃষি যন্ত্র — কবে খালি আছে ক্যালেন্ডারে দেখে বুকিং অনুরোধ পাঠান।',
};

export default function MachinesPage() {
  return (
    <ListingsClient
      kind="agro"
      lockCategory="কৃষি যন্ত্র ভাড়া"
      emoji="🚜"
      title="কৃষি যন্ত্র ভাড়া ও বুকিং"
      subtitle="ট্রাক্টর, পাওয়ার টিলার, হারভেস্টার, সেচ পাম্প — কবে খালি আছে ক্যালেন্ডারে দেখে বুকিং অনুরোধ পাঠান। মালিক নিশ্চিত করলে নোটিফিকেশন পাবেন।"
      backTo={{ href: '/agro', label: 'এগ্রো বিজনেস হাব' }}
    />
  );
}
