// ---------- Text (EN / EL). {0}, {1} are filled in by t() ----------
const T={
en:{tag:'Hi! I’ll keep an eye on your ride.',buses:'Buses',metro:'Metro',lifts:'Lifts',ride:'Ride',calm:'Calm mode',
 to:'to {0}',arriving:'arriving',min:'min',plat:'platform {0}',stopLbl:'Your stop',
 alertMe:'Alert me for {0} to {1}',alertLift:'Alert me about {0} lifts',got:'Got it! I’ll nudge you. 🐾',
 okRoute:'✓ Step-free route works',outRoute:'✕ Something is out',okDev:'✓ Working',outDev:'✕ Out of order',
 bus:'Bus',train:'Train',arr2:'<b>{0} {1}</b> to {2} is arriving in 2 min!',
 liftOut:'Oops! <b>{0}</b>: {1} is out of order.',liftsOk:'All lifts are working again! 🎉',
 noVib:'This device can’t vibrate, but I’ll always flash!',test:'<b>Bus 040</b> to Piraeus is arriving!',
 demo:'Demo controls (sample data)',sim:'⚡ Bus/train in 5 s',brk:'🔧 Break a lift',fix:'✨ Fix all lifts',tv:'📳 Test vibration',tn:'🔔 Test alert',
 note:'Every alert uses at least two cues: a banner with a screen flash, plus vibration. Bus = two taps, metro = one long buzz, lift problem = three fast, get off = three long. iPhones don’t vibrate from web pages, so the flash and banner always show.',
 m_live:'Live',m_sample:'Sample data',m_offline:'Offline demo',stopCode:'Stop code',show:'Show',near:'Stops near me',fav:'Save this stop',
 noStop:'Pick a stop',loading:'Loading…',enterStop:'Enter a stop code or use your location to see live buses.',badCode:'Stop codes are numbers only.',
 noGeo:'This browser can’t share your location.',geoFail:'Couldn’t get your location. You can still type a stop code.',noArr:'No buses reported for this stop right now.',
 noMetro:'No live metro arrival times are published. Open the Lifts tab to check step-free access.',updated:'Data from {0}',stale:'saved copy, the source is slow',
 err_net:'Can’t reach the Doko server. Is it running?',err_upstream:'ΟΑΣΑ or STASY isn’t answering (it can be unreachable outside Greece). Showing the last data.',
 err_server:'Something went wrong on the server. Trying again soon.',allLines:'All lines',lineLbl:'Metro line',liftBack:'<b>{0}</b>: the step-free route is back! 🎉',
 sample:'Sample route, not real timetable data',getOffAt:'Get off at',start:'Start ride',end:'End ride',
 here:'You are here',passed:'Passed',
 prep:'Next stop is <b>{0}</b>. Get ready!',off:'<b>{0}</b>: get off now!',tripEnd:'You arrived. Nice ride! 🎉'},
el:{tag:'Γεια! Θα προσέχω τη διαδρομή σου.',buses:'Λεωφορεία',metro:'Μετρό',lifts:'Ανελκυστήρες',ride:'Διαδρομή',calm:'Ήρεμη λειτουργία',
 to:'προς {0}',arriving:'έρχεται',min:'λεπτά',plat:'αποβάθρα {0}',stopLbl:'Η στάση σου',
 alertMe:'Ειδοποίησέ με για το {0} προς {1}',alertLift:'Ειδοποίησέ με για τους ανελκυστήρες: {0}',got:'Έγινε! Θα σε ειδοποιήσω. 🐾',
 okRoute:'✓ Η διαδρομή χωρίς σκαλιά λειτουργεί',outRoute:'✕ Κάτι είναι εκτός λειτουργίας',okDev:'✓ Λειτουργεί',outDev:'✕ Εκτός λειτουργίας',
 bus:'Λεωφορείο',train:'Συρμός',arr2:'<b>{0} {1}</b> προς {2} φτάνει σε 2 λεπτά!',
 liftOut:'Ωχ! <b>{0}</b>: {1} είναι εκτός λειτουργίας.',liftsOk:'Όλοι οι ανελκυστήρες λειτουργούν ξανά! 🎉',
 noVib:'Η συσκευή δεν δονείται, αλλά θα αναβοσβήνω πάντα!',test:'Το <b>λεωφορείο 040</b> προς Πειραιά φτάνει!',
 demo:'Έλεγχοι επίδειξης (δοκιμαστικά δεδομένα)',sim:'⚡ Λεωφορείο/συρμός σε 5 δλ.',brk:'🔧 Χάλασε ένας ανελκυστήρας',fix:'✨ Φτιάξε όλους',tv:'📳 Δοκιμή δόνησης',tn:'🔔 Δοκιμή ειδοποίησης',
 note:'Κάθε ειδοποίηση έχει τουλάχιστον δύο σήματα: banner με αναλαμπή οθόνης και δόνηση. Λεωφορείο = δύο χτύποι, μετρό = ένα μακρύ βούισμα, πρόβλημα σε ανελκυστήρα = τρεις γρήγοροι, κατέβασμα = τρεις μακροί. Τα iPhone δεν δονούνται από ιστοσελίδες, γι’ αυτό το banner και η αναλαμπή εμφανίζονται πάντα.',
 m_live:'Ζωντανά',m_sample:'Δοκιμαστικά δεδομένα',m_offline:'Επίδειξη χωρίς σύνδεση',stopCode:'Κωδικός στάσης',show:'Εμφάνιση',near:'Στάσεις κοντά μου',fav:'Αποθήκευση στάσης',
 noStop:'Διάλεξε στάση',loading:'Φόρτωση…',enterStop:'Γράψε κωδικό στάσης ή χρησιμοποίησε την τοποθεσία σου για ζωντανά λεωφορεία.',badCode:'Οι κωδικοί στάσης είναι μόνο αριθμοί.',
 noGeo:'Ο browser δεν μπορεί να δώσει την τοποθεσία σου.',geoFail:'Δεν βρέθηκε η τοποθεσία σου. Μπορείς να γράψεις κωδικό στάσης.',noArr:'Δεν υπάρχουν αφίξεις για αυτή τη στάση αυτή τη στιγμή.',
 noMetro:'Δεν δημοσιεύονται ζωντανοί χρόνοι αφίξεων μετρό. Δες την καρτέλα Ανελκυστήρες για την προσβασιμότητα.',updated:'Δεδομένα από {0}',stale:'αποθηκευμένο αντίγραφο, η πηγή αργεί',
 err_net:'Δεν βρίσκω τον διακομιστή του Doko. Τρέχει;',err_upstream:'Το ΟΑΣΑ ή η ΣΤΑΣΥ δεν απαντά (μπορεί να μην είναι προσβάσιμο εκτός Ελλάδας). Εμφανίζονται τα τελευταία δεδομένα.',
 err_server:'Κάτι πήγε στραβά στον διακομιστή. Θα ξαναδοκιμάσω σύντομα.',allLines:'Όλες οι γραμμές',lineLbl:'Γραμμή μετρό',liftBack:'<b>{0}</b>: η διαδρομή χωρίς σκαλιά λειτουργεί ξανά! 🎉',
 sample:'Δοκιμαστική διαδρομή, όχι πραγματικό δρομολόγιο',getOffAt:'Κατεβαίνω στη στάση',start:'Ξεκίνα τη διαδρομή',end:'Τέλος διαδρομής',
 here:'Είσαι εδώ',passed:'Πέρασε',
 prep:'Επόμενη στάση: <b>{0}</b>. Ετοιμάσου!',off:'<b>{0}</b>: κατέβα τώρα!',tripEnd:'Έφτασες. Καλό ταξίδι! 🎉'}
};
const NAMES={syn:['Syntagma','Σύνταγμα'],omo:['Omonia','Ομόνοια'],mon:['Monastiraki','Μοναστηράκι'],pir:['Piraeus','Πειραιάς'],apt:['Airport','Αεροδρόμιο'],
 nik:['Nikaia','Νίκαια'],ant:['Anthoupoli','Ανθούπολη'],ell:['Elliniko','Ελληνικό'],kol:['Kolonaki','Κολωνάκι'],kif:['Kifisia','Κηφισιά'],
 ngd:['National Garden','Εθνικός Κήπος'],evg:['Evangelismos','Ευαγγελισμός'],mus:['Megaro Mousikis','Μέγαρο Μουσικής'],amb:['Ambelokipi','Αμπελόκηποι']};

