-- Phase 39 — স্বাস্থ্য সেবা: সারা দেশের সরকারি তালিকা (DGHS Facility Registry).
-- ~৩৮ হাজার হাসপাতাল/ক্লিনিক/ডায়াগনস্টিক যোগ করার জন্য কয়েকটি কলাম।
--
-- source = 'admin'          অ্যাডমিনের নিজে যোগ করা/যাচাই করা তথ্য (আগের সব সারি)
-- source = 'dghs_registry'  DGHS রেজিস্ট্রি থেকে আনা — সাইটে "যাচাই করা হয়নি" লেবেল দেখায়
--
-- আগের সারির কিছু বদলায় না (নতুন কলামগুলোর ডিফল্ট আছে)। আবার চালালেও সমস্যা নেই।
-- All reads go through the app's server (service role); RLS stays on with no
-- public policies, so nothing here becomes readable or writable by visitors directly.

alter table health_facilities add column if not exists source text not null default 'admin';
alter table health_facilities add column if not exists dghs_registry_id bigint;
alter table health_facilities add column if not exists dghs_code text not null default '';
alter table health_facilities add column if not exists registry_type text not null default '';
alter table health_facilities add column if not exists name_en text not null default '';
alter table health_facilities add column if not exists upazila text not null default '';
alter table health_facilities add column if not exists union_name text not null default '';
alter table health_facilities add column if not exists email text not null default '';
alter table health_facilities add column if not exists lat double precision;
alter table health_facilities add column if not exists lng double precision;

-- re-importing the registry never makes duplicates
create unique index if not exists uq_health_facilities_dghs_registry_id on health_facilities (dghs_registry_id);
-- the public list pages through registry rows by place and type
create index if not exists idx_health_facilities_source_place on health_facilities (source, district_id, area);

-- এরিয়া (উপজেলা/থানা) list per district for the filter, without loading every row.
create or replace view health_facility_areas with (security_invoker = true) as
  select district_id, area, count(*)::int as n
  from health_facilities
  where area <> ''
  group by district_id, area;
revoke all on health_facility_areas from anon, authenticated;
