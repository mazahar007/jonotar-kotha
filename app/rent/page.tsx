import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'বাসা ভাড়া, মেস আর সাবলেট · জনতার কথা',
  description: 'এলাকা ধরে বাসা, মেস, সাবলেট আর দোকান ভাড়া। মালিকের সাথে সাইটেই কথা বলুন।',
};

export default function RentPage() {
  return <ListingsClient kind="rent" />;
}
