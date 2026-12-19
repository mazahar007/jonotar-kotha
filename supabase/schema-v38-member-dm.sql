-- v38 — member ↔ member chat (one thread per pair of members)
create table if not exists dm_threads (
  id bigserial primary key,
  a_id bigint not null references members(id) on delete cascade,
  b_id bigint not null references members(id) on delete cascade,
  listing_id bigint,
  listing_title text not null default '',
  last_body text not null default '',
  last_sender bigint,
  last_at timestamptz not null default now(),
  unread_a int not null default 0,
  unread_b int not null default 0,
  created_at timestamptz not null default now(),
  constraint dm_pair_order check (a_id < b_id),
  constraint dm_pair_unique unique (a_id, b_id)
);
create index if not exists dm_threads_a_idx on dm_threads (a_id, last_at desc, id desc);
create index if not exists dm_threads_b_idx on dm_threads (b_id, last_at desc, id desc);

create table if not exists dm_messages (
  id bigserial primary key,
  thread_id bigint not null references dm_threads(id) on delete cascade,
  sender_id bigint not null,
  body text not null check (char_length(body) between 1 and 2000),
  listing_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists dm_messages_thread_idx on dm_messages (thread_id, id desc);

alter table dm_threads enable row level security;
alter table dm_messages enable row level security;

-- Insert the message and bump the thread in one statement round-trip.
create or replace function dm_send(p_thread bigint, p_sender bigint, p_body text, p_listing bigint default null)
returns dm_messages language plpgsql security definer set search_path = public as $$
declare m dm_messages; t dm_threads;
begin
  select * into t from dm_threads where id = p_thread for update;
  if not found or (t.a_id <> p_sender and t.b_id <> p_sender) then
    raise exception 'not a member of this thread' using errcode = 'P0002';
  end if;
  insert into dm_messages(thread_id, sender_id, body, listing_id) values (p_thread, p_sender, p_body, p_listing) returning * into m;
  update dm_threads set
    last_body = left(p_body, 140), last_sender = p_sender, last_at = m.created_at,
    unread_a = case when p_sender = a_id then unread_a else unread_a + 1 end,
    unread_b = case when p_sender = b_id then unread_b else unread_b + 1 end
  where id = p_thread;
  return m;
end $$;
revoke all on function dm_send(bigint, bigint, text, bigint) from public, anon, authenticated;
-- the site's server calls it with the service-role key, so that role must be able to run it
grant execute on function dm_send(bigint, bigint, text, bigint) to service_role;

-- v38b — star breakdown for one seller (uses agro_ratings_seller index)
create or replace function agro_rating_dist(p_seller bigint)
returns table(stars smallint, n integer) language sql stable as $$
  select r.stars, count(*)::int from agro_ratings r where r.seller_id = p_seller group by r.stars
$$;
