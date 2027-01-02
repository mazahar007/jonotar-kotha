import type { Trip } from '@/lib/explore/plan';
import { bnNum } from '@/lib/time';

export const kmText = (t: Trip) => (t.km < 8 ? 'শহরের কাছে' : `${bnNum(t.km)} কিমি`);
