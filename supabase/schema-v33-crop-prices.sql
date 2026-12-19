create table if not exists crops (
  id serial primary key,
  name text not null unique,
  unit text not null default 'মণ',
  category text not null default 'অন্যান্য',
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table if not exists crop_prices (
  id bigserial primary key,
  crop_id integer not null references crops(id) on delete cascade,
  price numeric(12, 2) not null check (price > 0 and price < 10000000),
  division_id integer,
  district_id integer,
  upazila_id integer,
  union_id integer,
  area_label text not null default '',
  member_id bigint,
  by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists crop_prices_all_idx on crop_prices (created_at desc);
create index if not exists crop_prices_div_idx on crop_prices (division_id, created_at desc);
create index if not exists crop_prices_dist_idx on crop_prices (district_id, created_at desc);
create index if not exists crop_prices_upa_idx on crop_prices (upazila_id, created_at desc);
create index if not exists crop_prices_uni_idx on crop_prices (union_id, created_at desc) where union_id is not null;
create index if not exists crop_prices_member_idx on crop_prices (member_id, crop_id, created_at desc);

alter table crops enable row level security;
alter table crop_prices enable row level security;

create or replace function crop_price_summary(p_level text, p_area integer)
returns table (
  crop_id integer,
  today numeric,
  yesterday numeric,
  min_price numeric,
  max_price numeric,
  n integer,
  last_at timestamptz,
  last_known numeric,
  last_known_at timestamptz
)
language plpgsql
stable
as $fn$
declare
  col text := case p_level when 'union' then 'union_id' when 'upazila' then 'upazila_id' when 'district' then 'district_id' when 'division' then 'division_id' else null end;
  cond text := case when col is null or p_area is null then '' else format('and cp.%I = %s', col, p_area::int) end;
begin
  return query execute format($q$
  with base as (
    select cp.crop_id, cp.price, cp.created_at
    from crop_prices cp
    where cp.created_at > now() - interval '7 days' %s
  ),
  tagged as (
    select crop_id, price, created_at,
      case when created_at > now() - interval '24 hours' then 0
           when created_at > now() - interval '48 hours' then 1
           else 2 end as bucket
    from base
  ),
  m0 as (
    select crop_id, bucket, percentile_cont(0.5) within group (order by price) as mid
    from tagged where bucket < 2 group by crop_id, bucket
  ),
  kept as (
    select t.crop_id, t.bucket, t.price
    from tagged t join m0 on m0.crop_id = t.crop_id and m0.bucket = t.bucket
    where t.price between m0.mid * 0.4 and m0.mid * 2.5
  ),
  robust as (
    select crop_id, bucket,
      round(percentile_cont(0.5) within group (order by price)::numeric) as mid,
      min(price)::numeric as lo, max(price)::numeric as hi, count(*)::int as cnt
    from kept group by crop_id, bucket
  ),
  latest as (
    select distinct on (crop_id) crop_id, created_at as at
    from tagged order by crop_id, created_at desc
  ),
  lastday as (
    select t.crop_id, round(percentile_cont(0.5) within group (order by t.price)::numeric) as mid, max(l.at) as at
    from tagged t join latest l on l.crop_id = t.crop_id
    where t.created_at > l.at - interval '24 hours'
    group by t.crop_id
  )
  select l.crop_id,
    r0.mid, r1.mid, r0.lo, r0.hi, coalesce(r0.cnt, 0), l.at,
    case when r0.mid is null then ld.mid end,
    case when r0.mid is null then ld.at end
  from latest l
  left join robust r0 on r0.crop_id = l.crop_id and r0.bucket = 0
  left join robust r1 on r1.crop_id = l.crop_id and r1.bucket = 1
  left join lastday ld on ld.crop_id = l.crop_id
  $q$, cond);
end;
$fn$;

insert into crops (name, unit, category, sort_order) values
  ('ধান (আমন)', 'মণ', 'দানাশস্য', 1),
  ('ধান (বোরো)', 'মণ', 'দানাশস্য', 2),
  ('ধান (আউশ)', 'মণ', 'দানাশস্য', 3),
  ('গম', 'মণ', 'দানাশস্য', 4),
  ('ভুট্টা', 'মণ', 'দানাশস্য', 5),
  ('পাট', 'মণ', 'অর্থকরী', 6),
  ('সরিষা', 'মণ', 'তেলবীজ', 7),
  ('আলু', 'মণ', 'সবজি', 8),
  ('পেঁয়াজ', 'মণ', 'মসলা', 9),
  ('রসুন', 'মণ', 'মসলা', 10),
  ('কাঁচা মরিচ', 'কেজি', 'সবজি', 11),
  ('বেগুন', 'কেজি', 'সবজি', 12),
  ('ফুলকপি', 'পিস', 'সবজি', 13),
  ('বাঁধাকপি', 'পিস', 'সবজি', 14),
  ('টমেটো', 'কেজি', 'সবজি', 15),
  ('লাউ', 'পিস', 'সবজি', 16),
  ('মসুর ডাল', 'মণ', 'ডাল', 17),
  ('আদা', 'কেজি', 'মসলা', 18)
on conflict (name) do nothing;
