// No-AI commands: common admin jobs understood by simple word matching, so the
// voice button works with no Gemini key and when the free quota runs out.
// Pure function, no DOM: components/AdminVoice.tsx runs the intents it returns.
import { SECTION_BN } from './plan';

export type HealthSub = 'facility' | 'doctor' | 'test' | 'feedback';
export type FilterKey = 'বিভাগ' | 'জেলা' | 'এরিয়া' | 'ইউনিয়ন';

export type Intent =
  | { kind: 'tab'; tab: string }
  | { kind: 'sub'; sub: HealthSub }
  | { kind: 'search'; text: string }
  | { kind: 'filter'; key: FilterKey; value: string; alts: string[] }
  | { kind: 'new' }
  | { kind: 'scroll'; dir: 'up' | 'down' | 'top' | 'bottom' }
  | { kind: 'cancel' }
  | { kind: 'menu' };

export interface QuickPlan {
  bn: boolean;
  say: string;
  intents: Intent[];
}

export const TAB_LABEL = SECTION_BN;

const SUB_LABEL: Record<HealthSub, string> = { facility: 'প্রতিষ্ঠান', doctor: 'ডাক্তার', test: 'টেস্টের দাম', feedback: 'তথ্য ভুল রিপোর্ট' };

// Longest phrases first so "সেবা ডিরেক্টরি" wins over "সেবা", "ভুল রিপোর্ট" over "রিপোর্ট".
const TAB_WORDS: [string, string[]][] = [
  ['admins', ['অ্যাডমিন ইউজার', 'এডমিন ইউজার', 'admin user', 'admins']],
  ['services', ['সেবা ডিরেক্টরি', 'সার্ভিস ডিরেক্টরি', 'service directory', 'services']],
  ['welcome', ['স্বাগত বার্তা', 'স্বাগত', 'welcome']],
  ['social', ['সোশ্যাল লাইভ', 'সোশ্যাল', 'সোশাল', 'social']],
  ['dashboard', ['ড্যাশবোর্ড', 'ড্যাশ বোর্ড', 'ড্যাসবোর্ড', 'dashboard']],
  ['categories', ['ক্যাটাগরি', 'ক্যাটেগরি', 'category', 'categories']],
  ['volunteers', ['স্বেচ্ছাসেবক', 'ভলান্টিয়ার', 'volunteer', 'volunteers']],
  ['donors', ['রক্তদাতা', 'ব্লাড ডোনার', 'ডোনার', 'donor', 'donors', 'blood']],
  ['sos', ['sos', 'এসওএস']],
  ['evidence', ['প্রমাণ', 'evidence']],
  ['guides', ['গাইড', 'guide', 'guides']],
  ['shelters', ['আশ্রয়কেন্দ্র', 'আশ্রয়', 'shelter', 'shelters']],
  ['locations', ['লোকেশন', 'location', 'locations']],
  ['surveys', ['জরিপ', 'সার্ভে', 'survey', 'surveys']],
  ['members', ['সদস্য', 'মেম্বার', 'member', 'members']],
  ['messages', ['বার্তা', 'মেসেজ', 'ইনবক্স', 'message', 'messages', 'inbox']],
  ['roads', ['রোড', 'রাস্তা', 'road', 'roads']],
  ['comments', ['মন্তব্য', 'কমেন্ট', 'comment', 'comments']],
  ['push', ['নোটিফিকেশন', 'notification', 'notifications', 'push']],
  ['broadcasts', ['ঘোষণা', 'broadcast', 'broadcasts', 'announcement', 'announcements']],
  ['bazar', ['বাজারদর', 'বাজার দর', 'বাজার', 'bazar', 'market']],
  ['settings', ['সেটিংস', 'সেটিং', 'setting', 'settings']],
  ['health', ['স্বাস্থ্য সেবা', 'স্বাস্থ্যসেবা', 'স্বাস্থ্য', 'হেলথ', 'health']],
  ['reports', ['রিপোর্ট', 'report', 'reports']],
];

