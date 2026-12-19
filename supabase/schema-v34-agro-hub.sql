alter table listings drop constraint if exists listings_kind_check;
alter table listings add constraint listings_kind_check check (kind in ('job', 'agro', 'travel', 'coop', 'agrosvc'));

create table if not exists agro_experts (
  member_id bigint primary key,
  title text not null default 'কৃষি পরামর্শদাতা',
  created_at timestamptz not null default now()
);

create table if not exists agro_questions (
  id bigserial primary key,
  member_id bigint,
  topic text not null default 'অন্যান্য',
  crop text not null default '',
  title text not null,
  body text not null default '',
  image text,
  division_id integer,
  district_id integer,
  upazila_id integer,
  union_id integer,
  area_label text not null default '',
  status text not null default 'approved' check (status in ('approved', 'hidden')),
  answers integer not null default 0,
  expert_answered boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists agro_q_feed on agro_questions (status, id desc);
create index if not exists agro_q_district on agro_questions (status, district_id, id desc);
create index if not exists agro_q_upazila on agro_questions (status, upazila_id, id desc);
create index if not exists agro_q_topic on agro_questions (status, topic, id desc);
create index if not exists agro_q_member on agro_questions (member_id, created_at desc);

create table if not exists agro_answers (
  id bigserial primary key,
  question_id bigint not null references agro_questions(id) on delete cascade,
  member_id bigint,
  by_admin boolean not null default false,
  expert boolean not null default false,
  expert_title text,
  body text not null,
  helpful integer not null default 0,
  status text not null default 'approved' check (status in ('approved', 'hidden')),
  created_at timestamptz not null default now()
);
create index if not exists agro_a_question on agro_answers (question_id, status, expert desc, helpful desc, id);
create index if not exists agro_a_member on agro_answers (member_id, created_at desc);
create index if not exists agro_a_recent on agro_answers (id desc);

create table if not exists agro_answer_votes (
  answer_id bigint not null references agro_answers(id) on delete cascade,
  member_id bigint not null,
  created_at timestamptz not null default now(),
  primary key (answer_id, member_id)
);

create table if not exists agro_bookings (
  id bigserial primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  owner_id bigint,
  requester_id bigint not null,
  date_from date not null,
  date_to date not null,
  note text not null default '',
  status text not null default 'requested' check (status in ('requested', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_to >= date_from)
);
create index if not exists agro_b_listing on agro_bookings (listing_id, status, date_from);
create index if not exists agro_b_owner on agro_bookings (owner_id, id desc);
create index if not exists agro_b_requester on agro_bookings (requester_id, id desc);

create table if not exists agro_alerts (
  id bigserial primary key,
  kind text not null default 'পরামর্শ',
  severity text not null default 'info' check (severity in ('info', 'warning', 'danger')),
  title text not null,
  body text not null default '',
  division_id integer,
  district_id integer,
  upazila_id integer,
  area_label text not null default 'সারা দেশ',
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  pushed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists agro_alerts_active on agro_alerts (starts_at desc);

create table if not exists coop_members (
  listing_id bigint not null references listings(id) on delete cascade,
  member_id bigint not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  created_at timestamptz not null default now(),
  primary key (listing_id, member_id)
);
create index if not exists coop_members_member on coop_members (member_id, created_at desc);

create table if not exists agro_ratings (
  id bigserial primary key,
  listing_id bigint not null references listings(id) on delete cascade,
  seller_id bigint not null,
  rater_id bigint not null,
  stars smallint not null check (stars between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (listing_id, rater_id)
);
create index if not exists agro_ratings_seller on agro_ratings (seller_id, id desc);

create table if not exists agro_verified (
  member_id bigint primary key,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table agro_experts enable row level security;
alter table agro_questions enable row level security;
alter table agro_answers enable row level security;
alter table agro_answer_votes enable row level security;
alter table agro_bookings enable row level security;
alter table agro_alerts enable row level security;
alter table coop_members enable row level security;
alter table agro_ratings enable row level security;
alter table agro_verified enable row level security;
