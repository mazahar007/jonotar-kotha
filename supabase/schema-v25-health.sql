-- Phase 36 — স্বাস্থ্য সেবা: hospitals / clinics / diagnostic centres /
-- pharmacies / ambulances, doctors' chambers, test prices, and "তথ্য ভুল?"
-- reports from visitors. Safe to run more than once.
-- All reads and writes go through the app's server (service role), so RLS
-- is on with no public policies.

create table if not exists health_facilities (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('hospital','clinic','diagnostic','pharmacy','ambulance')),
  name text not null,
  address text not null default '',
  phone text not null default '',
  district_id bigint references districts(id) on delete set null,
  is_24h boolean not null default false,
  open_night boolean not null default false,
  govt boolean not null default false,
  departments text not null default '',
  notes text not null default '',
  verified_at timestamptz,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists health_doctors (
  id bigint generated always as identity primary key,
  name text not null,
  specialty text not null default '',
  degrees text not null default '',
  facility_id bigint references health_facilities(id) on delete set null,
  chamber text not null default '',
  days text not null default '',
  time_text text not null default '',
  fee_min integer,
  fee_max integer,
  serial_phone text not null default '',
  district_id bigint references districts(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists health_tests (
  id bigint generated always as identity primary key,
  facility_id bigint not null references health_facilities(id) on delete cascade,
  test_name text not null,
  price_min integer,
  price_max integer,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists health_feedback (
  id bigint generated always as identity primary key,
  target_type text not null check (target_type in ('facility','doctor','test')),
  target_id bigint not null,
  message text not null,
  contact text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_health_facilities_kind on health_facilities (kind, district_id);
create index if not exists idx_health_doctors_specialty on health_doctors (specialty);
create index if not exists idx_health_tests_name on health_tests (test_name);
create index if not exists idx_health_feedback_open on health_feedback (resolved, created_at desc);

alter table health_facilities enable row level security;
alter table health_doctors enable row level security;
alter table health_tests enable row level security;
alter table health_feedback enable row level security;
