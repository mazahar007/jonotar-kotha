import type { Metadata } from 'next';
import ListingsClient from '@/components/listings/ListingsClient';

export const metadata: Metadata = {
  title: 'ট্যুর সেবা — ট্রাভেল এজেন্ট ও ট্যুর অপারেটর · জনতার কথা',
  description: 'এলাকার ট্রাভেল এজেন্ট, ট্যুর অপারেটর, গাইড, গাড়ি ও হোটেল — রেটিং, সোশ্যাল পেজ আর গুগল রিভিউসহ।',
};

export default function TourServicesPage() {
  return <ListingsClient kind="tour" backTo={{ href: '/travel', label: 'ভ্রমণ গাইড' }} />;
}
