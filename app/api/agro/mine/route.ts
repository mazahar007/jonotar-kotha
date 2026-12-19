import { ok } from '@/lib/api';
import { myAgroHub } from '@/lib/agro';
import { asMember } from '@/lib/agro-route';

export const dynamic = 'force-dynamic';

/** Dashboard → এগ্রো বিজনেস হাব (the logged-in member's own data only). */
export async function GET() {
  const r = await asMember(async (who) => {
    if (!who.member_id) return { error: 'member only' };
    return myAgroHub(who.member_id);
  }, false);
  return r instanceof Response ? r : ok(r);
}
