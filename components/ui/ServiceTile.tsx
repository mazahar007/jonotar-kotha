import Link from './WarmLink';
import type { ReactNode } from 'react';
import type { Service, ServiceIcon, Tone } from '@/lib/services-catalog';
import * as I from '../icons';

const ICON: Record<ServiceIcon, (p: { className?: string }) => ReactNode> = {
  report: I.IconFlag, road: I.IconRoute, blood: I.IconDroplet, health: I.IconHospital, bazar: I.IconBasket, poll: I.IconPoll, sos: I.IconSiren,
  job: I.IconBriefcase, agro: I.IconSprout, travel: I.IconCompass, social: I.IconChat, map: I.IconMap, family: I.IconFamily, people: I.IconUsers,
  lock: I.IconLock, alert: I.IconMegaphone, user: I.IconUser, weather: I.IconCloud, doctor: I.IconDoctor, test: I.IconFlask, pharmacy: I.IconPill,
  ambulance: I.IconAmbulance, link: I.IconLink, bell: I.IconBell, shield: I.IconShield, guide: I.IconDoc, lost: I.IconLost, rent: I.IconKey,
};

/** The coloured rounded square every card and menu row starts with. */
export function Tile({ icon, tone, size = 'md', children }: { icon?: ServiceIcon; tone: Tone; size?: 'sm' | 'md' | 'lg'; children?: ReactNode }) {
  const C = icon ? ICON[icon] : null;
  const box = size === 'lg' ? 'h-14 w-14 rounded-[18px]' : size === 'sm' ? 'h-10 w-10 rounded-xl' : 'h-12 w-12 rounded-2xl';
  const ic = size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  return (
    <span aria-hidden className={`jk-tile flex shrink-0 items-center justify-center ${box}`} data-tone={tone}>
      {C ? <C className={ic} /> : children}
    </span>
  );
}

/** A link of the site, or an https one that opens in a new tab. */
export function SmartLink({ href, children, ...p }: { href: string; children: ReactNode; className?: string; onClick?: () => void; 'data-testid'?: string; 'aria-current'?: 'page' }) {
  return href.startsWith('https://') ? (
    <a href={href} target="_blank" rel="noopener noreferrer" {...p}>
      {children}
    </a>
  ) : (
    <Link href={href} {...p}>
      {children}
    </Link>
  );
}

/** One service: icon over name (home, phones) or a row with its one-line purpose. */
export default function ServiceTile({ s, variant = 'grid', onClick, active }: { s: Service; variant?: 'grid' | 'row'; onClick?: () => void; active?: boolean }) {
  if (variant === 'grid')
    return (
      <SmartLink href={s.href} onClick={onClick} className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-2.5 text-center transition hover:bg-overlay active:scale-95">
        <Tile icon={s.icon} tone={s.tone} size="lg" />
        <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-ink">{s.label}</span>
      </SmartLink>
    );
  return (
    <SmartLink href={s.href} onClick={onClick} aria-current={active ? 'page' : undefined} className={`group flex min-h-16 min-w-0 items-center gap-3 rounded-2xl p-2.5 transition hover:bg-overlay active:scale-[0.98] ${active ? 'bg-brand/10' : ''}`}>
      <Tile icon={s.icon} tone={s.tone} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug text-ink">{s.label}</span>
        {s.hint && <span className="block text-[13px] leading-snug text-ink-soft">{s.hint}</span>}
      </span>
    </SmartLink>
  );
}
