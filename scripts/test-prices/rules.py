import re
# Proposed category scheme, drawn from how hospitals group their own price lists
# (Ad-din: Haematology, Biochemistry, Immunology, Serology, Microbiology, Clinical Pathology, Histo/Cytopathology,
#  PCR/Virology, Transfusiology & Blood Bank, Radiology & Imaging, CT Scan, Ultrasonography;
#  Popular/others on sasthyaseba: Pathology, Radiology, Ultrasound, ECG, Echo, Endoscopy, Colonoscopy, Fibroscan,
#  Molecular Diagnostics, Neurology, Ophthalmology, Package).
SCHEME=[
 ('01','হেমাটোলজি (রক্তকণিকা ও জমাট বাঁধা)','Haematology','Lab'),
 ('02','বায়োকেমিস্ট্রি (সুগার, কিডনি, লিভার, লিপিড)','Biochemistry','Lab'),
 ('03','হরমোন, ভিটামিন ও টিউমার মার্কার','Hormone & Immunoassay','Lab'),
 ('04','সেরোলজি ও ইমিউনোলজি (সংক্রমণ, অ্যান্টিবডি)','Serology & Immunology','Lab'),
 ('05','মাইক্রোবায়োলজি (কালচার, স্টেইন)','Microbiology','Lab'),
 ('06','ক্লিনিক্যাল প্যাথলজি (প্রস্রাব, মল, বীর্য)','Clinical Pathology','Lab'),
 ('07','হিস্টোপ্যাথলজি ও সাইটোপ্যাথলজি (বায়োপসি, FNAC)','Histopathology & Cytopathology','Lab'),
 ('08','মলিকুলার / পিসিআর ও ভাইরোলজি','Molecular / PCR','Lab'),
 ('09','ব্লাড ব্যাংক ও ট্রান্সফিউশন','Blood Bank & Transfusion','Lab'),
 ('10','এক্স-রে (সাধারণ ও কনট্রাস্ট)','X-Ray','Imaging'),
 ('11','আল্ট্রাসনোগ্রাম ও ডপলার','Ultrasound & Doppler','Imaging'),
 ('12','সিটি স্ক্যান','CT Scan','Imaging'),
 ('13','এমআরআই','MRI','Imaging'),
 ('14','অন্যান্য ইমেজিং (ম্যামোগ্রাম, BMD, OPG, নিউক্লিয়ার)','Other Imaging','Imaging'),
 ('15','হৃদরোগ পরীক্ষা (ইসিজি, ইকো, ইটিটি)','Cardiac Tests','Cardio-Neuro'),
 ('16','স্নায়ু পরীক্ষা (ইইজি, ইএমজি, এনসিএস)','Neuro Tests','Cardio-Neuro'),
 ('17','এন্ডোস্কোপি ও কোলনোস্কোপি','Endoscopy','Procedure'),
 ('18','চোখ, কান ও ফুসফুস পরীক্ষা','Eye, ENT & Lung Function','Other'),
 ('19','হেলথ চেকআপ প্যাকেজ','Packages','Other'),
 ('20','অন্যান্য / নিশ্চিত নয়','Other / Unclassified','Other'),
 ('21','টিকা (পরীক্ষা নয়)','Vaccine (not a test)','Other'),
]
CODE={s[2]:s[0] for s in SCHEME}
def R(p): return re.compile(p,re.I)
# order matters: first match wins
RULES=[
 ('Vaccine (not a test)',R(r'vaccin|engerix|hepavax|typherix|priorix|varivax|gardasil|cervarix|rotarix|menactra|pneumovax|prevenar|\btt\s*inj|tetanus\s*tox|rabies|influvac|vaxigrip|havrix|avaxim|typbar')),
 ('Packages',R(r'\bpackage|check[\s-]?up|\bprofile\s*\(package')),
 ('MRI',R(r'\bmr\b|\bm\.?r\.?i\b|\bmra\b|\bmrcp\b|\bmr\s+(angio|venog|spect|urog)')),
 ('CT Scan',R(r'\bc\.?t\.?\b|\bhrct\b|\bmdct\b|ct[\s-]*(scan|angio|guided|urogram|colonog|coronary)|\bcta\b|cect|ncct')),
 ('Other Imaging',R(r'mammo|\bbmd\b|dexa|bone\s*densit|\bopg\b|orthopanto|cephalo|\bpet\b|scintig|isotope|nuclear|renogram|\bdtpa\b|\bdmsa\b|thyroid\s*scan|bone\s*scan|fluoroscop|\bhsg\b|hysterosalping|\bcbct\b|dental\s*x')),
 ('Ultrasound & Doppler',R(r'\(\s*[fdp]\d{3}\s*\)|\b2d\b|fetal|foetal|\bbpp\b|anomaly|twin|triplet|pregnancy\s*profile|fetal\s*growth|\bu\.?s\.?g\b|ultra\s*so|sonogra|doppler|duplex|\btvs\b|\btas\b|anomaly\s*scan|\bnt\s*scan|follicul|elastograph|\b(3d|4d)\b|tvs')),
 ('Endoscopy',R(r'colposcop|hysteroscop|dilatation|stenting|sclerothera|band\s*ligation|\bclo\s*test|polypectom|\bevl\b|endoscop|colonoscop|sigmoidoscop|gastroscop|bronchoscop|\bercp\b|proctoscop|fibroscan|capsule|laryngoscop|cystoscop|\begd\b|\beus\b')),
 ('Cardiac Tests',R(r'ambulatory\s*bp|\becg\b|\bekg\b|echo|\bett\b|\btmt\b|treadmill|stress\s*test|holter|\babpm\b|angiogra|cardiac\s*cath|\bcag\b|tilt|\bcolor\s*doppler\s*echo')),
 ('Neuro Tests',R(r'\bncv\b|\beeg\b|\bemg\b|\bncs\b|nerve\s*conduct|\bvep\b|\bbaer\b|\bbera\b|\bssep\b|evoked|polysomno|sleep\s*study|\brns\b')),
 ('Eye, ENT & Lung Function',R(r'provocation|\beft\b|eustachian|\bpft\b|spiromet|lung\s*function|audiom|tympanom|impedance\s*aud|\boae\b|perimet|visual\s*field|\boct\b|fundus|retin|refraction|tonomet|\biop\b|keratomet|biometry|\bffa\b|\bdlco\b|vng|caloric')),
 ('X-Ray',R(r'venogra|scanogram|ba[\s-]*meal|ba[\s-]*swallow|loopgram|cologram|choanogram|weight\s*bearing|pull\s*&?\s*push|bending|x[\s-]*ray|\bivu\b|\bivp\b|barium|\bmcu\b|\bmcug\b|urethrogra|\brgu\b|fistulogra|sinogram|myelogra|sialogra|\bdigital\b.*view|\bview\b|\bp/?a\b\s*view|\bkub\b|skull|chest\s*(p\s*/?\s*a|a\s*/?\s*p|lat)|\blat(eral)?\b.*view')),
 ('Molecular / PCR',R(r'respiratory\s*panel|\bpcr\b|rt[\s-]?pcr|genexpert|gene\s*xpert|\bdna\b|\brna\b|viral\s*load|genotyp|mutation|\bkaryotyp|\bfish\b|\bhla\b|sequenc|\bngs\b|bcr[\s-]?abl|jak2|\bmolecular')),
 ('Histopathology & Cytopathology',R(r'resected|appendix|uterus|gall\s*bladder|ovary|placenta|biops|histo|\bfnac\b|\bfna\b|cytolog|pap\s*smear|\bpap\b|\bihc\b|immunohisto|frozen\s*section|\bcurettage|endometri|tissue|specimen|\bblock\b|slide\s*review|\bher[\s-]?2|\b(er|pr)\b|\bki[\s-]?67|cell\s*block|bone\s*marrow\s*(asp|exam|biop|study|trephine)|malignant\s*cell|marrow')),
 ('Blood Bank & Transfusion',R(r'cross[\s-]*match|blood\s*group|grouping|\brh\b|coomb|\bdat\b|\biat\b|antibody\s*screen|blood\s*bag|screening\s*of\s*blood|\bfresh\s*blood|\bffp\b|platelet\s*(concentrate|apher)|\bcryo|\bprbc|whole\s*blood|transfus|donor|apheresis|blood\s*set')),
 ('Microbiology',R(r'\bssf\b|slit\s*skin|\bc\s*/\s*s\b|culture|sensitivity|gram\s*stain|gram.?s\s*stain|\bafb\b|z\.?n\.?\s*stain|\bkoh\b|fungus|fungal|india\s*ink|hanging\s*drop|zn\s*stain|stain\s*for|\bmicroscop|bacteri|swab')),
 ('Clinical Pathology',R(r'fa?ecal|urine\s*(r\s*/?\s*[me]|routine|for\s*(sugar|albumin|ketone|bile|micro|r)|re\b|pregnan|bence|reducing|ph\b|specific|c\s*/\s*s)|stool|feces|faeces|\bobt\b|occult|semen|sperm|pregnancy\s*test|\bppt\b|\bupt\b|urine\b|\bcsf\b\s*(r|study|routine|for\s*(cell|protein|sugar))|fluid\s*(r\s*/?\s*e|for\s*(cell|protein|sugar|routine))|ascitic|pleural|synovial|\bpus\b|sputum\s*(r|for\s*(eos|routine))|reducing\s*substance')),
 ('Haematology',R(r'\bdlc\b|\bmchc?\b|\bmcv\b|sickl|\bcbc\b|\bcbp\b|complete\s*blood|blood\s*count|\besr\b|\bhb\b|h(a)?emoglobin(?!.*(a1c|electrophor))|\btc\b|\bdc\b|platelet|\bpcv\b|haematocrit|hematocrit|reticulocyte|\bmp\b|malaria(l)?\s*parasite|\bicp\b|\bbt\b|\bct\b\s*$|bleeding\s*time|clotting\s*time|\bpt\b|prothrombin|\binr\b|\baptt\b|\bptt\b|d[\s-]?dimer|fibrinogen|\bfdp\b|factor\s*[vix]+|blood\s*film|film|peripheral\s*smear|\bpbf\b|cell\s*morph|sickling|g6pd|osmotic\s*fragility|electrophoresis|\bhb\s*e|thalass|\baec\b|eosinophil\s*count|\bpbs\b|\brbc\b|\bwbc\b|coag|lupus\s*antico|protein\s*[cs]\b|antithrombin|ldh\s*isoen')),
 ('Hormone & Immunoassay',R(r'synacthen|metanephr|homa|\bb\s*n\s*p\b|\btsh\b|\bt3\b|\bt4\b|\bft3\b|\bft4\b|thyro|prolactin|\blh\b|\bfsh\b|estradiol|\be2\b|progesterone|testosterone|cortisol|\bacth\b|insulin|c[\s-]?peptide|\bgh\b|growth\s*hormone|\bigf|\bpth\b|parathyro|vitamin|vit\.?\s*(d|b|a|e)|\bb12\b|folate|folic|ferritin|\bpsa\b|\bcea\b|\bafp\b|alpha\s*feto|ca[\s-]*(125|15[\s-]*3|19[\s-]*9|72)|\bhcg\b|ß-hcg|β-hcg|beta\s*hcg|\bamh\b|anti[\s-]*mullerian|dhea|aldosteron|renin|calcitonin|thyroglobulin|tpo|troponin|\bnt[\s-]?pro|\bbnp\b|procalcitonin|ige\b|erythropoietin|\bepo\b|homocystein|\bshbg\b|androstenedione|17[\s-]*oh|osteocalcin|tumou?r\s*marker|\bhe4\b|\bnse\b|beta\s*2\s*micro|\bacth\b|interleukin|\bil[\s-]?6\b')),
 ('Serology & Immunology',R(r'anti[\s-]|widal|typhi|febrile|hbs\s*ag|hbsag|hbe|hbc|anti[\s-]*hb|hcv|\bhiv\b|vdrl|tpha|syphil|aso\b|\bcrp\b|c[\s-]reactive|\bra\b|rheumat|\bana\b|anti[\s-]*ds|anti[\s-]*ccp|dengue|\bns1\b|chikung|toxo|rubella|cmv|herpes|hsv|ebv|torch|brucell|leptospir|kala|\brk39\b|\bh\.?\s*pylori|ig[gma]\b|antibod|antigen|\bena\b|\banca\b|complement|\bc3\b|\bc4\b|elisa|\bmt\b|mantoux|tubercul|\btb\b|igra|quantiferon|covid|sars|immunoglobulin|cryoglob|\bapla\b|cardiolipin|celiac|gliadin|ttg|allerg|serolog|hepatitis|filari|\bich\b|scrub|weil|rickett|mycoplasma|chlamyd|aspergill|candida|cysticerc|echinococ|amoeb|hydatid')),
 ('Biochemistry',R(r'cyclospor|tacrolim|sirolim|biochemical|fluid\s*for\s*analysis|\bgfr\b|morphine|drug|aldehyde|glucose|sugar|\brbs\b|\bfbs\b|\bfbg\b|\b2\s*hr?s?\b|\b2hab[fs]?\b|\bpp(b)?s\b|ogtt|hba1c|glycated|a1c|lipid|cholesterol|triglycer|\bhdl\b|\bldl\b|vldl|creatinin|urea|\bbun\b|uric|electrolyte|sodium|potassium|chloride|bicarbon|\btco2\b|calcium|phosph|magnesium|\bsgpt\b|\balt\b|\bsgot\b|\bast\b|alkaline|\balp\b|\bggt\b|bilirubin|albumin|protein|globulin|amylase|lipase|\bck\b|\bcpk\b|ck[\s-]?mb|\bldh\b|iron|\btibc\b|transferrin|lactate|ammonia|\babg\b|blood\s*gas|copper|zinc|ceruloplasmin|\bacr\b|microalbumin|egfr|clearance|\bliver\s*function|\blft\b|\brft\b|\bkft\b|renal\s*function|osmolality|\bada\b|adenosine|lithium|digoxin|valpro|carbamaz|phenytoin|drug\s*level|cholinesterase|\bg6p|ketone|lactate|bile\s*acid|\bhba\b')),
]
HOSP_CAT={  # hospitals' own category names -> scheme (used when the hospital published a category)
 'haematology':'Haematology','hematology':'Haematology','biochemistry':'Biochemistry','immunology':'Hormone & Immunoassay',
 'serology':'Serology & Immunology','microbiology':'Microbiology','clinical pathology':'Clinical Pathology',
 'histopathology':'Histopathology & Cytopathology','cytopathology':'Histopathology & Cytopathology','pcr':'Molecular / PCR',
 'virology':'Molecular / PCR','transfusiology & blood bank':'Blood Bank & Transfusion','radiology & imaging':'X-Ray',
 'ultrasonography':'Ultrasound & Doppler','ct scan':'CT Scan',
}
def classify(name,hosp_cat=None):
    n=name or ''
    hc=(hosp_cat or '').split('>')[0].strip().lower()
    rule=None
    for cat,rx in RULES:
        if rx.search(n): rule=cat; break
    if hc in HOSP_CAT:
        h=HOSP_CAT[hc]
        # hospital's own group wins, except Ad-din's "Immunology"/"Serology"/"Radiology & Imaging" pages, which mix groups
        if hc in ('immunology','serology','virology') and rule in ('Hormone & Immunoassay','Serology & Immunology','Molecular / PCR'): return rule,'rule (inside hospital group '+hc+')'
        if hc=='radiology & imaging' and rule in ('X-Ray','CT Scan','MRI','Other Imaging','Ultrasound & Doppler','Cardiac Tests'): return rule,'rule (inside hospital group '+hc+')'
        if hc=='histopathology' and rule=='Microbiology': return rule,'rule (page holds culture tests)'
        return h,'hospital group'
    return (rule or 'Other / Unclassified'),('rule' if rule else 'none')
