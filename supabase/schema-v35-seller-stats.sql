create or replace function agro_seller_stats(ids bigint[])
returns table (seller_id bigint, avg_stars numeric, n integer, verified boolean)
language sql
stable
as $$
  select s.id, r.avg_stars, coalesce(r.n, 0), exists (select 1 from agro_verified v where v.member_id = s.id)
  from unnest(ids) as s(id)
  left join lateral (
    select round(avg(stars)::numeric, 1) as avg_stars, count(*)::int as n from agro_ratings where seller_id = s.id
  ) r on true;
$$;

create index if not exists listings_seller_idx on listings (member_id) where kind in ('agro', 'coop') and status = 'approved' and member_id is not null;

create or replace function agro_sellers(after_id bigint, lim integer)
returns table (member_id bigint, ads integer, avg_stars numeric, n integer, verified boolean)
language sql
stable
as $$
  with s as (
    select l.member_id as mid, count(*)::int as ads
    from listings l
    where l.kind in ('agro', 'coop') and l.status = 'approved' and l.member_id is not null and l.member_id > coalesce(after_id, 0)
    group by l.member_id
    order by l.member_id
    limit greatest(1, least(coalesce(lim, 30), 100))
  )
  select s.mid, s.ads, r.avg_stars, coalesce(r.n, 0), exists (select 1 from agro_verified v where v.member_id = s.mid)
  from s
  left join lateral (
    select round(avg(stars)::numeric, 1) as avg_stars, count(*)::int as n from agro_ratings where seller_id = s.mid
  ) r on true
  order by s.mid;
$$;
