import type { Metadata } from 'next';
import BottomNav from '@/components/BottomNav';
import LiveShareViewer from '@/components/LiveShareViewer';
import { getLiveShareRow, isExpired } from '@/lib/live-shares';
import { LIVE_PURPOSE_LABEL } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Link preview for a shared live location. Only what the page itself already
 * shows publicly (name + purpose) — never the phone number or coordinates.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  let title = '📍 লাইভ লোকেশন — জনতার কথা';
  let description = 'লিংক খুললেই ম্যাপে সরাসরি অবস্থান দেখা যাবে।';
  try {
    const row = await getLiveShareRow(id);
    if (row) {
      const who = row.sharer_name?.trim() || 'একজন';
      const ended = !row.is_active || isExpired(row);
      if (row.purpose === 'blood') {
        title = `🩸 ${who}-এর রক্ত দরকার${row.blood_group ? ` (${row.blood_group})` : ''} — লাইভ লোকেশন`;
      } else if (row.purpose === 'danger') {
        title = `🆘 ${who} বিপদে আছেন — লাইভ লোকেশন দেখুন`;
      } else {
        title = `📍 ${who}-এর লাইভ লোকেশন — ${LIVE_PURPOSE_LABEL[row.purpose]}`;
      }
      description = ended
        ? 'এই লাইভ শেয়ার শেষ হয়েছে — শেষ জানা অবস্থান দেখা যাবে।'
        : 'জনতার কথা — লিংক খুললেই ম্যাপে সরাসরি লাইভ অবস্থান দেখা যাবে।';
    }
  } catch {
    /* fall back to the generic preview */
  }
  const images = [{ url: '/og-live.jpg', width: 1200, height: 630, alt: 'লাইভ লোকেশন — জনতার কথা' }];
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: 'website', siteName: 'জনতার কথা', title, description, url: `/live/${id}`, images },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-live.jpg'] },
  };
}

export default async function LiveSharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <LiveShareViewer id={id} />
      <BottomNav />
    </>
  );
}
