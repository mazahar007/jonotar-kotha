-- Phase 30 — সোশ্যাল মিডিয়া লাইভ পোস্ট
-- Curated screenshots/summaries of important & viral social posts
-- (Facebook groups like "ময়মনসিংহ হেল্পলাইন", train groups, pages ...).
-- Admins publish directly; logged-in members submit as 'pending'.
-- Run once in Supabase SQL editor (safe to re-run).

create table if not exists social_posts (
  id bigserial primary key,
  platform text not null default 'facebook',          -- facebook | youtube | tiktok | x | other
  source_name text not null,                          -- group / page name
  source_url text,                                    -- group / page link
  post_url text,                                      -- original post link
  author_name text,                                   -- optional, can be blank for privacy
  excerpt text not null default '',                   -- short summary / post text
  screenshot_url text,                                -- uploaded screenshot (storage URL or data URL)
  category text not null default 'other',             -- train | info_request | blood | traffic | safety | lost_found | weather | notice | other
  division_id bigint,
  district_id bigint,
  is_important boolean not null default false,
  is_viral boolean not null default false,
  status text not null default 'published',           -- published | pending
  submitted_by bigint,                                -- members.id when a member submitted it
  posted_at timestamptz not null default now(),       -- when it was posted on social media
  created_at timestamptz not null default now()
);

create index if not exists social_posts_feed_idx on social_posts (status, posted_at desc);
create index if not exists social_posts_district_idx on social_posts (district_id, posted_at desc);

alter table social_posts enable row level security;
-- The app reads/writes with the service-role key on the server; no public policies needed.
