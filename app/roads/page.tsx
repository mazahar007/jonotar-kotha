import BottomNav from '@/components/BottomNav';
import RoadsExplorer from '@/components/RoadsExplorer';
import SectionHeader from '@/components/SectionHeader';
import { IconRoute } from '@/components/icons';

export const dynamic = 'force-dynamic';

/**
 * Phase 17 — roads + spots are ONE merged list ("কারণ এটা একি জিনিস"):
 * no ?kind= split anymore, one combined list with one filter row.
 */
export default function RoadsPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          gradient
          as="h1"
          mark={['road', 'amber']}
          title="রোড ও মোড়ের অবস্থা"
          subtitle="কোথায় জ্যাম, কোথায় ঝামেলা, বিদ্যুৎ আছে কি নেই। দেখুন, আর এক ট্যাপে নিজেও জানান।"
        />
        <div className="h-4" />
        <RoadsExplorer variant="full" />
      </main>
      <BottomNav />
    </>
  );
}
