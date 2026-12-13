-- Phase 37 — স্বাস্থ্য সেবা: এরিয়া (the part of the district a hospital is in,
-- e.g. ধানমন্ডি, শাহবাগ, চরপাড়া) so visitors can filter বিভাগ → জেলা → এরিয়া.
-- Safe to run more than once.
alter table health_facilities add column if not exists area text not null default '';
