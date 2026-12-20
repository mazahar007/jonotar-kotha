-- v41 — ম্যাপের পিন এডমিন/সদস্য যোগ করতে পারবে: map_incidents-এ বিবরণ, এলাকা, অবস্থা, মেয়াদ, উৎস
alter table map_incidents
  add column if not exists description text not null default '',
  add column if not exists division_id integer,
  add column if not exists district_id integer,
  add column if not exists upazila_id integer,
  add column if not exists union_id integer,
  add column if not exists area_label text not null default '',
  add column if not exists status text not null default 'approved',
  add column if not exists expires_at timestamptz,
  add column if not exists source text not null default 'admin',
  add column if not exists member_id bigint,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
update map_incidents set source = 'seed' where id <= 5 and source = 'admin';
alter table map_incidents drop constraint if exists map_incidents_status_check;
alter table map_incidents add constraint map_incidents_status_check check (status in ('approved', 'pending', 'hidden'));
create index if not exists map_incidents_feed on map_incidents (status, kind, id desc);
create index if not exists map_incidents_district on map_incidents (status, district_id);
create index if not exists map_incidents_member on map_incidents (member_id, id desc) where member_id is not null;
