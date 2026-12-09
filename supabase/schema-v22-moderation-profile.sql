-- Phase 33 — রিপোর্ট অনুমোদন + সদস্য ড্যাশবোর্ড প্রোফাইল
-- 1) New reports wait for admin approval before they appear on the site.
--    Existing reports stay published (default 'approved').
-- 2) Reports remember which member sent them (for "আমার রিপোর্ট").
-- 3) Member profile fields for the dashboard (photo, cover, bio …).
-- Run once in the Supabase SQL editor (safe to re-run).

alter table reports
  add column if not exists moderation text not null default 'approved',
  add column if not exists member_id bigint,
  add column if not exists moderation_note text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'reports_moderation_check') then
    alter table reports add constraint reports_moderation_check
      check (moderation in ('pending', 'approved', 'rejected'));
  end if;
end $$;

create index if not exists idx_reports_moderation on reports (moderation, created_at desc);
create index if not exists idx_reports_member on reports (member_id, created_at desc);

alter table members
  add column if not exists avatar_url text,
  add column if not exists cover_url text,
  add column if not exists bio text not null default '',
  add column if not exists occupation text not null default '',
  add column if not exists blood_group text not null default '',
  add column if not exists gender text not null default '',
  add column if not exists birth_date date;
