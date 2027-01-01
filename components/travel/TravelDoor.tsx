import Link from '@/components/ui/WarmLink';

/** The two 3D ways into the travel section, at the top of the plain list: walk into the library, or see what is a day away. */
export default function TravelDoor() {
  return (
    <section className="mt-4 grid gap-2.5 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" aria-label="থ্রিডিতে ঘুরে দেখুন" data-testid="travel-door">
      <Link href="/travel/explore?view=3d" prefetch={false} className="relative flex min-h-[15.5rem] flex-col justify-end overflow-hidden rounded-3xl border border-line-strong bg-[#111a2e] p-4 text-white transition active:scale-[0.99] sm:min-h-[17rem] sm:p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/explore/library.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-[#0b1226] via-[#0b1226]/45 to-transparent" />
        <span className="relative block text-xl font-extrabold leading-snug sm:text-2xl">আট বিভাগের আট ঘর, হেঁটে ঘুরুন</span>
        <span className="btn-gradient relative mt-3 flex min-h-12 w-fit items-center rounded-full px-5 text-base font-bold">থ্রিডি পাঠাগারে ঢুকুন</span>
      </Link>
      <Link href="/travel/explore?view=day" prefetch={false} className="jk-card flex min-h-[4.5rem] items-center gap-3 p-4 transition active:scale-[0.99] sm:flex-col sm:items-start sm:justify-end sm:p-5">
        <span aria-hidden className="text-3xl sm:text-5xl">🗺️</span>
        <span className="min-w-0">
          <span className="block text-base font-extrabold leading-snug text-ink sm:text-lg">দিনে গিয়ে দিনে ফেরা</span>
          <span className="mt-0.5 block text-sm leading-snug text-ink-soft">আপনার জেলা থেকে কোনটা কত দূর, থ্রিডি ম্যাপে</span>
        </span>
      </Link>
    </section>
  );
}
