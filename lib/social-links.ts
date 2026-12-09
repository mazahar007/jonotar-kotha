/** Client-safe helpers for the welcome popup's social media links. */

export const SOCIAL_PLATFORMS = ['facebook', 'youtube', 'instagram', 'x', 'tiktok', 'whatsapp', 'telegram', 'website'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export interface SocialLink {
  platform: SocialPlatform;
  url: string;
}

/**
 * "facebook.com/x", "www.x.com", "http://…" → "https://…". Returns '' for
 * anything that is not a plain web address (e.g. javascript:, spaces).
 */
export function normalizeSocialUrl(raw: string): string {
  let u = raw.trim();
  if (!u) return '';
  if (/^http:\/\//i.test(u)) u = 'https://' + u.slice(7);
  else if (!/^https:\/\//i.test(u)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^[^:]+\.[a-z]{2,}:\d/i.test(u)) return ''; // other scheme
    u = 'https://' + u.replace(/^\/+/, '');
  }
  if (/\s/.test(u)) return '';
  try {
    const host = new URL(u).hostname;
    return host.includes('.') ? u : '';
  } catch {
    return '';
  }
}

/** Keep only known platforms with a valid web link (max one per platform). */
export function cleanSocialLinks(v: unknown): SocialLink[] {
  let arr: unknown = v;
  if (typeof v === 'string') {
    try {
      arr = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(arr)) return [];
  const out: SocialLink[] = [];
  for (const x of arr) {
    const o = x as Record<string, unknown>;
    const platform = String(o?.platform ?? '') as SocialPlatform;
    const url = normalizeSocialUrl(String(o?.url ?? ''));
    if (!SOCIAL_PLATFORMS.includes(platform) || !url || url.length > 500) continue;
    if (out.some((l) => l.platform === platform)) continue;
    out.push({ platform, url });
  }
  return out;
}
