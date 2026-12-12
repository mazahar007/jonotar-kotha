-- Phase 37 — আজকের বাজারদর: commodity list, local markets, and price
-- reports from members (and the admin). Today's price = median of the last
-- 24 hours' reports, so one wrong entry cannot move it. Safe to re-run.

create table if not exists market_items (
  id bigint generated always as identity primary key,
  name text not null unique,
  unit text not null default 'কেজি',
  category text not null default 'অন্যান্য',
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists markets (
  id bigint generated always as identity primary key,
  name text not null,
  district_id bigint references districts(id) on delete set null,
  sort_order integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists market_prices (
  id bigint generated always as identity primary key,
  item_id bigint not null references market_items(id) on delete cascade,
  market_id bigint not null references markets(id) on delete cascade,
  price numeric(10,2) not null check (price > 0),
  member_id bigint references members(id) on delete set null,
  by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_market_prices_recent on market_prices (created_at desc);
create index if not exists idx_market_prices_item on market_prices (item_id, market_id, created_at desc);

alter table market_items enable row level security;
alter table markets enable row level security;
alter table market_prices enable row level security;

-- A starting list of everyday items (no prices — those come from people).
insert into market_items (name, unit, category, sort_order) values
  ('মোটা চাল', 'কেজি', 'চাল-ডাল-আটা', 1),
  ('মাঝারি চাল', 'কেজি', 'চাল-ডাল-আটা', 2),
  ('সরু চাল (মিনিকেট)', 'কেজি', 'চাল-ডাল-আটা', 3),
  ('আটা (খোলা)', 'কেজি', 'চাল-ডাল-আটা', 4),
  ('মসুর ডাল (মোটা)', 'কেজি', 'চাল-ডাল-আটা', 5),
  ('মসুর ডাল (চিকন)', 'কেজি', 'চাল-ডাল-আটা', 6),
  ('সয়াবিন তেল (বোতল)', 'লিটার', 'তেল-চিনি-লবণ', 10),
  ('সয়াবিন তেল (খোলা)', 'লিটার', 'তেল-চিনি-লবণ', 11),
  ('চিনি', 'কেজি', 'তেল-চিনি-লবণ', 12),
  ('লবণ', 'কেজি', 'তেল-চিনি-লবণ', 13),
  ('পেঁয়াজ (দেশি)', 'কেজি', 'সবজি', 20),
  ('রসুন (দেশি)', 'কেজি', 'সবজি', 21),
  ('আলু', 'কেজি', 'সবজি', 22),
  ('কাঁচা মরিচ', 'কেজি', 'সবজি', 23),
  ('আদা', 'কেজি', 'সবজি', 24),
  ('টমেটো', 'কেজি', 'সবজি', 25),
  ('ডিম (ফার্ম)', 'হালি', 'ডিম-দুধ', 30),
  ('দুধ (গরু)', 'লিটার', 'ডিম-দুধ', 31),
  ('ব্রয়লার মুরগি', 'কেজি', 'মাছ-মাংস', 40),
  ('সোনালি মুরগি', 'কেজি', 'মাছ-মাংস', 41),
  ('গরুর মাংস', 'কেজি', 'মাছ-মাংস', 42),
  ('রুই মাছ', 'কেজি', 'মাছ-মাংস', 43),
  ('পাঙাস মাছ', 'কেজি', 'মাছ-মাংস', 44),
  ('তেলাপিয়া মাছ', 'কেজি', 'মাছ-মাংস', 45)
on conflict (name) do nothing;
