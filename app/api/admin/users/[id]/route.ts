import { NextRequest } from 'next/server';
import { err, getAdminSession, ok } from '@/lib/api';
import { AdminUsersError, deleteAdmin, listAdmins, updateAdmin } from '@/lib/admin-users';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

function fail(e: unknown, fallback: string) {
  return e instanceof AdminUsersError ? err(e.message, e.status) : err(fallback, 500);
}

/** Would this change leave no active owner in the database AND no env-var owner login? */
async function wouldLeaveNoOwner(id: number, after: { role?: string; active?: boolean } | 'deleted') {
  if (process.env.ADMIN_PASSCODE) return false; // "admin" + ADMIN_PASSCODE always works
  const all = await listAdmins();
  const owners = all.filter((u) => u.role === 'owner' && u.active && u.id !== id);
  if (owners.length) return false;
  if (after === 'deleted') return true;
  const me = all.find((u) => u.id === id);
  const role = after.role ?? me?.role;
  const active = after.active ?? me?.active;
  return !(role === 'owner' && active);
}

/** Edit an admin: owners may edit anyone; an admin may only rename themself. */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const s = await getAdminSession();
  if (!s) return err('অনুমতি নেই', 401);
  const id = Number((await params).id);
  const b = (await req.json().catch(() => ({}))) as { name?: string; role?: 'owner' | 'admin'; active?: boolean; password?: string };
  const isOwner = s.adminRole === 'owner';
  if (!isOwner && (s.uid !== id || b.role !== undefined || b.active !== undefined || b.password !== undefined)) {
    return err('শুধু প্রধান অ্যাডমিন এটা বদলাতে পারেন', 403);
  }
  if (s.uid === id && b.password !== undefined) {
    return err('নিজের পাসওয়ার্ড "আমার পাসওয়ার্ড বদলান" অংশ থেকে বদলান', 400);
  }
  if (s.uid === id && (b.active === false || b.role === 'admin')) {
    return err('নিজের অ্যাকাউন্ট বন্ধ বা নিজের ক্ষমতা কমানো যাবে না', 400);
  }
  try {
    if ((b.role !== undefined || b.active !== undefined) && (await wouldLeaveNoOwner(id, b))) {
      return err('অন্তত একজন সক্রিয় প্রধান অ্যাডমিন থাকতে হবে', 400);
    }
    return ok(await updateAdmin(id, b));
  } catch (e) {
    return fail(e, 'সংরক্ষণ করা যায়নি');
  }
}

/** Delete an admin — owners only, never yourself. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const s = await getAdminSession();
  if (!s) return err('অনুমতি নেই', 401);
  if (s.adminRole !== 'owner') return err('শুধু প্রধান অ্যাডমিন মুছতে পারেন', 403);
  const id = Number((await params).id);
  if (s.uid === id) return err('নিজের অ্যাকাউন্ট মোছা যাবে না', 400);
  try {
    if (await wouldLeaveNoOwner(id, 'deleted')) return err('অন্তত একজন সক্রিয় প্রধান অ্যাডমিন থাকতে হবে', 400);
    await deleteAdmin(id);
    return ok({ ok: true });
  } catch (e) {
    return fail(e, 'মোছা যায়নি');
  }
}