# normalized names for common tests (used later for comparison)
CANON=[
 ('Complete Blood Count (CBC)',R(r'^\s*(cbc|complete\s*blood\s*(count|picture)|cbp)\b(?!.*(esr|with\s*esr|,))')),
 ('CBC with ESR',R(r'^\s*(cbc|complete\s*blood\s*count)[\s,&+/-]*(with\s*)?esr')),
 ('ESR',R(r'^\s*esr\b\s*$|erythrocyte\s*sedimentation')),
 ('Haemoglobin (Hb%)',R(r'^\s*(hb\s*%?|h(a)?emoglobin(\s*%)?)\s*$')),
 ('Platelet Count',R(r'^\s*platelet\s*count\s*$')),
 ('Blood Grouping & Rh Typing',R(r'blood\s*group')),
 ('Random Blood Sugar (RBS)',R(r'\brbs\b|random\s*(blood|plasma)\s*(sugar|glucose)')),
 ('Fasting Blood Sugar (FBS)',R(r'^\s*(fbs|fbg|fasting\s*(blood|plasma)\s*(sugar|glucose))\s*$')),
 ('2 Hours After Breakfast Sugar',R(r'2\s*h(ou)?rs?\s*(abf|after\s*break)|\b2habf\b|\bpp(b)?s\b|post\s*prandial')),
 ('HbA1c',R(r'hb\s*a1c|hba1c|glycated\s*h|glycosylated')),
 ('Lipid Profile',R(r'^\s*(fasting\s*)?lipid\s*profile')),
 ('Serum Creatinine',R(r'^\s*(s\.?\s*|serum\s*)?creatinine\s*$')),
 ('Blood Urea',R(r'^\s*(blood\s*|s\.?\s*|serum\s*)?urea\s*$')),
 ('Serum Electrolytes',R(r'^\s*(s\.?\s*|serum\s*)?electrolytes?\s*$')),
 ('SGPT (ALT)',R(r'\bsgpt\b|\balt\b\s*(\(|$)|alanine\s*amino')),
 ('SGOT (AST)',R(r'\bsgot\b|aspartate\s*amino|^\s*(s\.?\s*)?ast\s*$')),
 ('Serum Bilirubin',R(r'^\s*(s\.?\s*|serum\s*)?bilirubin(\s*\(total\))?\s*$')),
 ('Serum Uric Acid',R(r'^\s*(s\.?\s*|serum\s*)?uric\s*acid\s*$')),
 ('Serum Calcium',R(r'^\s*(s\.?\s*|serum\s*)?calcium\s*$')),
 ('TSH',R(r'^\s*(s\.?\s*|serum\s*)?h?tsh\s*$')),
 ('FT4',R(r'^\s*(s\.?\s*|serum\s*)?ft4\s*$|free\s*t4')),
 ('Vitamin D (25-OH)',R(r'vit(amin)?\.?\s*d|25\s*\(?oh\)?')),
 ('Vitamin B12',R(r'vit(amin)?\.?\s*b\s*12|^\s*b12')),
 ('Serum Ferritin',R(r'^\s*(s\.?\s*|serum\s*)?ferritin\s*$')),
 ('HBsAg',R(r'^\s*hbs\s*ag(\s*\((screening|ict|rapid)\))?\s*$|^\s*hbsag(?!q|.*(quant|titre|titer|elisa|confirm|neutral))')),
 ('Anti-HCV',R(r'anti[\s-]*hcv')),
 ('Widal Test',R(r'^\s*widal')),
 ('CRP',R(r'^\s*(crp|c[\s-]*reactive\s*protein)(\s*\(quantitative\))?\s*$')),
 ('RA Test',R(r'^\s*(ra|rf|rheumatoid\s*factor)(\s*test)?\s*$')),
 ('ASO Titre',R(r'^\s*aso')),
 ('Dengue NS1 Antigen',R(r'ns\s*1')),
 ('Dengue IgG/IgM',R(r'dengue.*ig[gm]|dengue\s*ab')),
 ('Urine R/M/E',R(r'urine\s*(for\s*)?(r\s*/?\s*m?\s*/?\s*e|routine)')),
 ('Stool R/M/E',R(r'stool\s*(for\s*)?(r\s*/?\s*m?\s*/?\s*e|routine)')),
 ('Urine Culture & Sensitivity',R(r'urine\s*(for\s*)?(c\s*/\s*s|culture)')),
 ('Blood Culture & Sensitivity',R(r'blood\s*(for\s*)?(c\s*/\s*s|culture)')),
 ('Urine Pregnancy Test',R(r'^(?!.*(serum|blood|beta|ß|β|usg|ultra|hcg)).*(pregnancy\s*test|urine\s*for\s*pregnancy|\bupt\b)')),
 ('ECG',R(r'^\s*(ecg|ekg|e\.c\.g)(\s*\(.*\))?\s*$|electrocardio')),
 ('Echocardiogram',R(r'^\s*(2d\s*)?echo(cardio)?')),
 ('ETT / Treadmill Test',R(r'\bett\b|\btmt\b|treadmill|exercise\s*tolerance')),
 ('X-Ray Chest P/A View',R(r'(x[\s-]*ray\s*)?chest.*p\s*/?\s*a(?!.*lat)')),
 ('USG Whole Abdomen',R(r'(usg|ultra\w*)\s*(of\s*)?(whole|w/?)\s*abd')),
 ('USG Lower Abdomen',R(r'(usg|ultra\w*)\s*(of\s*)?lower\s*abd')),
 ('USG Pregnancy Profile',R(r'(usg|ultra\w*).*preg')),
 ('CT Scan of Brain',R(r'ct.*brain(?!.*contrast)')),
 ('MRI of Brain',R(r'mri.*brain')),
 ('Endoscopy (Upper GI)',R(r'^\s*(upper\s*gi\s*)?endoscopy\s*(\(upper\s*gi\))?\s*$|video\s*endoscopy|upper\s*gi\s*endoscopy')),
 ('Colonoscopy',R(r'^\s*(video\s*)?colonoscopy\s*$')),
]
def canon(name):
    for c,rx in CANON:
        if rx.search(name or ''): return c
    return None
def clean(name):
    s=re.sub(r'\s+',' ',(name or '').strip())
    s=re.sub(r'^s\.\s*','Serum ',s,flags=re.I)
    return s