// ---------- State (saved in localStorage, always inside try/catch) ----------
let saved={}; try{ saved=JSON.parse(localStorage.getItem('doko')||'{}'); }catch(e){}
let lang = saved.lang || ((navigator.language||'').startsWith('el')?'el':'en');
let calm = !!saved.calm, stop = saved.stop || 'syn', tab = 'bus';
const watch = new Set(saved.watch||[]), fired = new Set();
let code = saved.code || '', favs = Array.isArray(saved.favs) ? saved.favs : [];
const save = () => { try{ localStorage.setItem('doko',JSON.stringify({lang,calm,stop,code,favs,watch:[...watch]})); }catch(e){} };
const esc = s => String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');   // anything from the network is escaped before it touches innerHTML
const L = () => lang==='el'?1:0;

// ---------- Live data: talks only to Doko's own server (same origin), which proxies ΟΑΣΑ and STASY ----------
// mode: 'live' (real data), 'sample' (server started with --demo), 'offline' (no server: built-in fake data)
let mode='offline', stopNames={el:'',en:''}, routeMap={}, liveRides=[], lifts=null, liftLine='', polled=false;
async function api(path, params={}){
  const u=new URL('/api/'+path, location.href); Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
  const c=new AbortController(), tm=setTimeout(()=>c.abort(),15000);
  try{
    let r; try{ r=await fetch(u,{signal:c.signal}); }catch(e){ const x=new Error('net'); x.kind='net'; throw x; }
    const j=await r.json().catch(()=>null);
    if(!r.ok||!j||!('data' in j)){ const x=new Error((j&&j.message)||r.statusText); x.kind=r.status===502?'upstream':'server'; throw x; }
    return j;
  } finally { clearTimeout(tm); }
}
const oasa = (act,p1,p2) => api('oasa',p2===undefined?{act,p1}:{act,p1,p2});
const rows = r => Array.isArray(r.data) ? r.data : [];
const routeTo = d => { d=String(d||'').replace(/\s*[\[(][^\])]*[\])]\s*$/,''); const p=d.split(/\s+[-–]\s+|\s*-\s+|\s+-\s*/).map(x=>x.trim()).filter(Boolean); return p.length>1?p[p.length-1]:d.trim(); };
const destOf = r => r.to ? r.to[L()] : nm(r.dest);
function setStatus(msg,bad){ const s=document.getElementById('status'); if(!s) return; put(s,'textContent',msg||''); s.classList.toggle('bad',!!bad); }
const fail = e => setStatus(t('err_'+(e&&e.kind||'server')),true);
const fresh = r => { const d=new Date(r.fetchedAt||Date.now()); return t('updated',d.toLocaleTimeString(lang==='el'?'el-GR':'en-GB'))+(r.stale?' · '+t('stale'):''); };
const t = (k,...a) => (T[lang][k]||T.en[k]||k).replace(/\{(\d)\}/g,(_,i)=>a[i]);
const nm = k => NAMES[k][lang==='el'?1:0];

