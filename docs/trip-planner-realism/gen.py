import json, math, re, sys
S = json.load(open(sys.argv[1]))
EN = {'Νεραντζιώτισσα':'Neratziotissa','Νερατζιώτισσα':'Neratziotissa','Δημοτικό Θέατρο':'Dimotiko Theatro','Μανιάτικα':'Maniatika',
 'Νίκαια':'Nikaia','Δουκίσσης Πλακεντίας':'Doukissis Plakentias','Παλλήνη':'Pallini','Κορωπί':'Koropi','Αεροδρόμιο':'Airport',
 'Σταθμός Λαρίσης':'Larissa Station','Αθήνα':'Larissa Station','Νέος Κόσμος':'Neos Kosmos','Αγίας Φωτεινής-Πλατεία':'Agias Fotinis',
 'Άνω Λιόσια':'Ano Liosia','Μεταμόρφωση':'Metamorfosi','Ηράκλειο':'Irakleio','Κηφισίας':'Kifisias','Πεντέλης':'Pentelis',
 'Λεύκα':'Lefka','Ρέντης':'Rentis','Ταύρος':'Tavros','Ρουφ':'Rouf','Άγιοι Ανάργυροι':'Agioi Anargyroi','Πύργος Βασιλίσσης':'Pyrgos Vasilissis',
 'Κάτω Αχαρναί':'Kato Acharnai','Ζεφύρι':'Zefyri','Ασπρόπυργος':'Aspropyrgos','Μαγούλα':'Magoula','Πειραιά':'Piraeus',
 'Σιδηροδρομικό Κέντρο Αχαρνών':'SKA Acharnon','Αγία Παρασκευή':'Agia Paraskevi'}
