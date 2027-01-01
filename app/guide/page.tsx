import type { Metadata } from 'next';
import GuideIndex from '@/components/guide/GuideIndex';

export const metadata: Metadata = {
  title: 'সরকারি সেবার গাইড — এনআইডি, জন্ম নিবন্ধন, পাসপোর্ট · জনতার কথা',
  description: 'এনআইডি, জন্ম নিবন্ধন আর পাসপোর্টের ধাপ, কাগজপত্র, ফি আর সময় সহজ বাংলায়, সরকারি ওয়েবসাইট থেকে, উৎসের লিংকসহ।',
};

export default function GuidePage() {
  return <GuideIndex />;
}
