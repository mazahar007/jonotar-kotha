#!/usr/bin/env python3
"""lib/three/health-map.json আর districts.json বানায় (৬৪ জেলার থ্রিডি মানচিত্রের সংখ্যা ও সীমানা)।

  python3 scripts/three/build_health_map.py <districts.json> <bangladesh_facilities.csv> <doctors_for_site_import.csv>

- districts.json: id, name, sid, rings (BBS/OCHA, data.humdata.org/dataset/cod-ab-bgd, CC BY-IGO)
- facilities: DGHS ফ্যাসিলিটি রেজিস্ট্রি, ১৪ ডিসেম্বর ২০২৬
- doctors: সাইটে তোলা প্রকাশিত ডাক্তার তালিকা, ১৫ ডিসেম্বর ২০২৬
- ফার্মেসি: data/pharmacies.json (সাইটে যা আছে)
শুধু জেলাভিত্তিক সংখ্যা থাকে, কারও নাম বা ফোন নয়।
"""
import csv, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
norm = lambda s: re.sub(r'[^a-z]', '', s.lower())
FIX = {'chapainawabganj': 'chapainababganj', 'jhalokathi': 'jhalokati', 'khagrachari': 'khagrachhari', 'maulvibazar': 'moulvibazar', 'netrakona': 'netrokona', 'chittagong': 'chattogram', 'comilla': 'cumilla', 'bogra': 'bogura', 'barisal': 'barishal', 'jessore': 'jashore'}
ds = json.load(open(sys.argv[1], encoding='utf-8'))
sid = {norm(d['en']): d['sid'] for d in ds}
look = lambda s: sid.get(FIX.get(norm(s), norm(s)))
out = {d['sid']: dict(h=0, g=0, c=0, d=0, p=0) for d in ds}
miss = {}
def put(k, name, key):
    if k is None: miss[(key, name)] = miss.get((key, name), 0) + 1
    else: out[k][key] += 1
for r in csv.DictReader(open(sys.argv[2], encoding='utf-8-sig')):
    k = look(r['District'])
    put(k, r['District'], 'h')
    if k and r['Govt/Private'].strip() == 'Government': out[k]['g'] += 1
    if k and r['Type'] == 'Community Clinic': out[k]['c'] += 1
for r in csv.DictReader(open(sys.argv[3], encoding='utf-8-sig')):
    k = int(r['district_id']) if r['district_id'] else None
    put(k if k in out else None, r['district_id'], 'd')
P = json.load(open(os.path.join(ROOT, 'data/pharmacies.json'), encoding='utf-8'))
for r in P['rows']: put(look(P['districts'][r[4]]), P['districts'][r[4]], 'p')
json.dump({str(k): list(v.values()) for k, v in sorted(out.items())}, open(os.path.join(ROOT, 'lib/three/health-map.json'), 'w'), separators=(',', ':'))
json.dump([dict(sid=d['sid'], name=d['name'], rings=d['rings']) for d in ds], open(os.path.join(ROOT, 'lib/three/districts.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print({k: sum(v[k] for v in out.values()) for k in 'hgcdp'}, 'not placed:', miss)