ALIAS_EL = {'Αθήνα':'Σταθμός Λαρίσης','Νερατζιώτισσα':'Νεραντζιώτισσα','Πειραιά':'Πειραιάς'}
SIM = {'Ομόνοια':'OMO','Σύνταγμα':'SYN','Ζάππειο':'ZAP','Νέο Φάληρο':'FAL','Άνω Λιόσια':'ANL','Σταθμός Λαρίσης':'LAR','Πανεπιστήμιο':'PAN'}
MODE_EN = {'metro':'metro','tram':'tram','suburban':'train','bus':'bus'}
MODE_EL = {'metro':'μετρό','tram':'τραμ','suburban':'Προαστιακός','bus':'λεωφορείο'}
def dist(a,b):
    r=math.pi/180; dl=(b[0]-a[0])*r; dn=(b[1]-a[1])*r
    h=math.sin(dl/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin(dn/2)**2
    return 2*6371000*math.asin(math.sqrt(h))
stations=[]  # dict id,name,name_el,modes,lat,lon,lines
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def station_for(en, el, lat, lon, mode):
    el = ALIAS_EL.get(el, el)
    en = EN.get(el) or en or EN.get(el)
    if el=='Αγία Παρασκευή' and mode=='tram': en='Agia Paraskevi'
    for s in stations:
        if s['_el']==el and dist((s['lat'],s['lon']),(lat,lon))<700:
            if mode not in s['modes']: s['modes'].append(mode)
            return s
    sid = SIM.get(el) or slug(en)
    name, name_el = en, el
    if any(s['id']==sid for s in stations):
        sid += '-'+MODE_EN[mode]; name=f'{en} ({MODE_EN[mode]})'; name_el=f'{el} ({MODE_EL[mode]})'
    s={'id':sid,'name':name,'name_el':name_el,'modes':[mode],'lat':round(lat,5),'lon':round(lon,5),'lines':[]}
    s['_el']=el
    stations.append(s); return s
s_byel = lambda el: next(s for s in stations if s['_el']==el)
def stops(key, mode, cut=None, rev=False):
    lst=S[key][:cut] if cut else S[key]
    if rev: lst=lst[::-1]
    return [station_for(en,el,lat,lon,mode)['id'] for en,el,lat,lon in lst]
# Rail lines: (id, mode, name, name_el, color, stations, headway_s, cruise m/s, dwell s, sim_line, hours)
metro_hours={'first':'05:30','last':'00:30'}
lines=[]
def line(**k): lines.append(k)
line(id='M1',mode='metro',name='Metro Line 1',name_el='Γραμμή 1',route='Piraeus – Kifissia',color='#00A651',stations=stops('Μ1','metro'),headway_s=8*60,cruise=13,dwell=30,hours=dict(metro_hours))
line(id='M2',mode='metro',name='Metro Line 2',name_el='Γραμμή 2',route='Anthoupoli – Elliniko',color='#E2231A',stations=stops('Μ2','metro',rev=True),headway_s=5*60,cruise=14,dwell=30,sim_line='M1',hours=dict(metro_hours,late_fri_sat='02:00',sat_24h=True))
m3=stops('Μ3','metro')
line(id='M3',mode='metro',name='Metro Line 3',name_el='Γραμμή 3',route='Dimotiko Theatro – Doukissis Plakentias',color='#0072BC',stations=m3[:m3.index('doukissis-plakentias')+1],headway_s=5*60,cruise=14,dwell=30,hours=dict(metro_hours,late_fri_sat='02:00',sat_24h=True))
line(id='M3A',mode='metro',name='Metro Line 3 to the Airport',name_el='Γραμμή 3 προς Αεροδρόμιο',route='Dimotiko Theatro – Airport',color='#0072BC',stations=m3,headway_s=30*60,cruise=14,dwell=30,hours=dict(metro_hours,late_fri_sat='02:00',sat_24h=True))
line(id='T6',mode='tram',name='Tram T6',name_el='Τραμ Τ6',route='Syntagma – Pikrodafni',color='#6BAA1F',stations=stops('Τ6','tram'),headway_s=10*60,cruise=6.5,dwell=20,sim_line='T1',hours={'first':'05:30','last':'01:00','sat_24h':True})
line(id='T7',mode='tram',name='Tram T7',name_el='Τραμ Τ7',route='Akti Poseidonos – Asklipiio Voulas',color='#4E8A1A',stations=stops('Τ7','tram'),headway_s=10*60,cruise=6.5,dwell=20,hours={'first':'05:30','last':'01:00','sat_24h':True})
a4=stops('A4','suburban',cut=[x[1] for x in S['A4']].index('Μαγούλα')+1)
line(id='A1',mode='suburban',name='Suburban A1',name_el='Προαστιακός Α1',route='Piraeus – Airport',color='#F2A900',stations=stops('A1','suburban'),headway_s=60*60,cruise=20,dwell=45,hours={'first':'05:00','last':'23:30'})
line(id='A2',mode='suburban',name='Suburban A2',name_el='Προαστιακός Α2',route='Ano Liosia – Airport',color='#F2A900',stations=stops('A2','suburban'),headway_s=60*60,cruise=20,dwell=45,hours={'first':'05:00','last':'23:30'})
line(id='A4',mode='suburban',name='Suburban A4',name_el='Προαστιακός Α4',route='Piraeus – Ano Liosia – Magoula (towards Kiato)',color='#F2A900',stations=a4[:a4.index('magoula')+1],headway_s=60*60,cruise=20,dwell=45,sim_line='P1',hours={'first':'05:00','last':'23:30'})
# Airport express buses: OASA gives journey times; extra stops are left out (boarding is restricted on the way to the airport).
def bus_stop(id,name,name_el,lat,lon):
    s={'id':id,'name':name,'name_el':name_el,'modes':['bus'],'lat':lat,'lon':lon,'lines':[],'_el':name_el}; stations.append(s); return id
vou=bus_stop('VOU','Syntagma (Vasilissis Amalias)','Σύνταγμα (Βασιλίσσης Αμαλίας)',37.9756,23.7366)
kif=bus_stop('kifissos-bus-terminal','Kifissos Bus Terminal','ΚΤΕΛ Κηφισού',38.0013,23.7105)
pir=next(s for s in stations if s['_el']=='Πειραιάς'); pir['modes'].append('bus')
ell=next(s for s in stations if s['_el']=='Ελληνικό' and 'metro' in s['modes']); ell['modes'].append('bus')
air=next(s for s in stations if s['_el']=='Αεροδρόμιο'); air['modes'].append('bus')
def express(id,frm,minutes,headway,route):
    line(id=id,mode='bus',name=f'Airport bus {id}',name_el=f'Λεωφορείο {id}',route=route,color='#E8821E',stations=[frm,air['id']],headway_s=headway*60,ride_s=minutes*60,airport_express=True,hours={'all_day':True})
express('X95',vou,60,15,'Syntagma – Airport')
express('X96',pir['id'],90,20,'Piraeus – Airport')
express('X97',ell['id'],45,30,'Elliniko – Airport')
express('X93',kif,65,30,'Kifissos Bus Terminal – Airport')
byid={s['id']:s for s in stations}
for l in lines:
    for sid in l['stations']:
        if l['id'] not in byid[sid]['lines']: byid[sid]['lines'].append(l['id'])
    if 'ride_s' in l: l['segment_s']=[l.pop('ride_s')]
    else:
        cr,dw=l.pop('cruise'),l.pop('dwell')
        # Long gaps between stations (the airport branch along Attiki Odos) are run at line speed.
        seg=lambda m: m*1.15/(cr*1.6 if m>3000 else cr)+dw
        l['segment_s']=[round(seg(dist((byid[a]['lat'],byid[a]['lon']),(byid[b]['lat'],byid[b]['lon'])))) for a,b in zip(l['stations'],l['stations'][1:])]
# Time from the street (or another line's platform) to this platform.
for s in stations:
    rail=[x for x in s['lines'] if not x.startswith('X')]
    modes=set(s['modes'])
    if s['_el']=='Αεροδρόμιο': a=240
    elif len({l[:2] if l[0]=='M' else l for l in rail})>=2 and ('metro' in modes): a=150
    elif 'metro' in modes or 'suburban' in modes: a=90
    elif 'tram' in modes: a=30
    else: a=15
    s['access_s']=a; s['mode']=s['modes'][0] if len(s['modes'])==1 else ('metro' if 'metro' in modes else s['modes'][0])
    del s['_el']
# Walking links between nearby stops of different stations (for example Faliro metro and Neo Faliro tram).
transfers=[]
for i,a in enumerate(stations):
    for b in stations[i+1:]:
        m=dist((a['lat'],a['lon']),(b['lat'],b['lon']))
        if m<=450 and not set(a['lines'])&set(b['lines']):
            transfers.append({'from':a['id'],'to':b['id'],'walk_s':round(m*1.3/1.2)+60,'step_free':True})
json.dump({'stations':stations,'lines':lines,'transfers':transfers},open('athens.json','w'),ensure_ascii=False)
print(len(stations),'stations',len(lines),'lines',len(transfers),'transfers')
for t in transfers: print(' ',t)
for l in lines: print(l['id'],len(l['stations']),'stops',round(sum(l['segment_s'])/60),'min end to end')
print([s['id'] for s in stations if len(s['lines'])>1])
