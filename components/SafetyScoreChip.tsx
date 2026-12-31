'use client';

import type { LocationSelection } from './LocationPicker';
import { GRADE_META } from '@/lib/safety-score';
import { bnNum } from '@/lib/time';
import { useSafety } from '@/lib/use-safety';

/** The area's safety score as a small chip; nothing while there is too little to go on. */
export default function SafetyScoreChip({ area }: { area: LocationSelection }) {
  const { data } = useSafety(area);
  if (data?.score == null || !data.grade) return null;
  const meta = GRADE_META[data.grade];
  return (
    <a href="/#ghat-safety" className="jk-chip !min-h-12" title={`সেফটি স্কোর: ${meta.label}`}>
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.ring }} aria-hidden />
      সেফটি {bnNum(data.score)}
    </a>
  );
}
