import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'ভ্রমণ গাইড — এলাকার দর্শনীয় স্থান · জনতার কথা',
  description: 'এলাকার দর্শনীয় স্থান — কীভাবে যাবেন, কখন যাবেন, কী দেখবেন। বিভাগ, জেলা আর উপজেলা ধরে।',
};

export default function TravelPage() {
  return <ListingsClient kind="travel" />;
}
