# টেস্ট-দাম ও ফার্মেসি তালিকা Supabase-এ নেওয়ার পরিকল্পনা (শুধু পরিকল্পনা — করা হয়নি)

## কেন
এখন ২৬,৩৭০ টেস্ট-দাম ও ৩,৭৫৪ ফার্মেসি JSON ফাইল থেকে মেমরিতে লোড হয়; প্রতিটি নতুন ইনস্ট্যান্সে ফাইল পার্স হয় এবং প্রতিটি খোঁজা Node-এর CPU খায়।
ডেটাবেসে নিলে খোঁজা SQL ইনডেক্সে হবে, Vercel Active CPU প্রায় শূন্যের কাছে নামবে।

## টেবিল
- `health_test_prices(id bigint pk, facility_id, test_name, common_name, category, price numeric, division_id, district_id, upazila_id, sk text, source, collected_at)`
- `health_pharmacies(id bigint pk, name, nk text, address, division_id, district_id, upazila_id, kind, sk text, source)`
- `sk` = `skeleton()` ফল (ডেটা ঢোকানোর সময় একবার), `nk` = স্বাভাবিকীকৃত নাম।
- আচরণ না বদলাতে `sk` ও `lib/search-match.ts`-এর নিয়ম একই রাখতে হবে (ইনসার্ট স্ক্রিপ্ট TypeScript থেকেই `skeleton()` চালাবে)।

## ইনডেক্স
- `pg_trgm` এক্সটেনশন + `GIN (sk gin_trgm_ops)` এবং `GIN (lower(test_name) gin_trgm_ops)` — অংশ-মিল ও টাইপো-সহনশীল খোঁজা।
- `(district_id, category, price, id)` ও `(facility_id, price, id)` — ফিল্টার + keyset পেজিং।
- মোট গণনা: ছোট ক্যাশ টেবিল/materialized view (OFFSET বা COUNT(*) নয়)।

## কোয়েরি
- `q` ≥ ৩ অক্ষর (বর্তমান নিয়মই): `WHERE sk % ... OR sk ILIKE '%tok%'` + `ORDER BY price, id` + `LIMIT 17`।
- পেজিং: keyset `(price, id) > ($p, $id)`; বর্তমান `offset ≤ ২০০০` সীমা বদলে কার্সার হবে।
- RPC ফাংশন `search_test_prices(...)` — API শুধু একটি কল করবে; RLS: শুধু পড়া, anon সিলেক্ট।

## অ্যাডমিন ওভাররাইড
- এখন `health_overrides` (লুকানো/যাচাইকৃত/সম্পাদিত) আলাদা স্তর। নতুন কাঠামোয় এগুলো সরাসরি সারির কলাম (`hidden`, `verified`, edited ফিল্ড) হবে; পুরনো overrides মাইগ্রেশনে সারিতে মিশে যাবে।

## ইম্পোর্ট ও মাইগ্রেশন ধাপ
1. নতুন টেবিল/ইনডেক্স migration (পুরনো কিছু বদলায় না)।
2. স্ক্রিপ্ট: `data/*.json` → ব্যাচে (১০০০ সারি) upsert, `sk` গণনা সহ।
3. যাচাই: সারির সংখ্যা মেলানো (২৬৩৭০ / ৩৭৫৪) + আজকের `equiv.js`-এর মতো পুরনো ও নতুন API-র ৪৬৯টি অনুরোধ তুলনা।
4. ফিচার-ফ্ল্যাগ (`settings`): API ডেটাবেস থেকে পড়বে, ফ্ল্যাগ বন্ধ থাকলে ফাইল থেকে।
5. ক্যানারি → পুরোপুরি চালু; JSON ফাইল ও `data/*-index.json` অপসারণ (ফল্লব্যাকের জন্য এক রিলিজ রেখে)।

## রোলব্যাক
ফ্ল্যাগ বন্ধ করলেই আবার ফাইল-ভিত্তিক পথে ফেরা যায়; নতুন টেবিল মুছতে হয় না।

## ঝুঁকি
- trigram ইনডেক্সের আকার (~২৬ হাজার সারিতে ছোট, সমস্যা নেই)।
- Supabase-এ প্রতিটি খোঁজা একটি নেটওয়ার্ক কল (~২০–৫০ ms), তাই CDN ক্যাশ (`s-maxage`) রাখতেই হবে।
