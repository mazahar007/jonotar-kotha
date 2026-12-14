/**
 * Search that works with Bangla and English (or Banglish) keywords alike:
 * "dhaka medical", "ঢাকা মেডিকেল", "hospital", "chorpara" all find
 * "ঢাকা মেডিকেল কলেজ হাসপাতাল" / "চরপাড়া". Both sides are turned into a
 * rough sound skeleton (Bangla letters → Latin, similar sounds merged,
 * vowels dropped) and compared; plain substring matching still applies.
 */

const BN: Record<string, string> = {
  'অ': 'a', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
  'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou', '্': '', 'ঁ': '', 'ং': 'ng', 'ঃ': 'h',
  'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'ch', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
  'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n', 'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
  'প': 'p', 'ফ': 'ph', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h',
  'ৎ': 't',
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

/** A few English words whose Bangla is not a sound-alike. */
const SYNONYMS: [RegExp, string][] = [
  [/\b(child|children|kids?|paed\w*|pediatric\w*)\b/g, 'শিশু'],
  [/\b(heart|cardiac|cardio\w*)\b/g, 'হৃদরোগ'],
  [/\b(eye|eyes|ophthalm\w*)\b/g, 'চক্ষু'],
  [/\b(gov|govt|government)\b/g, 'সরকারি'],
  [/\b(private)\b/g, 'বেসরকারি'],
  [/\b(women|gynae\w*|gyne\w*|obs\w*)\b/g, 'গাইনি'],
  [/\b(bone|ortho\w*)\b/g, 'অর্থোপেডিক্স'],
  [/\b(skin|derma\w*)\b/g, 'চর্ম'],
  [/\b(teeth|tooth|dental|dentist)\b/g, 'দন্ত'],
  [/\b(night)\b/g, 'রাতে'],
];

function toLatin(s: string): string {
  // ড়/ঢ়/য় decompose to letter + nukta; য-ফলা (্য) is silent
  const t = s
    .normalize('NFD')
    .replace(/\u09CD\u09AF/g, '')
    .replace(/\u09AF\u09BC/g, 'y')
    .replace(/[\u09A1\u09A2]\u09BC/g, 'r')
    .replace(/\u09BC/g, '');
  let out = '';
  for (const ch of t) out += BN[ch] ?? ch;
  return out.toLowerCase();
}

/** Sound skeleton: consonants only, similar sounds merged. */
export function skeleton(s: string): string {
  let t = toLatin(s).replace(/[^a-z0-9]+/g, ' ');
  t = t
    .replace(/ch/g, '\u0001')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/\u0001/g, 'c')
    .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/jh/g, 'j').replace(/th/g, 't').replace(/dh/g, 'd')
    .replace(/ph/g, 'f').replace(/bh/g, 'b').replace(/sh/g, 's').replace(/ck/g, 'k')
    .replace(/q/g, 'k').replace(/x/g, 'ks').replace(/z/g, 'j').replace(/v/g, 'b')
    .replace(/[aeiouyw]/g, '')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

export interface Matcher {
  (fields: (string | null | undefined)[]): boolean;
}

/** Build a matcher for a query; every word of the query must be found. */
export function makeMatcher(query: string): Matcher {
  let q = query.trim().toLowerCase();
  if (!q) return () => true;
  for (const [re, bn] of SYNONYMS) q = q.replace(re, (w) => `${w}|${bn}`);
  const words = q.split(/\s+/).filter(Boolean).map((w) => w.split('|').map((a) => ({ raw: a, sk: skeleton(a).replace(/ /g, '') })));
  return (fields) => {
    const raw = fields.filter(Boolean).join(' \u2022 ').toLowerCase();
    // each query word must start one of the text's words (by sound), so
    // "dhaka" finds ঢাকা but not the "dika" inside মেডিকেল
    const sks = skeleton(raw).split(' ').filter(Boolean);
    // a one-sound word ("ডা.", "Dr", "ও") is too short to compare by sound: skip it
    const real = words.filter((alts) => alts.some((a) => a.sk.length >= 2 || raw.includes(a.raw)));
    if (real.length === 0) return words.every((alts) => alts.some((a) => raw.includes(a.raw)));
    return real.every((alts) => alts.some((a) => raw.includes(a.raw) || (a.sk.length >= 2 && sks.some((w) => w.startsWith(a.sk)))));
  };
}
