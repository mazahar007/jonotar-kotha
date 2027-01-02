import { announceBadges } from './badges-client';
import { getStoredToken } from './member';
import type { SurveyWithState } from './types';

/** One vote, for good: the server checks the member, the area and that it is the first. Throws the message to show. */
export async function castVote(id: number, option: number): Promise<SurveyWithState> {
  const token = getStoredToken();
  const res = await fetch(`/api/surveys/${id}/vote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-member-token': token } : {}) },
    body: JSON.stringify({ option_index: option }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'ভোট দেওয়া যায়নি');
  announceBadges(data.newBadges);
  return data as SurveyWithState;
}
