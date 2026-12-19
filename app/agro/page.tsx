import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'এগ্রো বিজনেস হাব — ফসল বেচা-কেনা, বীজ-সার, যন্ত্র ভাড়া · জনতার কথা',
  description: 'কৃষকের ফসল বিক্রি, কেনার চাহিদা, গবাদিপশু, মাছ, বীজ-সার, কৃষি যন্ত্র ভাড়া আর পরামর্শ — বিভাগ থেকে ইউনিয়ন পর্যন্ত।',
};

export default function AgroPage() {
  return <ListingsClient kind="agro" />;
}
