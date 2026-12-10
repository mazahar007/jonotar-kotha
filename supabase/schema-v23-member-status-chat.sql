-- Phase 34 — সদস্য অনুমোদন / স্থগিত / ব্যান + অ্যাডমিন ↔ সদস্য বার্তা
-- 1) Member account state. Existing members stay 'active'; new registrations
--    start 'pending' until an admin approves (when approval is switched on).
--    hold_until = temporarily suspended until that time.
-- 2) member_messages — the admin ↔ member chat.
-- Run once in the Supabase SQL editor (safe to re-run).

alter table members
  add column if not exists status text not null default 'active',
  add column if not exists hold_until timestamptz,
  add column if not exists status_note text not null default '',
  add column if not exists approved_at timestamptz,
  add column if not exists last_active_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'members_status_check') then
    alter table members add constraint members_status_check check (status in ('pending', 'active', 'banned'));
  end if;
end $$;

create index if not exists idx_members_status on members (status, created_at desc);

create table if not exists member_messages (
  id bigserial primary key,
  member_id bigint not null references members(id) on delete cascade,
  sender text not null check (sender in ('admin', 'member')),
  body text not null,
  read_by_admin boolean not null default false,
  read_by_member boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_messages_thread on member_messages (member_id, created_at);
create index if not exists idx_member_messages_unread_admin on member_messages (read_by_admin) where read_by_admin = false;

alter table member_messages enable row level security;
-- The app reads/writes with the service-role key on the server; no public policies needed.