// ---------- Mascot (placeholder art: keep this function's interface, swap the art later) ----------
// moods: happy, alert, oops, wave, party. `attrs` lets it nest inside another SVG (no foreignObject).
function doko(mood, attrs=''){
  const mouth = mood==='oops' ? '<path d="M38 62q8-6 16 0" stroke="#14213D" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : mood==='alert' ? '<ellipse cx="46" cy="62" rx="6" ry="7" fill="#14213D"/>'
    : mood==='party' ? '<path d="M34 56q12 18 24 0z" fill="#fff" stroke="#14213D" stroke-width="3.5" stroke-linejoin="round"/>'
    : '<path d="M36 58q10 12 20 0" stroke="#14213D" stroke-width="3.5" fill="#fff" stroke-linecap="round"/>';
  const extra = {alert:'<text x="70" y="22" font-size="22">🔔</text>',oops:'<text x="64" y="26" font-size="20">🔧</text>',
    wave:'<text x="66" y="24" font-size="22">👋</text>',party:'<text x="62" y="20" font-size="22">🎉</text>'}[mood]||'';
  return `<svg viewBox="0 0 92 92" aria-hidden="true" ${attrs}><ellipse cx="14" cy="42" rx="12" ry="18" fill="#FFB02E"/><ellipse cx="78" cy="42" rx="12" ry="18" fill="#FFB02E"/>
  <ellipse cx="46" cy="50" rx="33" ry="32" fill="#FFC93C"/><circle cx="35" cy="44" r="5" fill="#14213D"/><circle cx="57" cy="44" r="5" fill="#14213D"/>
  <circle cx="36.5" cy="42.5" r="1.6" fill="#fff"/><circle cx="58.5" cy="42.5" r="1.6" fill="#fff"/><circle cx="26" cy="56" r="4" fill="#FF8FA3" opacity=".7"/><circle cx="66" cy="56" r="4" fill="#FF8FA3" opacity=".7"/>${mouth}${extra}</svg>`;
}
const vehicle = kind => `<svg class="veh" viewBox="0 0 120 56" aria-hidden="true"><rect x="2" y="4" width="116" height="40" rx="${kind==='metro'?18:10}" fill="${kind==='metro'?'#2D6FD8':'#12A594'}"/>
  <rect x="10" y="12" width="26" height="16" rx="4" fill="#EAF6FF"/><rect x="42" y="12" width="26" height="16" rx="4" fill="#EAF6FF"/>${doko('happy','x="76" y="6" width="38" height="34"')}
  <circle cx="26" cy="46" r="7" fill="#14213D"/><circle cx="94" cy="46" r="7" fill="#14213D"/></svg>`;
