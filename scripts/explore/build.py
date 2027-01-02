#!/usr/bin/env python3
"""ভ্রমণ পাঠাগার: places.src.txt + district borders -> lib/explore/*.json

  python3 scripts/explore/build.py <districts.geojson>

districts.geojson = BBS/OCHA district borders (data.humdata.org/dataset/cod-ab-bgd, CC BY-IGO),
simplified with mapshaper (-simplify 1.2% keep-shapes). Only needed to redraw the map;
without it the script rebuilds the places only.
"""
import json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'lib', 'explore')
KINDS = {'sea', 'island', 'hill', 'waterfall', 'haor', 'river', 'forest', 'tea', 'heritage', 'faith', 'museum', 'park'}

# key: (বাংলা নাম, division, HDX name, lat, lng of the district town)
D = {
 'dhaka': ('ঢাকা','dhaka','Dhaka',23.723,90.409), 'gazipur': ('গাজীপুর','dhaka','Gazipur',24.0,90.417),
 'narayanganj': ('নারায়ণগঞ্জ','dhaka','Narayanganj',23.624,90.499), 'narsingdi': ('নরসিংদী','dhaka','Narsingdi',23.92,90.715),
 'munshiganj': ('মুন্সীগঞ্জ','dhaka','Munshiganj',23.548,90.535), 'manikganj': ('মানিকগঞ্জ','dhaka','Manikganj',23.87,90.0),
 'tangail': ('টাঙ্গাইল','dhaka','Tangail',24.251,89.915), 'kishoreganj': ('কিশোরগঞ্জ','dhaka','Kishoreganj',24.434,90.786),
 'faridpur': ('ফরিদপুর','dhaka','Faridpur',23.604,89.842), 'rajbari': ('রাজবাড়ী','dhaka','Rajbari',23.754,89.648),
 'gopalganj': ('গোপালগঞ্জ','dhaka','Gopalganj',23.005,89.83), 'madaripur': ('মাদারীপুর','dhaka','Madaripur',23.168,90.205),
 'shariatpur': ('শরীয়তপুর','dhaka','Shariatpur',23.213,90.348),
 'chattogram': ('চট্টগ্রাম','chattogram','Chattogram',22.329,91.834), 'coxsbazar': ('কক্সবাজার','chattogram',"Cox's Bazar",21.442,91.981),
 'bandarban': ('বান্দরবান','chattogram','Bandarban',22.197,92.222), 'rangamati': ('রাঙ্গামাটি','chattogram','Rangamati',22.651,92.181),
 'khagrachhari': ('খাগড়াছড়ি','chattogram','Khagrachhari',23.108,91.989), 'cumilla': ('কুমিল্লা','chattogram','Cumilla',23.461,91.181),
 'brahmanbaria': ('ব্রাহ্মণবাড়িয়া','chattogram','Brahmanbaria',23.969,91.11), 'chandpur': ('চাঁদপুর','chattogram','Chandpur',23.224,90.653),
 'feni': ('ফেনী','chattogram','Feni',23.007,91.397), 'noakhali': ('নোয়াখালী','chattogram','Noakhali',22.82,91.101),
 'lakshmipur': ('লক্ষ্মীপুর','chattogram','Lakshmipur',22.945,90.828),
 'sylhet': ('সিলেট','sylhet','Sylhet',24.907,91.869), 'moulvibazar': ('মৌলভীবাজার','sylhet','Moulvibazar',24.488,91.763),
 'sunamganj': ('সুনামগঞ্জ','sylhet','Sunamganj',25.067,91.399), 'habiganj': ('হবিগঞ্জ','sylhet','Habiganj',24.388,91.412),
 'rajshahi': ('রাজশাহী','rajshahi','Rajshahi',24.382,88.601), 'natore': ('নাটোর','rajshahi','Natore',24.413,88.987),
 'naogaon': ('নওগাঁ','rajshahi','Naogaon',24.807,88.945), 'bogura': ('বগুড়া','rajshahi','Bogura',24.85,89.373),
 'chapainawabganj': ('চাঁপাইনবাবগঞ্জ','rajshahi','Chapainababganj',24.595,88.271), 'pabna': ('পাবনা','rajshahi','Pabna',24.007,89.245),
 'sirajganj': ('সিরাজগঞ্জ','rajshahi','Sirajganj',24.457,89.706), 'joypurhat': ('জয়পুরহাট','rajshahi','Joypurhat',25.104,89.023),
 'khulna': ('খুলনা','khulna','Khulna',22.847,89.549), 'bagerhat': ('বাগেরহাট','khulna','Bagerhat',22.655,89.794),
 'satkhira': ('সাতক্ষীরা','khulna','Satkhira',22.717,89.075), 'jashore': ('যশোর','khulna','Jashore',23.167,89.209),
 'jhenaidah': ('ঝিনাইদহ','khulna','Jhenaidah',23.545,89.173), 'kushtia': ('কুষ্টিয়া','khulna','Kushtia',23.899,89.13),
 'meherpur': ('মেহেরপুর','khulna','Meherpur',23.775,88.631), 'chuadanga': ('চুয়াডাঙ্গা','khulna','Chuadanga',23.644,88.846),
 'magura': ('মাগুরা','khulna','Magura',23.488,89.42), 'narail': ('নড়াইল','khulna','Narail',23.175,89.505),
 'barishal': ('বরিশাল','barishal','Barishal',22.706,90.38), 'patuakhali': ('পটুয়াখালী','barishal','Patuakhali',22.359,90.331),
 'bhola': ('ভোলা','barishal','Bhola',22.689,90.641), 'pirojpur': ('পিরোজপুর','barishal','Pirojpur',22.579,89.969),
 'jhalokati': ('ঝালকাঠি','barishal','Jhalokati',22.643,90.199), 'barguna': ('বরগুনা','barishal','Barguna',22.159,90.118),
 'rangpur': ('রংপুর','rangpur','Rangpur',25.74,89.261), 'dinajpur': ('দিনাজপুর','rangpur','Dinajpur',25.626,88.635),
 'thakurgaon': ('ঠাকুরগাঁও','rangpur','Thakurgaon',26.02,88.469), 'panchagarh': ('পঞ্চগড়','rangpur','Panchagarh',26.332,88.556),
 'nilphamari': ('নীলফামারী','rangpur','Nilphamari',25.934,88.853), 'lalmonirhat': ('লালমনিরহাট','rangpur','Lalmonirhat',25.916,89.446),
 'kurigram': ('কুড়িগ্রাম','rangpur','Kurigram',25.813,89.643), 'gaibandha': ('গাইবান্ধা','rangpur','Gaibandha',25.331,89.548),
 'mymensingh': ('ময়মনসিংহ','mymensingh','Mymensingh',24.74,90.403), 'netrakona': ('নেত্রকোণা','mymensingh','Netrakona',24.886,90.733),
 'sherpur': ('শেরপুর','mymensingh','Sherpur',25.023,90.015), 'jamalpur': ('জামালপুর','mymensingh','Jamalpur',24.926,89.944),
}
assert len(D) == 64

