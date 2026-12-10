import type { ReactNode } from 'react';

/**
 * Full-bleed home section in the zilaseba-redesign reference's rhythm: one
 * soft blurred colour orb behind the content, content centred in max-w-7xl.
 *
 * Spacing: a standard, even padding per section (the old one-screen-per-
 * section rhythm left big empty gaps around short sections).
 */
const ORB_POS = {
  // Kept inside the section's top/bottom edges: a glow cut off by the
  // section edge drew a hard horizontal seam between sections.
  'top-left': 'top-16 -left-48',
  'top-right': 'top-16 -right-48',
  'bottom-left': 'bottom-16 -left-48',
  'bottom-right': 'bottom-16 -right-48',
  'mid-left': 'top-1/2 -left-48 -translate-y-1/2',
} as const;

const ORB_TONE = {
  brand: 'bg-brand/10',
  violet: 'bg-brand-dark/10',
  teal: 'bg-teal-glow/10',
  red: 'bg-red-glow/10',
} as const;

/** Standard section rhythm (user: sections were too far apart) — content
 *  decides the height; the same padding everywhere. */
export const SCREEN_CLS = 'py-12 sm:py-16 lg:py-20';

export default function HomeSection({
  children,
  id,
  orb = 'top-right',
  tone = 'violet',
  className = SCREEN_CLS,
  band = false,
  fadeTop = false,
}: {
  children: ReactNode;
  /** Tinted background band so neighbouring sections are easy to tell apart. */
  band?: boolean;
  /** Band fades in from the section above (used right after the hero). */
  fadeTop?: boolean;
  id?: string;
  /** null = no orb. */
  orb?: keyof typeof ORB_POS | null;
  tone?: keyof typeof ORB_TONE;
  className?: string;
}) {
  return (
    <section id={id} className={`section-fullbleed relative overflow-hidden ${band ? 'home-band' : ''} ${band && fadeTop ? 'home-band-fade-top' : ''} ${className}`}>
      {orb && (
        <div
          aria-hidden
          className={`pointer-events-none absolute h-[420px] w-[420px] rounded-full blur-[120px] ${ORB_POS[orb]} ${ORB_TONE[tone]}`}
        />
      )}
      <div className="relative mx-auto w-full max-w-7xl px-4">{children}</div>
    </section>
  );
}
