-- schema v31: union level for health facilities.
-- union_bn is the union's Bangla name, taken from the unions table where the
-- DGHS registry's English union name matches one in the same upazila
-- (spelling-tolerant), otherwise the registry's own spelling. union_id points
-- to the matched unions row. Both are empty for rows without a union.
alter table public.health_facilities add column if not exists union_bn text not null default '';
alter table public.health_facilities add column if not exists union_id bigint references public.unions(id) on delete set null;
create index if not exists idx_health_facilities_union on public.health_facilities (district_id, area, union_bn);

create or replace view public.health_facility_unions with (security_invoker = true) as
  select district_id, area, union_bn, count(*)::int as n
  from public.health_facilities
  where union_bn <> ''
  group by district_id, area, union_bn;
revoke all on public.health_facility_unions from anon, authenticated;
