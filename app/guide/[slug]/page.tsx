import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import GuideDetail from '@/components/guide/GuideDetail';
import { GUIDES, guideOf } from '@/lib/gov-guide';

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const g = guideOf((await params).slug);
  return g ? { title: `${g.name}: ধাপ, কাগজ আর ফি · জনতার কথা`, description: `${g.line}। সরকারি ওয়েবসাইট থেকে, উৎসের লিংকসহ।` } : {};
}

export default async function GuideOne({ params }: P) {
  const g = guideOf((await params).slug);
  if (!g) notFound();
  return <GuideDetail slug={g.slug} />;
}
