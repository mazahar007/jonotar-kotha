-- v40 — কৃষি প্রশ্নোত্তর: বিভাগ/ইউনিয়ন ফিল্টারের ইনডেক্স + এডমিনের "ইউজার-ভিত্তিক প্রশ্ন" তালিকা
create index if not exists agro_q_division on agro_questions (status, division_id, id desc);
create index if not exists agro_q_union on agro_questions (status, union_id, id desc) where union_id is not null;

-- users who asked questions, newest member first (keyset on member_id); counts per user come from agro_q_member
create or replace function agro_question_users(p_before bigint, p_lim integer)
returns table(member_id bigint, n integer, last_at timestamptz) language sql stable as $$
  with u as (
    select distinct q.member_id from agro_questions q
    where q.member_id is not null and (p_before is null or q.member_id < p_before)
    order by q.member_id desc limit p_lim
  )
  select u.member_id,
         (select count(*)::int from agro_questions x where x.member_id = u.member_id),
         (select max(x.created_at) from agro_questions x where x.member_id = u.member_id)
  from u order by u.member_id desc
$$;
