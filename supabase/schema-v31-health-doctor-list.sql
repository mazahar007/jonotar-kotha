-- Phase 41 — স্বাস্থ্য সেবা: সারা দেশের ডাক্তারের তালিকা (যাচাই করা হয়নি).
-- সরকারি প্রতিষ্ঠান প্রধান (DGHS HRM) আর বড় বেসরকারি হাসপাতালের নিজেদের প্রকাশিত
-- ডাক্তার তালিকা (ইবনে সিনা, এভারকেয়ার, ল্যাবএইড) — ~৩ হাজার জন।
--
-- source = 'admin'        অ্যাডমিনের নিজে যোগ করা/যাচাই করা (আগের সব সারি, বদলায় না)
-- source = 'public_list'  প্রকাশিত তালিকা থেকে আনা — সাইটে "যাচাই করা হয়নি" দেখায়
--
-- আগের সারির কিছু বদলায় না (নতুন কলামগুলোর ডিফল্ট আছে)। আবার চালালেও সমস্যা নেই।
-- RLS stays on with no public policies; the app reads through its server.

alter table health_doctors add column if not exists source text not null default 'admin';
alter table health_doctors add column if not exists ext_key text;
alter table health_doctors add column if not exists designation text not null default '';
alter table health_doctors add column if not exists organization text not null default '';
alter table health_doctors add column if not exists workplace text not null default '';
alter table health_doctors add column if not exists branch_name text not null default '';
alter table health_doctors add column if not exists area text not null default '';
alter table health_doctors add column if not exists source_url text not null default '';
alter table health_doctors add column if not exists dghs_registry_id bigint;

-- re-importing never makes duplicates
create unique index if not exists uq_health_doctors_ext_key on health_doctors (ext_key);
-- the public list pages through imported doctors by place
create index if not exists idx_health_doctors_source_place on health_doctors (source, district_id, area);
