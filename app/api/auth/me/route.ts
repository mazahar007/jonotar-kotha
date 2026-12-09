import { err, getAdminSession, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Who is logged in to the admin panel. */
export async function GET() {
  const s = await getAdminSession();
  if (!s) return err('লগইন করা নেই', 401);
  return ok({ uid: s.uid, username: s.username, name: s.name, role: s.adminRole, master: s.uid === 0 });
}
