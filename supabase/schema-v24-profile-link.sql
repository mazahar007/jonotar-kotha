-- Phase 35 — custom profile link + inactivity bookkeeping.
-- Safe to run more than once.

-- /m/<username>: optional, unique (case-insensitive). Without it the link is
-- /m/<code> where code = 100000 + id (a serial in registration order).
alter table members add column if not exists username text;
create unique index if not exists members_username_lower_key on members (lower(username));

-- Up to when inactivity has already been charged (3 points per 48 hours),
-- so the daily sweep and a later visit never charge the same hours twice.
alter table members add column if not exists inactivity_charged_at timestamptz;
