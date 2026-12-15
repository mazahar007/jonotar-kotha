/**
 * Doctors' specialties come as free text ("Medicine Specialist", "Gynae & Obs.",
 * "শিশু রোগ" …). They are grouped into a short Bangla list. Each group is a
 * set of SQL ILIKE patterns; a doctor belongs to the FIRST group that matches,
 * so the server filter (patterns of the group, minus every earlier group) and
 * the counts computed here always agree.
 */
export const SPECIALTY_GROUPS: { label: string; pats: string[] }[] = [
  { label: 'হৃদরোগ', pats: ['%cardi%', '%heart%', '%হৃদ%'] },
  { label: 'শিশু রোগ', pats: ['%child%', '%paediat%', '%pediat%', '%neonat%', '%newborn%', '%শিশু%', '%নবজাতক%'] },
  { label: 'গাইনি ও প্রসূতি', pats: ['%gyna%', '%gyne%', '%obs%', '%infertil%', '%গাইনি%', '%প্রসূতি%', '%স্ত্রীরোগ%'] },
  { label: 'ক্যান্সার', pats: ['%oncolog%', '%cancer%', '%tumor%', '%tumour%', '%ক্যান্সার%'] },
  { label: 'নিউরোসার্জারি', pats: ['%neuro surg%', '%neurosurg%', '%neuro-surg%', '%brain%spine%', '%spine surg%', '%নিউরোসার্জ%'] },
  { label: 'নিউরোলজি (স্নায়ু)', pats: ['%neuro%', '%stroke%', '%নিউরো%', '%স্নায়ু%'] },
  { label: 'অর্থোপেডিক্স (হাড়)', pats: ['%ortho%', '%bone%', '%joint%', '%trauma%', '%fracture%', '%অর্থো%', '%হাড়%'] },
  { label: 'চর্ম ও যৌন', pats: ['%derma%', '%skin%', '%venere%', '% vd%', '%std%', '%চর্ম%'] },
  { label: 'নাক-কান-গলা', pats: ['ent', 'ent %', 'ent&%', 'ent,%', 'ent/%', '% ent', '% ent %', '%(ent%', '%head%neck%', '%otolar%', '%নাক%'] },
  { label: 'চক্ষু', pats: ['%eye%', '%ophthal%', '%phaco%', '%retina%', '%glaucoma%', '%চক্ষু%', '%চোখ%'] },
  { label: 'দন্ত', pats: ['%dental%', '%dentist%', '%oral%', '%maxillo%', '%odont%', '%দন্ত%', '%দাঁত%'] },
  { label: 'কিডনি', pats: ['%nephro%', '%kidney%', '%renal%', '%কিডনি%'] },
  { label: 'ইউরোলজি', pats: ['%urolog%', '%urinary%', '%prostat%', '%ইউরো%'] },
  { label: 'ডায়াবেটিস ও হরমোন', pats: ['%diabet%', '%endocrin%', '%hormon%', '%thyroid%', '%ডায়াবেটিস%', '%হরমোন%'] },
  { label: 'মানসিক স্বাস্থ্য', pats: ['%psychi%', '%psycho%', '%mental%', '%counsel%', '%মানসিক%'] },
  { label: 'লিভার ও পরিপাকতন্ত্র', pats: ['%gastro%', '%hepat%', '%liver%', '%লিভার%', '%পরিপাক%'] },
  { label: 'বক্ষব্যাধি (চেস্ট)', pats: ['%chest%', '%respir%', '%pulmo%', '%asthma%', '%বক্ষ%'] },
  { label: 'ফিজিক্যাল মেডিসিন', pats: ['%physical med%', '%rehab%', '%physio%', '%paralys%', '%ফিজিও%'] },
  { label: 'বাত (রিউমাটোলজি)', pats: ['%rheumat%', '%বাত%'] },
  { label: 'রক্তরোগ', pats: ['%hemat%', '%haemat%', '%blood%', '%রক্ত%'] },
  { label: 'রেডিওলজি ও ল্যাব', pats: ['%radiol%', '%imaging%', '%sonolog%', '%patholog%', '%lab med%', '%biochem%', '%microbio%', '%রেডিও%'] },
  { label: 'অ্যানেসথেসিয়া ও আইসিইউ', pats: ['%anaesth%', '%anesth%', '%critical care%', '%icu%', '%pain med%'] },
  { label: 'সার্জারি', pats: ['%surg%', '%laparos%', '%plastic%', '%vascular%', '%colorectal%', '%breast%', '%সার্জ%'] },
  { label: 'মেডিসিন', pats: ['%medicine%', '%physician%', '%internal%', '%general practi%', '%মেডিসিন%'] },
];
export const OTHER_SPECIALTY = 'অন্যান্য';

const toRe = (p: string) => new RegExp(`^${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*')}$`, 'is');
const COMPILED = SPECIALTY_GROUPS.map((g) => ({ label: g.label, res: g.pats.map(toRe) }));

/** The group a doctor's specialty text falls in ('' when there is none). */
export function specialtyGroup(text: string | null | undefined): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  for (const g of COMPILED) if (g.res.some((r) => r.test(t))) return g.label;
  return OTHER_SPECIALTY;
}

/** Patterns that must match / must not match (earlier groups) for a group. */
export function specialtyFilter(label: string): { any: string[]; none: string[] } | null {
  const i = SPECIALTY_GROUPS.findIndex((g) => g.label === label);
  if (label === OTHER_SPECIALTY) return { any: [], none: SPECIALTY_GROUPS.flatMap((g) => g.pats) };
  if (i < 0) return null;
  return { any: SPECIALTY_GROUPS[i].pats, none: SPECIALTY_GROUPS.slice(0, i).flatMap((g) => g.pats) };
}
