import type { Metadata } from 'next';
import BazarClient from '@/components/BazarClient';

export const metadata: Metadata = {
  title: 'আজকের বাজারদর — চাল, ডাল, তেল, পেঁয়াজ, ডিম, মাছ · জনতার কথা',
  description: 'এলাকার বাজার অনুযায়ী আজকের চাল, ডাল, তেল, পেঁয়াজ, ডিম, মুরগি ও মাছের দাম — গতকালের চেয়ে বাড়ল না কমল, এক নজরে।',
};

export default function BazarPage() {
  return <BazarClient />;
}
