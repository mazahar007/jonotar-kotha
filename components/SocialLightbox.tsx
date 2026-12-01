'use client';

import { useEffect } from 'react';
import { categoryOf, platformOf, type SocialPost } from '@/lib/social';
import { timeAgoBn } from '@/lib/time';
import { IconX } from './icons';
import { PlatformMark } from './SocialPostCard';

/** Phase 30 — full view of one social post (large screenshot + full text). */
export default function SocialLightbox({ post, onClose }: { post: SocialPost | null; onClose: () => void }) {
  useEffect(() => {
    if (!post) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [post, onClose]);

  if (!post) return null;
  const cat = categoryOf(post.category);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={post.source_name}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line p-4">
          <PlatformMark platform={post.platform} size="h-10 w-10" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink">{post.source_name}</p>
            <p className="truncate text-xs text-ink-soft">
              {platformOf(post.platform).label} · {timeAgoBn(post.posted_at)}
              {post.district_name ? ` · ${post.district_name}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-overlay text-ink transition hover:bg-overlay-strong"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:p-5">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cat.tone}`}>
            {cat.emoji} {cat.label}
          </span>
          {post.screenshot_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.screenshot_url} alt={`${post.source_name} — পোস্টের স্ক্রিনশট`} className="mt-4 w-full rounded-2xl border border-line" />
          )}
          {post.excerpt && <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-ink">{post.excerpt}</p>}
          {post.is_demo && (
            <p className="mt-4 rounded-2xl bg-overlay p-3 text-xs text-ink-soft">
              এটি নমুনা পোস্ট — ডাটাবেস যুক্ত হলে আসল পোস্ট দেখাবে।
            </p>
          )}
        </div>
        {post.post_url && (
          <div className="border-t border-line p-4">
            <a
              href={post.post_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="btn-gradient flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold"
            >
              মূল পোস্টটি {platformOf(post.platform).label}-এ দেখুন ↗
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
