'use client';

import { categoryOf, platformOf, type SocialPost } from '@/lib/social';
import { timeAgoBn } from '@/lib/time';

/** Small platform mark (letter in the platform colour) — no brand logos. */
export function PlatformMark({ platform, size = 'h-9 w-9' }: { platform: string; size?: string }) {
  const p = platformOf(platform);
  const letter = p.key === 'facebook' ? 'f' : p.key === 'youtube' ? '▶' : p.key === 'tiktok' ? '♪' : p.key === 'x' ? 'X' : '•';
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full text-sm font-black text-white`}
      style={{ background: p.color }}
      aria-label={p.label}
      title={p.label}
    >
      {letter}
    </span>
  );
}

/**
 * Phase 30 — one social post in "screenshot" form: platform + source header,
 * the uploaded screenshot (tap → full view) or, without one, the text laid
 * out like a social post; category / গুরুত্বপূর্ণ / ভাইরাল flags; link to
 * the original post. Demo-mode samples carry a visible "নমুনা" tag.
 */
export default function SocialPostCard({
  post,
  onOpen,
  compact = false,
}: {
  post: SocialPost;
  onOpen?: (p: SocialPost) => void;
  compact?: boolean;
}) {
  const cat = categoryOf(post.category);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong">
      {/* header */}
      <div className="flex items-center gap-3 px-4 pt-4">
        <PlatformMark platform={post.platform} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{post.source_name}</p>
          <p className="truncate text-xs text-ink-soft">
            {timeAgoBn(post.posted_at)}
            {post.district_name ? ` · ${post.district_name}` : ''}
            {post.author_name ? ` · ${post.author_name}` : ''}
          </p>
        </div>
        {post.is_demo && (
          <span className="shrink-0 rounded-full bg-overlay-strong px-2 py-0.5 text-[10px] font-bold text-ink-soft" title="ডাটাবেস যুক্ত না থাকায় নমুনা পোস্ট">
            নমুনা
          </span>
        )}
      </div>

      {/* flags */}
      <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cat.tone}`}>
          <span aria-hidden>{cat.emoji}</span>
          {cat.label}
        </span>
        {post.is_important && (
          <span className="inline-flex items-center rounded-full bg-red-500/10 px-2.5 py-0.5 text-xs font-semibold text-red-300 ring-1 ring-inset ring-red-500/25">
            গুরুত্বপূর্ণ
          </span>
        )}
        {post.is_viral && (
          <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-500/25">
            🔥 ভাইরাল
          </span>
        )}
      </div>

      {/* body: screenshot or post text */}
      <button
        type="button"
        onClick={() => onOpen?.(post)}
        className="mx-4 mt-3 block flex-1 text-left focus:outline-none"
        aria-label="পুরো পোস্ট দেখুন"
      >
        {post.screenshot_url ? (
          <span className={`relative block overflow-hidden rounded-2xl border border-line bg-white ${compact ? 'h-44' : 'h-56'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.screenshot_url}
              alt={`${post.source_name} — পোস্টের স্ক্রিনশট`}
              loading="lazy"
              className="block h-auto w-full transition duration-500 group-hover:scale-[1.02]"
            />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/60 to-transparent" />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              🔍 বড় করে দেখুন
            </span>
          </span>
        ) : (
          <span className={`block rounded-2xl border border-line bg-overlay p-4 text-[15px] leading-relaxed text-ink ${compact ? 'line-clamp-5' : 'line-clamp-[8]'}`}>
            {post.excerpt}
          </span>
        )}
        {post.screenshot_url && post.excerpt && (
          <span className={`mt-3 block text-sm leading-relaxed text-ink-soft ${compact ? 'line-clamp-2' : 'line-clamp-3'}`}>
            {post.excerpt}
          </span>
        )}
      </button>

      {/* footer */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-4 py-3">
        <button type="button" onClick={() => onOpen?.(post)} className="text-sm font-semibold text-ink-soft transition hover:text-ink">
          বিস্তারিত
        </button>
        {post.post_url ? (
          <a
            href={post.post_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
          >
            মূল পোস্ট ↗
          </a>
        ) : (
          <span className="text-xs text-ink-soft">{platformOf(post.platform).label}</span>
        )}
      </div>
    </article>
  );
}
