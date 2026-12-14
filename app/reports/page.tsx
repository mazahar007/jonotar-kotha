import Link from 'next/link';
import BottomNav from '@/components/BottomNav';
import ReportsGrid from '@/components/ReportsGrid';
import SectionHeader from '@/components/SectionHeader';
import { IconMegaphone } from '@/components/icons';
import { getCategories, getReports } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** Phase 16 — dedicated all-reports page (linked from the home slider's "আরও দেখুন"). */
export default async function ReportsPage() {
  const [categories, reports] = await Promise.all([getCategories(), getReports()]);

  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
        <SectionHeader
          gradient
          as="h1"
          icon={<IconMegaphone className="h-6 w-6" />}
          tileClassName="bg-red-500/15 text-red-300"
          title="সব রিপোর্ট"
          subtitle="আপনার এলাকার সমস্যা ও সমাধান — চাইলে অন্য এলাকাও দেখুন। নতুন থেকে পুরনো ক্রমে।"
          action={
            <Link href="/report" className="btn-gradient hidden min-h-11 items-center rounded-xl px-5 text-sm font-bold text-white sm:inline-flex">
              ✍️ রিপোর্ট করুন
            </Link>
          }
        />
        <div className="mt-5">
          <ReportsGrid categories={categories} reports={reports} />
        </div>
      </main>
      <BottomNav />
    </>
  );
}
