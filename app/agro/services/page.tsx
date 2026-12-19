import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'সরকারি কৃষি সেবা — কৃষি অফিস, ভর্তুকি, কৃষি ঋণ, প্রশিক্ষণ · জনতার কথা',
  description: 'উপজেলা কৃষি, প্রাণিসম্পদ ও মৎস্য অফিস, ভর্তুকি-প্রণোদনা, কৃষি ঋণ আর প্রশিক্ষণ — সরকারি প্রকাশিত তথ্য, উৎসের লিংকসহ।',
};

export default function AgroServicesPage() {
  return <ListingsClient kind="agrosvc" backTo={{ href: '/agro', label: 'এগ্রো বিজনেস হাব' }} />;
}
