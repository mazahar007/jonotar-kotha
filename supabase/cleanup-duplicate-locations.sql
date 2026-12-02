-- জনতার কথা — লোকেশন (বিভাগ/জেলা/উপজেলা/থানা/ইউনিয়ন) ডুপ্লিকেট পরিষ্কার
--
-- কেন: SCHEMA-ALL.sql দ্বিতীয়বার চালালে লোকেশনের তালিকাও দুবার জমা হয়
-- (যেমন বিভাগ ৮টার বদলে ১৫টা)। এই ফাইলটা প্রতিটা স্তরে প্রথম কপি রাখে, আর
-- যেখানে যেখানে ওই লোকেশনের আইডি ধরা আছে (সদস্য, রিপোর্ট, ঘোষণা, রোড, সোশ্যাল
-- পোস্ট, জরিপ ...) সেগুলো আগে প্রথম কপিতে সরিয়ে তারপর বাড়তি কপি মুছে ফেলে।
-- তাই কোনো তথ্য হারায় না। একবারই চালান; আবার চালালে কিছু বদলাবে না।
--
-- Supabase → SQL Editor → New query → পেস্ট → Run
-- সবটা একটা transaction-এ: কোনো ধাপে সমস্যা হলে কিছুই বদলায় না।

begin;

do $$
declare
  lvl record;
  col record;
begin
  -- উপর থেকে নিচে: আগে বিভাগ, তারপর জেলা (বিভাগ মিলে যাওয়ার পর), তারপর উপজেলা ...
  for lvl in
    select * from (values
      (1, 'divisions', 'division', 'name_bn'),
      (2, 'districts', 'district', 'division_id, name_bn'),
      (3, 'upazilas',  'upazila',  'district_id, name_bn'),
      (4, 'thanas',    'thana',    'upazila_id, name_bn'),
      (5, 'unions',    'union',    'upazila_id, name_bn')
    ) as t(ord, tbl, singular, natural_key)
    order by ord
  loop
    -- প্রতিটা সারির জন্য "রাখার আইডি" = একই নামের মধ্যে সবচেয়ে ছোট আইডি
    if to_regclass('pg_temp._loc_map') is not null then
      drop table _loc_map;
    end if;
    execute format(
      'create temp table _loc_map as select id as old_id, min(id) over (partition by %s) as keep_id from %I',
      lvl.natural_key, lvl.tbl
    );

    -- যেসব কলামে এই লোকেশনের আইডি রাখা আছে (…_division_id, …_district_id ইত্যাদি)
    for col in
      select c.table_name, c.column_name
        from information_schema.columns c
        join information_schema.tables t
          on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
       where c.table_schema = 'public'
         and c.table_name <> lvl.tbl
         and c.column_name ~ ('(^|_)' || lvl.singular || '_id$')
         and c.data_type in ('bigint', 'integer', 'smallint')
    loop
      execute format(
        'update public.%I t set %I = m.keep_id from _loc_map m where t.%I = m.old_id and m.old_id <> m.keep_id',
        col.table_name, col.column_name, col.column_name
      );
    end loop;

    -- এখন আর কেউ বাড়তি কপির দিকে তাকিয়ে নেই; মুছে ফেলা নিরাপদ
    execute format(
      'delete from %I where id in (select old_id from _loc_map where old_id <> keep_id)',
      lvl.tbl
    );
  end loop;
end $$;

commit;

-- ফলাফল (বিভাগ ৮টা হওয়ার কথা):
select 'divisions' as table_name, count(*) as rows from divisions
union all select 'districts', count(*) from districts
union all select 'upazilas', count(*) from upazilas
union all select 'thanas', count(*) from thanas
union all select 'unions', count(*) from unions;
