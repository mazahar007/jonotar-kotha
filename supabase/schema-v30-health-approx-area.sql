-- schema v30: approximate locality for DGHS registry facilities.
-- Filled offline from OpenStreetMap place names (nearest neighbourhood /
-- suburb / village to the registry's latitude and longitude). Shown on the
-- site as "আনুমানিক এলাকা" with OpenStreetMap attribution. Nullable, and
-- nothing in the app writes it from user input.
alter table public.health_facilities add column if not exists approx_area text;