const SUB_WORDS: [HealthSub, string[]][] = [
  ['feedback', ['তথ্য ভুল রিপোর্ট', 'ভুল তথ্য', 'তথ্য ভুল', 'ভুল রিপোর্ট', 'wrong info', 'feedback']],
  ['test', ['টেস্টের দাম', 'টেস্ট', 'পরীক্ষার দাম', 'test price', 'test prices', 'tests', 'test']],
  ['doctor', ['ডাক্তারের', 'ডাক্তার', 'ডাক্টার', 'ডাঃ', 'ডা.', 'চিকিৎসক', 'doctors', 'doctor', 'dr.', 'dr']],
  ['facility', ['হাসপাতাল', 'হসপিটাল', 'ক্লিনিক', 'প্রতিষ্ঠান', 'স্বাস্থ্যকেন্দ্র', 'hospitals', 'hospital', 'clinics', 'clinic', 'facility', 'facilities']],
];

const OPEN = /(খোলো|খোল|খুলুন|খুলে দাও|খুলে দিন|দেখাও|দেখান|দেখাও তো|যাও|যান|চলো|নিয়ে যাও|\bopen\b|\bshow\b|\bgo to\b|\bgo\b)/i;
const SEARCH = /(খোঁজো|খোঁজ|খুঁজো|খুঁজুন|খুঁজে দাও|খুঁজে দিন|খুঁজে বের করো|খুঁজে দেখো|খুঁজে|সার্চ করো|সার্চ দাও|সার্চ|\bsearch( for)?\b|\bfind\b|\blook for\b|\blook up\b)/i;
const ADD = /(নতুন|যোগ করো|যোগ করুন|যোগ কর|অ্যাড করো|এড করো|\badd\b|\bnew\b|\bcreate\b)/i;

const STOP = new Set([
  'দেখাও', 'দেখান', 'খোলো', 'খোল', 'খুলুন', 'যাও', 'যান', 'চলো', 'করো', 'করুন', 'কর', 'দাও', 'দিন', 'ফিল্টার', 'বাছো', 'বাছাই', 'বেছে', 'নাও',
  'এর', 'এ', 'র', 'এবং', 'আর', 'ও', 'শুধু', 'সব', 'তালিকা', 'লিস্ট', 'গুলো', 'গুলি', 'তো', 'একটু', 'প্লিজ', 'এখন',
  'show', 'open', 'filter', 'by', 'in', 'the', 'of', 'only', 'please', 'list', 'to', 'set', 'select', 'choose', 'and',
]);

const FILTER_RE: [FilterKey, RegExp][] = [
  ['বিভাগ', /^(বিভাগ|বিভাগের|বিভাগে|division)$/i],
  ['জেলা', /^(জেলা|জেলার|জেলায়|জেলাতে|district)$/i],
  ['এরিয়া', /^(উপজেলা|উপজেলার|উপজেলায়|থানা|থানার|এরিয়া|এরিয়ার|এলাকা|upazila|thana|area)$/i],
  ['ইউনিয়ন', /^(ইউনিয়ন|ইউনিয়নের|ইউনিয়নে|union)$/i],
];

