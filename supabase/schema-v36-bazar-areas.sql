alter table markets add column if not exists division_id integer;
alter table markets add column if not exists upazila_id integer;
alter table markets add column if not exists union_id integer;
alter table markets add column if not exists area_label text not null default '';

update markets m set division_id = d.division_id from districts d where m.district_id = d.id and m.division_id is null;
update markets m set area_label = coalesce((select name_bn from districts d where d.id = m.district_id), '') where m.area_label = '';

create index if not exists markets_division_idx on markets (division_id, sort_order, id);
create index if not exists markets_district_idx on markets (district_id, sort_order, id);
create index if not exists markets_upazila_idx on markets (upazila_id, sort_order, id);
create index if not exists markets_union_idx on markets (union_id, sort_order, id) where union_id is not null;
create index if not exists market_prices_market_recent on market_prices (market_id, created_at desc);

-- bazar_summary(level, area, market): per-item "today" price (robust median of the last 24 h), yesterday's,
-- spread and count — for one market, or every market in a union / upazila / district / division, or the whole country.
-- (function body: see the migration applied on the live database)
