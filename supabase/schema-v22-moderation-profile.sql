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

-- 4) সেবা ডিরেক্টরি — hospitals, police stations, fire service, ambulance …
--    district_id null = shown for every district (national hotlines).
create table if not exists services (
  id bigserial primary key,
  category text not null default 'other',   -- hospital | police | fire | ambulance | other
  name text not null,
  phone text not null default '',
  address text not null default '',
  division_id bigint,
  district_id bigint,
  is_24h boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_services_district on services (district_id, category, sort_order);
alter table services enable row level security;

-- National hotlines (shown everywhere). Inserted only when the table is empty.
insert into services (category, name, phone, address, is_24h, sort_order)
select * from (values
  ('police',    'জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)', '999',   'সারা দেশ', true, 1),
  ('fire',      'ফায়ার সার্ভিস ও সিভিল ডিফেন্স হটলাইন',          '16163', 'সারা দেশ', true, 2),
  ('hospital',  'স্বাস্থ্য বাতায়ন (ডাক্তারের পরামর্শ)',            '16263', 'সারা দেশ', true, 3),
  ('other',     'নারী ও শিশু নির্যাতন প্রতিরোধ',                    '109',   'সারা দেশ', true, 4),
  ('other',     'সরকারি তথ্য ও সেবা',                               '333',   'সারা দেশ', true, 5)
) as v(category, name, phone, address, is_24h, sort_order)
where not exists (select 1 from services);
