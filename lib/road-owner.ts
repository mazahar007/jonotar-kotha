import type { RoadUpdate } from './types';

/**
 * A member may change a road/spot's status only when they posted its latest
 * update (or nobody has posted yet). Everyone else can only ask for the
 * current status ("বর্তমান অবস্থা জানতে চাই").
 */
export function canEditRoad(memberId: number | null | undefined, latest: Pick<RoadUpdate, 'member_id'> | null): boolean {
  if (memberId == null) return false;
  if (!latest) return true;
  return latest.member_id === memberId;
}
