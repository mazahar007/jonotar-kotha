'use client';

import { useState } from 'react';
import { getStoredToken, useMember } from '@/lib/member';
import { KINDS, isDone, type Listing } from '@/lib/listings-types';

/** For the one who posted: "মিলেছে" / "ভাড়া হয়ে গেছে", and back. Everyone else sees nothing. */
export default function DoneButton({ l, onSaved, small = false }: { l: Listing; onSaved?: (l: Listing) => void; small?: boolean }) {
  const { member } = useMember();
  const cfg = KINDS[l.kind];
  const [done, setDone] = useState(isDone(l));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  if (!cfg.done || !member || !l.member_id || Number(l.member_id) !== Number(member.id) || l.status !== 'approved') return null;
  async function save() {
    setBusy(true);
    setMsg('');
    const t = getStoredToken();
    const res = await fetch(`/api/listings/${l.id}/done`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { 'x-member-token': t } : {}) }, body: JSON.stringify({ done: !done }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMsg(d?.error || 'বদলানো যায়নি, আবার চেষ্টা করুন');
    setDone(!done);
    onSaved?.(d as Listing);
  }
  return (
    <span className={small ? 'shrink-0' : 'block'}>
      <button type="button" onClick={save} disabled={busy} className="jk-act" data-kind={done ? undefined : 'main'} data-testid="listing-done">
        {busy ? 'হচ্ছে…' : done ? cfg.done.undo : `✓ ${cfg.done.cta}`}
      </button>
      {msg && <span className="mt-1 block text-[13px] font-semibold text-[color:var(--chip-red-tx)]">{msg}</span>}
    </span>
  );
}
