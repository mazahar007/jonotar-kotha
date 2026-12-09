import type { SocialLink, SocialPlatform } from '@/lib/social-links';

/** Bangla names + brand colour for each platform. */
export const SOCIAL_META: Record<SocialPlatform, { label: string; bg: string }> = {
  facebook: { label: 'ফেসবুক', bg: '#1877F2' },
  youtube: { label: 'ইউটিউব', bg: '#FF0000' },
  instagram: { label: 'ইনস্টাগ্রাম', bg: '#E1306C' },
  x: { label: 'এক্স (টুইটার)', bg: '#111111' },
  tiktok: { label: 'টিকটক', bg: '#111111' },
  whatsapp: { label: 'হোয়াটসঅ্যাপ', bg: '#25D366' },
  telegram: { label: 'টেলিগ্রাম', bg: '#229ED9' },
  website: { label: 'ওয়েবসাইট', bg: '#6366F1' },
};

export function SocialGlyph({ platform, className = 'h-5 w-5' }: { platform: SocialPlatform; className?: string }) {
  const common = { className, viewBox: '0 0 24 24', 'aria-hidden': true } as const;
  switch (platform) {
    case 'facebook':
      return (
        <svg {...common} fill="currentColor">
          <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg {...common} fill="currentColor">
          <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={2}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'x':
      return (
        <svg {...common} fill="currentColor">
          <path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.3l4.4 5.9L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg {...common} fill="currentColor">
          <path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v2.6a6.6 6.6 0 0 1-3.8-1.2v5.9c0 3.9-3.3 6.2-6.4 5.6-3.6-.7-5.1-4.8-3.1-7.8 1.2-1.7 3.2-2.5 5.3-2.2v2.8c-1.6-.5-3.1.3-3.4 1.7-.3 1.5.8 2.9 2.4 2.8 1.3 0 2.3-1 2.3-2.5V3h2.8z" />
        </svg>
      );
    case 'whatsapp':
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5zm0 17.3c-1.5 0-2.9-.4-4.1-1.1l-.3-.2-2.8.8.8-2.7-.2-.3A7.8 7.8 0 1 1 12 19.8zm4.3-5.8c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.4 6.4 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.7c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2l-.4-.1z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg {...common} fill="currentColor">
          <path d="M21.4 4.3 2.9 11.4c-1.3.5-1.3 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.8.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.3-1.5zM9.6 14.2l8.6-5.4c.4-.2.8-.1.5.2l-7.1 6.4-.3 3.2-1.7-4.4z" />
        </svg>
      );
    default:
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" />
        </svg>
      );
  }
}

/** Row of round brand-coloured icons linking to the site's social pages. */
export default function SocialIconRow({ links, size = 'h-11 w-11' }: { links: SocialLink[]; size?: string }) {
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      {links.map((l) => (
        <a
          key={l.platform}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={SOCIAL_META[l.platform].label}
          title={SOCIAL_META[l.platform].label}
          className={`${size} flex items-center justify-center rounded-full text-white shadow-md ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:brightness-110`}
          style={{ backgroundColor: SOCIAL_META[l.platform].bg }}
        >
          <SocialGlyph platform={l.platform} />
        </a>
      ))}
    </div>
  );
}