// English place names → the Bangla names the site's dropdowns use.
const PLACE_BN: Record<string, string> = {
  dhaka: 'ঢাকা', chattogram: 'চট্টগ্রাম', chittagong: 'চট্টগ্রাম', rajshahi: 'রাজশাহী', khulna: 'খুলনা', barishal: 'বরিশাল', barisal: 'বরিশাল',
  sylhet: 'সিলেট', rangpur: 'রংপুর', mymensingh: 'ময়মনসিংহ', gazipur: 'গাজীপুর', narayanganj: 'নারায়ণগঞ্জ', narsingdi: 'নরসিংদী',
  manikganj: 'মানিকগঞ্জ', munshiganj: 'মুন্সিগঞ্জ', faridpur: 'ফরিদপুর', gopalganj: 'গোপালগঞ্জ', madaripur: 'মাদারীপুর', shariatpur: 'শরীয়তপুর',
  rajbari: 'রাজবাড়ী', kishoreganj: 'কিশোরগঞ্জ', tangail: 'টাঙ্গাইল', comilla: 'কুমিল্লা', cumilla: 'কুমিল্লা', feni: 'ফেনী',
  noakhali: 'নোয়াখালী', lakshmipur: 'লক্ষ্মীপুর', chandpur: 'চাঁদপুর', brahmanbaria: 'ব্রাহ্মণবাড়িয়া', "cox's bazar": 'কক্সবাজার',
  coxsbazar: 'কক্সবাজার', bandarban: 'বান্দরবান', rangamati: 'রাঙ্গামাটি', khagrachhari: 'খাগড়াছড়ি', khagrachari: 'খাগড়াছড়ি',
  bogura: 'বগুড়া', bogra: 'বগুড়া', joypurhat: 'জয়পুরহাট', naogaon: 'নওগাঁ', natore: 'নাটোর', chapainawabganj: 'চাঁপাইনবাবগঞ্জ',
  pabna: 'পাবনা', sirajganj: 'সিরাজগঞ্জ', jashore: 'যশোর', jessore: 'যশোর', satkhira: 'সাতক্ষীরা', bagerhat: 'বাগেরহাট',
  narail: 'নড়াইল', magura: 'মাগুরা', jhenaidah: 'ঝিনাইদহ', kushtia: 'কুষ্টিয়া', chuadanga: 'চুয়াডাঙ্গা', meherpur: 'মেহেরপুর',
  patuakhali: 'পটুয়াখালী', bhola: 'ভোলা', pirojpur: 'পিরোজপুর', jhalokati: 'ঝালকাঠি', barguna: 'বরগুনা', moulvibazar: 'মৌলভীবাজার',
  habiganj: 'হবিগঞ্জ', sunamganj: 'সুনামগঞ্জ', dinajpur: 'দিনাজপুর', thakurgaon: 'ঠাকুরগাঁও', panchagarh: 'পঞ্চগড়', nilphamari: 'নীলফামারী',
  lalmonirhat: 'লালমনিরহাট', kurigram: 'কুড়িগ্রাম', gaibandha: 'গাইবান্ধা', jamalpur: 'জামালপুর', sherpur: 'শেরপুর', netrokona: 'নেত্রকোনা',
  savar: 'সাভার', dhanmondi: 'ধানমন্ডি', mirpur: 'মিরপুর', uttara: 'উত্তরা', gulshan: 'গুলশান', mohammadpur: 'মোহাম্মদপুর',
};

const BN_SCRIPT = /[ঀ-৿]/;

