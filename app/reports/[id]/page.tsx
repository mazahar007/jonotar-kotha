import Link from 'next/link';
import { notFound } from 'next/navigation';
import BottomNav from '@/components/BottomNav';
import LikeButton from '@/components/LikeButton';
import MediaThumbs from '@/components/MediaLightbox';
import ReportComments from '@/components/ReportComments';
import StatusBadge from '@/components/StatusBadge';
import VerifyButton from '@/components/VerifyButton';
import { IconClock, IconEye, IconPin } from '@/components/icons';
import { getReports } from '@/lib/store';
import { STATUS_LABEL, type ReportStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';

const STEPS: ReportStatus[] = ['pending', 'verified', 'in_progress', 'resolved'];

/** Report detail: the full report, who can verify it, where it is, how far it has come, and the comments. */
export default async function ReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reportId = Number(id);
  if (!Number.isFinite(reportId)) notFound();
  const reports = await getReports();
  const report = reports.find((r) => r.id === reportId);
  if (!report) notFound();

  const media = (report.media_urls ?? []).filter((u) => typeof u === 'string' && u && !u.startsWith('blob:'));
  const breadcrumb = [report.union_name, report.upazila_name, report.district_name].filter(Boolean) as string[];
  const stepIdx = STEPS.indexOf(report.status);
  const when = new Date(report.created_at).toLocaleString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });

  return (
    <>
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 lg:pb-12" data-testid="report-detail">
        <Link href="/reports" className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-brand">
          ← সব রিপোর্ট
        </Link>

        <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
          <div className="min-w-0 space-y-5">
            <article className="overflow-hidden rounded-3xl border border-line bg-surface">
              {media.length > 0 && (
                <div className="p-3 sm:p-4">
                  <MediaThumbs urls={media} max={6} size={media.length > 1 ? 'aspect-video w-full sm:w-[calc(50%-0.25rem)]' : 'aspect-video w-full sm:max-h-[28rem]'} />
                </div>
              )}
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-overlay px-3 py-1 text-xs font-bold text-ink-soft">{report.category}</span>
                  <StatusBadge status={report.status} />
                  {report.is_anonymous && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-overlay px-3 py-1 text-xs font-bold text-ink-soft">
                      <IconEye className="h-3.5 w-3.5" /> গোপন বাক্স
                    </span>
                  )}
                </div>
                <h1 className="mt-3 break-words text-2xl font-extrabold leading-snug text-ink sm:text-3xl">{report.title}</h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <IconClock className="h-4 w-4" /> {report.time_ago} · {when}
                  </span>
                </p>
                <p className="mt-5 whitespace-pre-line break-words text-[16px] leading-8 text-ink">{report.description}</p>

                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-2xl bg-overlay p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
                      <IconPin className="h-3.5 w-3.5" /> স্থান
                    </p>
                    <p className="mt-0.5 break-words text-sm font-bold text-ink">{report.location_name}</p>
                  </div>
                  {breadcrumb.length > 0 && (
                    <div className="rounded-2xl bg-overlay p-3.5">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
                        <IconPin className="h-3.5 w-3.5 text-brand" /> এলাকা
                      </p>
                      <p className="mt-0.5 break-words text-sm font-bold text-ink">{breadcrumb.join(', ')}</p>
                    </div>
                  )}
                </div>
                <p className="mt-4 text-xs text-ink-soft">{report.is_anonymous ? '🔒 গোপন বাক্সের রিপোর্ট — প্রেরকের নাম দেখানো হয় না।' : 'সদস্যের পাঠানো রিপোর্ট — ফোন নম্বর কখনো দেখানো হয় না।'}</p>
              </div>
            </article>

            <div className="lg:hidden">
              <VerifyButton reportId={report.id} variant="full" />
            </div>

            <ReportComments reportId={report.id} />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28">
            <div className="hidden lg:block">
              <VerifyButton reportId={report.id} variant="full" />
            </div>

            <section className="rounded-3xl border border-line bg-surface p-5" aria-label="রিপোর্টের অবস্থা">
              <h2 className="text-sm font-extrabold text-ink">রিপোর্টের অবস্থা</h2>
              {report.status === 'urgent' ? (
                <p className="mt-3 rounded-2xl bg-red-500/12 px-3 py-2.5 text-sm font-bold text-red-500">🚨 জরুরি — দ্রুত ব্যবস্থা দরকার</p>
              ) : (
                <ol className="mt-3 space-y-0">
                  {STEPS.map((s, i) => {
                    const done = i <= stepIdx;
                    return (
                      <li key={s} className="relative flex items-center gap-3 pb-4 last:pb-0">
                        {i < STEPS.length - 1 && <span className={`absolute left-[0.8rem] top-7 h-[calc(100%-1.25rem)] w-0.5 ${i < stepIdx ? 'bg-emerald-500' : 'bg-line'}`} aria-hidden />}
                        <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-emerald-600 text-white' : 'bg-overlay text-ink-soft'}`}>{done ? '✓' : i + 1}</span>
                        <span className={`text-sm ${i === stepIdx ? 'font-extrabold text-ink' : done ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{STATUS_LABEL[s]}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4">
              <span className="text-sm font-bold text-ink">রিপোর্টটি ভালো লাগলে</span>
              <LikeButton targetType="report" targetId={report.id} />
            </section>
          </aside>
        </div>
      </main>
      <BottomNav />
    </>
  );
}
