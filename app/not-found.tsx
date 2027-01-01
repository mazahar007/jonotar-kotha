import Link from 'next/link';
import SiteSearch from '@/components/ui/SiteSearch';

export const metadata = { title: 'পাতাটা পাওয়া যায়নি · জনতার কথা' };

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-6 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/river/custom-light.webp" alt="" width={476} height={306} className="mx-auto h-auto w-64 [.dark_&]:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/home/river/custom-dark.webp" alt="" width={476} height={306} className="mx-auto hidden h-auto w-64 [.dark_&]:block" />
      <h1 className="text-[1.75rem] font-bold leading-[var(--head-lh)] text-ink sm:text-4xl">এই ঘাটে কিছু নেই</h1>
      <p className="mt-2 text-base leading-relaxed text-ink-soft">পাতাটা সরানো হয়েছে, বা ঠিকানায় ভুল আছে। কী দরকার লিখুন, খুঁজে দিচ্ছি।</p>
      <div className="mt-5 text-left">
        <SiteSearch />
      </div>
      <Link href="/" className="btn-gradient mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-6 text-base font-bold sm:w-auto">
        হোমে যান
      </Link>
    </main>
  );
}