export function clean(s: string): string {
  return s
    .replace(/(^|\s)ডা[.ঃ:]\s*/g, '$1ডাক্তার ')
    .replace(/(^|\s)dr\.?\s+/gi, '$1doctor ')
    .replace(/[।?!,;:"“”‘’()]/g, ' ')
    .replace(/\.(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasWord(text: string, phrase: string): boolean {
  const t = ` ${text.toLowerCase()} `;
  const p = phrase.toLowerCase();
  if (BN_SCRIPT.test(p)) return t.includes(p); // Bangla suffixes attach to words, so plain containment
  return new RegExp(`(^|[^a-z])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i').test(t);
}

function findSub(text: string): HealthSub | null {
  for (const [sub, words] of SUB_WORDS) if (words.some((w) => hasWord(text, w))) return sub;
  return null;
}

function findTab(text: string): string | null {
  for (const [tab, words] of TAB_WORDS) if (words.some((w) => hasWord(text, w))) return tab;
  return null;
}

/**
 * Possible base forms of a Bangla place word, most likely first:
 * "ঢাকার" → ঢাকার, ঢাকা; "সাভারের" → সাভার; "গাজীপুরে" → গাজীপুরে, গাজীপুর.
 * The dropdown tries them in order, so "গাজীপুর" (ending in র) stays whole.
 */
export function placeForms(w: string): string[] {
  const out = [w];
  const add = (x: string) => {
    if (x.length >= 2 && !out.includes(x)) out.push(x);
  };
  add(w.replace(/(য়ের|ের)$/, ''));
  add(w.replace(/(তে|য়)$/, ''));
  add(w.replace(/ে$/, ''));
  add(w.replace(/র$/, ''));
  return out;
}

export function toBnPlace(v: string): string {
  const k = v.toLowerCase().replace(/[^a-z']/g, '');
  return PLACE_BN[k] ?? PLACE_BN[k.replace(/'/g, '')] ?? v;
}

function findFilters(text: string): { key: FilterKey; value: string; alts: string[] }[] {
  const toks = text.split(' ').filter(Boolean);
  const isKey = (t: string) => FILTER_RE.some(([, re]) => re.test(t));
  const usable = (i: number, used: Set<number>) =>
    i >= 0 && i < toks.length && !used.has(i) && !isKey(toks[i]) && !STOP.has(toks[i].toLowerCase()) && !findSub(toks[i]) && !OPEN.test(toks[i]);
  const used = new Set<number>();
  const out: { key: FilterKey; value: string; alts: string[] }[] = [];
  toks.forEach((t, i) => {
    const hit = FILTER_RE.find(([, re]) => re.test(t));
    if (!hit) return;
    used.add(i);
    let j = -1;
    if (usable(i - 1, used)) j = i - 1;
    else if (usable(i + 1, used)) j = i + 1;
    if (j < 0) return;
    used.add(j);
    const raw = toks[j];
    const forms = BN_SCRIPT.test(raw) ? placeForms(raw) : [toBnPlace(raw)];
    const value = forms.length > 1 && /(য়ের|ের)$/.test(raw) ? forms[1] : forms[0];
    if (value) out.push({ key: hit[0], value, alts: forms });
  });
  return out;
}

const SEARCH_FILLER = new Set([
  'নামের', 'নামে', 'নাম', 'এর', 'কে', 'টা', 'টি', 'একটু', 'প্লিজ', 'please', 'named', 'called', 'ডাক্তারের', 'ডাক্তার', 'ডাক্টার',
  'চিকিৎসক', 'doctor', 'doctors', 'dr', 'প্রতিষ্ঠান', 'তালিকায়', 'লিস্টে', 'পাতায়', 'the', 'a', 'for', 'দাও', 'দিন', 'করো', 'করুন',
]);

function searchTerm(text: string): string {
  return text
    .replace(SEARCH, ' ')
    .split(' ')
    .filter((w) => w && !SEARCH_FILLER.has(w.toLowerCase()))
    .join(' ')
    .trim();
}

/** Turns a spoken command into quick intents, or null when it needs the AI. */
export function parseQuick(input: string): QuickPlan | null {
  const text = clean(input);
  if (!text) return null;
  const bn = BN_SCRIPT.test(text);
  const say = (b: string, e: string) => (bn ? b : e);
  const lower = text.toLowerCase();

  // Edits, deletes, saves and anything with a value to write go to the AI.
  if (/(এডিট|সম্পাদনা|পরিবর্তন|বদলা|বদলে|ঠিক করো|মুছ|ডিলিট|সেভ|সংরক্ষণ|জমা|যাচাই|অনুমোদন|প্রকাশ|পাঠাও|\bedit\b|\bchange\b|\bupdate\b|\bdelete\b|\bremove\b|\bsave\b|\bverify\b|\bapprove\b|\bpublish\b|\bsend\b|\bset .* to\b)/i.test(text)) return null;

  // Scroll
  if (/^(একদম |সবার )?(উপরে|ওপরে|শুরুতে)( যাও| চলো| যান)?$|^(scroll )?(to )?(the )?top$/i.test(text)) return { bn, say: say('উপরে যাচ্ছি', 'Going to the top'), intents: [{ kind: 'scroll', dir: 'top' }] };
  if (/^(একদম |সবার )?(শেষে|নিচের শেষে)( যাও| চলো| যান)?$|^(scroll )?(to )?(the )?bottom$/i.test(text)) return { bn, say: say('শেষে যাচ্ছি', 'Going to the bottom'), intents: [{ kind: 'scroll', dir: 'bottom' }] };
  if (/^(আরো |আরও |একটু )?(নিচে|নামো|নিচে নামো|নিচে যাও|নিচে যান)$|^scroll( down)?$|^down$/i.test(text)) return { bn, say: say('নিচে নামছি', 'Scrolling down'), intents: [{ kind: 'scroll', dir: 'down' }] };
  if (/^(একটু )?(উপরে|ওপরে) (ওঠো|উঠো|যাও|যান)$|^scroll up$|^up$/i.test(text)) return { bn, say: say('উপরে উঠছি', 'Scrolling up'), intents: [{ kind: 'scroll', dir: 'up' }] };

  // Close a form without saving
  if (/^(বাতিল|ফর্ম বন্ধ করো|ফর্ম বন্ধ|বন্ধ করো ফর্ম|cancel|close( the)? form)$/i.test(text)) return { bn, say: say('ফর্মটা বাতিল করছি, কিছু সেভ হবে না', 'Closing the form without saving'), intents: [{ kind: 'cancel' }] };

  // Open the phone menu
  if (/^(মেনু|মেনু খোলো|মেনু দেখাও|menu|open( the)? menu)$/i.test(text)) return { bn, say: say('মেনু খুলছি', 'Opening the menu'), intents: [{ kind: 'menu' }] };

  const sub = findSub(text);

  // Search
  if (SEARCH.test(text)) {
    const term = searchTerm(text);
    if (!term) return null;
    const intents: Intent[] = [];
    if (sub) intents.push({ kind: 'tab', tab: 'health' }, { kind: 'sub', sub });
    intents.push({ kind: 'search', text: term });
    return { bn, say: say(`“${term}” খুঁজছি`, `Searching for “${term}”`), intents };
  }

  // New record form (opens the empty form only; nothing is saved)
  if (ADD.test(text) && (sub || /^(নতুন|নতুন যোগ করো|add new|new)$/i.test(text))) {
    const intents: Intent[] = [];
    if (sub) intents.push({ kind: 'tab', tab: 'health' }, { kind: 'sub', sub: sub === 'feedback' ? 'facility' : sub });
    intents.push({ kind: 'new' });
    const what = sub ? SUB_LABEL[sub === 'feedback' ? 'facility' : sub] : '';
    return { bn, say: say(`নতুন ${what} যোগের ফর্ম খুলছি`.replace('  ', ' '), `Opening the new ${sub ?? ''} form`.replace('  ', ' ')), intents };
  }

  // Area filters (health directory)
  const filters = findFilters(text);
  if (filters.length) {
    const intents: Intent[] = [{ kind: 'tab', tab: 'health' }];
    if (sub) intents.push({ kind: 'sub', sub });
    for (const f of filters) intents.push({ kind: 'filter', key: f.key, value: f.value, alts: f.alts });
    const desc = filters.map((f) => `${f.key}: ${f.value}`).join(', ');
    return { bn, say: say(`${desc} বাছাই করছি`, `Filtering ${desc}`), intents };
  }

  // Open a health inner tab or an admin section
  const words = text.split(' ').length;
  const opening = OPEN.test(text) || words <= 3;
  if (sub && opening) {
    return { bn, say: say(`${SUB_LABEL[sub]} তালিকা খুলছি`, `Opening ${sub} list`), intents: [{ kind: 'tab', tab: 'health' }, { kind: 'sub', sub }] };
  }
  const tab = findTab(lower);
  if (tab && opening) {
    return { bn, say: say(`${TAB_LABEL[tab]} খুলছি`, `Opening ${TAB_LABEL[tab]}`), intents: [{ kind: 'tab', tab }] };
  }
  return null;
}
