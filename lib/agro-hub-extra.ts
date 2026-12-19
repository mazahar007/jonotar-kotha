/**
 * Extra options on the এগ্রো বিজনেস হাব page, added by the admin (settings row `agro_hub_extra`).
 * Each is a tile: emoji + title + short text + a link (/path or https:// only).
 */
import { cleanNavHref } from './nav-menu';

export interface HubOption {
  emoji: string;
  title: string;
  text: string;
  href: string;
}
export const MAX_HUB_OPTIONS = 12;

export function cleanHubOptions(raw: unknown): HubOption[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list)) return [];
  const out: HubOption[] = [];
  for (const o of list.slice(0, MAX_HUB_OPTIONS)) {
    const r = (o ?? {}) as Record<string, unknown>;
    const title = typeof r.title === 'string' ? r.title.trim().slice(0, 40) : '';
    const href = cleanNavHref(r.href);
    if (!title || !href) continue;
    out.push({
      emoji: (typeof r.emoji === 'string' ? Array.from(r.emoji.trim()).slice(0, 2).join('') : '') || '🌿',
      title,
      text: typeof r.text === 'string' ? r.text.trim().slice(0, 100) : '',
      href,
    });
  }
  return out;
}
