'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SectionHeader from '@/components/SectionHeader';
import { IconCheck, IconChevronRight, IconLock, IconMegaphone, IconSend } from '@/components/icons';
import LocationPicker, { EMPTY_LOCATION, type LocationSelection } from '@/components/LocationPicker';
import MediaPicker, { type MediaItem } from '@/components/MediaPicker';
import { announceBadges } from '@/lib/badges-client';

/**
 * The report form. On /report it is a full page; inside the member
 * dashboard (`embedded`) it renders without the page heading, and after
 * sending it offers "আমার রিপোর্ট দেখুন" in place.
 */
export default function ReportForm({ embedded = false, onViewReports }: { embedded?: boolean; onViewReports?: () => void }) {
  const [categories, setCategories] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState<LocationSelection>(EMPTY_LOCATION);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [anonymous, setAnonymous] = useState(false);
  const [saveToLocker, setSaveToLocker] = useState(false);
  const [sending, setSending] = useState(false);
  // null = not sent yet; otherwise whether the sender was a logged-in member.
  const [done, setDone] = useState<null | { member: boolean }>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d: { name: string }[]) => {
        const names = d.map((c) => c.name).filter((n) => n !== 'সব');
        setCategories(names);
        if (names.length > 0) setCategory(names[0]);
      })
      .catch(() => setCategories(['সামাজিক', 'নিরাপত্তা', 'সড়ক ও যানজট']));
  }, []);

  /** Upload picked files; returns the URLs to store on the report.
      In demo mode (no Supabase) the local preview URLs are used instead. */
  async function uploadMedia(): Promise<string[]> {
    if (media.length === 0) return [];
    const form = new FormData();
    for (const m of media) form.append('files', m.file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      const data = await res.json();
      if (res.ok && Array.isArray(data.urls) && data.urls.length > 0) return data.urls as string[];
    } catch {
      /* fall through to demo previews */
    }
    // Demo mode — object URLs only live in this browser session, but the
    // flow is demonstrated end-to-end and the report is marked accordingly.
    return media.map((m) => m.previewUrl);
  }

  async function submit() {
    if (!title.trim() || !description.trim()) {
      setError('শিরোনাম ও বিস্তারিত বর্ণনা লিখুন।');
      return;
    }
    setSending(true);
    setError('');
    try {
      const mediaUrls = await uploadMedia();
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          location_name: 'গাঙ্গিনাপাড়',
          is_anonymous: anonymous,
          evidence_url: saveToLocker ? 'locker' : null,
          division_id: location.division_id,
          district_id: location.district_id,
          upazila_id: location.upazila_id,
          thana_id: location.thana_id,
          union_id: location.union_id,
          media_urls: mediaUrls,
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json().catch(() => null);
      announceBadges(data?.newBadges);
      setDone({ member: !!data?.is_member });
    } catch {
      setError('পাঠানো যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setSending(false);
    }
  }

  if (done && embedded) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center" data-testid="embedded-report-done">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <IconCheck className="h-7 w-7" />
        </span>
        <p className="mt-3 text-lg font-bold text-ink">রিপোর্ট পাঠানো হয়েছে!</p>
        <p className="mt-1 text-sm text-ink-soft">অ্যাডমিন যাচাই করে অনুমোদন দিলেই সাইটে প্রকাশ হবে।</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onViewReports} className="min-h-11 rounded-xl btn-gradient text-sm font-bold text-white">
            আমার রিপোর্ট দেখুন
          </button>
          <button
            type="button"
            onClick={() => {
              setDone(null);
              setTitle('');
              setDescription('');
              setMedia([]);
              setAnonymous(false);
              setSaveToLocker(false);
            }}
            className="min-h-11 rounded-xl border border-line text-sm font-bold text-ink-soft transition hover:bg-overlay"
          >
            আরেকটা রিপোর্ট করুন
          </button>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-cream px-5 py-10 text-center">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <IconCheck className="h-10 w-10" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-ink">রিপোর্ট পাঠানো হয়েছে!</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            ধন্যবাদ। অ্যাডমিন যাচাই করে অনুমোদন দিলেই রিপোর্টটি ওয়েবসাইটে প্রকাশ হবে।
          </p>

          {done.member ? (
            <Link
              href="/dashboard?tab=reports"
              className="mt-5 flex min-h-12 items-center justify-center gap-1 rounded-2xl border border-brand/40 text-sm font-bold text-brand transition hover:bg-brand/10"
            >
              আমার রিপোর্ট দেখুন <IconChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <div className="mt-5 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-left" data-testid="register-nudge">
              <p className="text-sm font-bold text-ink">আপনার অ্যাকাউন্ট ও রিপোর্ট দেখতে রেজিস্ট্রেশন করুন</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                সদস্য হলে নিজের সব রিপোর্টের অবস্থা (অপেক্ষমাণ / প্রকাশিত) এক জায়গায় দেখতে পাবেন।
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/register?returnTo=/dashboard" className="flex min-h-11 items-center justify-center rounded-xl btn-gradient text-sm font-bold text-white">
                  সদস্য হোন
                </Link>
                <Link href="/signin?returnTo=/dashboard" className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-overlay text-sm font-bold text-ink">
                  লগইন
                </Link>
              </div>
            </div>
          )}

          <Link href="/" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-ink">
            হোমে ফিরুন <IconChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    );
  }

  const formBody = (
        <div className={embedded ? 'space-y-4' : 'mt-5 space-y-4'}>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-ink">শিরোনাম</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="শিরোনাম লিখুন..."
              className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none focus:border-brand"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-ink">ক্যাটাগরি</label>
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                    category === c ? 'bg-brand text-white' : 'bg-surface text-ink-soft shadow-sm lg:bg-cream'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-ink">বিস্তারিত বর্ণনা</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="বিস্তারিত বর্ণনা..."
              rows={4}
              className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] outline-none focus:border-brand"
            />
          </div>

          {/* Administrative location — বিভাগ → জেলা → উপজেলা → থানা → ইউনিয়ন */}
          <div className="rounded-2xl bg-surface border border-line p-4 shadow-sm lg:bg-cream lg:shadow-none">
            <p className="mb-3 text-sm font-bold text-ink">এলাকা নির্বাচন করুন</p>
            <LocationPicker value={location} onChange={setLocation} />
          </div>

          {/* Photo / video attachments */}
          <div>
            <label className="mb-1.5 block text-sm font-bold text-ink">ছবি / ভিডিও</label>
            <MediaPicker items={media} onChange={setMedia} />
          </div>

          <button
            onClick={() => setAnonymous(!anonymous)}
            className="flex w-full items-center justify-between rounded-2xl bg-surface border border-line p-4 shadow-sm lg:bg-cream lg:shadow-none"
          >
            <span className="text-left text-sm font-bold text-ink">
              বেনামী নাগরিক
              <span className="block text-xs font-normal text-ink-soft">পরিচয় গোপন থাকবে</span>
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${anonymous ? 'btn-gradient' : 'bg-overlay-strong'}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-surface shadow transition-all ${
                  anonymous ? 'left-6' : 'left-1'
                }`}
              />
            </span>
          </button>

          <button
            onClick={() => setSaveToLocker(!saveToLocker)}
            className="flex w-full items-center justify-between rounded-2xl bg-surface border border-line p-4 shadow-sm lg:bg-cream lg:shadow-none"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-ink">
              <IconLock className="h-5 w-5 text-ink-soft" />
              প্রমাণ লকারে সংরক্ষণ
            </span>
            <span
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${saveToLocker ? 'btn-gradient' : 'bg-overlay-strong'}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-surface shadow transition-all ${
                  saveToLocker ? 'left-6' : 'left-1'
                }`}
              />
            </span>
          </button>

          {error && <p className="text-sm font-semibold text-brand">{error}</p>}

          <button
            onClick={submit}
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-2xl btn-gradient py-4 font-bold text-white shadow-lg disabled:opacity-60"
          >
            <IconSend className="h-5 w-5" />
            {sending ? 'পাঠানো হচ্ছে...' : 'পোস্ট করুন'}
          </button>
          <p className="text-center text-xs text-ink-soft">পৌরসভাকে ট্যাগ করুন — যাচাইয়ের জন্য যাবে</p>
        </div>
  );

  if (embedded) return formBody;

  return (
    <>
    <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-4">
      <SectionHeader
        as="h1"
        icon={<IconMegaphone className="h-6 w-6" />}
        tileClassName="btn-gradient text-white"
        title="নতুন সমস্যা জানান"
        subtitle="আপনার এলাকার সমস্যা জানান — লগইন ছাড়াও পাঠানো যায়। অ্যাডমিন অনুমোদন দিলেই প্রকাশ হবে।"
      />
      <div className="mt-8 w-full max-w-3xl rounded-3xl border border-line bg-surface p-5 sm:p-8">

        {formBody}
      </div>
    </main>
    </>
  );
}
