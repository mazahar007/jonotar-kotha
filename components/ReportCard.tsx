import Link from 'next/link';
import type { Report } from '@/lib/types';
import { bnNum } from '@/lib/time';
import { IconChevronRight, IconEye, IconPin } from './icons';
import LikeButton from './LikeButton';
import StatusBadge from './StatusBadge';
import VerifyButton from './VerifyButton';
import MediaThumbs from './MediaLightbox';

function distanceLabel(m: number | null): string {
  if (m == null) return '';
  if (m >= 1000) return `${bnNum((m / 1000).toFixed(1))} কিমি`;
  return `${bnNum(m)} মি`;
}

/**
 * Phase 21ai — `tall` variant: bigger + taller cards for the home reports
 * slider (user: "স্লাইড পার্ট আরো বড় এবং লম্বা হবে"). Larger cover,
 * roomier padding, bigger title, longer description.
 */
export default function ReportCard({
  report,
  large = false,
  tall = false,
}: {
  report: Report;
  large?: boolean;
  tall?: boolean;
}) {
  const media = (report.media_urls ?? []).filter((u) => typeof u === 'string' && u && !u.startsWith('blob:'));
  const breadcrumb = [report.union_name, report.upazila_name, report.district_name].filter(Boolean) as string[];
  const roomy = large || tall;

  const place = [report.location_name, ...breadcrumb.filter((b) => b !== report.location_name)].filter(Boolean).join(', ');

  return (
    <article className="jk-card jk-card-tap flex h-full min-w-0 flex-col overflow-hidden">
      <div className={`flex flex-1 flex-col ${roomy ? 'p-5 lg:p-6' : 'p-4'}`}>
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-[13px] font-semibold text-ink-soft">
            {report.category}
            {report.is_anonymous && (
              <span className="ml-2 inline-flex items-center gap-1 align-bottom">
                <IconEye className="h-4 w-4" /> গোপন বাক্স
              </span>
            )}
          </p>
          <StatusBadge status={report.status} />
        </div>
        <h3 className={`mt-1.5 break-words font-bold leading-snug text-ink ${roomy ? 'text-xl' : 'text-[17px]'}`}>
          <Link href={`/reports/${report.id}`} prefetch={false} className="-my-1 block min-h-11 py-2 hover:underline hover:underline-offset-4">
            {report.title}
          </Link>
        </h3>
        <p className={`mt-1.5 text-[15px] leading-relaxed text-ink-soft ${roomy ? 'line-clamp-3' : 'line-clamp-2'}`}>{report.description}</p>

        {/* Photos & videos: small thumbnails, tap to see them large. */}
        {media.length > 0 && (
          <div className="mt-3">
            <MediaThumbs urls={media} size={roomy ? 'aspect-video w-full sm:w-56' : 'aspect-video w-full sm:w-44'} />
          </div>
        )}

        <Steps status={report.status} />

        <p className="mt-3 flex items-start gap-1.5 text-sm leading-snug text-ink-soft">
          <IconPin className="mt-px h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 break-words">
            {place}
            {report.distance_m != null && ` (${distanceLabel(report.distance_m)} দূরে)`}
          </span>
          <span className="shrink-0">{report.time_ago}</span>
        </p>

        {/* Phase 7 — verify votes + link to detail/comments; Phase 15 — like */}
        <div className="mt-auto pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <div className="flex items-center gap-2">
              <VerifyButton reportId={report.id} variant="compact" />
              <LikeButton targetType="report" targetId={report.id} />
            </div>
            <Link href={`/reports/${report.id}`} prefetch={false} className="jk-more">
              দেখুন <IconChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

const STEPS = ['জানানো', 'যাচাই', 'কাজ চলছে', 'সমাধান'];
const AT: Partial<Record<Report['status'], number>> = { urgent: 0, pending: 0, verified: 1, in_progress: 2, resolved: 3 };

/** How far the report has come, at a glance. */
function Steps({ status }: { status: Report['status'] }) {
  const at = AT[status];
  if (at == null) return null;
  return (
    <div className="mt-3 grid grid-cols-4 gap-1.5" role="img" aria-label={`ধাপ: ${STEPS[at]}`}>
      {STEPS.map((s, i) => (
        <span key={s} className="min-w-0">
          <span className={`block h-1.5 rounded-full ${i <= at ? (at === 3 ? 'bg-emerald-500' : 'bg-[#3b82f6]') : 'bg-overlay-strong'}`} />
          <span className={`mt-1 block truncate text-[13px] ${i === at ? 'font-bold text-ink' : 'text-ink-soft'}`}>{s}</span>
        </span>
      ))}
    </div>
  );
}