const scene = kind => `<div class="scene ${kind==='lifts'?'static':''}"><div class="road"></div>${kind==='lifts'
  ? `<div class="mid"><div>${doko('wave')}</div></div>` : vehicle(kind)}</div>`;

// ---------- Data layer: DEMO DATA ----------
// To go live, replace the 1-second countdown at the bottom with polling a small proxy you control
// (the open ΟΑΣΑ telematics API, e.g. ?act=getStopArrivals&p1=<stopCode>; browsers can't call it directly).
// Poll every 10-20 s, store the server ETA, and only count down locally between polls.
const STOPS = ['syn','omo','mon'];
const R = (stop,kind,line,dest,secs,p) => ({id:`${stop}-${kind}${line}-${dest}`,stop,kind,line,dest,secs,p});
const rides = [
  R('syn','bus','040','pir',95),R('syn','bus','550','omo',260),R('syn','bus','X95','apt',610),R('syn','bus','224','kol',840),
  R('syn','metro','M3','apt',150,2),R('syn','metro','M3','nik',330,1),R('syn','metro','M2','ant',210,1),R('syn','metro','M2','ell',480,2),
  R('omo','bus','550','syn',180),R('omo','bus','049','pir',400),R('omo','metro','M2','ant',90,1),R('omo','metro','M2','ell',300,2),R('omo','metro','M1','pir',240,1),R('omo','metro','M1','kif',420,2),
  R('mon','bus','227','omo',300),R('mon','metro','M1','pir',120,1),R('mon','metro','M1','kif',200,2),R('mon','metro','M3','apt',360,2),
];
const stations = [
  {id:'syn',devs:[{n:['Elevator · street ↔ lobby','Ανελκυστήρας · δρόμος ↔ προθάλαμος'],e:1,ok:true},{n:['Elevator · lobby ↔ M3','Ανελκυστήρας · προθάλαμος ↔ Μ3'],e:1,ok:true},{n:['Escalator · M2 platform','Κυλιόμενη · αποβάθρα Μ2'],ok:true}]},
  {id:'mon',devs:[{n:['Elevator · street ↔ lobby','Ανελκυστήρας · δρόμος ↔ προθάλαμος'],e:1,ok:true},{n:['Elevator · lobby ↔ M1','Ανελκυστήρας · προθάλαμος ↔ Μ1'],e:1,ok:false}]},
  {id:'omo',devs:[{n:['Elevator · Panepistimiou','Ανελκυστήρας · Πανεπιστημίου'],e:1,ok:true},{n:['Escalator · M2 platform','Κυλιόμενη · αποβάθρα Μ2'],ok:true}]},
  {id:'pir',devs:[{n:['Elevator · street ↔ lobby','Ανελκυστήρας · δρόμος ↔ προθάλαμος'],e:1,ok:true},{n:['Escalator · exit','Κυλιόμενη · έξοδος'],ok:false}]},
];

