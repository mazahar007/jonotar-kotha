import { NextRequest } from 'next/server';
import { err, ok, requireAdmin } from '@/lib/api';
import { getMemberApprovalRequired, setMemberApprovalRequired } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** Whether new members must be approved by an admin before they can use their account. */
export async function GET() {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  return ok({ approval_required: await getMemberApprovalRequired() });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) return err('অনুমতি নেই', 401);
  const { approval_required } = (await req.json().catch(() => ({}))) as { approval_required?: boolean };
  return ok({ approval_required: await setMemberApprovalRequired(!!approval_required) });
}
