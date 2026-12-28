import type { Metadata } from 'next';
import BottomNav from '@/components/BottomNav';
import SectionHeader from '@/components/SectionHeader';
import WeatherClient from '@/components/weather/WeatherClient';

const title = 'আজকের আবহাওয়া ও সরকারি সতর্কতা · জনতার কথা';
const description = 'নিজের উপজেলার এখনকার আবহাওয়া, ঘণ্টায় ঘণ্টায় ও ১০ দিনের পূর্বাভাস, আবহাওয়া অধিদপ্তরের সতর্কতা, ৬৪ জেলার মানচিত্র, মেঘের ছবি আর বাতাসের মান।';
export const metadata: Metadata = { title, description, openGraph: { title, description }, twitter: { title, description } };

/** পুরো পাতা আগে থেকে বানানো; তথ্য আনে ভিজিটরের ব্রাউজার, তাই সার্ভারে প্রতি ভিজিটে কাজ নেই। */
export const dynamic = 'force-static';

export default function WeatherPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader as="h1" icon={<span className="text-2xl">🌦️</span>} tileClassName="bg-sky-500/15" title="আজকের আবহাওয়া" subtitle="নিজের উপজেলার পূর্বাভাস, সরকারি সতর্কতা আর সারা দেশের মানচিত্র এক জায়গায়।" />
        <WeatherClient />
      </main>
      <BottomNav />
    </>
  );
}
