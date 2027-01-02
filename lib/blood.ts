import { BLOOD_GROUPS } from './types';

/** লাল রক্তকণিকা দেওয়া-নেওয়ার প্রচলিত ABO/Rh নিয়ম। রক্ত দেওয়ার আগে হাসপাতালে ক্রসম্যাচ লাগবেই। */
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** যেভাবেই লেখা থাকুক ("B+", "b +ve", "O-", "O−") → সাইটের আট গ্রুপের একটা */
export function cleanGroup(raw: string): BloodGroup | null {
  const t = raw
    .toUpperCase()
    .replace(/পজিটিভ|POSITIVE|POS\b/g, '+')
    .replace(/নেগেটিভ|NEGATIVE|NEG\b/g, '−')
    .replace(/VE\b/g, '')
    .replace(/[-–]/g, '−')
    .replace(/[^ABO+−]/g, '');
  return BLOOD_GROUPS.find((g) => g === t) ?? null;
}

/** এই গ্রুপের রোগী কোন কোন গ্রুপ থেকে নিতে পারেন; নিজের গ্রুপ সবার আগে */
export function donorsFor(need: BloodGroup): BloodGroup[] {
  const abo = need.slice(0, -1);
  const pos = need.endsWith('+');
  return BLOOD_GROUPS.filter((g) => {
    const d = g.slice(0, -1);
    return (d === 'O' || d === abo || abo === 'AB') && (pos || !g.endsWith('+'));
  }).sort((a, b) => Number(b === need) - Number(a === need));
}
