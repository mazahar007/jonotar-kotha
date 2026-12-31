import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'হারানো-প্রাপ্তি: হারানো মানুষ, কাগজ আর জিনিস · জনতার কথা',
  description: 'এলাকা ধরে হারানো আর পাওয়া মানুষ, কাগজপত্র ও জিনিসের খবর। কিছু পেলে জানান, মিললে জানিয়ে দিন।',
};

export default function LostFoundPage() {
  return <ListingsClient kind="lost" />;
}