// ---------- Alerts: banner + screen flash + vibration (+ system notification if allowed) ----------
const PAT = {bus:[120,100,120],metro:[500],access:[80,60,80,60,80],prep:[120,100,120],off:[400,150,400,150,400],test:[200]};
function alertUser(msg, kind, mood, bad){
  const b = document.getElementById('banner');
  b.className = (bad?'bad ':'')+'show';
  b.innerHTML = doko(mood)+'<div>'+msg+'</div>';
  const f = document.getElementById('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
  try{ navigator.vibrate && navigator.vibrate(PAT[kind]||PAT.test); }catch(e){}
  try{ if(window.Notification && Notification.permission==='granted') new Notification('Doko',{body:msg.replace(/<[^>]+>/g,'')}); }catch(e){}
  clearTimeout(alertUser.t); alertUser.t=setTimeout(()=>b.classList.remove('show'),5000);
}

// ---------- Views: build once per tab, then write only what changed ----------
// render() runs on start, tab switch and language change. update() runs every second and only
// touches text that changed, so keyboard focus, taps and the scene animation survive the clock.
const make = html => { const e=document.createElement('template'); e.innerHTML=html.trim(); return e.content.firstElementChild; };
const put  = (n,k,v) => { if(n[k]!==v) n[k]=v; };
const attr = (n,k,v) => { v=String(v); if(n.getAttribute(k)!==v) n.setAttribute(k,v); };
const chip = (c,ok,yes,no) => { c.classList.toggle('bad',!ok); put(c,'textContent',ok?yes:no); };
function bell(b,id,label){ const on=watch.has(id); attr(b,'data-w',id); attr(b,'aria-pressed',on); attr(b,'aria-label',label); put(b,'textContent',on?'🔔':'🔕'); }

const RIDE_CARD = `<div class="card"><div class="row"><span class="badge"></span><div class="grow"><div class="dest"></div><div class="where"></div></div><div class="eta"><span></span><small></small></div><button class="bell"></button></div></div>`;
function fillRide(c,r){
  const q=s=>c.querySelector(s), soon=r.secs<=120;
  put(q('.badge'),'className', r.kind==='metro' ? 'badge '+r.line.toLowerCase() : 'badge');
  put(q('.badge'),'textContent', r.line);
  put(q('.dest'),'textContent', t('to',destOf(r)));
  put(q('.where'),'textContent', r.live ? (stopNames[lang==='el'?'el':'en']||code) : nm(r.stop)+(r.p?' · '+t('plat',r.p):''));
  q('.eta').classList.toggle('soon',soon);
  put(q('.eta span'),'textContent', r.secs<60?'<1':String(Math.round(r.secs/60)));
  put(q('.eta small'),'textContent', soon?t('arriving'):t('min'));
  bell(q('.bell'), r.id, t('alertMe',r.line,destOf(r)));
}
const STATION_CARD = `<div class="card"><div class="row"><div class="grow"><div class="dest"></div><span class="chip"></span></div><button class="bell"></button></div><div class="devs"></div></div>`;
const DEV_ROW = `<div class="dev"><span></span><span class="chip"></span></div>`;
function fillStation(c,st){
  const q=s=>c.querySelector(s), devs=q('.devs'), Li=L();
  put(q('.dest'),'textContent',st.title||nm(st.id));
  chip(q('.row .chip'), st.devs.every(d=>d.ok), t('okRoute'), t('outRoute'));
  bell(q('.bell'),'L:'+st.id,t('alertLift',st.title||nm(st.id)));
  while(devs.children.length<st.devs.length) devs.append(make(DEV_ROW));
  while(devs.children.length>st.devs.length) devs.lastElementChild.remove();
  st.devs.forEach((d,i)=>{ const row=devs.children[i]; put(row.firstElementChild,'textContent',d.n[Li]); chip(row.lastElementChild,d.ok,t('okDev'),t('outDev')); });
}
// Reuse cards by id, add new ones, drop ones that left; keep focus if a move would blur it.
function syncList(list,items,html,fill){
  const old=new Map([...list.children].map(c=>[c.dataset.id,c])), focused=document.activeElement;
  items.forEach((it,i)=>{
    let c=old.get(it.id); if(c) old.delete(it.id); else { c=make(html); c.dataset.id=it.id; }
    fill(c,it);
    if(list.children[i]!==c) list.insertBefore(c,list.children[i]||null);
  });
  old.forEach(c=>c.remove());
  if(focused && focused!==document.activeElement && list.contains(focused)) focused.focus({preventScroll:true});
}

// ---------- Get-off trip (sample route) ----------
const ROUTE=['syn','ngd','evg','mus','amb'];
const trip={on:false,i:0,dest:'evg',n:0};
function paintTrip(){
  const d=ROUTE.indexOf(trip.dest), L=document.getElementById('plist'); if(!L) return;
  L.innerHTML = ROUTE.map((k,i)=>{
    const cur = trip.on && i===trip.i, past = trip.on && i<trip.i;
    return `<li class="${past?'past':''} ${k===trip.dest?'mine':''}" ${cur?'aria-current="step"':''}><span>${nm(k)}</span><span>${cur?t('here'):past?'✓ '+t('passed'):''}</span></li>`;
  }).join('');
  put(document.getElementById('go'),'textContent',trip.on?t('end'):t('start'));
  document.getElementById('destSel').disabled = trip.on;
}
function tripCheck(){
  const d=ROUTE.indexOf(trip.dest), name=nm(trip.dest);
  if(trip.i>=d){ trip.on=false; alertUser(t('off',name),'off','party'); setTimeout(()=>alertUser(t('tripEnd'),'test','party'),5200); }
  else if(trip.i===d-1) alertUser(t('prep',name),'prep','alert');
  paintTrip();
}
function rideView(){
  return `<div class="card"><label class="sub first" for="destSel">${t('getOffAt')}</label>
  <select id="destSel">${ROUTE.slice(1).map(k=>`<option value="${k}" ${k===trip.dest?'selected':''}>${nm(k)}</option>`).join('')}</select>
  <button class="btn go" id="go"></button><p class="note flush">${t('sample')}</p></div><ol class="plist" id="plist"></ol>`;
}

function busPicker(){
  const fav=favs.map(f=>`<button class="pill" data-code="${esc(f.code)}">${esc(f.name)}</button>`).join('');
  return `<div class="card"><label class="sub first" for="code">${t('stopCode')}</label>
  <div class="field"><input id="code" inputmode="numeric" pattern="[0-9]*" value="${esc(code)}" placeholder="90101"><button class="btn go" id="useCode">${t('show')}</button></div>
  <button class="btn" id="near">📍 ${t('near')}</button>${fav?`<div class="opts">${fav}</div>`:''}<div class="nearl" id="nearl"></div></div>
  <div class="stopbar"><div class="grow" id="stopTitle"></div><button class="bell" id="favBtn"></button></div>`;
}
function liftPicker(){
  const ls=lifts?[...new Map(lifts.map(s=>[s.line,s.lineName])).entries()]:[];
  return ls.length?`<label class="sub first" for="lineSel">${t('lineLbl')}</label><select id="lineSel"><option value="">${t('allLines')}</option>${ls.map(([id,n])=>`<option value="${esc(id)}" ${id===liftLine?'selected':''}>${esc(n)}</option>`).join('')}</select><div class="gap"></div>`:'';
}
function render(){
  const v=document.getElementById('view'), live=mode!=='offline';
  if(tab==='ride'){ v.innerHTML = scene('bus')+rideView(); paintTrip(); return; }
  if(tab==='metro'&&live){ v.innerHTML = scene('metro')+`<div class="card"><p class="note flush">${t('noMetro')}</p></div>`; return; }
  let head='';
  if(tab==='bus') head = live ? busPicker() : `<label class="sub first" for="stopSel">${t('stopLbl')}</label>
    <select id="stopSel">${STOPS.map(s=>`<option value="${s}" ${s===stop?'selected':''}>${nm(s)}</option>`).join('')}</select><div class="gap"></div>`;
  else if(tab==='metro') head = `<label class="sub first" for="stopSel">${t('stopLbl')}</label>
    <select id="stopSel">${STOPS.map(s=>`<option value="${s}" ${s===stop?'selected':''}>${nm(s)}</option>`).join('')}</select><div class="gap"></div>`;
  else if(live) head = liftPicker();
  v.innerHTML = scene(tab)+head+'<div id="cards"></div><p class="note" id="empty" hidden></p>';
  update();
}
const visibleRides = () => (tab==='bus'&&mode!=='offline') ? liveRides : rides.filter(r=>r.kind===tab&&r.stop===stop);
function update(){
  const cards=document.getElementById('cards'); if(!cards) return;
  let items, empty='';
  if(tab==='lifts'){
    items = mode==='offline' ? stations : (lifts||[]).filter(s=>s.devs.length&&(!liftLine||s.line===liftLine))
      .sort((a,b)=>(a.devs.every(d=>d.ok)-b.devs.every(d=>d.ok))||a.title.localeCompare(b.title));
    syncList(cards,items,STATION_CARD,fillStation);
    if(mode!=='offline'&&!lifts) empty=t('loading');
  } else {
    items = visibleRides().slice().sort((a,b)=>a.secs-b.secs).slice(0,calm?2:99);
    syncList(cards,items,RIDE_CARD,fillRide);
    if(mode!=='offline'&&tab==='bus'&&!items.length) empty = !code ? t('enterStop') : polled ? t('noArr') : t('loading');
  }
  const em=document.getElementById('empty'); if(em){ em.hidden=!empty; put(em,'textContent',empty); }
  const st=document.getElementById('stopTitle');
  if(st){ put(st,'textContent',stopNames[lang==='el'?'el':'en']||(code?code:t('noStop')));
    const fb=document.getElementById('favBtn'), on=favs.some(f=>f.code===code); attr(fb,'aria-pressed',on); attr(fb,'aria-label',t('fav')); put(fb,'textContent',on?'⭐':'☆'); fb.hidden=!code; }
}
function applyLang(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-i]').forEach(n=>put(n,'textContent',t(n.dataset.i)));
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===lang));
  document.getElementById('calm').setAttribute('aria-pressed',calm); document.body.classList.toggle('calm',calm);
  const m=document.getElementById('mode'); put(m,'textContent',t('m_'+mode)); m.classList.toggle('off',mode==='offline');
  ['brk','fix'].forEach(id=>{ document.getElementById(id).hidden = mode!=='offline'; });
  render();
}
function setTab(x){ tab=x; document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===x)); render(); poll(); pollLifts(); }

