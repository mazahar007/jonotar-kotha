-- জনতার কথা — Phase 31: পুরো বাংলাদেশের লোকেশন (Part 1/2)
-- জেলা (৬৪) + উপজেলা (৪৯৫) + থানা (৪৯৫)
--
-- SOURCE: nuhil/bangladesh-geocode (MIT) — BBS geocode + bangladesh.gov.bd,
--   বিভাগ ৮ / জেলা ৬৪ / উপজেলা ৪৯৫ / ইউনিয়ন ৪,৫৪০। থানা ডেটাসেটে নেই, তাই
--   প্রতিটি উপজেলার মডেল থানা উপজেলার নামেই দেওয়া হয়েছে (মেট্রোপলিটন থানা
--   আলাদা করে পরে যোগ করতে হবে)। ময়মনসিংহ সদরের থানা আগেই আছে
--   (কোতোয়ালী মডেল থানা), তাই ওটা আবার যোগ করা হয়নি।
-- AKUA: আকুয়া ইউনিয়ন সিটি কর্পোরেশনে বিলীন হয়ে গেছে, তাই Part 2-এ ওটা নেই।
--
-- DURABILITY / টিকে থাকা: এই ডেটা Supabase ডেটাবেসে থাকে — Vercel/হোস্টিং
--   বদলালেও, ডোমেইন বদলালেও ডেটা মুছবে না। নতুন হোস্টিংয়ে শুধু Supabase-এর
--   URL + KEY (env var) বসাতে হবে। ডেটাবেস বদলাতে হলে এই ফাইলটা নতুন
--   Supabase প্রজেক্টের SQL Editor-এ আবার চালালেই পুরো ডেটা ফিরে আসবে।
--   এই ফাইলটা GitHub রেপোতে supabase/schema-v20-locations-full-bd-part1.sql
--   হিসেবে রাখা আছে — সেটাই ব্যাকআপ।
-- RUN: Supabase Dashboard → SQL Editor → পুরো ফাইল paste → Run.
--   Idempotent: আবার চালালে যা আছে তা আর ঢুকবে না (WHERE NOT EXISTS)।
--
-- ভুল এন্ট্রি পরিষ্কার: 'উত্তরা' জেলা নয় (ঢাকার এলাকা) — নিচে মুছে দেওয়া হচ্ছে।
delete from districts where slug = 'uttara';

