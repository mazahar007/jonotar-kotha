create table if not exists job_profiles (
  member_id bigint primary key,
  headline text not null default '',
  education text not null default '',
  skills text not null default '',
  experience text not null default '',
  expected_salary text not null default '',
  about text not null default '',
  division_id integer,
  district_id integer,
  upazila_id integer,
  area_label text not null default '',
  visible boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists job_applications (
  id bigserial primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  applicant_id bigint not null,
  employer_id bigint,
  note text not null default '',
  status text not null default 'sent' check (status in ('sent', 'shortlisted', 'rejected', 'hired', 'withdrawn')),
  employer_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, applicant_id)
);
create index if not exists job_app_listing on job_applications (listing_id, id desc);
create index if not exists job_app_applicant on job_applications (applicant_id, id desc);
create index if not exists job_app_employer on job_applications (employer_id, id desc);

create table if not exists job_alerts (
  id bigserial primary key,
  member_id bigint not null,
  category text,
  division_id integer,
  district_id integer,
  upazila_id integer,
  area_label text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists job_alerts_member on job_alerts (member_id);
create index if not exists job_alerts_district on job_alerts (district_id, category);

create table if not exists job_saves (
  member_id bigint not null,
  listing_id bigint not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (member_id, listing_id)
);
create index if not exists job_saves_member on job_saves (member_id, created_at desc);

create table if not exists listing_reports (
  id bigserial primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  reporter_id bigint not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index if not exists listing_reports_listing on listing_reports (listing_id);
create index if not exists listing_reports_recent on listing_reports (id desc);

alter table job_profiles enable row level security;
alter table job_applications enable row level security;
alter table job_alerts enable row level security;
alter table job_saves enable row level security;
alter table listing_reports enable row level security;