// ---------- Events ----------
document.addEventListener('change',e=>{
  if(e.target.id==='stopSel'){ stop=e.target.value; save(); update(); }
  if(e.target.id==='lineSel'){ liftLine=e.target.value; update(); }
  if(e.target.id==='destSel'){ trip.dest=e.target.value; paintTrip(); }
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.t) return setTab(b.dataset.t);
  if(b.dataset.lang){ lang=b.dataset.lang; save(); return applyLang(); }
  if(b.id==='calm'){ calm=!calm; save(); return applyLang(); }
  if(b.dataset.w){
    const id=b.dataset.w;
    if(watch.has(id)) watch.delete(id);
    else { watch.add(id); try{ window.Notification&&Notification.permission==='default'&&Notification.requestPermission(); }catch(_){}
      put(document.getElementById('hello'),'textContent',t('got')); try{ navigator.vibrate&&navigator.vibrate(40); }catch(_){} }
    save(); return update();
  }
  if(b.dataset.code) return loadStop(b.dataset.code);
  if(b.id==='useCode'){ const c=document.getElementById('code').value.trim(); return /^\d{1,9}$/.test(c) ? loadStop(c) : setStatus(t('badCode'),true); }
  if(b.id==='near') return near();
  if(b.id==='favBtn'){
    const i=favs.findIndex(f=>f.code===code);
    if(i>=0) favs.splice(i,1); else if(code) favs.unshift({code,name:stopNames[lang==='el'?'el':'en']||code});
    favs=favs.slice(0,8); save(); return render();
  }
  if(b.id==='go'){ trip.on=!trip.on; trip.i=0; trip.n=0; return trip.on ? tripCheck() : paintTrip(); }
  if(b.id==='tv'){ if(navigator.vibrate) navigator.vibrate(PAT.bus); else alertUser(t('noVib'),'test','oops'); }
  if(b.id==='tn') alertUser(t('test'),'bus','alert');
  if(b.id==='sim' && mode!=='offline'){
    if(tab!=='bus') setTab('bus');
    const r=liveRides[0]; if(r){ r.secs=125; watch.add(r.id); fired.delete(r.id); save(); update(); }
    return;
  }
  if(b.id==='sim'){
    if(tab!=='bus'&&tab!=='metro') setTab('bus');
    const r=rides.filter(x=>x.kind===tab&&x.stop===stop).sort((a,b)=>b.secs-a.secs)[0];
    r.secs=125; watch.add(r.id); fired.delete(r.id); save(); update();
  }
  if(b.id==='brk'){
    const ok=stations.flatMap(s=>s.devs.map(d=>[s,d])).filter(x=>x[1].ok&&x[1].e);
    if(ok.length){ const [s,d]=ok[Math.floor(Math.random()*ok.length)]; d.ok=false; watch.add('L:'+s.id); save();
      alertUser(t('liftOut',nm(s.id),d.n[lang==='el'?1:0]),'access','oops',true); }
    update();
  }
  if(b.id==='fix'){ stations.forEach(s=>s.devs.forEach(d=>{d.ok=true})); alertUser(t('liftsOk'),'access','party'); update(); }
});