-- জেলা: চট্টগ্রাম বিভাগ (11টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('কুমিল্লা', 'Cumilla', 'cumilla', 1),
  ('ফেনী', 'Feni', 'feni', 2),
  ('ব্রাহ্মণবাড়িয়া', 'Brahmanbaria', 'brahmanbaria', 3),
  ('রাঙ্গামাটি', 'Rangamati', 'rangamati', 4),
  ('নোয়াখালী', 'Noakhali', 'noakhali', 5),
  ('চাঁদপুর', 'Chandpur', 'chandpur', 6),
  ('লক্ষ্মীপুর', 'Lakshmipur', 'lakshmipur', 7),
  ('চট্টগ্রাম', 'Chattogram', 'chattogram', 8),
  ('কক্সবাজার', 'Cox''s Bazar', 'coxs-bazar', 9),
  ('খাগড়াছড়ি', 'Khagrachhari', 'khagrachhari', 10),
  ('বান্দরবান', 'Bandarban', 'bandarban', 11)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'chattogram'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: রাজশাহী বিভাগ (8টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('সিরাজগঞ্জ', 'Sirajganj', 'sirajganj', 1),
  ('পাবনা', 'Pabna', 'pabna', 2),
  ('বগুড়া', 'Bogura', 'bogura', 3),
  ('রাজশাহী', 'Rajshahi', 'rajshahi', 4),
  ('নাটোর', 'Natore', 'natore', 5),
  ('জয়পুরহাট', 'Joypurhat', 'joypurhat', 6),
  ('চাঁপাইনবাবগঞ্জ', 'Chapainababganj', 'chapainababganj', 7),
  ('নওগাঁ', 'Naogaon', 'naogaon', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'rajshahi'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: খুলনা বিভাগ (10টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('যশোর', 'Jashore', 'jashore', 1),
  ('সাতক্ষীরা', 'Satkhira', 'satkhira', 2),
  ('মেহেরপুর', 'Meherpur', 'meherpur', 3),
  ('নড়াইল', 'Narail', 'narail', 4),
  ('চুয়াডাঙ্গা', 'Chuadanga', 'chuadanga', 5),
  ('কুষ্টিয়া', 'Kushtia', 'kushtia', 6),
  ('মাগুরা', 'Magura', 'magura', 7),
  ('খুলনা', 'Khulna', 'khulna', 8),
  ('বাগেরহাট', 'Bagerhat', 'bagerhat', 9),
  ('ঝিনাইদহ', 'Jhenaidah', 'jhenaidah', 10)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'khulna'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: বরিশাল বিভাগ (6টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('ঝালকাঠি', 'Jhalokati', 'jhalokati', 1),
  ('পটুয়াখালী', 'Patuakhali', 'patuakhali', 2),
  ('পিরোজপুর', 'Pirojpur', 'pirojpur', 3),
  ('বরিশাল', 'Barishal', 'barishal', 4),
  ('ভোলা', 'Bhola', 'bhola', 5),
  ('বরগুনা', 'Barguna', 'barguna', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'barishal'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: সিলেট বিভাগ (4টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('সিলেট', 'Sylhet', 'sylhet', 1),
  ('মৌলভীবাজার', 'Moulvibazar', 'moulvibazar', 2),
  ('হবিগঞ্জ', 'Habiganj', 'habiganj', 3),
  ('সুনামগঞ্জ', 'Sunamganj', 'sunamganj', 4)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'sylhet'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: ঢাকা বিভাগ (13টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('নরসিংদী', 'Narsingdi', 'narsingdi', 1),
  ('গাজীপুর', 'Gazipur', 'gazipur', 2),
  ('শরীয়তপুর', 'Shariatpur', 'shariatpur', 3),
  ('নারায়ণগঞ্জ', 'Narayanganj', 'narayanganj', 4),
  ('টাঙ্গাইল', 'Tangail', 'tangail', 5),
  ('কিশোরগঞ্জ', 'Kishoreganj', 'kishoreganj', 6),
  ('মানিকগঞ্জ', 'Manikganj', 'manikganj', 7),
  ('ঢাকা', 'Dhaka', 'dhaka', 8),
  ('মুন্সিগঞ্জ', 'Munshiganj', 'munshiganj', 9),
  ('রাজবাড়ী', 'Rajbari', 'rajbari', 10),
  ('মাদারীপুর', 'Madaripur', 'madaripur', 11),
  ('গোপালগঞ্জ', 'Gopalganj', 'gopalganj', 12),
  ('ফরিদপুর', 'Faridpur', 'faridpur', 13)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'dhaka'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: রংপুর বিভাগ (8টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('পঞ্চগড়', 'Panchagarh', 'panchagarh', 1),
  ('দিনাজপুর', 'Dinajpur', 'dinajpur', 2),
  ('লালমনিরহাট', 'Lalmonirhat', 'lalmonirhat', 3),
  ('নীলফামারী', 'Nilphamari', 'nilphamari', 4),
  ('গাইবান্ধা', 'Gaibandha', 'gaibandha', 5),
  ('ঠাকুরগাঁও', 'Thakurgaon', 'thakurgaon', 6),
  ('রংপুর', 'Rangpur', 'rangpur', 7),
  ('কুড়িগ্রাম', 'Kurigram', 'kurigram', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'rangpur'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- জেলা: ময়মনসিংহ বিভাগ (4টি)
insert into districts (division_id, name_bn, name_en, slug, sort_order)
select d.id, v.name_bn, v.name_en, v.slug, v.sort_order
from divisions d
join (values
  ('শেরপুর', 'Sherpur', 'sherpur', 1),
  ('ময়মনসিংহ', 'Mymensingh', 'mymensingh', 2),
  ('জামালপুর', 'Jamalpur', 'jamalpur', 3),
  ('নেত্রকোণা', 'Netrakona', 'netrokona', 4)
) as v(name_bn, name_en, slug, sort_order) on true
where d.slug = 'mymensingh'
and not exists (select 1 from districts x where x.division_id = d.id and x.slug = v.slug);

-- উপজেলা: কুমিল্লা জেলা (17টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('দেবিদ্বার', 'Debidwar', 'debidwar', 1),
  ('বরুড়া', 'Barura', 'barura', 2),
  ('ব্রাহ্মণপাড়া', 'Brahmanpara', 'brahmanpara', 3),
  ('চান্দিনা', 'Chandina', 'chandina', 4),
  ('চৌদ্দগ্রাম', 'Chauddagram', 'chauddagram', 5),
  ('দাউদকান্দি', 'Daudkandi', 'daudkandi', 6),
  ('হোমনা', 'Homna', 'homna', 7),
  ('লাকসাম', 'Laksam', 'laksam', 8),
  ('মুরাদনগর', 'Muradnagar', 'muradnagar', 9),
  ('নাঙ্গলকোট', 'Nangalkot', 'nangalkot', 10),
  ('কুমিল্লা আদর্শ সদর', 'Adarsha Sadar', 'adarsha-sadar', 11),
  ('মেঘনা', 'Meghna', 'meghna', 12),
  ('মনোহরগঞ্জ', 'Manoharganj', 'manoharganj', 13),
  ('সদর দক্ষিণ', 'Sadar Dakkhin', 'sadar-dakkhin', 14),
  ('তিতাস', 'Titas', 'titas', 15),
  ('বুড়িচং', 'Burichang', 'burichang', 16),
  ('লালমাই', 'Lalmai', 'lalmai', 17)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'cumilla' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ফেনী জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ছাগলনাইয়া', 'Chhagalnaiya', 'chhagalnaiya', 1),
  ('ফেনী সদর', 'Feni Sadar', 'feni-sadar', 2),
  ('সোনাগাজী', 'Sonagazi', 'sonagazi', 3),
  ('ফুলগাজী', 'Fulgazi', 'fulgazi', 4),
  ('পরশুরাম', 'Parashuram', 'parashuram', 5),
  ('দাগনভূঞা', 'Daganbhuiyan', 'daganbhuiyan', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'feni' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ব্রাহ্মণবাড়িয়া জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ব্রাহ্মণবাড়িয়া সদর', 'Brahmanbaria Sadar', 'brahmanbaria-sadar', 1),
  ('কসবা', 'Kasba', 'kasba', 2),
  ('নাসিরনগর', 'Nasirnagar', 'nasirnagar', 3),
  ('সরাইল', 'Sarail', 'sarail', 4),
  ('আশুগঞ্জ', 'Ashuganj', 'ashuganj', 5),
  ('আখাউড়া', 'Akhaura', 'akhaura', 6),
  ('নবীনগর', 'Nabinagar', 'nabinagar', 7),
  ('বাঞ্ছারামপুর', 'Banchharampur', 'banchharampur', 8),
  ('বিজয়নগর', 'Bijoynagar', 'bijoynagar', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'brahmanbaria' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: রাঙ্গামাটি জেলা (10টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('রাঙ্গামাটি সদর', 'Rangamati Sadar', 'rangamati-sadar', 1),
  ('কাপ্তাই', 'Kaptai', 'kaptai', 2),
  ('কাউখালী', 'Kawkhali', 'kawkhali', 3),
  ('বাঘাইছড়ি', 'Baghaichhari', 'baghaichhari', 4),
  ('বরকল', 'Barkal', 'barkal', 5),
  ('লংগদু', 'Langadu', 'langadu', 6),
  ('রাজস্থলী', 'Rajasthali', 'rajasthali', 7),
  ('বিলাইছড়ি', 'Belaichhari', 'belaichhari', 8),
  ('জুরাছড়ি', 'Jurachhari', 'jurachhari', 9),
  ('নানিয়ারচর', 'Naniarchar', 'naniarchar', 10)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'rangamati' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নোয়াখালী জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('নোয়াখালী সদর', 'Noakhali Sadar', 'noakhali-sadar', 1),
  ('কোম্পানীগঞ্জ', 'Companiganj', 'companiganj', 2),
  ('বেগমগঞ্জ', 'Begumganj', 'begumganj', 3),
  ('হাতিয়া', 'Hatiya', 'hatiya', 4),
  ('সুবর্ণচর', 'Subarnachar', 'subarnachar', 5),
  ('কবিরহাট', 'Kabirhat', 'kabirhat', 6),
  ('সেনবাগ', 'Senbag', 'senbag', 7),
  ('চাটখিল', 'Chatkhil', 'chatkhil', 8),
  ('সোনাইমুড়ী', 'Sonaimuri', 'sonaimuri', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'noakhali' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: চাঁদপুর জেলা (8টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('হাইমচর', 'Haimchar', 'haimchar', 1),
  ('কচুয়া', 'Kachua', 'kachua', 2),
  ('শাহরাস্তি	', 'Shahrasti', 'shahrasti', 3),
  ('চাঁদপুর সদর', 'Chandpur Sadar', 'chandpur-sadar', 4),
  ('মতলব দক্ষিণ', 'Matlab Dakkhin', 'matlab-dakkhin', 5),
  ('হাজীগঞ্জ', 'Hajiganj', 'hajiganj', 6),
  ('মতলব উত্তর', 'Matlab Uttar', 'matlab-uttar', 7),
  ('ফরিদগঞ্জ', 'Faridganj', 'faridganj', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'chandpur' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: লক্ষ্মীপুর জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('লক্ষ্মীপুর সদর', 'Lakshmipur Sadar', 'lakshmipur-sadar', 1),
  ('কমলনগর', 'Kamalnagar', 'kamalnagar', 2),
  ('রায়পুর', 'Raipur', 'raipur', 3),
  ('রামগতি', 'Ramgati', 'ramgati', 4),
  ('রামগঞ্জ', 'Ramganj', 'ramganj', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'lakshmipur' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: চট্টগ্রাম জেলা (15টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('রাঙ্গুনিয়া', 'Rangunia', 'rangunia', 1),
  ('সীতাকুন্ড', 'Sitakunda', 'sitakunda', 2),
  ('মীরসরাই', 'Mirsarai', 'mirsarai', 3),
  ('পটিয়া', 'Patiya', 'patiya', 4),
  ('সন্দ্বীপ', 'Sandwip', 'sandwip', 5),
  ('বাঁশখালী', 'Banshkhali', 'banshkhali', 6),
  ('বোয়ালখালী', 'Boalkhali', 'boalkhali', 7),
  ('আনোয়ারা', 'Anwara', 'anwara', 8),
  ('চন্দনাইশ', 'Chandanaish', 'chandanaish', 9),
  ('সাতকানিয়া', 'Satkania', 'satkania', 10),
  ('লোহাগাড়া', 'Lohagara', 'lohagara', 11),
  ('হাটহাজারী', 'Hathazari', 'hathazari', 12),
  ('ফটিকছড়ি', 'Fatikchhari', 'fatikchhari', 13),
  ('রাউজান', 'Raozan', 'raozan', 14),
  ('কর্ণফুলী', 'Karnaphuli', 'karnaphuli', 15)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'chattogram' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: কক্সবাজার জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('কক্সবাজার সদর', 'Coxs Bazar Sadar', 'coxs-bazar-sadar', 1),
  ('চকরিয়া', 'Chakaria', 'chakaria', 2),
  ('কুতুবদিয়া', 'Kutubdia', 'kutubdia', 3),
  ('উখিয়া', 'Ukhia', 'ukhia', 4),
  ('মহেশখালী', 'Maheshkhali', 'maheshkhali', 5),
  ('পেকুয়া', 'Pekua', 'pekua', 6),
  ('রামু', 'Ramu', 'ramu', 7),
  ('টেকনাফ', 'Teknaf', 'teknaf', 8),
  ('ঈদগাঁও', 'Eidgaon', 'eidgaon', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'coxs-bazar' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: খাগড়াছড়ি জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('খাগড়াছড়ি সদর', 'Khagrachhari Sadar', 'khagrachhari-sadar', 1),
  ('দিঘীনালা', 'Dighinala', 'dighinala', 2),
  ('পানছড়ি', 'Panchhari', 'panchhari', 3),
  ('লক্ষীছড়ি', 'Lakkhichhari', 'lakkhichhari', 4),
  ('মহালছড়ি', 'Mahalchhari', 'mahalchhari', 5),
  ('মানিকছড়ি', 'Manikchhari', 'manikchhari', 6),
  ('রামগড়', 'Ramgarh', 'ramgarh', 7),
  ('মাটিরাঙ্গা', 'Matiranga', 'matiranga', 8),
  ('গুইমারা', 'Guimara', 'guimara', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'khagrachhari' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: বান্দরবান জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বান্দরবান সদর', 'Bandarban Sadar', 'bandarban-sadar', 1),
  ('আলীকদম', 'Alikadam', 'alikadam', 2),
  ('নাইক্ষ্যংছড়ি', 'Naikkhongchhari', 'naikkhongchhari', 3),
  ('রোয়াংছড়ি', 'Rowangchhari', 'rowangchhari', 4),
  ('লামা', 'Lama', 'lama', 5),
  ('রুমা', 'Ruma', 'ruma', 6),
  ('থানচি', 'Thanchi', 'thanchi', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'bandarban' and dv.slug = 'chattogram'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: সিরাজগঞ্জ জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বেলকুচি', 'Belkuchi', 'belkuchi', 1),
  ('চৌহালি', 'Chouhali', 'chouhali', 2),
  ('কামারখন্দ', 'Kamarkhanda', 'kamarkhanda', 3),
  ('কাজীপুর', 'Kazipur', 'kazipur', 4),
  ('রায়গঞ্জ', 'Rayganj', 'rayganj', 5),
  ('শাহজাদপুর', 'Shahjadpur', 'shahjadpur', 6),
  ('সিরাজগঞ্জ সদর', 'Sirajganj Sadar', 'sirajganj-sadar', 7),
  ('তাড়াশ', 'Tarash', 'tarash', 8),
  ('উল্লাপাড়া', 'Ullapara', 'ullapara', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'sirajganj' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: পাবনা জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('সুজানগর', 'Sujanagar', 'sujanagar', 1),
  ('ঈশ্বরদী', 'Ishwardi', 'ishwardi', 2),
  ('ভাঙ্গুড়া', 'Bhangura', 'bhangura', 3),
  ('পাবনা সদর', 'Pabna Sadar', 'pabna-sadar', 4),
  ('বেড়া', 'Bera', 'bera', 5),
  ('আটঘরিয়া', 'Atgharia', 'atgharia', 6),
  ('চাটমোহর', 'Chatmohar', 'chatmohar', 7),
  ('সাঁথিয়া', 'Santhia', 'santhia', 8),
  ('ফরিদপুর', 'Faridpur', 'faridpur', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'pabna' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: বগুড়া জেলা (12টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('কাহালু', 'Kahaloo', 'kahaloo', 1),
  ('বগুড়া সদর', 'Bogura Sadar', 'bogura-sadar', 2),
  ('সারিয়াকান্দি', 'Sariakandi', 'sariakandi', 3),
  ('শাজাহানপুর', 'Shajahanpur', 'shajahanpur', 4),
  ('দুপচাচিঁয়া', 'Dupchachia', 'dupchachia', 5),
  ('আদমদিঘি', 'Adamdighi', 'adamdighi', 6),
  ('নন্দিগ্রাম', 'Nandigram', 'nandigram', 7),
  ('সোনাতলা', 'Sonatala', 'sonatala', 8),
  ('ধুনট', 'Dhunat', 'dhunat', 9),
  ('গাবতলী', 'Gabtali', 'gabtali', 10),
  ('শেরপুর', 'Sherpur', 'sherpur', 11),
  ('শিবগঞ্জ', 'Shibganj', 'shibganj', 12)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'bogura' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: রাজশাহী জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('পবা', 'Paba', 'paba', 1),
  ('দুর্গাপুর', 'Durgapur', 'durgapur', 2),
  ('মোহনপুর', 'Mohanpur', 'mohanpur', 3),
  ('চারঘাট', 'Charghat', 'charghat', 4),
  ('পুঠিয়া', 'Puthia', 'puthia', 5),
  ('বাঘা', 'Bagha', 'bagha', 6),
  ('গোদাগাড়ী', 'Godagari', 'godagari', 7),
  ('তানোর', 'Tanore', 'tanore', 8),
  ('বাগমারা', 'Bagmara', 'bagmara', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'rajshahi' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নাটোর জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('নাটোর সদর', 'Natore Sadar', 'natore-sadar', 1),
  ('সিংড়া', 'Singra', 'singra', 2),
  ('বড়াইগ্রাম', 'Baraigram', 'baraigram', 3),
  ('বাগাতিপাড়া', 'Bagatipara', 'bagatipara', 4),
  ('লালপুর', 'Lalpur', 'lalpur', 5),
  ('গুরুদাসপুর', 'Gurudaspur', 'gurudaspur', 6),
  ('নলডাঙ্গা', 'Naldanga', 'naldanga', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'natore' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: জয়পুরহাট জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('আক্কেলপুর', 'Akkelpur', 'akkelpur', 1),
  ('কালাই', 'Kalai', 'kalai', 2),
  ('ক্ষেতলাল', 'Khetlal', 'khetlal', 3),
  ('পাঁচবিবি', 'Panchbibi', 'panchbibi', 4),
  ('জয়পুরহাট সদর', 'Joypurhat Sadar', 'joypurhat-sadar', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'joypurhat' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: চাঁপাইনবাবগঞ্জ জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('চাঁপাইনবাবগঞ্জ সদর', 'Chapainawabganj Sadar', 'chapainawabganj-sadar', 1),
  ('গোমস্তাপুর', 'Gomastapur', 'gomastapur', 2),
  ('নাচোল', 'Nachole', 'nachole', 3),
  ('ভোলাহাট', 'Bholahat', 'bholahat', 4),
  ('শিবগঞ্জ', 'Shibganj', 'shibganj', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'chapainababganj' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নওগাঁ জেলা (11টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('মহাদেবপুর', 'Mahadebpur', 'mahadebpur', 1),
  ('বদলগাছী', 'Badalgachhi', 'badalgachhi', 2),
  ('পত্নিতলা', 'Patnitala', 'patnitala', 3),
  ('ধামইরহাট', 'Dhamoirhat', 'dhamoirhat', 4),
  ('নিয়ামতপুর', 'Niamatpur', 'niamatpur', 5),
  ('মান্দা', 'Manda', 'manda', 6),
  ('আত্রাই', 'Atrai', 'atrai', 7),
  ('রাণীনগর', 'Raninagar', 'raninagar', 8),
  ('নওগাঁ সদর', 'Naogaon Sadar', 'naogaon-sadar', 9),
  ('পোরশা', 'Porsha', 'porsha', 10),
  ('সাপাহার', 'Sapahar', 'sapahar', 11)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'naogaon' and dv.slug = 'rajshahi'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: যশোর জেলা (8টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('মণিরামপুর', 'Manirampur', 'manirampur', 1),
  ('অভয়নগর', 'Abhaynagar', 'abhaynagar', 2),
  ('বাঘারপাড়া', 'Bagharpara', 'bagharpara', 3),
  ('চৌগাছা', 'Chaugachha', 'chaugachha', 4),
  ('ঝিকরগাছা', 'Jhikargachha', 'jhikargachha', 5),
  ('কেশবপুর', 'Keshabpur', 'keshabpur', 6),
  ('যশোর সদর', 'Jashore Sadar', 'jashore-sadar', 7),
  ('শার্শা', 'Sharsha', 'sharsha', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'jashore' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: সাতক্ষীরা জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('আশাশুনি', 'Ashashuni', 'ashashuni', 1),
  ('দেবহাটা', 'Debhata', 'debhata', 2),
  ('কলারোয়া', 'Kalaroa', 'kalaroa', 3),
  ('সাতক্ষীরা সদর', 'Satkhira Sadar', 'satkhira-sadar', 4),
  ('শ্যামনগর', 'Shyamnagar', 'shyamnagar', 5),
  ('তালা', 'Tala', 'tala', 6),
  ('কালিগঞ্জ', 'Kaliganj', 'kaliganj', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'satkhira' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মেহেরপুর জেলা (3টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('মুজিবনগর', 'Mujibnagar', 'mujibnagar', 1),
  ('মেহেরপুর সদর', 'Meherpur Sadar', 'meherpur-sadar', 2),
  ('গাংনী', 'Gangni', 'gangni', 3)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'meherpur' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নড়াইল জেলা (3টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('নড়াইল সদর', 'Narail Sadar', 'narail-sadar', 1),
  ('লোহাগড়া', 'Lohagara', 'lohagara', 2),
  ('কালিয়া', 'Kalia', 'kalia', 3)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'narail' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: চুয়াডাঙ্গা জেলা (4টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('চুয়াডাঙ্গা সদর', 'Chuadanga Sadar', 'chuadanga-sadar', 1),
  ('আলমডাঙ্গা', 'Alamdanga', 'alamdanga', 2),
  ('দামুড়হুদা', 'Damurhuda', 'damurhuda', 3),
  ('জীবননগর', 'Jibannagar', 'jibannagar', 4)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'chuadanga' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: কুষ্টিয়া জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('কুষ্টিয়া সদর', 'Kushtia Sadar', 'kushtia-sadar', 1),
  ('কুমারখালী', 'Kumarkhali', 'kumarkhali', 2),
  ('খোকসা', 'Khoksa', 'khoksa', 3),
  ('মিরপুর', 'Mirpur', 'mirpur', 4),
  ('দৌলতপুর', 'Daulatpur', 'daulatpur', 5),
  ('ভেড়ামারা', 'Bheramara', 'bheramara', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'kushtia' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মাগুরা জেলা (4টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('শালিখা', 'Shalikha', 'shalikha', 1),
  ('শ্রীপুর', 'Sreepur', 'sreepur', 2),
  ('মাগুরা সদর', 'Magura Sadar', 'magura-sadar', 3),
  ('মহম্মদপুর', 'Mohammadpur', 'mohammadpur', 4)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'magura' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: খুলনা জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('পাইকগাছা', 'Paikgachha', 'paikgachha', 1),
  ('ফুলতলা', 'Phultala', 'phultala', 2),
  ('দিঘলিয়া', 'Dighalia', 'dighalia', 3),
  ('রূপসা', 'Rupsa', 'rupsa', 4),
  ('তেরখাদা', 'Terokhada', 'terokhada', 5),
  ('ডুমুরিয়া', 'Dumuria', 'dumuria', 6),
  ('বটিয়াঘাটা', 'Batiaghata', 'batiaghata', 7),
  ('দাকোপ', 'Dacope', 'dacope', 8),
  ('কয়রা', 'Koyra', 'koyra', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'khulna' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: বাগেরহাট জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ফকিরহাট', 'Fakirhat', 'fakirhat', 1),
  ('বাগেরহাট সদর', 'Bagerhat Sadar', 'bagerhat-sadar', 2),
  ('মোল্লাহাট', 'Mollahat', 'mollahat', 3),
  ('শরণখোলা', 'Sharankhola', 'sharankhola', 4),
  ('রামপাল', 'Rampal', 'rampal', 5),
  ('মোড়েলগঞ্জ', 'Morelganj', 'morelganj', 6),
  ('কচুয়া', 'Kachua', 'kachua', 7),
  ('মোংলা', 'Mongla', 'mongla', 8),
  ('চিতলমারী', 'Chitalmari', 'chitalmari', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'bagerhat' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ঝিনাইদহ জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ঝিনাইদহ সদর', 'Jhenaidah Sadar', 'jhenaidah-sadar', 1),
  ('শৈলকুপা', 'Shailkupa', 'shailkupa', 2),
  ('হরিণাকুন্ডু', 'Harinakundu', 'harinakundu', 3),
  ('কালীগঞ্জ', 'Kaliganj', 'kaliganj', 4),
  ('কোটচাঁদপুর', 'Kotchandpur', 'kotchandpur', 5),
  ('মহেশপুর', 'Maheshpur', 'maheshpur', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'jhenaidah' and dv.slug = 'khulna'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ঝালকাঠি জেলা (4টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ঝালকাঠি সদর', 'Jhalokathi Sadar', 'jhalokathi-sadar', 1),
  ('কাঠালিয়া', 'Kanthalia', 'kanthalia', 2),
  ('নলছিটি', 'Nalchhity', 'nalchhity', 3),
  ('রাজাপুর', 'Rajapur', 'rajapur', 4)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'jhalokati' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: পটুয়াখালী জেলা (8টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বাউফল', 'Bauphal', 'bauphal', 1),
  ('পটুয়াখালী সদর', 'Patuakhali Sadar', 'patuakhali-sadar', 2),
  ('দুমকি', 'Dumki', 'dumki', 3),
  ('দশমিনা', 'Dashmina', 'dashmina', 4),
  ('কলাপাড়া', 'Kalapara', 'kalapara', 5),
  ('মির্জাগঞ্জ', 'Mirzaganj', 'mirzaganj', 6),
  ('গলাচিপা', 'Galachipa', 'galachipa', 7),
  ('রাঙ্গাবালী', 'Rangabali', 'rangabali', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'patuakhali' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: পিরোজপুর জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('পিরোজপুর সদর', 'Pirojpur Sadar', 'pirojpur-sadar', 1),
  ('নাজিরপুর', 'Nazirpur', 'nazirpur', 2),
  ('কাউখালী', 'Kawkhali', 'kawkhali', 3),
  ('ইন্দুরকানী', 'Indurkani', 'indurkani', 4),
  ('ভান্ডারিয়া', 'Bhandaria', 'bhandaria', 5),
  ('মঠবাড়ীয়া', 'Mathbaria', 'mathbaria', 6),
  ('নেছারাবাদ', 'Nesarabad (Swarupkathi)', 'nesarabad-swarupkathi', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'pirojpur' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: বরিশাল জেলা (10টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বরিশাল সদর', 'Barishal Sadar (Kotwali)', 'barishal-sadar-kotwali', 1),
  ('বাকেরগঞ্জ', 'Bakerganj', 'bakerganj', 2),
  ('বাবুগঞ্জ', 'Babuganj', 'babuganj', 3),
  ('উজিরপুর', 'Ujirpur', 'ujirpur', 4),
  ('বানারীপাড়া', 'Banaripara', 'banaripara', 5),
  ('গৌরনদী', 'Gaurnadi', 'gaurnadi', 6),
  ('আগৈলঝাড়া', 'Agailjhara', 'agailjhara', 7),
  ('মেহেন্দিগঞ্জ', 'Mehendiganj', 'mehendiganj', 8),
  ('মুলাদী', 'Muladi', 'muladi', 9),
  ('হিজলা', 'Hijla', 'hijla', 10)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'barishal' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ভোলা জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ভোলা সদর', 'Bhola Sadar', 'bhola-sadar', 1),
  ('বোরহান উদ্দিন', 'Borhanuddin', 'borhanuddin', 2),
  ('চরফ্যাশন', 'Charfasson', 'charfasson', 3),
  ('দৌলতখান', 'Daulatkhan', 'daulatkhan', 4),
  ('মনপুরা', 'Monpura', 'monpura', 5),
  ('তজুমদ্দিন', 'Tazumuddin', 'tazumuddin', 6),
  ('লালমোহন', 'Lalmohan', 'lalmohan', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'bhola' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: বরগুনা জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('আমতলী', 'Amtali', 'amtali', 1),
  ('বরগুনা সদর', 'Barguna Sadar', 'barguna-sadar', 2),
  ('বেতাগী', 'Betagi', 'betagi', 3),
  ('বামনা', 'Bamna', 'bamna', 4),
  ('পাথরঘাটা', 'Patharghata', 'patharghata', 5),
  ('তালতলি', 'Taltali', 'taltali', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'barguna' and dv.slug = 'barishal'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: সিলেট জেলা (13টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বালাগঞ্জ', 'Balaganj', 'balaganj', 1),
  ('বিয়ানীবাজার', 'Beanibazar', 'beanibazar', 2),
  ('বিশ্বনাথ', 'Bishwanath', 'bishwanath', 3),
  ('কোম্পানীগঞ্জ', 'Companiganj', 'companiganj', 4),
  ('ফেঞ্চুগঞ্জ', 'Fenchuganj', 'fenchuganj', 5),
  ('গোলাপগঞ্জ', 'Golapganj', 'golapganj', 6),
  ('গোয়াইনঘাট', 'Gowainghat', 'gowainghat', 7),
  ('জৈন্তাপুর', 'Jaintapur', 'jaintapur', 8),
  ('কানাইঘাট', 'Kanaighat', 'kanaighat', 9),
  ('সিলেট সদর', 'Sylhet Sadar', 'sylhet-sadar', 10),
  ('জকিগঞ্জ', 'Zakiganj', 'zakiganj', 11),
  ('দক্ষিণ সুরমা', 'Dakkhin Surma', 'dakkhin-surma', 12),
  ('ওসমানী নগর', 'Osmaninagar', 'osmaninagar', 13)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'sylhet' and dv.slug = 'sylhet'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মৌলভীবাজার জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বড়লেখা', 'Baralekha', 'baralekha', 1),
  ('কমলগঞ্জ', 'Kamalganj', 'kamalganj', 2),
  ('কুলাউড়া', 'Kulaura', 'kulaura', 3),
  ('মৌলভীবাজার সদর', 'Moulvibazar Sadar', 'moulvibazar-sadar', 4),
  ('রাজনগর', 'Rajnagar', 'rajnagar', 5),
  ('শ্রীমঙ্গল', 'Sreemangal', 'sreemangal', 6),
  ('জুড়ী', 'Juri', 'juri', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'moulvibazar' and dv.slug = 'sylhet'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: হবিগঞ্জ জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('নবীগঞ্জ', 'Nabiganj', 'nabiganj', 1),
  ('বাহুবল', 'Bahubal', 'bahubal', 2),
  ('আজমিরীগঞ্জ', 'Ajmiriganj', 'ajmiriganj', 3),
  ('বানিয়াচং', 'Baniachong', 'baniachong', 4),
  ('লাখাই', 'Lakhai', 'lakhai', 5),
  ('চুনারুঘাট', 'Chunarughat', 'chunarughat', 6),
  ('হবিগঞ্জ সদর', 'Habiganj Sadar', 'habiganj-sadar', 7),
  ('মাধবপুর', 'Madhabpur', 'madhabpur', 8),
  ('শায়েস্তাগঞ্জ', 'Shayestaganj', 'shayestaganj', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'habiganj' and dv.slug = 'sylhet'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: সুনামগঞ্জ জেলা (12টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('সুনামগঞ্জ সদর', 'Sunamganj Sadar', 'sunamganj-sadar', 1),
  ('শান্তিগঞ্জ', 'Shantiganj', 'shantiganj', 2),
  ('বিশ্বম্ভরপুর', 'Bishwambharpur', 'bishwambharpur', 3),
  ('ছাতক', 'Chhatak', 'chhatak', 4),
  ('জগন্নাথপুর', 'Jagannathpur', 'jagannathpur', 5),
  ('দোয়ারাবাজার', 'Dowarabazar', 'dowarabazar', 6),
  ('তাহিরপুর', 'Tahirpur', 'tahirpur', 7),
  ('ধর্মপাশা', 'Dharmapasha', 'dharmapasha', 8),
  ('জামালগঞ্জ', 'Jamalganj', 'jamalganj', 9),
  ('শাল্লা', 'Shalla', 'shalla', 10),
  ('দিরাই', 'Derai', 'derai', 11),
  ('মধ্যনগর', 'Madhyanagar', 'madhyanagar', 12)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'sunamganj' and dv.slug = 'sylhet'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নরসিংদী জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বেলাবো', 'Belabo', 'belabo', 1),
  ('মনোহরদী', 'Manohardi', 'manohardi', 2),
  ('নরসিংদী সদর', 'Narsingdi Sadar', 'narsingdi-sadar', 3),
  ('পলাশ', 'Palash', 'palash', 4),
  ('রায়পুরা', 'Raipura', 'raipura', 5),
  ('শিবপুর', 'Shibpur', 'shibpur', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'narsingdi' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: গাজীপুর জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('কালীগঞ্জ', 'Kaliganj', 'kaliganj', 1),
  ('কালিয়াকৈর', 'Kaliakair', 'kaliakair', 2),
  ('কাপাসিয়া', 'Kapasia', 'kapasia', 3),
  ('গাজীপুর সদর', 'Gazipur Sadar', 'gazipur-sadar', 4),
  ('শ্রীপুর', 'Sreepur', 'sreepur', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'gazipur' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: শরীয়তপুর জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('শরিয়তপুর সদর', 'Shariatpur Sadar', 'shariatpur-sadar', 1),
  ('নড়িয়া', 'Naria', 'naria', 2),
  ('জাজিরা', 'Zajira', 'zajira', 3),
  ('গোসাইরহাট', 'Gosairhat', 'gosairhat', 4),
  ('ভেদরগঞ্জ', 'Bhedarganj', 'bhedarganj', 5),
  ('ডামুড্যা', 'Damudya', 'damudya', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'shariatpur' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নারায়ণগঞ্জ জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('আড়াইহাজার', 'Araihazar', 'araihazar', 1),
  ('বন্দর', 'Bandar', 'bandar', 2),
  ('নারায়নগঞ্জ সদর', 'Narayanganj Sadar', 'narayanganj-sadar', 3),
  ('রূপগঞ্জ', 'Rupganj', 'rupganj', 4),
  ('সোনারগাঁ', 'Sonargaon', 'sonargaon', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'narayanganj' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: টাঙ্গাইল জেলা (12টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বাসাইল', 'Basail', 'basail', 1),
  ('ভুয়াপুর', 'Bhuanpur', 'bhuanpur', 2),
  ('দেলদুয়ার', 'Delduar', 'delduar', 3),
  ('ঘাটাইল', 'Ghatail', 'ghatail', 4),
  ('গোপালপুর', 'Gopalpur', 'gopalpur', 5),
  ('মধুপুর', 'Madhupur', 'madhupur', 6),
  ('মির্জাপুর', 'Mirzapur', 'mirzapur', 7),
  ('নাগরপুর', 'Nagarpur', 'nagarpur', 8),
  ('সখিপুর', 'Sakhipur', 'sakhipur', 9),
  ('টাঙ্গাইল সদর', 'Tangail Sadar', 'tangail-sadar', 10),
  ('কালিহাতী', 'Kalihati', 'kalihati', 11),
  ('ধনবাড়ী', 'Dhanbari', 'dhanbari', 12)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'tangail' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: কিশোরগঞ্জ জেলা (13টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ইটনা', 'Itna', 'itna', 1),
  ('কটিয়াদী', 'Katiadi', 'katiadi', 2),
  ('ভৈরব', 'Bhairab', 'bhairab', 3),
  ('তাড়াইল', 'Tarail', 'tarail', 4),
  ('হোসেনপুর', 'Hossainpur', 'hossainpur', 5),
  ('পাকুন্দিয়া', 'Pakundia', 'pakundia', 6),
  ('কুলিয়ারচর', 'Kuliarchar', 'kuliarchar', 7),
  ('কিশোরগঞ্জ সদর', 'Kishoreganj Sadar', 'kishoreganj-sadar', 8),
  ('করিমগঞ্জ', 'Karimganj', 'karimganj', 9),
  ('বাজিতপুর', 'Bajitpur', 'bajitpur', 10),
  ('অষ্টগ্রাম', 'Austagram', 'austagram', 11),
  ('মিঠামইন', 'Mithamain', 'mithamain', 12),
  ('নিকলী', 'Nikli', 'nikli', 13)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'kishoreganj' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মানিকগঞ্জ জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('হরিরামপুর', 'Harirampur', 'harirampur', 1),
  ('সাটুরিয়া', 'Saturia', 'saturia', 2),
  ('মানিকগঞ্জ সদর', 'Manikganj Sadar', 'manikganj-sadar', 3),
  ('ঘিওর', 'Ghior', 'ghior', 4),
  ('শিবালয়', 'Shibalay', 'shibalay', 5),
  ('দৌলতপুর', 'Daulatpur', 'daulatpur', 6),
  ('সিংগাইর', 'Singair', 'singair', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'manikganj' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ঢাকা জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('সাভার', 'Savar', 'savar', 1),
  ('ধামরাই', 'Dhamrai', 'dhamrai', 2),
  ('কেরাণীগঞ্জ', 'Keraniganj', 'keraniganj', 3),
  ('নবাবগঞ্জ', 'Nawabganj', 'nawabganj', 4),
  ('দোহার', 'Dohar', 'dohar', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'dhaka' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মুন্সিগঞ্জ জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('মুন্সিগঞ্জ সদর', 'Munshiganj Sadar', 'munshiganj-sadar', 1),
  ('শ্রীনগর', 'Sreenagar', 'sreenagar', 2),
  ('সিরাজদিখান', 'Sirajdikhan', 'sirajdikhan', 3),
  ('লৌহজং', 'Louhajang', 'louhajang', 4),
  ('গজারিয়া', 'Gazaria', 'gazaria', 5),
  ('টংগীবাড়ি', 'Tongibari', 'tongibari', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'munshiganj' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: রাজবাড়ী জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('রাজবাড়ী সদর', 'Rajbari Sadar', 'rajbari-sadar', 1),
  ('গোয়ালন্দ', 'Goalanda', 'goalanda', 2),
  ('পাংশা', 'Pangsha', 'pangsha', 3),
  ('বালিয়াকান্দি', 'Baliakandi', 'baliakandi', 4),
  ('কালুখালী', 'Kalukhali', 'kalukhali', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'rajbari' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: মাদারীপুর জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('মাদারীপুর সদর', 'Madaripur Sadar', 'madaripur-sadar', 1),
  ('শিবচর', 'Shibchar', 'shibchar', 2),
  ('কালকিনি', 'Kalkini', 'kalkini', 3),
  ('রাজৈর', 'Rajoir', 'rajoir', 4),
  ('ডাসার', 'Dasar', 'dasar', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'madaripur' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: গোপালগঞ্জ জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('গোপালগঞ্জ সদর', 'Gopalganj Sadar', 'gopalganj-sadar', 1),
  ('কাশিয়ানী', 'Kashiani', 'kashiani', 2),
  ('টুংগীপাড়া', 'Tungipara', 'tungipara', 3),
  ('কোটালীপাড়া', 'Kotalipara', 'kotalipara', 4),
  ('মুকসুদপুর', 'Muksudpur', 'muksudpur', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'gopalganj' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ফরিদপুর জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ফরিদপুর সদর', 'Faridpur Sadar', 'faridpur-sadar', 1),
  ('আলফাডাঙ্গা', 'Alfadanga', 'alfadanga', 2),
  ('বোয়ালমারী', 'Boalmari', 'boalmari', 3),
  ('সদরপুর', 'Sadarpur', 'sadarpur', 4),
  ('নগরকান্দা', 'Nagarkanda', 'nagarkanda', 5),
  ('ভাঙ্গা', 'Bhanga', 'bhanga', 6),
  ('চরভদ্রাসন', 'Char Bhadrasan', 'char-bhadrasan', 7),
  ('মধুখালী', 'Madhukhali', 'madhukhali', 8),
  ('সালথা', 'Saltha', 'saltha', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'faridpur' and dv.slug = 'dhaka'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: পঞ্চগড় জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('পঞ্চগড় সদর', 'Panchagarh Sadar', 'panchagarh-sadar', 1),
  ('দেবীগঞ্জ', 'Debiganj', 'debiganj', 2),
  ('বোদা', 'Boda', 'boda', 3),
  ('আটোয়ারী', 'Atowari', 'atowari', 4),
  ('তেতুলিয়া', 'Tentulia', 'tentulia', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'panchagarh' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: দিনাজপুর জেলা (13টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('নবাবগঞ্জ', 'Nababganj', 'nababganj', 1),
  ('বীরগঞ্জ', 'Birganj', 'birganj', 2),
  ('ঘোড়াঘাট', 'Ghoraghat', 'ghoraghat', 3),
  ('বিরামপুর', 'Birampur', 'birampur', 4),
  ('পার্বতীপুর', 'Parbatipur', 'parbatipur', 5),
  ('বোচাগঞ্জ', 'Bochaganj', 'bochaganj', 6),
  ('কাহারোল', 'Kaharole', 'kaharole', 7),
  ('ফুলবাড়ী', 'Fulbari', 'fulbari', 8),
  ('দিনাজপুর সদর', 'Dinajpur Sadar', 'dinajpur-sadar', 9),
  ('হাকিমপুর', 'Hakimpur', 'hakimpur', 10),
  ('খানসামা', 'Khansama', 'khansama', 11),
  ('বিরল', 'Birol', 'birol', 12),
  ('চিরিরবন্দর', 'Chirirbandar', 'chirirbandar', 13)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'dinajpur' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: লালমনিরহাট জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('লালমনিরহাট সদর', 'Lalmonirhat Sadar', 'lalmonirhat-sadar', 1),
  ('কালীগঞ্জ', 'Kaliganj', 'kaliganj', 2),
  ('হাতীবান্ধা', 'Hatibandha', 'hatibandha', 3),
  ('পাটগ্রাম', 'Patgram', 'patgram', 4),
  ('আদিতমারী', 'Aditmari', 'aditmari', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'lalmonirhat' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নীলফামারী জেলা (6টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('সৈয়দপুর', 'Saidpur', 'saidpur', 1),
  ('ডোমার', 'Domar', 'domar', 2),
  ('ডিমলা', 'Dimla', 'dimla', 3),
  ('জলঢাকা', 'Jaldhaka', 'jaldhaka', 4),
  ('কিশোরগঞ্জ', 'Kishoreganj', 'kishoreganj', 5),
  ('নীলফামারী সদর', 'Nilphamari Sadar', 'nilphamari-sadar', 6)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'nilphamari' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: গাইবান্ধা জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('সাদুল্লাপুর', 'Sadullapur', 'sadullapur', 1),
  ('গাইবান্ধা সদর', 'Gaibandha Sadar', 'gaibandha-sadar', 2),
  ('পলাশবাড়ী', 'Palashbari', 'palashbari', 3),
  ('সাঘাটা', 'Saghata', 'saghata', 4),
  ('গোবিন্দগঞ্জ', 'Gobindaganj', 'gobindaganj', 5),
  ('সুন্দরগঞ্জ', 'Sundarganj', 'sundarganj', 6),
  ('ফুলছড়ি', 'Fulchhari', 'fulchhari', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'gaibandha' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ঠাকুরগাঁও জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ঠাকুরগাঁও সদর', 'Thakurgaon Sadar', 'thakurgaon-sadar', 1),
  ('পীরগঞ্জ', 'Pirganj', 'pirganj', 2),
  ('রাণীশংকৈল', 'Ranishankail', 'ranishankail', 3),
  ('হরিপুর', 'Haripur', 'haripur', 4),
  ('বালিয়াডাঙ্গী', 'Baliadangi', 'baliadangi', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'thakurgaon' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: রংপুর জেলা (8টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('রংপুর সদর', 'Rangpur Sadar', 'rangpur-sadar', 1),
  ('গংগাচড়া', 'Gangachara', 'gangachara', 2),
  ('তারাগঞ্জ', 'Taraganj', 'taraganj', 3),
  ('বদরগঞ্জ', 'Badarganj', 'badarganj', 4),
  ('মিঠাপুকুর', 'Mithapukur', 'mithapukur', 5),
  ('পীরগঞ্জ', 'Pirganj', 'pirganj', 6),
  ('কাউনিয়া', 'Kaunia', 'kaunia', 7),
  ('পীরগাছা', 'Pirgachha', 'pirgachha', 8)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'rangpur' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: কুড়িগ্রাম জেলা (9টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('কুড়িগ্রাম সদর', 'Kurigram Sadar', 'kurigram-sadar', 1),
  ('নাগেশ্বরী', 'Nageshwari', 'nageshwari', 2),
  ('ভুরুঙ্গামারী', 'Bhurungamari', 'bhurungamari', 3),
  ('ফুলবাড়ী', 'Phulbari', 'phulbari', 4),
  ('রাজারহাট', 'Rajarhat', 'rajarhat', 5),
  ('উলিপুর', 'Ulipur', 'ulipur', 6),
  ('চিলমারী', 'Chilmari', 'chilmari', 7),
  ('রৌমারী', 'Roumari', 'roumari', 8),
  ('চর রাজিবপুর', 'Rajibpur', 'rajibpur', 9)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'kurigram' and dv.slug = 'rangpur'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: শেরপুর জেলা (5টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('শেরপুর সদর', 'Sherpur Sadar', 'sherpur-sadar', 1),
  ('নালিতাবাড়ী', 'Nalitabari', 'nalitabari', 2),
  ('শ্রীবরদী', 'Sreebardi', 'sreebardi', 3),
  ('নকলা', 'Nakla', 'nakla', 4),
  ('ঝিনাইগাতী', 'Jhenaigati', 'jhenaigati', 5)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'sherpur' and dv.slug = 'mymensingh'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: ময়মনসিংহ জেলা (13টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('ফুলবাড়ীয়া', 'Fulbaria', 'fulbaria', 1),
  ('ত্রিশাল', 'Trishal', 'trishal', 2),
  ('ভালুকা', 'Bhaluka', 'bhaluka', 3),
  ('মুক্তাগাছা', 'Muktagachha', 'muktagachha', 4),
  ('ময়মনসিংহ সদর', 'Mymensingh Sadar', 'mymensingh-sadar', 5),
  ('ধোবাউড়া', 'Dhobaura', 'dhobaura', 6),
  ('ফুলপুর', 'Fulpur', 'phulpur', 7),
  ('হালুয়াঘাট', 'Haluaghat', 'haluaghat', 8),
  ('গৌরীপুর', 'Gouripur', 'gouripur', 9),
  ('গফরগাঁও', 'Gafargaon', 'gaffargaon', 10),
  ('ঈশ্বরগঞ্জ', 'Ishwarganj', 'ishwarganj', 11),
  ('নান্দাইল', 'Nandail', 'nandail', 12),
  ('তারাকান্দা', 'Tarakanda', 'tarakanda', 13)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'mymensingh' and dv.slug = 'mymensingh'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: জামালপুর জেলা (7টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('জামালপুর সদর', 'Jamalpur Sadar', 'jamalpur-sadar', 1),
  ('মেলান্দহ', 'Melandaha', 'melandaha', 2),
  ('ইসলামপুর', 'Islampur', 'islampur', 3),
  ('দেওয়ানগঞ্জ', 'Dewanganj', 'dewanganj', 4),
  ('সরিষাবাড়ী', 'Sarishabari', 'sarishabari', 5),
  ('মাদারগঞ্জ', 'Madarganj', 'madarganj', 6),
  ('বকশীগঞ্জ', 'Bakshiganj', 'bakshiganj', 7)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'jamalpur' and dv.slug = 'mymensingh'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- উপজেলা: নেত্রকোণা জেলা (10টি)
insert into upazilas (district_id, name_bn, name_en, slug, sort_order)
select di.id, v.name_bn, v.name_en, v.slug, v.sort_order
from districts di
join divisions dv on dv.id = di.division_id
join (values
  ('বারহাট্টা', 'Barhatta', 'barhatta', 1),
  ('দুর্গাপুর', 'Durgapur', 'durgapur', 2),
  ('কেন্দুয়া', 'Kendua', 'kendua', 3),
  ('আটপাড়া', 'Atpara', 'atpara', 4),
  ('মদন', 'Madan', 'madan', 5),
  ('খালিয়াজুরী', 'Khaliajuri', 'khaliajuri', 6),
  ('কলমাকান্দা', 'Kalmakanda', 'kalmakanda', 7),
  ('মোহনগঞ্জ', 'Mohanganj', 'mohanganj', 8),
  ('পূর্বধলা', 'Purbadhala', 'purbadhala', 9),
  ('নেত্রকোণা সদর', 'Netrakona Sadar', 'netrakona-sadar', 10)
) as v(name_bn, name_en, slug, sort_order) on true
where di.slug = 'netrokona' and dv.slug = 'mymensingh'
and not exists (select 1 from upazilas x where x.district_id = di.id and x.slug = v.slug);

-- থানা: কুমিল্লা জেলা (17টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('debidwar', 'দেবিদ্বার', 'Debidwar', 'debidwar', 1),
  ('barura', 'বরুড়া', 'Barura', 'barura', 1),
  ('brahmanpara', 'ব্রাহ্মণপাড়া', 'Brahmanpara', 'brahmanpara', 1),
  ('chandina', 'চান্দিনা', 'Chandina', 'chandina', 1),
  ('chauddagram', 'চৌদ্দগ্রাম', 'Chauddagram', 'chauddagram', 1),
  ('daudkandi', 'দাউদকান্দি', 'Daudkandi', 'daudkandi', 1),
  ('homna', 'হোমনা', 'Homna', 'homna', 1),
  ('laksam', 'লাকসাম', 'Laksam', 'laksam', 1),
  ('muradnagar', 'মুরাদনগর', 'Muradnagar', 'muradnagar', 1),
  ('nangalkot', 'নাঙ্গলকোট', 'Nangalkot', 'nangalkot', 1),
  ('adarsha-sadar', 'কুমিল্লা আদর্শ সদর', 'Adarsha Sadar', 'adarsha-sadar', 1),
  ('meghna', 'মেঘনা', 'Meghna', 'meghna', 1),
  ('manoharganj', 'মনোহরগঞ্জ', 'Manoharganj', 'manoharganj', 1),
  ('sadar-dakkhin', 'সদর দক্ষিণ', 'Sadar Dakkhin', 'sadar-dakkhin', 1),
  ('titas', 'তিতাস', 'Titas', 'titas', 1),
  ('burichang', 'বুড়িচং', 'Burichang', 'burichang', 1),
  ('lalmai', 'লালমাই', 'Lalmai', 'lalmai', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'cumilla' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ফেনী জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('chhagalnaiya', 'ছাগলনাইয়া', 'Chhagalnaiya', 'chhagalnaiya', 1),
  ('feni-sadar', 'ফেনী সদর', 'Feni Sadar', 'feni-sadar', 1),
  ('sonagazi', 'সোনাগাজী', 'Sonagazi', 'sonagazi', 1),
  ('fulgazi', 'ফুলগাজী', 'Fulgazi', 'fulgazi', 1),
  ('parashuram', 'পরশুরাম', 'Parashuram', 'parashuram', 1),
  ('daganbhuiyan', 'দাগনভূঞা', 'Daganbhuiyan', 'daganbhuiyan', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'feni' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ব্রাহ্মণবাড়িয়া জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('brahmanbaria-sadar', 'ব্রাহ্মণবাড়িয়া সদর', 'Brahmanbaria Sadar', 'brahmanbaria-sadar', 1),
  ('kasba', 'কসবা', 'Kasba', 'kasba', 1),
  ('nasirnagar', 'নাসিরনগর', 'Nasirnagar', 'nasirnagar', 1),
  ('sarail', 'সরাইল', 'Sarail', 'sarail', 1),
  ('ashuganj', 'আশুগঞ্জ', 'Ashuganj', 'ashuganj', 1),
  ('akhaura', 'আখাউড়া', 'Akhaura', 'akhaura', 1),
  ('nabinagar', 'নবীনগর', 'Nabinagar', 'nabinagar', 1),
  ('banchharampur', 'বাঞ্ছারামপুর', 'Banchharampur', 'banchharampur', 1),
  ('bijoynagar', 'বিজয়নগর', 'Bijoynagar', 'bijoynagar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'brahmanbaria' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: রাঙ্গামাটি জেলা (10টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('rangamati-sadar', 'রাঙ্গামাটি সদর', 'Rangamati Sadar', 'rangamati-sadar', 1),
  ('kaptai', 'কাপ্তাই', 'Kaptai', 'kaptai', 1),
  ('kawkhali', 'কাউখালী', 'Kawkhali', 'kawkhali', 1),
  ('baghaichhari', 'বাঘাইছড়ি', 'Baghaichhari', 'baghaichhari', 1),
  ('barkal', 'বরকল', 'Barkal', 'barkal', 1),
  ('langadu', 'লংগদু', 'Langadu', 'langadu', 1),
  ('rajasthali', 'রাজস্থলী', 'Rajasthali', 'rajasthali', 1),
  ('belaichhari', 'বিলাইছড়ি', 'Belaichhari', 'belaichhari', 1),
  ('jurachhari', 'জুরাছড়ি', 'Jurachhari', 'jurachhari', 1),
  ('naniarchar', 'নানিয়ারচর', 'Naniarchar', 'naniarchar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'rangamati' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নোয়াখালী জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('noakhali-sadar', 'নোয়াখালী সদর', 'Noakhali Sadar', 'noakhali-sadar', 1),
  ('companiganj', 'কোম্পানীগঞ্জ', 'Companiganj', 'companiganj', 1),
  ('begumganj', 'বেগমগঞ্জ', 'Begumganj', 'begumganj', 1),
  ('hatiya', 'হাতিয়া', 'Hatiya', 'hatiya', 1),
  ('subarnachar', 'সুবর্ণচর', 'Subarnachar', 'subarnachar', 1),
  ('kabirhat', 'কবিরহাট', 'Kabirhat', 'kabirhat', 1),
  ('senbag', 'সেনবাগ', 'Senbag', 'senbag', 1),
  ('chatkhil', 'চাটখিল', 'Chatkhil', 'chatkhil', 1),
  ('sonaimuri', 'সোনাইমুড়ী', 'Sonaimuri', 'sonaimuri', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'noakhali' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: চাঁদপুর জেলা (8টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('haimchar', 'হাইমচর', 'Haimchar', 'haimchar', 1),
  ('kachua', 'কচুয়া', 'Kachua', 'kachua', 1),
  ('shahrasti', 'শাহরাস্তি	', 'Shahrasti', 'shahrasti', 1),
  ('chandpur-sadar', 'চাঁদপুর সদর', 'Chandpur Sadar', 'chandpur-sadar', 1),
  ('matlab-dakkhin', 'মতলব দক্ষিণ', 'Matlab Dakkhin', 'matlab-dakkhin', 1),
  ('hajiganj', 'হাজীগঞ্জ', 'Hajiganj', 'hajiganj', 1),
  ('matlab-uttar', 'মতলব উত্তর', 'Matlab Uttar', 'matlab-uttar', 1),
  ('faridganj', 'ফরিদগঞ্জ', 'Faridganj', 'faridganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'chandpur' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: লক্ষ্মীপুর জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('lakshmipur-sadar', 'লক্ষ্মীপুর সদর', 'Lakshmipur Sadar', 'lakshmipur-sadar', 1),
  ('kamalnagar', 'কমলনগর', 'Kamalnagar', 'kamalnagar', 1),
  ('raipur', 'রায়পুর', 'Raipur', 'raipur', 1),
  ('ramgati', 'রামগতি', 'Ramgati', 'ramgati', 1),
  ('ramganj', 'রামগঞ্জ', 'Ramganj', 'ramganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'lakshmipur' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: চট্টগ্রাম জেলা (15টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('rangunia', 'রাঙ্গুনিয়া', 'Rangunia', 'rangunia', 1),
  ('sitakunda', 'সীতাকুন্ড', 'Sitakunda', 'sitakunda', 1),
  ('mirsarai', 'মীরসরাই', 'Mirsarai', 'mirsarai', 1),
  ('patiya', 'পটিয়া', 'Patiya', 'patiya', 1),
  ('sandwip', 'সন্দ্বীপ', 'Sandwip', 'sandwip', 1),
  ('banshkhali', 'বাঁশখালী', 'Banshkhali', 'banshkhali', 1),
  ('boalkhali', 'বোয়ালখালী', 'Boalkhali', 'boalkhali', 1),
  ('anwara', 'আনোয়ারা', 'Anwara', 'anwara', 1),
  ('chandanaish', 'চন্দনাইশ', 'Chandanaish', 'chandanaish', 1),
  ('satkania', 'সাতকানিয়া', 'Satkania', 'satkania', 1),
  ('lohagara', 'লোহাগাড়া', 'Lohagara', 'lohagara', 1),
  ('hathazari', 'হাটহাজারী', 'Hathazari', 'hathazari', 1),
  ('fatikchhari', 'ফটিকছড়ি', 'Fatikchhari', 'fatikchhari', 1),
  ('raozan', 'রাউজান', 'Raozan', 'raozan', 1),
  ('karnaphuli', 'কর্ণফুলী', 'Karnaphuli', 'karnaphuli', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'chattogram' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: কক্সবাজার জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('coxs-bazar-sadar', 'কক্সবাজার সদর', 'Coxs Bazar Sadar', 'coxs-bazar-sadar', 1),
  ('chakaria', 'চকরিয়া', 'Chakaria', 'chakaria', 1),
  ('kutubdia', 'কুতুবদিয়া', 'Kutubdia', 'kutubdia', 1),
  ('ukhia', 'উখিয়া', 'Ukhia', 'ukhia', 1),
  ('maheshkhali', 'মহেশখালী', 'Maheshkhali', 'maheshkhali', 1),
  ('pekua', 'পেকুয়া', 'Pekua', 'pekua', 1),
  ('ramu', 'রামু', 'Ramu', 'ramu', 1),
  ('teknaf', 'টেকনাফ', 'Teknaf', 'teknaf', 1),
  ('eidgaon', 'ঈদগাঁও', 'Eidgaon', 'eidgaon', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'coxs-bazar' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: খাগড়াছড়ি জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('khagrachhari-sadar', 'খাগড়াছড়ি সদর', 'Khagrachhari Sadar', 'khagrachhari-sadar', 1),
  ('dighinala', 'দিঘীনালা', 'Dighinala', 'dighinala', 1),
  ('panchhari', 'পানছড়ি', 'Panchhari', 'panchhari', 1),
  ('lakkhichhari', 'লক্ষীছড়ি', 'Lakkhichhari', 'lakkhichhari', 1),
  ('mahalchhari', 'মহালছড়ি', 'Mahalchhari', 'mahalchhari', 1),
  ('manikchhari', 'মানিকছড়ি', 'Manikchhari', 'manikchhari', 1),
  ('ramgarh', 'রামগড়', 'Ramgarh', 'ramgarh', 1),
  ('matiranga', 'মাটিরাঙ্গা', 'Matiranga', 'matiranga', 1),
  ('guimara', 'গুইমারা', 'Guimara', 'guimara', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'khagrachhari' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: বান্দরবান জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('bandarban-sadar', 'বান্দরবান সদর', 'Bandarban Sadar', 'bandarban-sadar', 1),
  ('alikadam', 'আলীকদম', 'Alikadam', 'alikadam', 1),
  ('naikkhongchhari', 'নাইক্ষ্যংছড়ি', 'Naikkhongchhari', 'naikkhongchhari', 1),
  ('rowangchhari', 'রোয়াংছড়ি', 'Rowangchhari', 'rowangchhari', 1),
  ('lama', 'লামা', 'Lama', 'lama', 1),
  ('ruma', 'রুমা', 'Ruma', 'ruma', 1),
  ('thanchi', 'থানচি', 'Thanchi', 'thanchi', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'bandarban' and dv.slug = 'chattogram' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: সিরাজগঞ্জ জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('belkuchi', 'বেলকুচি', 'Belkuchi', 'belkuchi', 1),
  ('chouhali', 'চৌহালি', 'Chouhali', 'chouhali', 1),
  ('kamarkhanda', 'কামারখন্দ', 'Kamarkhanda', 'kamarkhanda', 1),
  ('kazipur', 'কাজীপুর', 'Kazipur', 'kazipur', 1),
  ('rayganj', 'রায়গঞ্জ', 'Rayganj', 'rayganj', 1),
  ('shahjadpur', 'শাহজাদপুর', 'Shahjadpur', 'shahjadpur', 1),
  ('sirajganj-sadar', 'সিরাজগঞ্জ সদর', 'Sirajganj Sadar', 'sirajganj-sadar', 1),
  ('tarash', 'তাড়াশ', 'Tarash', 'tarash', 1),
  ('ullapara', 'উল্লাপাড়া', 'Ullapara', 'ullapara', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'sirajganj' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: পাবনা জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('sujanagar', 'সুজানগর', 'Sujanagar', 'sujanagar', 1),
  ('ishwardi', 'ঈশ্বরদী', 'Ishwardi', 'ishwardi', 1),
  ('bhangura', 'ভাঙ্গুড়া', 'Bhangura', 'bhangura', 1),
  ('pabna-sadar', 'পাবনা সদর', 'Pabna Sadar', 'pabna-sadar', 1),
  ('bera', 'বেড়া', 'Bera', 'bera', 1),
  ('atgharia', 'আটঘরিয়া', 'Atgharia', 'atgharia', 1),
  ('chatmohar', 'চাটমোহর', 'Chatmohar', 'chatmohar', 1),
  ('santhia', 'সাঁথিয়া', 'Santhia', 'santhia', 1),
  ('faridpur', 'ফরিদপুর', 'Faridpur', 'faridpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'pabna' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: বগুড়া জেলা (12টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('kahaloo', 'কাহালু', 'Kahaloo', 'kahaloo', 1),
  ('bogura-sadar', 'বগুড়া সদর', 'Bogura Sadar', 'bogura-sadar', 1),
  ('sariakandi', 'সারিয়াকান্দি', 'Sariakandi', 'sariakandi', 1),
  ('shajahanpur', 'শাজাহানপুর', 'Shajahanpur', 'shajahanpur', 1),
  ('dupchachia', 'দুপচাচিঁয়া', 'Dupchachia', 'dupchachia', 1),
  ('adamdighi', 'আদমদিঘি', 'Adamdighi', 'adamdighi', 1),
  ('nandigram', 'নন্দিগ্রাম', 'Nandigram', 'nandigram', 1),
  ('sonatala', 'সোনাতলা', 'Sonatala', 'sonatala', 1),
  ('dhunat', 'ধুনট', 'Dhunat', 'dhunat', 1),
  ('gabtali', 'গাবতলী', 'Gabtali', 'gabtali', 1),
  ('sherpur', 'শেরপুর', 'Sherpur', 'sherpur', 1),
  ('shibganj', 'শিবগঞ্জ', 'Shibganj', 'shibganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'bogura' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: রাজশাহী জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('paba', 'পবা', 'Paba', 'paba', 1),
  ('durgapur', 'দুর্গাপুর', 'Durgapur', 'durgapur', 1),
  ('mohanpur', 'মোহনপুর', 'Mohanpur', 'mohanpur', 1),
  ('charghat', 'চারঘাট', 'Charghat', 'charghat', 1),
  ('puthia', 'পুঠিয়া', 'Puthia', 'puthia', 1),
  ('bagha', 'বাঘা', 'Bagha', 'bagha', 1),
  ('godagari', 'গোদাগাড়ী', 'Godagari', 'godagari', 1),
  ('tanore', 'তানোর', 'Tanore', 'tanore', 1),
  ('bagmara', 'বাগমারা', 'Bagmara', 'bagmara', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'rajshahi' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নাটোর জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('natore-sadar', 'নাটোর সদর', 'Natore Sadar', 'natore-sadar', 1),
  ('singra', 'সিংড়া', 'Singra', 'singra', 1),
  ('baraigram', 'বড়াইগ্রাম', 'Baraigram', 'baraigram', 1),
  ('bagatipara', 'বাগাতিপাড়া', 'Bagatipara', 'bagatipara', 1),
  ('lalpur', 'লালপুর', 'Lalpur', 'lalpur', 1),
  ('gurudaspur', 'গুরুদাসপুর', 'Gurudaspur', 'gurudaspur', 1),
  ('naldanga', 'নলডাঙ্গা', 'Naldanga', 'naldanga', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'natore' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: জয়পুরহাট জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('akkelpur', 'আক্কেলপুর', 'Akkelpur', 'akkelpur', 1),
  ('kalai', 'কালাই', 'Kalai', 'kalai', 1),
  ('khetlal', 'ক্ষেতলাল', 'Khetlal', 'khetlal', 1),
  ('panchbibi', 'পাঁচবিবি', 'Panchbibi', 'panchbibi', 1),
  ('joypurhat-sadar', 'জয়পুরহাট সদর', 'Joypurhat Sadar', 'joypurhat-sadar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'joypurhat' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: চাঁপাইনবাবগঞ্জ জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('chapainawabganj-sadar', 'চাঁপাইনবাবগঞ্জ সদর', 'Chapainawabganj Sadar', 'chapainawabganj-sadar', 1),
  ('gomastapur', 'গোমস্তাপুর', 'Gomastapur', 'gomastapur', 1),
  ('nachole', 'নাচোল', 'Nachole', 'nachole', 1),
  ('bholahat', 'ভোলাহাট', 'Bholahat', 'bholahat', 1),
  ('shibganj', 'শিবগঞ্জ', 'Shibganj', 'shibganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'chapainababganj' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নওগাঁ জেলা (11টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('mahadebpur', 'মহাদেবপুর', 'Mahadebpur', 'mahadebpur', 1),
  ('badalgachhi', 'বদলগাছী', 'Badalgachhi', 'badalgachhi', 1),
  ('patnitala', 'পত্নিতলা', 'Patnitala', 'patnitala', 1),
  ('dhamoirhat', 'ধামইরহাট', 'Dhamoirhat', 'dhamoirhat', 1),
  ('niamatpur', 'নিয়ামতপুর', 'Niamatpur', 'niamatpur', 1),
  ('manda', 'মান্দা', 'Manda', 'manda', 1),
  ('atrai', 'আত্রাই', 'Atrai', 'atrai', 1),
  ('raninagar', 'রাণীনগর', 'Raninagar', 'raninagar', 1),
  ('naogaon-sadar', 'নওগাঁ সদর', 'Naogaon Sadar', 'naogaon-sadar', 1),
  ('porsha', 'পোরশা', 'Porsha', 'porsha', 1),
  ('sapahar', 'সাপাহার', 'Sapahar', 'sapahar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'naogaon' and dv.slug = 'rajshahi' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: যশোর জেলা (8টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('manirampur', 'মণিরামপুর', 'Manirampur', 'manirampur', 1),
  ('abhaynagar', 'অভয়নগর', 'Abhaynagar', 'abhaynagar', 1),
  ('bagharpara', 'বাঘারপাড়া', 'Bagharpara', 'bagharpara', 1),
  ('chaugachha', 'চৌগাছা', 'Chaugachha', 'chaugachha', 1),
  ('jhikargachha', 'ঝিকরগাছা', 'Jhikargachha', 'jhikargachha', 1),
  ('keshabpur', 'কেশবপুর', 'Keshabpur', 'keshabpur', 1),
  ('jashore-sadar', 'যশোর সদর', 'Jashore Sadar', 'jashore-sadar', 1),
  ('sharsha', 'শার্শা', 'Sharsha', 'sharsha', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'jashore' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: সাতক্ষীরা জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('ashashuni', 'আশাশুনি', 'Ashashuni', 'ashashuni', 1),
  ('debhata', 'দেবহাটা', 'Debhata', 'debhata', 1),
  ('kalaroa', 'কলারোয়া', 'Kalaroa', 'kalaroa', 1),
  ('satkhira-sadar', 'সাতক্ষীরা সদর', 'Satkhira Sadar', 'satkhira-sadar', 1),
  ('shyamnagar', 'শ্যামনগর', 'Shyamnagar', 'shyamnagar', 1),
  ('tala', 'তালা', 'Tala', 'tala', 1),
  ('kaliganj', 'কালিগঞ্জ', 'Kaliganj', 'kaliganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'satkhira' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মেহেরপুর জেলা (3টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('mujibnagar', 'মুজিবনগর', 'Mujibnagar', 'mujibnagar', 1),
  ('meherpur-sadar', 'মেহেরপুর সদর', 'Meherpur Sadar', 'meherpur-sadar', 1),
  ('gangni', 'গাংনী', 'Gangni', 'gangni', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'meherpur' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নড়াইল জেলা (3টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('narail-sadar', 'নড়াইল সদর', 'Narail Sadar', 'narail-sadar', 1),
  ('lohagara', 'লোহাগড়া', 'Lohagara', 'lohagara', 1),
  ('kalia', 'কালিয়া', 'Kalia', 'kalia', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'narail' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: চুয়াডাঙ্গা জেলা (4টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('chuadanga-sadar', 'চুয়াডাঙ্গা সদর', 'Chuadanga Sadar', 'chuadanga-sadar', 1),
  ('alamdanga', 'আলমডাঙ্গা', 'Alamdanga', 'alamdanga', 1),
  ('damurhuda', 'দামুড়হুদা', 'Damurhuda', 'damurhuda', 1),
  ('jibannagar', 'জীবননগর', 'Jibannagar', 'jibannagar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'chuadanga' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: কুষ্টিয়া জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('kushtia-sadar', 'কুষ্টিয়া সদর', 'Kushtia Sadar', 'kushtia-sadar', 1),
  ('kumarkhali', 'কুমারখালী', 'Kumarkhali', 'kumarkhali', 1),
  ('khoksa', 'খোকসা', 'Khoksa', 'khoksa', 1),
  ('mirpur', 'মিরপুর', 'Mirpur', 'mirpur', 1),
  ('daulatpur', 'দৌলতপুর', 'Daulatpur', 'daulatpur', 1),
  ('bheramara', 'ভেড়ামারা', 'Bheramara', 'bheramara', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'kushtia' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মাগুরা জেলা (4টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('shalikha', 'শালিখা', 'Shalikha', 'shalikha', 1),
  ('sreepur', 'শ্রীপুর', 'Sreepur', 'sreepur', 1),
  ('magura-sadar', 'মাগুরা সদর', 'Magura Sadar', 'magura-sadar', 1),
  ('mohammadpur', 'মহম্মদপুর', 'Mohammadpur', 'mohammadpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'magura' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: খুলনা জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('paikgachha', 'পাইকগাছা', 'Paikgachha', 'paikgachha', 1),
  ('phultala', 'ফুলতলা', 'Phultala', 'phultala', 1),
  ('dighalia', 'দিঘলিয়া', 'Dighalia', 'dighalia', 1),
  ('rupsa', 'রূপসা', 'Rupsa', 'rupsa', 1),
  ('terokhada', 'তেরখাদা', 'Terokhada', 'terokhada', 1),
  ('dumuria', 'ডুমুরিয়া', 'Dumuria', 'dumuria', 1),
  ('batiaghata', 'বটিয়াঘাটা', 'Batiaghata', 'batiaghata', 1),
  ('dacope', 'দাকোপ', 'Dacope', 'dacope', 1),
  ('koyra', 'কয়রা', 'Koyra', 'koyra', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'khulna' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: বাগেরহাট জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('fakirhat', 'ফকিরহাট', 'Fakirhat', 'fakirhat', 1),
  ('bagerhat-sadar', 'বাগেরহাট সদর', 'Bagerhat Sadar', 'bagerhat-sadar', 1),
  ('mollahat', 'মোল্লাহাট', 'Mollahat', 'mollahat', 1),
  ('sharankhola', 'শরণখোলা', 'Sharankhola', 'sharankhola', 1),
  ('rampal', 'রামপাল', 'Rampal', 'rampal', 1),
  ('morelganj', 'মোড়েলগঞ্জ', 'Morelganj', 'morelganj', 1),
  ('kachua', 'কচুয়া', 'Kachua', 'kachua', 1),
  ('mongla', 'মোংলা', 'Mongla', 'mongla', 1),
  ('chitalmari', 'চিতলমারী', 'Chitalmari', 'chitalmari', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'bagerhat' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ঝিনাইদহ জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('jhenaidah-sadar', 'ঝিনাইদহ সদর', 'Jhenaidah Sadar', 'jhenaidah-sadar', 1),
  ('shailkupa', 'শৈলকুপা', 'Shailkupa', 'shailkupa', 1),
  ('harinakundu', 'হরিণাকুন্ডু', 'Harinakundu', 'harinakundu', 1),
  ('kaliganj', 'কালীগঞ্জ', 'Kaliganj', 'kaliganj', 1),
  ('kotchandpur', 'কোটচাঁদপুর', 'Kotchandpur', 'kotchandpur', 1),
  ('maheshpur', 'মহেশপুর', 'Maheshpur', 'maheshpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'jhenaidah' and dv.slug = 'khulna' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ঝালকাঠি জেলা (4টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('jhalokathi-sadar', 'ঝালকাঠি সদর', 'Jhalokathi Sadar', 'jhalokathi-sadar', 1),
  ('kanthalia', 'কাঠালিয়া', 'Kanthalia', 'kanthalia', 1),
  ('nalchhity', 'নলছিটি', 'Nalchhity', 'nalchhity', 1),
  ('rajapur', 'রাজাপুর', 'Rajapur', 'rajapur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'jhalokati' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: পটুয়াখালী জেলা (8টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('bauphal', 'বাউফল', 'Bauphal', 'bauphal', 1),
  ('patuakhali-sadar', 'পটুয়াখালী সদর', 'Patuakhali Sadar', 'patuakhali-sadar', 1),
  ('dumki', 'দুমকি', 'Dumki', 'dumki', 1),
  ('dashmina', 'দশমিনা', 'Dashmina', 'dashmina', 1),
  ('kalapara', 'কলাপাড়া', 'Kalapara', 'kalapara', 1),
  ('mirzaganj', 'মির্জাগঞ্জ', 'Mirzaganj', 'mirzaganj', 1),
  ('galachipa', 'গলাচিপা', 'Galachipa', 'galachipa', 1),
  ('rangabali', 'রাঙ্গাবালী', 'Rangabali', 'rangabali', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'patuakhali' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: পিরোজপুর জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('pirojpur-sadar', 'পিরোজপুর সদর', 'Pirojpur Sadar', 'pirojpur-sadar', 1),
  ('nazirpur', 'নাজিরপুর', 'Nazirpur', 'nazirpur', 1),
  ('kawkhali', 'কাউখালী', 'Kawkhali', 'kawkhali', 1),
  ('indurkani', 'ইন্দুরকানী', 'Indurkani', 'indurkani', 1),
  ('bhandaria', 'ভান্ডারিয়া', 'Bhandaria', 'bhandaria', 1),
  ('mathbaria', 'মঠবাড়ীয়া', 'Mathbaria', 'mathbaria', 1),
  ('nesarabad-swarupkathi', 'নেছারাবাদ', 'Nesarabad (Swarupkathi)', 'nesarabad-swarupkathi', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'pirojpur' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: বরিশাল জেলা (10টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('barishal-sadar-kotwali', 'বরিশাল সদর', 'Barishal Sadar (Kotwali)', 'barishal-sadar-kotwali', 1),
  ('bakerganj', 'বাকেরগঞ্জ', 'Bakerganj', 'bakerganj', 1),
  ('babuganj', 'বাবুগঞ্জ', 'Babuganj', 'babuganj', 1),
  ('ujirpur', 'উজিরপুর', 'Ujirpur', 'ujirpur', 1),
  ('banaripara', 'বানারীপাড়া', 'Banaripara', 'banaripara', 1),
  ('gaurnadi', 'গৌরনদী', 'Gaurnadi', 'gaurnadi', 1),
  ('agailjhara', 'আগৈলঝাড়া', 'Agailjhara', 'agailjhara', 1),
  ('mehendiganj', 'মেহেন্দিগঞ্জ', 'Mehendiganj', 'mehendiganj', 1),
  ('muladi', 'মুলাদী', 'Muladi', 'muladi', 1),
  ('hijla', 'হিজলা', 'Hijla', 'hijla', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'barishal' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ভোলা জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('bhola-sadar', 'ভোলা সদর', 'Bhola Sadar', 'bhola-sadar', 1),
  ('borhanuddin', 'বোরহান উদ্দিন', 'Borhanuddin', 'borhanuddin', 1),
  ('charfasson', 'চরফ্যাশন', 'Charfasson', 'charfasson', 1),
  ('daulatkhan', 'দৌলতখান', 'Daulatkhan', 'daulatkhan', 1),
  ('monpura', 'মনপুরা', 'Monpura', 'monpura', 1),
  ('tazumuddin', 'তজুমদ্দিন', 'Tazumuddin', 'tazumuddin', 1),
  ('lalmohan', 'লালমোহন', 'Lalmohan', 'lalmohan', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'bhola' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: বরগুনা জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('amtali', 'আমতলী', 'Amtali', 'amtali', 1),
  ('barguna-sadar', 'বরগুনা সদর', 'Barguna Sadar', 'barguna-sadar', 1),
  ('betagi', 'বেতাগী', 'Betagi', 'betagi', 1),
  ('bamna', 'বামনা', 'Bamna', 'bamna', 1),
  ('patharghata', 'পাথরঘাটা', 'Patharghata', 'patharghata', 1),
  ('taltali', 'তালতলি', 'Taltali', 'taltali', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'barguna' and dv.slug = 'barishal' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: সিলেট জেলা (13টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('balaganj', 'বালাগঞ্জ', 'Balaganj', 'balaganj', 1),
  ('beanibazar', 'বিয়ানীবাজার', 'Beanibazar', 'beanibazar', 1),
  ('bishwanath', 'বিশ্বনাথ', 'Bishwanath', 'bishwanath', 1),
  ('companiganj', 'কোম্পানীগঞ্জ', 'Companiganj', 'companiganj', 1),
  ('fenchuganj', 'ফেঞ্চুগঞ্জ', 'Fenchuganj', 'fenchuganj', 1),
  ('golapganj', 'গোলাপগঞ্জ', 'Golapganj', 'golapganj', 1),
  ('gowainghat', 'গোয়াইনঘাট', 'Gowainghat', 'gowainghat', 1),
  ('jaintapur', 'জৈন্তাপুর', 'Jaintapur', 'jaintapur', 1),
  ('kanaighat', 'কানাইঘাট', 'Kanaighat', 'kanaighat', 1),
  ('sylhet-sadar', 'সিলেট সদর', 'Sylhet Sadar', 'sylhet-sadar', 1),
  ('zakiganj', 'জকিগঞ্জ', 'Zakiganj', 'zakiganj', 1),
  ('dakkhin-surma', 'দক্ষিণ সুরমা', 'Dakkhin Surma', 'dakkhin-surma', 1),
  ('osmaninagar', 'ওসমানী নগর', 'Osmaninagar', 'osmaninagar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'sylhet' and dv.slug = 'sylhet' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মৌলভীবাজার জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('baralekha', 'বড়লেখা', 'Baralekha', 'baralekha', 1),
  ('kamalganj', 'কমলগঞ্জ', 'Kamalganj', 'kamalganj', 1),
  ('kulaura', 'কুলাউড়া', 'Kulaura', 'kulaura', 1),
  ('moulvibazar-sadar', 'মৌলভীবাজার সদর', 'Moulvibazar Sadar', 'moulvibazar-sadar', 1),
  ('rajnagar', 'রাজনগর', 'Rajnagar', 'rajnagar', 1),
  ('sreemangal', 'শ্রীমঙ্গল', 'Sreemangal', 'sreemangal', 1),
  ('juri', 'জুড়ী', 'Juri', 'juri', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'moulvibazar' and dv.slug = 'sylhet' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: হবিগঞ্জ জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('nabiganj', 'নবীগঞ্জ', 'Nabiganj', 'nabiganj', 1),
  ('bahubal', 'বাহুবল', 'Bahubal', 'bahubal', 1),
  ('ajmiriganj', 'আজমিরীগঞ্জ', 'Ajmiriganj', 'ajmiriganj', 1),
  ('baniachong', 'বানিয়াচং', 'Baniachong', 'baniachong', 1),
  ('lakhai', 'লাখাই', 'Lakhai', 'lakhai', 1),
  ('chunarughat', 'চুনারুঘাট', 'Chunarughat', 'chunarughat', 1),
  ('habiganj-sadar', 'হবিগঞ্জ সদর', 'Habiganj Sadar', 'habiganj-sadar', 1),
  ('madhabpur', 'মাধবপুর', 'Madhabpur', 'madhabpur', 1),
  ('shayestaganj', 'শায়েস্তাগঞ্জ', 'Shayestaganj', 'shayestaganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'habiganj' and dv.slug = 'sylhet' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: সুনামগঞ্জ জেলা (12টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('sunamganj-sadar', 'সুনামগঞ্জ সদর', 'Sunamganj Sadar', 'sunamganj-sadar', 1),
  ('shantiganj', 'শান্তিগঞ্জ', 'Shantiganj', 'shantiganj', 1),
  ('bishwambharpur', 'বিশ্বম্ভরপুর', 'Bishwambharpur', 'bishwambharpur', 1),
  ('chhatak', 'ছাতক', 'Chhatak', 'chhatak', 1),
  ('jagannathpur', 'জগন্নাথপুর', 'Jagannathpur', 'jagannathpur', 1),
  ('dowarabazar', 'দোয়ারাবাজার', 'Dowarabazar', 'dowarabazar', 1),
  ('tahirpur', 'তাহিরপুর', 'Tahirpur', 'tahirpur', 1),
  ('dharmapasha', 'ধর্মপাশা', 'Dharmapasha', 'dharmapasha', 1),
  ('jamalganj', 'জামালগঞ্জ', 'Jamalganj', 'jamalganj', 1),
  ('shalla', 'শাল্লা', 'Shalla', 'shalla', 1),
  ('derai', 'দিরাই', 'Derai', 'derai', 1),
  ('madhyanagar', 'মধ্যনগর', 'Madhyanagar', 'madhyanagar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'sunamganj' and dv.slug = 'sylhet' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নরসিংদী জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('belabo', 'বেলাবো', 'Belabo', 'belabo', 1),
  ('manohardi', 'মনোহরদী', 'Manohardi', 'manohardi', 1),
  ('narsingdi-sadar', 'নরসিংদী সদর', 'Narsingdi Sadar', 'narsingdi-sadar', 1),
  ('palash', 'পলাশ', 'Palash', 'palash', 1),
  ('raipura', 'রায়পুরা', 'Raipura', 'raipura', 1),
  ('shibpur', 'শিবপুর', 'Shibpur', 'shibpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'narsingdi' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: গাজীপুর জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('kaliganj', 'কালীগঞ্জ', 'Kaliganj', 'kaliganj', 1),
  ('kaliakair', 'কালিয়াকৈর', 'Kaliakair', 'kaliakair', 1),
  ('kapasia', 'কাপাসিয়া', 'Kapasia', 'kapasia', 1),
  ('gazipur-sadar', 'গাজীপুর সদর', 'Gazipur Sadar', 'gazipur-sadar', 1),
  ('sreepur', 'শ্রীপুর', 'Sreepur', 'sreepur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'gazipur' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: শরীয়তপুর জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('shariatpur-sadar', 'শরিয়তপুর সদর', 'Shariatpur Sadar', 'shariatpur-sadar', 1),
  ('naria', 'নড়িয়া', 'Naria', 'naria', 1),
  ('zajira', 'জাজিরা', 'Zajira', 'zajira', 1),
  ('gosairhat', 'গোসাইরহাট', 'Gosairhat', 'gosairhat', 1),
  ('bhedarganj', 'ভেদরগঞ্জ', 'Bhedarganj', 'bhedarganj', 1),
  ('damudya', 'ডামুড্যা', 'Damudya', 'damudya', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'shariatpur' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নারায়ণগঞ্জ জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('araihazar', 'আড়াইহাজার', 'Araihazar', 'araihazar', 1),
  ('bandar', 'বন্দর', 'Bandar', 'bandar', 1),
  ('narayanganj-sadar', 'নারায়নগঞ্জ সদর', 'Narayanganj Sadar', 'narayanganj-sadar', 1),
  ('rupganj', 'রূপগঞ্জ', 'Rupganj', 'rupganj', 1),
  ('sonargaon', 'সোনারগাঁ', 'Sonargaon', 'sonargaon', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'narayanganj' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: টাঙ্গাইল জেলা (12টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('basail', 'বাসাইল', 'Basail', 'basail', 1),
  ('bhuanpur', 'ভুয়াপুর', 'Bhuanpur', 'bhuanpur', 1),
  ('delduar', 'দেলদুয়ার', 'Delduar', 'delduar', 1),
  ('ghatail', 'ঘাটাইল', 'Ghatail', 'ghatail', 1),
  ('gopalpur', 'গোপালপুর', 'Gopalpur', 'gopalpur', 1),
  ('madhupur', 'মধুপুর', 'Madhupur', 'madhupur', 1),
  ('mirzapur', 'মির্জাপুর', 'Mirzapur', 'mirzapur', 1),
  ('nagarpur', 'নাগরপুর', 'Nagarpur', 'nagarpur', 1),
  ('sakhipur', 'সখিপুর', 'Sakhipur', 'sakhipur', 1),
  ('tangail-sadar', 'টাঙ্গাইল সদর', 'Tangail Sadar', 'tangail-sadar', 1),
  ('kalihati', 'কালিহাতী', 'Kalihati', 'kalihati', 1),
  ('dhanbari', 'ধনবাড়ী', 'Dhanbari', 'dhanbari', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'tangail' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: কিশোরগঞ্জ জেলা (13টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('itna', 'ইটনা', 'Itna', 'itna', 1),
  ('katiadi', 'কটিয়াদী', 'Katiadi', 'katiadi', 1),
  ('bhairab', 'ভৈরব', 'Bhairab', 'bhairab', 1),
  ('tarail', 'তাড়াইল', 'Tarail', 'tarail', 1),
  ('hossainpur', 'হোসেনপুর', 'Hossainpur', 'hossainpur', 1),
  ('pakundia', 'পাকুন্দিয়া', 'Pakundia', 'pakundia', 1),
  ('kuliarchar', 'কুলিয়ারচর', 'Kuliarchar', 'kuliarchar', 1),
  ('kishoreganj-sadar', 'কিশোরগঞ্জ সদর', 'Kishoreganj Sadar', 'kishoreganj-sadar', 1),
  ('karimganj', 'করিমগঞ্জ', 'Karimganj', 'karimganj', 1),
  ('bajitpur', 'বাজিতপুর', 'Bajitpur', 'bajitpur', 1),
  ('austagram', 'অষ্টগ্রাম', 'Austagram', 'austagram', 1),
  ('mithamain', 'মিঠামইন', 'Mithamain', 'mithamain', 1),
  ('nikli', 'নিকলী', 'Nikli', 'nikli', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'kishoreganj' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মানিকগঞ্জ জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('harirampur', 'হরিরামপুর', 'Harirampur', 'harirampur', 1),
  ('saturia', 'সাটুরিয়া', 'Saturia', 'saturia', 1),
  ('manikganj-sadar', 'মানিকগঞ্জ সদর', 'Manikganj Sadar', 'manikganj-sadar', 1),
  ('ghior', 'ঘিওর', 'Ghior', 'ghior', 1),
  ('shibalay', 'শিবালয়', 'Shibalay', 'shibalay', 1),
  ('daulatpur', 'দৌলতপুর', 'Daulatpur', 'daulatpur', 1),
  ('singair', 'সিংগাইর', 'Singair', 'singair', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'manikganj' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ঢাকা জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('savar', 'সাভার', 'Savar', 'savar', 1),
  ('dhamrai', 'ধামরাই', 'Dhamrai', 'dhamrai', 1),
  ('keraniganj', 'কেরাণীগঞ্জ', 'Keraniganj', 'keraniganj', 1),
  ('nawabganj', 'নবাবগঞ্জ', 'Nawabganj', 'nawabganj', 1),
  ('dohar', 'দোহার', 'Dohar', 'dohar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'dhaka' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মুন্সিগঞ্জ জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('munshiganj-sadar', 'মুন্সিগঞ্জ সদর', 'Munshiganj Sadar', 'munshiganj-sadar', 1),
  ('sreenagar', 'শ্রীনগর', 'Sreenagar', 'sreenagar', 1),
  ('sirajdikhan', 'সিরাজদিখান', 'Sirajdikhan', 'sirajdikhan', 1),
  ('louhajang', 'লৌহজং', 'Louhajang', 'louhajang', 1),
  ('gazaria', 'গজারিয়া', 'Gazaria', 'gazaria', 1),
  ('tongibari', 'টংগীবাড়ি', 'Tongibari', 'tongibari', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'munshiganj' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: রাজবাড়ী জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('rajbari-sadar', 'রাজবাড়ী সদর', 'Rajbari Sadar', 'rajbari-sadar', 1),
  ('goalanda', 'গোয়ালন্দ', 'Goalanda', 'goalanda', 1),
  ('pangsha', 'পাংশা', 'Pangsha', 'pangsha', 1),
  ('baliakandi', 'বালিয়াকান্দি', 'Baliakandi', 'baliakandi', 1),
  ('kalukhali', 'কালুখালী', 'Kalukhali', 'kalukhali', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'rajbari' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: মাদারীপুর জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('madaripur-sadar', 'মাদারীপুর সদর', 'Madaripur Sadar', 'madaripur-sadar', 1),
  ('shibchar', 'শিবচর', 'Shibchar', 'shibchar', 1),
  ('kalkini', 'কালকিনি', 'Kalkini', 'kalkini', 1),
  ('rajoir', 'রাজৈর', 'Rajoir', 'rajoir', 1),
  ('dasar', 'ডাসার', 'Dasar', 'dasar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'madaripur' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: গোপালগঞ্জ জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('gopalganj-sadar', 'গোপালগঞ্জ সদর', 'Gopalganj Sadar', 'gopalganj-sadar', 1),
  ('kashiani', 'কাশিয়ানী', 'Kashiani', 'kashiani', 1),
  ('tungipara', 'টুংগীপাড়া', 'Tungipara', 'tungipara', 1),
  ('kotalipara', 'কোটালীপাড়া', 'Kotalipara', 'kotalipara', 1),
  ('muksudpur', 'মুকসুদপুর', 'Muksudpur', 'muksudpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'gopalganj' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ফরিদপুর জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('faridpur-sadar', 'ফরিদপুর সদর', 'Faridpur Sadar', 'faridpur-sadar', 1),
  ('alfadanga', 'আলফাডাঙ্গা', 'Alfadanga', 'alfadanga', 1),
  ('boalmari', 'বোয়ালমারী', 'Boalmari', 'boalmari', 1),
  ('sadarpur', 'সদরপুর', 'Sadarpur', 'sadarpur', 1),
  ('nagarkanda', 'নগরকান্দা', 'Nagarkanda', 'nagarkanda', 1),
  ('bhanga', 'ভাঙ্গা', 'Bhanga', 'bhanga', 1),
  ('char-bhadrasan', 'চরভদ্রাসন', 'Char Bhadrasan', 'char-bhadrasan', 1),
  ('madhukhali', 'মধুখালী', 'Madhukhali', 'madhukhali', 1),
  ('saltha', 'সালথা', 'Saltha', 'saltha', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'faridpur' and dv.slug = 'dhaka' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: পঞ্চগড় জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('panchagarh-sadar', 'পঞ্চগড় সদর', 'Panchagarh Sadar', 'panchagarh-sadar', 1),
  ('debiganj', 'দেবীগঞ্জ', 'Debiganj', 'debiganj', 1),
  ('boda', 'বোদা', 'Boda', 'boda', 1),
  ('atowari', 'আটোয়ারী', 'Atowari', 'atowari', 1),
  ('tentulia', 'তেতুলিয়া', 'Tentulia', 'tentulia', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'panchagarh' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: দিনাজপুর জেলা (13টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('nababganj', 'নবাবগঞ্জ', 'Nababganj', 'nababganj', 1),
  ('birganj', 'বীরগঞ্জ', 'Birganj', 'birganj', 1),
  ('ghoraghat', 'ঘোড়াঘাট', 'Ghoraghat', 'ghoraghat', 1),
  ('birampur', 'বিরামপুর', 'Birampur', 'birampur', 1),
  ('parbatipur', 'পার্বতীপুর', 'Parbatipur', 'parbatipur', 1),
  ('bochaganj', 'বোচাগঞ্জ', 'Bochaganj', 'bochaganj', 1),
  ('kaharole', 'কাহারোল', 'Kaharole', 'kaharole', 1),
  ('fulbari', 'ফুলবাড়ী', 'Fulbari', 'fulbari', 1),
  ('dinajpur-sadar', 'দিনাজপুর সদর', 'Dinajpur Sadar', 'dinajpur-sadar', 1),
  ('hakimpur', 'হাকিমপুর', 'Hakimpur', 'hakimpur', 1),
  ('khansama', 'খানসামা', 'Khansama', 'khansama', 1),
  ('birol', 'বিরল', 'Birol', 'birol', 1),
  ('chirirbandar', 'চিরিরবন্দর', 'Chirirbandar', 'chirirbandar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'dinajpur' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: লালমনিরহাট জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('lalmonirhat-sadar', 'লালমনিরহাট সদর', 'Lalmonirhat Sadar', 'lalmonirhat-sadar', 1),
  ('kaliganj', 'কালীগঞ্জ', 'Kaliganj', 'kaliganj', 1),
  ('hatibandha', 'হাতীবান্ধা', 'Hatibandha', 'hatibandha', 1),
  ('patgram', 'পাটগ্রাম', 'Patgram', 'patgram', 1),
  ('aditmari', 'আদিতমারী', 'Aditmari', 'aditmari', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'lalmonirhat' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নীলফামারী জেলা (6টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('saidpur', 'সৈয়দপুর', 'Saidpur', 'saidpur', 1),
  ('domar', 'ডোমার', 'Domar', 'domar', 1),
  ('dimla', 'ডিমলা', 'Dimla', 'dimla', 1),
  ('jaldhaka', 'জলঢাকা', 'Jaldhaka', 'jaldhaka', 1),
  ('kishoreganj', 'কিশোরগঞ্জ', 'Kishoreganj', 'kishoreganj', 1),
  ('nilphamari-sadar', 'নীলফামারী সদর', 'Nilphamari Sadar', 'nilphamari-sadar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'nilphamari' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: গাইবান্ধা জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('sadullapur', 'সাদুল্লাপুর', 'Sadullapur', 'sadullapur', 1),
  ('gaibandha-sadar', 'গাইবান্ধা সদর', 'Gaibandha Sadar', 'gaibandha-sadar', 1),
  ('palashbari', 'পলাশবাড়ী', 'Palashbari', 'palashbari', 1),
  ('saghata', 'সাঘাটা', 'Saghata', 'saghata', 1),
  ('gobindaganj', 'গোবিন্দগঞ্জ', 'Gobindaganj', 'gobindaganj', 1),
  ('sundarganj', 'সুন্দরগঞ্জ', 'Sundarganj', 'sundarganj', 1),
  ('fulchhari', 'ফুলছড়ি', 'Fulchhari', 'fulchhari', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'gaibandha' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ঠাকুরগাঁও জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('thakurgaon-sadar', 'ঠাকুরগাঁও সদর', 'Thakurgaon Sadar', 'thakurgaon-sadar', 1),
  ('pirganj', 'পীরগঞ্জ', 'Pirganj', 'pirganj', 1),
  ('ranishankail', 'রাণীশংকৈল', 'Ranishankail', 'ranishankail', 1),
  ('haripur', 'হরিপুর', 'Haripur', 'haripur', 1),
  ('baliadangi', 'বালিয়াডাঙ্গী', 'Baliadangi', 'baliadangi', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'thakurgaon' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: রংপুর জেলা (8টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('rangpur-sadar', 'রংপুর সদর', 'Rangpur Sadar', 'rangpur-sadar', 1),
  ('gangachara', 'গংগাচড়া', 'Gangachara', 'gangachara', 1),
  ('taraganj', 'তারাগঞ্জ', 'Taraganj', 'taraganj', 1),
  ('badarganj', 'বদরগঞ্জ', 'Badarganj', 'badarganj', 1),
  ('mithapukur', 'মিঠাপুকুর', 'Mithapukur', 'mithapukur', 1),
  ('pirganj', 'পীরগঞ্জ', 'Pirganj', 'pirganj', 1),
  ('kaunia', 'কাউনিয়া', 'Kaunia', 'kaunia', 1),
  ('pirgachha', 'পীরগাছা', 'Pirgachha', 'pirgachha', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'rangpur' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: কুড়িগ্রাম জেলা (9টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('kurigram-sadar', 'কুড়িগ্রাম সদর', 'Kurigram Sadar', 'kurigram-sadar', 1),
  ('nageshwari', 'নাগেশ্বরী', 'Nageshwari', 'nageshwari', 1),
  ('bhurungamari', 'ভুরুঙ্গামারী', 'Bhurungamari', 'bhurungamari', 1),
  ('phulbari', 'ফুলবাড়ী', 'Phulbari', 'phulbari', 1),
  ('rajarhat', 'রাজারহাট', 'Rajarhat', 'rajarhat', 1),
  ('ulipur', 'উলিপুর', 'Ulipur', 'ulipur', 1),
  ('chilmari', 'চিলমারী', 'Chilmari', 'chilmari', 1),
  ('roumari', 'রৌমারী', 'Roumari', 'roumari', 1),
  ('rajibpur', 'চর রাজিবপুর', 'Rajibpur', 'rajibpur', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'kurigram' and dv.slug = 'rangpur' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: শেরপুর জেলা (5টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('sherpur-sadar', 'শেরপুর সদর', 'Sherpur Sadar', 'sherpur-sadar', 1),
  ('nalitabari', 'নালিতাবাড়ী', 'Nalitabari', 'nalitabari', 1),
  ('sreebardi', 'শ্রীবরদী', 'Sreebardi', 'sreebardi', 1),
  ('nakla', 'নকলা', 'Nakla', 'nakla', 1),
  ('jhenaigati', 'ঝিনাইগাতী', 'Jhenaigati', 'jhenaigati', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'sherpur' and dv.slug = 'mymensingh' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: ময়মনসিংহ জেলা (12টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('fulbaria', 'ফুলবাড়ীয়া', 'Fulbaria', 'fulbaria', 1),
  ('trishal', 'ত্রিশাল', 'Trishal', 'trishal', 1),
  ('bhaluka', 'ভালুকা', 'Bhaluka', 'bhaluka', 1),
  ('muktagachha', 'মুক্তাগাছা', 'Muktagachha', 'muktagachha', 1),
  ('dhobaura', 'ধোবাউড়া', 'Dhobaura', 'dhobaura', 1),
  ('phulpur', 'ফুলপুর', 'Fulpur', 'phulpur', 1),
  ('haluaghat', 'হালুয়াঘাট', 'Haluaghat', 'haluaghat', 1),
  ('gouripur', 'গৌরীপুর', 'Gouripur', 'gouripur', 1),
  ('gaffargaon', 'গফরগাঁও', 'Gafargaon', 'gaffargaon', 1),
  ('ishwarganj', 'ঈশ্বরগঞ্জ', 'Ishwarganj', 'ishwarganj', 1),
  ('nandail', 'নান্দাইল', 'Nandail', 'nandail', 1),
  ('tarakanda', 'তারাকান্দা', 'Tarakanda', 'tarakanda', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'mymensingh' and dv.slug = 'mymensingh' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: জামালপুর জেলা (7টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('jamalpur-sadar', 'জামালপুর সদর', 'Jamalpur Sadar', 'jamalpur-sadar', 1),
  ('melandaha', 'মেলান্দহ', 'Melandaha', 'melandaha', 1),
  ('islampur', 'ইসলামপুর', 'Islampur', 'islampur', 1),
  ('dewanganj', 'দেওয়ানগঞ্জ', 'Dewanganj', 'dewanganj', 1),
  ('sarishabari', 'সরিষাবাড়ী', 'Sarishabari', 'sarishabari', 1),
  ('madarganj', 'মাদারগঞ্জ', 'Madarganj', 'madarganj', 1),
  ('bakshiganj', 'বকশীগঞ্জ', 'Bakshiganj', 'bakshiganj', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'jamalpur' and dv.slug = 'mymensingh' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);

-- থানা: নেত্রকোণা জেলা (10টি — উপজেলার নামেই মডেল থানা)
insert into thanas (upazila_id, name_bn, name_en, slug, sort_order)
select u.id, v.name_bn, v.name_en, v.slug, v.sort_order
from upazilas u
join districts di on di.id = u.district_id
join divisions dv on dv.id = di.division_id
join (values
  ('barhatta', 'বারহাট্টা', 'Barhatta', 'barhatta', 1),
  ('durgapur', 'দুর্গাপুর', 'Durgapur', 'durgapur', 1),
  ('kendua', 'কেন্দুয়া', 'Kendua', 'kendua', 1),
  ('atpara', 'আটপাড়া', 'Atpara', 'atpara', 1),
  ('madan', 'মদন', 'Madan', 'madan', 1),
  ('khaliajuri', 'খালিয়াজুরী', 'Khaliajuri', 'khaliajuri', 1),
  ('kalmakanda', 'কলমাকান্দা', 'Kalmakanda', 'kalmakanda', 1),
  ('mohanganj', 'মোহনগঞ্জ', 'Mohanganj', 'mohanganj', 1),
  ('purbadhala', 'পূর্বধলা', 'Purbadhala', 'purbadhala', 1),
  ('netrakona-sadar', 'নেত্রকোণা সদর', 'Netrakona Sadar', 'netrakona-sadar', 1)
) as v(upazila_slug, name_bn, name_en, slug, sort_order) on true
where di.slug = 'netrokona' and dv.slug = 'mymensingh' and u.slug = v.upazila_slug
and not exists (select 1 from thanas x where x.upazila_id = u.id and x.slug = v.slug);
