import { NextRequest } from 'next/server';
import { err, getAdminSession, ok } from '@/lib/api';
import { AdminUsersError, createAdmin, listAdmins } from '@/lib/admin-users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fail(e: unknown, fallback: string) {
  return e instanceof AdminUsersError ? err(e.message, e.status) : err(fallback, 500);
}

/** List admins (any admin may see the list). */
export async function GET() {
  if (!(await getAdminSession())) return err('অনুমতি নেই', 401);
  try {
    return ok(await listAdmins());
  } catch (e) {
    return fail(e, 'তালিকা আনা যায়নি');
  }
}

/** Add an admin — owners only. */
export async function POST(req: NextRequest) {
  const s = await getAdminSession();
  if (!s) return err('অনুমতি নেই', 401);
  if (s.adminRole !== 'owner') return err('শুধু প্রধান অ্যাডমিন নতুন অ্যাডমিন যোগ করতে পারেন', 403);
  const b = (await req.json().catch(() => ({}))) as { username?: string; name?: string; password?: string; role?: string };
  try {
    const u = await createAdmin({
      username: String(b.username ?? ''),
      name: String(b.name ?? ''),
      password: String(b.password ?? ''),
      role: b.role === 'owner' ? 'owner' : 'admin',
    });
    return ok(u, 201);
  } catch (e) {
    return fail(e, 'যোগ করা যায়নি');
  }
}
