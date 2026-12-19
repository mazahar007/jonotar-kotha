import type { Metadata } from 'next';
import BookingsClient from '@/components/agro/BookingsClient';

export const metadata: Metadata = { title: 'আমার বুকিং — কৃষি যন্ত্র ভাড়া · জনতার কথা' };

export default function AgroBookingsPage() {
  return <BookingsClient />;
}