document.addEventListener('keydown',e=>{ if(e.target.id==='code'&&e.key==='Enter'){ e.preventDefault(); document.getElementById('useCode').click(); } });

// ---------- Live: stop, nearby stops, arrivals, lifts ----------
async function loadStop(c){
  code=c; save(); liveRides=[]; routeMap={}; polled=false; stopNames={el:'',en:''};
  setStatus(t('loading')); render();
  try{
    const [info,rts]=await Promise.all([oasa('getStopNameAndXY',c),oasa('webRoutesForStop',c)]);
    const s=rows(info)[0];
    if(s) stopNames={el:s.stop_descr||c,en:s.stop_descr_matrix_eng||s.stop_descr||c};
    rows(rts).filter(r=>!(r.hidden===1||r.hidden==='1')).forEach(r=>{
      routeMap[String(r.RouteCode)]={line:String(r.LineID),to:[routeTo(r.RouteDescrEng||r.RouteDescr),routeTo(r.RouteDescr)]};
    });
  }catch(e){ return fail(e); }
  update(); await poll();
}
function near(){
  if(!navigator.geolocation) return setStatus(t('noGeo'),true);
  setStatus(t('loading'));
  navigator.geolocation.getCurrentPosition(async p=>{
    try{
      const r=await oasa('getClosestStops',p.coords.latitude.toFixed(4),p.coords.longitude.toFixed(4)), box=document.getElementById('nearl');
      if(box) box.innerHTML=rows(r).slice(0,6).map(s=>`<button class="btn" data-code="${esc(s.StopCode)}"><b>${esc((lang==='el'?s.StopDescr:s.StopDescrEng)||s.StopDescr)}</b> ${esc((lang==='el'?s.StopStreet:s.StopStreetEng)||s.StopStreet||'')}</button>`).join('');
      setStatus(fresh(r));
    }catch(e){ fail(e); }
  },()=>setStatus(t('geoFail'),true),{timeout:10000,maximumAge:60000});
}
async function poll(){
  if(mode==='offline'||!code||document.hidden) return;
  try{
    const r=await oasa('getStopArrivals',code); polled=true;
    liveRides=rows(r).map(a=>{ const m=routeMap[String(a.route_code)]||{};
      return {id:`${code}-${a.route_code}-${a.veh_code}`,kind:'bus',live:true,line:m.line||String(a.route_code),to:m.to||['',''],secs:Math.max(0,Math.round(+a.btime2*60))}; });
    if(tab==='bus') setStatus(fresh(r)); update();
  }catch(e){ if(tab==='bus') fail(e); }
}
async function pollLifts(){
  if(mode==='offline'||document.hidden) return;
  try{
    const r=await api('lifts'), out=[];
    ((r.data&&r.data.lines)||[]).forEach(l=>(l.stations||[]).forEach(s=>out.push({id:l.id+':'+s.name,line:String(l.id),lineName:l.name,title:s.name,
      devs:(s.lifts||[]).map(d=>({n:[d.name,d.name],ok:!!d.ok,e:1}))})));
    out.forEach(s=>{
      const old=lifts&&lifts.find(o=>o.id===s.id); if(!old||!watch.has('L:'+s.id)) return;
      s.devs.forEach(d=>{ const od=old.devs.find(x=>x.n[0]===d.n[0]); if(od&&od.ok&&!d.ok) alertUser(t('liftOut',esc(s.title),esc(d.n[0])),'access','oops',true); });
      if(!old.devs.every(d=>d.ok)&&s.devs.every(d=>d.ok)) alertUser(t('liftBack',esc(s.title)),'access','party');
    });
    const first=!lifts; lifts=out;
    if(tab==='lifts'){ setStatus(fresh(r)); first?render():update(); }
  }catch(e){ if(tab==='lifts') fail(e); }
}
async function detect(){
  try{ const h=await api('health'); mode=h.data&&h.data.demo?'sample':'live'; }catch(e){ mode='offline'; }
  if(mode==='sample'&&!code) code='90101';
  applyLang();
  if(mode!=='offline'){ if(code) loadStop(code); pollLifts(); }
}

// ---------- Clock (demo only: counts down fake ETAs) ----------
setInterval(()=>{
  (mode==='offline'?rides:[]).concat(liveRides).forEach(r=>{
    r.secs = r.live ? Math.max(0,r.secs-1) : r.secs-1;
    if(watch.has(r.id) && r.secs<=120 && !fired.has(r.id)){
      fired.add(r.id);
      alertUser(t('arr2',r.kind==='bus'?t('bus'):t('train'),esc(r.line),esc(destOf(r))), r.kind, 'alert');
    }
    if(!r.live && r.secs<=0){ r.secs=300+Math.floor(Math.random()*600); fired.delete(r.id); }
  });
  if(trip.on && ++trip.n>=4){ trip.n=0; trip.i++; tripCheck(); }
  update();
},1000);
setInterval(poll,15000);          // server caches arrivals ~10 s; count down locally between polls
setInterval(pollLifts,60000);     // server caches lifts ~3 min
document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ poll(); pollLifts(); } });

document.getElementById('hero').innerHTML=doko('wave');
applyLang();
detect();
