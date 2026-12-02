-- জনতার কথা — নমুনা তথ্যের ডুপ্লিকেট পরিষ্কার
--
-- কেন: SCHEMA-ALL.sql দ্বিতীয়বার চালালে শুরুর নমুনা তথ্য (ক্যাটাগরি, রিপোর্ট,
-- রক্তদাতা ...) দুবার জমা হয়ে যায়। এই ফাইলটা প্রতিটা নমুনার প্রথম কপি রেখে
-- পরের কপিগুলো মুছে দেয়। একবারই চালান; আবার চালালে কিছু বদলাবে না।
-- Supabase → SQL Editor → New query → পেস্ট → Run
--
-- সবটা একটা transaction-এ চলে: কোনো ধাপে সমস্যা হলে কিছুই বদলায় না।

begin;

-- ১) যে রিপোর্ট ক্যাটাগরির পরের কপির দিকে তাকিয়ে আছে, তাকে প্রথম কপিতে সরান
update reports r
   set category_id = k.keep_id
  from categories c
  join (select name, min(id) as keep_id from categories group by name) k on k.name = c.name
 where r.category_id = c.id
   and r.category_id <> k.keep_id;

-- ২) প্রতিটা টেবিলে প্রথম কপি (সবচেয়ে ছোট id) রেখে বাকিগুলো মুছুন
delete from categories           a using categories           b where a.id > b.id and a.name = b.name;
delete from reports              a using reports              b where a.id > b.id and a.title = b.title;
delete from volunteers           a using volunteers           b where a.id > b.id and a.name = b.name;
delete from blood_donors         a using blood_donors         b where a.id > b.id and a.name = b.name and a.blood_group = b.blood_group;
delete from guides               a using guides               b where a.id > b.id and a.name = b.name;
delete from shelters             a using shelters             b where a.id > b.id and a.name = b.name;
delete from map_incidents        a using map_incidents        b where a.id > b.id and a.label = b.label and a.kind = b.kind;
delete from area_ratings         a using area_ratings         b where a.id > b.id and a.area = b.area;
delete from evidence_items       a using evidence_items       b where a.id > b.id and a.title = b.title;
delete from family_members       a using family_members       b where a.id > b.id and a.name = b.name and a.relation = b.relation;
delete from municipality_updates a using municipality_updates b where a.id > b.id and a.note = b.note and a.report_id is not distinct from b.report_id;

commit;

-- ফলাফল দেখুন (প্রতিটার সংখ্যা এখন আগের অর্ধেক হওয়ার কথা):
select 'categories' as table_name, count(*) as rows from categories
union all select 'reports', count(*) from reports
union all select 'volunteers', count(*) from volunteers
union all select 'blood_donors', count(*) from blood_donors
union all select 'guides', count(*) from guides
union all select 'shelters', count(*) from shelters
union all select 'map_incidents', count(*) from map_incidents
union all select 'area_ratings', count(*) from area_ratings
union all select 'evidence_items', count(*) from evidence_items
union all select 'family_members', count(*) from family_members
union all select 'municipality_updates', count(*) from municipality_updates;
