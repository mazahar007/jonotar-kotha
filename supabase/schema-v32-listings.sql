create extension if not exists pg_trgm;

create table if not exists listings (
  id bigserial primary key,
  kind text not null check (kind in ('job', 'agro', 'travel')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  category text not null default '',
  title text not null,
  body text not null default '',
  image text,
  link text,
  division_id integer,
  district_id integer,
  upazila_id integer,
  union_id integer,
  area_label text not null default '',
  extra jsonb not null default '{}'::jsonb,
  member_id bigint,
  by_admin boolean not null default false,
  featured boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists listings_feed_id on listings (kind, status, id desc);
create index if not exists listings_division_id on listings (kind, status, division_id, id desc);
create index if not exists listings_district_id on listings (kind, status, district_id, id desc);
create index if not exists listings_upazila_id on listings (kind, status, upazila_id, id desc);
create index if not exists listings_union_id on listings (kind, status, union_id, id desc) where union_id is not null;
create index if not exists listings_category_id on listings (kind, status, category, id desc);
create index if not exists listings_district_cat_id on listings (kind, status, district_id, category, id desc);
create index if not exists listings_title_trgm on listings using gin (title gin_trgm_ops);
create index if not exists listings_member_idx on listings (member_id, created_at desc);
create index if not exists listings_pending_idx on listings (kind, created_at desc) where status = 'pending';

alter table listings enable row level security;
