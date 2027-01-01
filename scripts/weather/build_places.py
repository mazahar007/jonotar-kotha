#!/usr/bin/env python3
"""lib/weather/districts.json ও upazilas.json বানায়।

  python3 scripts/weather/build_places.py <districts-src.json> <site_areas.json> <facilities.csv>

- districts-src: জেলার নাম, শহরের অবস্থান আর সীমানা (BBS/OCHA, data.humdata.org/dataset/cod-ab-bgd, CC BY-IGO)
- site_areas: সাইটের নিজের উপজেলার তালিকা
- facilities: DGHS-এর স্বাস্থ্য প্রতিষ্ঠানের তালিকা; উপজেলার অবস্থান = সেখানকার প্রতিষ্ঠানগুলোর মাঝামাঝি বিন্দু
"""
import collections, csv, difflib, json, math, os, re, statistics as st, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'lib', 'weather')
src = json.load(open(sys.argv[1], encoding='utf-8'))
areas = json.load(open(sys.argv[2], encoding='utf-8'))
EN = {'coxsbazar': "Cox's Bazar", 'chapainawabganj': 'Chapainababganj', 'netrakona': 'Netrokona'}
norm = lambda s: re.sub(r'[^a-z]', '', s.lower())
site = {}
for a in areas: site[norm(a['d_en'])] = a['d_id']
def en(i): return EN.get(i, i.capitalize())
D = [dict(id=d['id'], name=d['name'], en=en(d['id']), div=d['div'], sid=site[norm(en(d['id']))], lat=d['lat'], lng=d['lng'], xy=d['xy'], rings=d['rings']) for d in src]
assert len(D) == 64 and len({d['sid'] for d in D}) == 64
def km(a, b):
    p = math.pi / 180
    h = math.sin((b[0]-a[0])*p/2)**2 + math.cos(a[0]*p)*math.cos(b[0]*p)*math.sin((b[1]-a[1])*p/2)**2
    return 12742 * math.asin(math.sqrt(h))
FIX = {'khagrachari': 'khagrachhari', 'jhalokathi': 'jhalokati', 'maulvibazar': 'moulvibazar', 'chapainawabganj': 'chapainababganj', 'netrakona': 'netrokona'}
pts = collections.defaultdict(list)
for r in csv.DictReader(open(sys.argv[3], encoding='utf-8-sig')):
    try: la, lo = float(r['Latitude']), float(r['Longitude'])
    except ValueError: continue
    dn = norm(r['District']); pts[(FIX.get(dn, dn), norm(r['Upazila']))].append((la, lo))
by = {d['sid']: d for d in D}
U, skipped = [], []
key = lambda s: re.sub(r'(sadar|kotwali|swarupkathi)', '', norm(s)).replace('dakkhin','dakshin').replace('hh','h').replace('ee','i').replace('oo','u') + ('sadar' if 'sadar' in s.lower() and 'dakkhin' not in s.lower() else '')
for a in areas:
    d = by[a['d_id']]; dn = norm(a['d_en'])
    cand = {k[1]: v for k, v in pts.items() if k[0] == dn}
    hit = cand.get(norm(a['u_en']))
    if not hit:
        ks = {key(k): v for k, v in cand.items()}
        m = difflib.get_close_matches(key(a['u_en']), ks, 1, 0.8)
        hit = ks[m[0]] if m else None
    # ভুল অবস্থান বাদ: জেলা শহর থেকে ৯৫ কিমির বেশি দূরের বিন্দু ধরি না
    good = [p for p in hit or [] if km(p, (d['lat'], d['lng'])) < 95]
    if len(good) < 3: skipped.append((a['d_en'], a['u_en'], len(good))); continue
    c = (st.median(p[0] for p in good), st.median(p[1] for p in good))
    U.append([a['u_bn'], a['u_en'], d['id'], round(c[0], 3), round(c[1], 3), a['u_id']])
json.dump(D, open(f'{OUT}/districts.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(U, open(f'{OUT}/upazilas.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(D), 'districts', len(U), 'upazilas; skipped', skipped)
