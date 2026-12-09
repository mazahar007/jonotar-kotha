-- Phase 32 — অ্যাডমিন লগইন (ইউজারনেম + পাসওয়ার্ড)
-- Each admin has their own username and password (stored only as a scrypt
-- hash, never the password itself). The ADMIN_PASSCODE env var still works
-- as the main owner login (username "admin"), so nobody is ever locked out.
-- Run once in the Supabase SQL editor (safe to re-run).

create table if not exists admin_users (
  id bigserial primary key,
  username text not null,                         -- login name, stored lowercase
  name text not null default '',                  -- display name
  password_hash text not null,                    -- scrypt$<salt>$<hash>
  role text not null default 'admin',             -- owner (can manage admins) | admin
  active boolean not null default true,
  last_login_at timestamptz,
  pw_changed_at timestamptz not null default now(), -- sessions issued before this are logged out
  created_at timestamptz not null default now()
);

create unique index if not exists admin_users_username_key on admin_users (lower(username));

alter table admin_users enable row level security;
-- The app reads/writes with the service-role key on the server; no public policies needed.
