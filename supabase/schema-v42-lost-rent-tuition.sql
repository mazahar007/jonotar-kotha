-- v42: হারানো-প্রাপ্তি (lost), বাসা ভাড়া (rent) আর টিউশন (tuition)
-- No new table: the three sections use `listings`, like jobs and agro. This only lets the table
-- accept their names, and adds one index for "still open" posts. Nothing existing is changed or removed.
-- Safe to run more than once. Run after schema-v39.
begin;
alter table listings drop constraint if exists listings_kind_check;
alter table listings add constraint listings_kind_check
  check (kind in ('job', 'agro', 'travel', 'coop', 'agrosvc', 'tour', 'lost', 'rent', 'tuition'));

-- a post that is over carries extra.done (the day it was found / rented / settled)
create index if not exists listings_open_idx on listings (kind, status, id desc)
  where (extra ->> 'done') is null and kind in ('lost', 'rent', 'tuition');
commit;