LNG0, LAT1, K = 88.0, 26.65, 1000 / 6.1  # map box: 1000 units tall
COS = math.cos(math.radians(23.7))
def xy(lng, lat): return round((lng - LNG0) * COS * K), round((LAT1 - lat) * K)

def km(a, b):
    p = math.pi / 180
    h = math.sin((b[0]-a[0])*p/2)**2 + math.cos(a[0]*p)*math.cos(b[0]*p)*math.sin((b[1]-a[1])*p/2)**2
    return 12742 * math.asin(math.sqrt(h))

places, seen = [], set()
for n, line in enumerate(open(os.path.join(HERE, 'places.src.txt'), encoding='utf-8'), 1):
    line = line.strip()
    if not line or line.startswith('#'): continue
    slug, name, dist, kind, ll, acc, wiki, about = [x.strip() for x in line.split('|')]
    lat, lng = map(float, ll.split(','))
    assert slug not in seen and dist in D and kind in KINDS and acc in 'pa', (n, slug)
    seen.add(slug)
    far = km((lat, lng), D[dist][3:5])
    if far > 95: print('far from its district town:', slug, round(far), 'km')
    places.append(dict(id=slug, name=name, d=dist, kind=kind, lat=lat, lng=lng, approx=acc == 'a', wiki=wiki, about=about))
assert {p['d'] for p in places} == set(D), 'every district needs a book'
json.dump(places, open(os.path.join(OUT, 'places.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(places), 'places')

if len(sys.argv) > 1:
    by = {v[2]: k for k, v in D.items()}
    shapes = {}
    for f in json.load(open(sys.argv[1]))['features']:
        g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        rings = []
        for p in polys:
            r = []
            for lng, lat in p[0]:
                q = xy(lng, lat)
                if not r or r[-1] != q: r.append(q)
            if r[0] == r[-1]: r.pop()
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2
            if len(r) > 2: rings.append((area, r))
        # keep the main land and real islands, drop specks of the delta
        big = max(a for a, _ in rings)
        rings = [r for a, r in rings if a == big or a > 90]
        shapes[by[f['properties']['adm2_name']]] = rings
    out = []
    for k, (bn, div, _, lat, lng) in D.items():
        assert shapes.get(k), k
        out.append(dict(id=k, name=bn, div=div, lat=lat, lng=lng, xy=xy(lng, lat), rings=[[c for q in r for c in q] for r in shapes[k]]))
    json.dump(out, open(os.path.join(OUT, 'districts.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    xs = [r[i] for o in out for r in o['rings'] for i in range(0, len(r), 2)]; ys = [r[i] for o in out for r in o['rings'] for i in range(1, len(r), 2)]
    print('districts', len(out), 'box', min(xs), max(xs), min(ys), max(ys))
