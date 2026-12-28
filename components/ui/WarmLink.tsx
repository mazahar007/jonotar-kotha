'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

/** A link that fetches its page when a finger or pointer reaches it, not for every link on screen. Saves data on phones. */
export default function WarmLink({ href, onTouchStart, onMouseEnter, ...p }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const warm = () => router.prefetch(href);
  return (
    <Link
      href={href}
      prefetch={false}
      onTouchStart={(e) => (warm(), onTouchStart?.(e))}
      onMouseEnter={(e) => (warm(), onMouseEnter?.(e))}
      {...p}
    />
  );
}
