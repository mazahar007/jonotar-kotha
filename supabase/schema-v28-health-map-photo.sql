-- Phase 38 — স্বাস্থ্য সেবা: an optional Google Maps link per facility (exact
-- spot) and an optional photo per doctor. Safe to run more than once.
alter table health_facilities add column if not exists map_url text not null default '';
alter table health_doctors add column if not exists photo_url text not null default '';
