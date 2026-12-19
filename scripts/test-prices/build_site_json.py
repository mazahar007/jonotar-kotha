# Make the site's static dataset (data/test-prices.json) from test_prices_all.csv.
import pandas as pd, json, re, sys, os
sys.path.insert(0,os.path.dirname(__file__))
from rules import SCHEME
SRC='/mnt/project-files/bd-health-db/test-prices/test_prices_all.csv'
OUT=sys.argv[1] if len(sys.argv)>1 else '/home/user/jonotar-kotha/data'
d=pd.read_csv(SRC,dtype=str).fillna('')
d=d[d['proposed_category']!='Vaccine (not a test)']
d=d[d['price_bdt']!='']
d['price']=d['price_bdt'].astype(float).round().astype(int)
d=d.drop_duplicates(['facility','test_name_published','price'])
TYPE_BN={'Private diagnostic centre':'ডায়াগনস্টিক সেন্টার','Private hospital':'বেসরকারি হাসপাতাল','Private hospital (non-profit)':'বেসরকারি হাসপাতাল (অলাভজনক)',
 'Private clinic':'ক্লিনিক','Government hospital (Upazila Health Complex)':'সরকারি হাসপাতাল (উপজেলা)','Government hospital':'সরকারি হাসপাতাল','Charitable hospital':'দাতব্য হাসপাতাল'}
SRC_BN={'sasthyaseba.com (hospital listing)':'sasthyaseba.com-এ হাসপাতালের দেওয়া তালিকা','Hospital own website':'হাসপাতালের নিজের ওয়েবসাইট',
 'Government user-fee chart (portal.gov.bd PDF)':'সরকারি ইউজার ফি চার্ট (portal.gov.bd)'}
def disp(n): return re.sub(r'\s*\|\s*',', ',n).strip()
facs=[]; fidx={}
for name,g in d.groupby('facility',sort=False):
    r=g.iloc[0]
    fidx[name]=len(facs)
    reg=r['dghs_registry_id']
    facs.append({'name':disp(name),'type':TYPE_BN.get(r['facility_type'],r['facility_type']),'govt':r['facility_type'].startswith('Government'),
      'district_en':r['district'],'address':r['address'],'dghs_registry_id':int(float(reg)) if reg and r['registry_match'].startswith('likely') else None,
      'source':SRC_BN.get(r['source'],r['source']),'updated':r['page_updated_on'] if r['page_updated_on'] not in ('','no date on chart') else '', 'collected':r['date_collected']})
urls=[]; uidx={}
rows=[]
for _,r in d.iterrows():
    u=r['source_url']
    if u not in uidx: uidx[u]=len(urls); urls.append(u)
    row=[fidx[r['facility']], r['test_name_published'].strip(), r['category_code'], int(r['price']), uidx[u]]
    o=r['offer_price_bdt']
    row.append(int(float(o)) if o else 0)
    row.append(r['normalized_test_name'] if r['common_test']=='yes' else '')
    rows.append(row)
cats=[{'code':c,'bn':bn,'en':en} for c,bn,en,_ in SCHEME if en!='Vaccine (not a test)']
data={'collected':'2026-12-19','facilities':facs,'urls':urls,'categories':cats,
      'cols':['facility','name','category','price','url','offer','common'],'rows':rows}
json.dump(data,open(f'{OUT}/test-prices.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'total':len(rows),'facilities':len(facs),'collected':'2026-12-19'},open(f'{OUT}/test-prices-meta.json','w'),ensure_ascii=False)
print(len(rows),len(facs),len(urls),os.path.getsize(f'{OUT}/test-prices.json'))
