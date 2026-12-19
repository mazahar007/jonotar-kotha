-- v39 — ট্যুর সেবা (ট্রাভেল এজেন্ট ইত্যাদির তালিকা) + সদস্যদের রেটিং
alter table listings drop constraint if exists listings_kind_check;
alter table listings add constraint listings_kind_check check (kind in ('job', 'agro', 'travel', 'coop', 'agrosvc', 'tour'));

create table if not exists tour_ratings (
  id bigserial primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  rater_id bigint not null references members(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (listing_id, rater_id)
);
create index if not exists tour_ratings_listing on tour_ratings (listing_id, id desc);
alter table tour_ratings enable row level security;

-- one call per page of cards
create or replace function tour_rating_stats(ids bigint[])
returns table(listing_id bigint, avg_stars numeric, n integer) language sql stable as $$
  select r.listing_id, round(avg(r.stars)::numeric, 1), count(*)::int
  from tour_ratings r where r.listing_id = any(ids) group by r.listing_id
$$;
create or replace function tour_rating_dist(p_listing bigint)
returns table(stars smallint, n integer) language sql stable as $$
  select r.stars, count(*)::int from tour_ratings r where r.listing_id = p_listing group by r.stars
$$;
