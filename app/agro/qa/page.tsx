import type { Metadata } from 'next';
import QAClient from '@/components/agro/QAClient';

export const metadata: Metadata = {
  title: 'কৃষি পরামর্শ — ফসলের রোগ-পোকা, সার, গবাদিপশুর প্রশ্নোত্তর · জনতার কথা',
  description: 'ছবিসহ প্রশ্ন করুন — যাচাইকৃত কৃষি পরামর্শদাতা ও অভিজ্ঞ কৃষকরা উত্তর দেন। এলাকা ধরে খুঁজুন।',
};

export default function AgroQAPage() {
  return <QAClient />;
}
