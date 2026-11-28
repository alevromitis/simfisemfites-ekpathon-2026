// Doko Metro: "which train do I take, and where do I get off?", fully offline.
// Underground there is no GPS and often no internet, so Doko asks a few questions instead, estimates
// progress with a timer, and lets the rider re-sync with one tap at each station. Alerts use vibration,
// a banner and a flash (never sound); on the phone app they are also scheduled as local notifications,
// which the phone delivers even if the app is asleep.
import { native } from './native.js';
import { L, S, plan, connect, signFor, totalMin, perMs, TRANSFER_MIN } from './metro-data.js';

const T = {
  en: {
    title: 'Doko Metro', tag: 'Which train? Where do I get off? Works with no internet and no GPS.',
    q1: 'Where are you going?', q2: 'Where are you now?', atStation: "I'm at a station", onTrain: "I'm already on a train",
    station: 'Your station', justLeft: 'Station we just left', nextOnScreen: 'Next station (shown on the screen)',
    choose: 'Choose a station…', show: 'Show me', needDest: 'Choose where you are going.', needFrom: 'Choose where you are.',
    sameStation: "You're already there!", notAdjacent: "Those two stations aren't next to each other on any line. Check the train's screen.",
    youAreOn: "You're on {line} toward {to}.", wrongWay: 'Wrong way: this train goes away from your destination. Get off at the next station ({st}) and cross to the other platform.',
    take: 'Take {line} toward {to}', change: 'Change at {st}: take {line} toward {to}', lookFor: 'Look for this on the sign: {sign}',
    stop1: '1 stop', stops: '{n} stops', aboutMin: 'about {n} min', aboutSec: 'about {n} s', getOffAt: 'Get off at {st}', changeAt: 'Change at {st}',
    total: 'Total: about {n} min including the change', airport: 'Only one train every ~36 minutes goes on to the Airport, so the sign must say AIRPORT. The other Line 3 trains end at Doukissis Plakentias.',
    start: 'Start ride', back: 'Back', waitTitle: 'Wait for your train', onThe: "I'm on the train", riding: 'Riding {line} toward {to}',
    now: 'Now (estimate)', nextSt: 'Next station', left: 'Left', here: 'you are here', arrived: 'We reached the next station ✓', backOne: 'Back one stop',
    end: 'End ride', done: 'You made it! 🎉', arrivedChange: 'Time to change trains', notYet: 'Not yet, go back one stop',
    est: 'No GPS underground, so times are estimates. Tap the button at each station to keep Doko in sync.',
    demo: 'Demo: speed up ×20', prepOff: 'Next stop: get off at {st}', doOff: 'Get off now at {st}', prepChange: 'Next stop: change at {st}', doChange: 'Change now at {st}',
    alertPrep: 'Get ready', alertOff: 'Get off now', alertChange: 'Change trains', help: 'How Doko works',
    ok: 'OK', fullApp: 'Buses, lifts & announcements →', offline: 'Works offline', svc: 'Service changes happen (for example night works on Line 3): check the announcements.', lang: 'Ελληνικά',
  },
  el: {
    title: 'Doko Μετρό', tag: 'Ποιο τρένο; Πού κατεβαίνω; Δουλεύει χωρίς internet και GPS.',
    q1: 'Πού πηγαίνεις;', q2: 'Πού είσαι τώρα;', atStation: 'Είμαι σε σταθμό', onTrain: 'Είμαι ήδη στο τρένο',
    station: 'Ο σταθμός σου', justLeft: 'Σταθμός που μόλις αφήσαμε', nextOnScreen: 'Επόμενος σταθμός (στην οθόνη)',
    choose: 'Επίλεξε σταθμό…', show: 'Δείξε μου', needDest: 'Επίλεξε πού πηγαίνεις.', needFrom: 'Επίλεξε πού είσαι.',
    sameStation: 'Είσαι ήδη εκεί!', notAdjacent: 'Αυτοί οι σταθμοί δεν είναι διπλανοί σε καμία γραμμή. Έλεγξε την οθόνη του τρένου.',
    youAreOn: 'Είσαι στη {line} προς {to}.', wrongWay: 'Λάθος κατεύθυνση: αυτό το τρένο απομακρύνεται από τον προορισμό σου. Κατέβα στον επόμενο σταθμό ({st}) και πέρασε στην απέναντι αποβάθρα.',
    take: 'Πάρε τη {line} προς {to}', change: 'Άλλαξε στο {st}: πάρε τη {line} προς {to}', lookFor: 'Στην πινακίδα ψάξε: {sign}',
    stop1: '1 στάση', stops: '{n} στάσεις', aboutMin: 'περίπου {n} λεπτά', aboutSec: 'περίπου {n} δευτ.', getOffAt: 'Κατέβα στο {st}', changeAt: 'Άλλαξε στο {st}',
    total: 'Σύνολο: περίπου {n} λεπτά μαζί με την αλλαγή', airport: 'Μόνο ένα τρένο κάθε ~36 λεπτά συνεχίζει προς το Αεροδρόμιο, άρα η πινακίδα πρέπει να γράφει ΑΕΡΟΔΡΟΜΙΟ. Τα υπόλοιπα της Γραμμής 3 τελειώνουν στη Δουκίσσης Πλακεντίας.',
    start: 'Ξεκινάω', back: 'Πίσω', waitTitle: 'Περίμενε το τρένο σου', onThe: 'Είμαι στο τρένο', riding: 'Στη {line} προς {to}',
    now: 'Τώρα (εκτίμηση)', nextSt: 'Επόμενος σταθμός', left: 'Απομένουν', here: 'είσαι εδώ', arrived: 'Φτάσαμε στον επόμενο σταθμό ✓', backOne: 'Πίσω μία στάση',
    end: 'Τέλος διαδρομής', done: 'Έφτασες! 🎉', arrivedChange: 'Ώρα για αλλαγή τρένου', notYet: 'Όχι ακόμα, πίσω μία στάση',
    est: 'Δεν υπάρχει GPS υπογείως, άρα οι ώρες είναι εκτιμήσεις. Πάτα το κουμπί σε κάθε σταθμό για να μένει συγχρονισμένο το Doko.',
    demo: 'Επίδειξη: ταχύτητα ×20', prepOff: 'Επόμενη στάση: κατέβα στο {st}', doOff: 'Κατέβα τώρα στο {st}', prepChange: 'Επόμενη στάση: άλλαξε στο {st}', doChange: 'Άλλαξε τώρα στο {st}',
    alertPrep: 'Ετοιμάσου', alertOff: 'Κατέβα τώρα', alertChange: 'Άλλαξε τρένο', help: 'Πώς δουλεύει το Doko',
    ok: 'Εντάξει', fullApp: 'Λεωφορεία, ανελκυστήρες και ανακοινώσεις →', offline: 'Δουλεύει χωρίς internet', svc: 'Γίνονται έκτακτες αλλαγές (π.χ. νυχτερινά έργα στη Γραμμή 3): δες τις ανακοινώσεις.', lang: 'English',
  },
};
const PAT = { prep: [350, 200, 350], off: [700, 250, 700, 250, 700], change: [500, 150, 150, 150, 500] };

// ------------------------------------------------------------ small helpers
const store = {
  get(k, d = null) { try { const v = localStorage.getItem('doko.metro.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v == null ? localStorage.removeItem('doko.metro.' + k) : localStorage.setItem('doko.metro.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
// The main app saves only settings that differ from its defaults, so a saved state without "lang" means Greek.
const appPrefs = (() => {
  for (const key of ['doko.v1', 'doko.demo.v1']) {
    try { const raw = localStorage.getItem(key); if (raw) return { lang: 'el', ...(JSON.parse(raw).settings || {}) }; } catch { /* private mode */ }
  }
  return {};
})();
let lang = store.get('lang') || appPrefs.lang || (navigator.language?.startsWith('el') ? 'el' : 'en');
if (+appPrefs.textSize > 100) document.documentElement.style.fontSize = `${Math.min(250, +appPrefs.textSize)}%`;
if (appPrefs.motion === 'reduce') document.documentElement.dataset.motion = 'reduce';
// On the web the full app is "/", in the phone build it is "/app.html" (mobile/scripts/sync-web.mjs).
const appHref = (hash = '') => (native.isNative ? '/app.html' : '/') + hash;
const t = (k, p = {}) => (T[lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => p[x]);
const nm = id => S.get(id)[lang];
const $ = id => document.getElementById(id);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') for (const [p, val] of Object.entries(v)) e.style.setProperty(p, val); // CSSOM: allowed by the strict CSP
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const add = (el, ...kids) => { el.append(...kids.flat().filter(c => c != null && c !== false)); return el; }; // append() would print "false"
const badge = l => h('span', { class: 'badge', style: { '--c': L[l].c } }, `${l} ${L[l].name[lang]}`);
const lineText = l => `${l} ${L[l].name[lang]}`;
const signText = s => s.ids.map(id => (lang === 'el' ? nm(id).toLocaleUpperCase('el') : nm(id).toUpperCase())).join(' / ');
const stopsText = n => t(n === 1 ? 'stop1' : 'stops', { n });
const speedOn = () => !!store.get('speed');
const per = lid => perMs(lid) / (speedOn() ? 20 : 1);
const sentence = (key, p, line) => { // a translated sentence with a coloured line badge where {line} is
  const [a, b = ''] = t(key, { ...p, line: '\u0000' }).split('\u0000');
  return [a, badge(line), b];
};

// ------------------------------------------------------------ state
const form = { dest: '', mode: 'at', from: '', left: '', next: '' };
let screen = 'ask', result = null, err = '', ride = store.get('ride');
if (ride && Date.now() - ride.t > 4 * 3600e3) { ride = null; store.set('ride', null); }
if (ride) screen = 'ride';
let refs = {};

// ------------------------------------------------------------ alerts (never sound)
function vibrate(kind) {
  const p = PAT[kind];
  if (native.isNative) return native.vibratePattern(p);
  try { return navigator.vibrate?.(p); } catch { return false; }
}
const ALERT = { prep: ['🔔', 'alertPrep'], off: ['🚪', 'alertOff'], change: ['🔁', 'alertChange'] };
function fire(kind, text) {
  const [ico, key] = ALERT[kind] || ALERT.prep;
  $('banner-icon').textContent = ico;
  $('banner-title').textContent = t(key);
  $('banner-text').textContent = text;
  $('banner').hidden = false;
  $('sr').textContent = '';
  setTimeout(() => { $('sr').textContent = `${t(key)}: ${text}`; }, 50);
  const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  vibrate(kind);
  document.title = '🔔 ' + t('title');
}
function dismiss() { $('banner').hidden = true; $('sr').textContent = ''; document.title = t('title'); }

async function askNotify() {
  try {
    if (native.isNative) { if ((await native.notifyPermission()) === 'default') await native.requestNotifyPermission(); }
    else if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
  } catch { /* optional */ }
}
const NOTIF_IDS = [7001, 7002];
function reschedule() {
  native.cancel(NOTIF_IDS);
  if (!ride || ride.phase !== 'riding') return;
  const lg = ride.legs[ride.li], n = lg.path.length - 1, p = per(lg.line), last = ride.li === ride.legs.length - 1;
  const items = [];
  if (n >= 2 && !ride.fired.prep) items.push([NOTIF_IDS[0], ride.nextAt + (n - 2 - ride.cur) * p, t(last ? 'prepOff' : 'prepChange', { st: nm(lg.to) })]);
  if (!ride.fired.off) items.push([NOTIF_IDS[1], ride.nextAt + (n - 1 - ride.cur) * p - 20000, t(last ? 'doOff' : 'doChange', { st: nm(lg.to) })]);
  for (const [id, at, text] of items) if (at > Date.now() + 1500) native.notifyAt(id, 'Doko', text, at);
}
function saveRide() { if (ride) ride.t = Date.now(); store.set('ride', ride); }

let wake = null;
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } }

// ------------------------------------------------------------ ride engine
function tick() {
  if (!ride || ride.phase !== 'riding') return;
  const lg = ride.legs[ride.li], n = lg.path.length - 1, p = per(lg.line), now = Date.now(), last = ride.li === ride.legs.length - 1;
  while (ride.cur < n && now >= ride.nextAt) { ride.cur++; ride.nextAt += p; }
  if (n >= 2 && ride.cur >= n - 1 && !ride.fired.prep) { ride.fired.prep = 1; fire('prep', t(last ? 'prepOff' : 'prepChange', { st: nm(lg.to) })); }
  if ((ride.cur === n - 1 && now >= ride.nextAt - 20000 || ride.cur >= n) && !ride.fired.off) { ride.fired.off = 1; fire(last ? 'off' : 'change', t(last ? 'doOff' : 'doChange', { st: nm(lg.to) })); }
  if (ride.cur >= n) { ride.phase = 'arrived'; native.cancel(NOTIF_IDS); saveRide(); render(); return; }
  saveRide();
  updateRide();
}
function stepForward() { const lg = ride.legs[ride.li]; ride.cur = Math.min(ride.cur + 1, lg.path.length - 1); ride.nextAt = Date.now() + per(lg.line); sync(); }
function stepBack() {
  const lg = ride.legs[ride.li], was = ride.phase;
  ride.phase = 'riding'; ride.cur = Math.max(0, Math.min(ride.cur - 1, lg.path.length - 2));
  ride.nextAt = Date.now() + per(lg.line);
  if (was !== 'riding') { saveRide(); reschedule(); render(); } else sync();
}
// Update in place (no re-render) so keyboard and screen-reader focus stays on the button the rider just pressed.
function sync() {
  saveRide(); reschedule();
  if (ride.phase === 'riding' && ride.cur >= ride.legs[ride.li].path.length - 1) tick(); // reached the end: show the arrival screen
  else updateRide();
}

function startLeg(i) {
  ride.li = i; ride.phase = 'riding'; ride.cur = 0; ride.fired = {};
  ride.nextAt = Date.now() + per(ride.legs[i].line);
  saveRide(); reschedule(); keepAwake(); render();
}
function startRide() {
  const { legs, ctx } = result;
  ride = { legs, li: 0, phase: 'wait', cur: 0, nextAt: 0, fired: {}, t: Date.now() };
  askNotify();
  if (ctx.mode === 'train' && !ctx.wrong) { startLeg(0); ride.nextAt = Date.now() + per(legs[0].line) * 0.8; saveRide(); reschedule(); }
  else { saveRide(); }
  screen = 'ride'; render();
}
function endRide() { native.cancel(NOTIF_IDS); ride = null; store.set('ride', null); screen = 'ask'; dismiss(); render(); }

// ------------------------------------------------------------ views
function stationSelect(id, label, key) {
  const sel = h('select', { id, onchange: e => { form[key] = e.target.value; } }, h('option', { value: '' }, t('choose')),
    [...S.values()].sort((a, b) => a[lang].localeCompare(b[lang], lang)).map(s =>
      h('option', { value: s.id, selected: form[key] === s.id }, `${s[lang]} · ${Object.keys(s.pos).join(' ')}`)));
  return h('div', { class: 'field' }, h('label', { for: id }, label), sel);
}
const radio = (value, label) => h('label', { class: 'choice' },
  h('input', { type: 'radio', name: 'mode', value, checked: form.mode === value, onchange: () => { form.mode = value; err = ''; render({ focus: 'input[name=mode]:checked' }); } }), label);

function askView() {
  const where = form.mode === 'at'
    ? [stationSelect('from', t('station'), 'from')]
    : [stationSelect('left', t('justLeft'), 'left'), stationSelect('next', t('nextOnScreen'), 'next')];
  return h('div', { class: 'stack' },
    h('h2', { id: 'h', tabindex: -1 }, t('q1')),
    stationSelect('dest', t('q1'), 'dest'),
    h('fieldset', {}, h('legend', {}, t('q2')), radio('at', t('atStation')), radio('train', t('onTrain'))),
    ...where,
    err && h('p', { class: 'err', role: 'alert' }, err),
    h('button', { type: 'button', class: 'btn primary', onclick: go }, t('show')));
}
function setErr(m) { err = m; render({ focus: '.err' }); }
function go() {
  if (!form.dest) return setErr(t('needDest'));
  if (form.mode === 'at') {
    if (!form.from) return setErr(t('needFrom'));
    if (form.from === form.dest) return setErr(t('sameStation'));
    result = { legs: plan(form.from, form.dest), ctx: { mode: 'at' } };
  } else {
    if (!form.left || !form.next) return setErr(t('needFrom'));
    const c = connect(form.left, form.next);
    if (!c) return setErr(t('notAdjacent'));
    let legs = form.left === form.dest ? null : plan(form.left, form.dest, c.line);
    const wrong = !legs || legs[0].dir !== c.dir;
    if (wrong) legs = plan(form.next, form.dest); // get off at the next station and go back
    result = { legs, ctx: { mode: 'train', c, wrong, next: form.next } };
  }
  err = ''; screen = 'plan'; render();
}

function legCard(lg, i) {
  const sign = signFor(lg.line, lg.dir, lg.to);
  const head = i === 0
    ? sentence('take', { to: signText(sign) }, lg.line)
    : sentence('change', { st: nm(lg.from), to: signText(sign) }, lg.line);
  return h('li', { class: 'card' },
    h('p', { class: 'big' }, head),
    h('p', {}, t('lookFor', { sign: signText(sign) })),
    h('p', {}, `${stopsText(lg.n)} · ${t('aboutMin', { n: lg.min })} · `, h('strong', {}, t(i === result.legs.length - 1 ? 'getOffAt' : 'changeAt', { st: nm(lg.to) }))),
    sign.airportOnly && h('p', { class: 'warn' }, t('airport')));
}
function planView() {
  const { legs, ctx } = result;
  const out = h('div', { class: 'stack' }, h('h2', { id: 'h', tabindex: -1 }, nm(form.dest)));
  if (ctx.mode === 'train') {
    const sg = signFor(ctx.c.line, ctx.c.dir);
    add(out, h('p', { class: 'card big' }, sentence('youAreOn', { to: signText(sg) }, ctx.c.line)));
    if (ctx.wrong) add(out, h('p', { class: 'warn', role: 'alert' }, t('wrongWay', { st: nm(ctx.next) })));
  }
  add(out, h('ol', { class: 'stack', style: { 'list-style': 'none', padding: '0', margin: '0' } }, legs.map(legCard)));
  if (legs.length > 1) add(out, h('p', { class: 'mut' }, t('total', { n: totalMin(legs) })));
  add(out, h('button', { type: 'button', class: 'btn primary', onclick: startRide }, t('start')),
    h('button', { type: 'button', class: 'btn quiet', onclick: () => { screen = 'ask'; render(); } }, t('back')));
  return out;
}

function stopList(lg) {
  refs.items = lg.path.map((id, i) => {
    const mark = h('span', { class: 'mark' });
    const li = h('li', { class: i === lg.path.length - 1 ? 'dest' : '' }, nm(id), mark);
    return { li, mark };
  });
  return h('ol', { class: 'stops', 'aria-label': t('nextSt') }, refs.items.map(x => x.li));
}
function rideView() {
  const lg = ride.legs[ride.li], last = ride.li === ride.legs.length - 1, sign = signFor(lg.line, lg.dir, lg.to);
  refs = {};
  const out = h('div', { class: 'stack' });
  if (ride.phase === 'wait') {
    add(out, h('h2', { id: 'h', tabindex: -1 }, t('waitTitle')),
      h('p', { class: 'card big' }, sentence(ride.li === 0 ? 'take' : 'change', { to: signText(sign), st: nm(lg.from) }, lg.line)),
      h('p', {}, t('lookFor', { sign: signText(sign) })),
      sign.airportOnly && h('p', { class: 'warn' }, t('airport')),
      h('button', { type: 'button', class: 'btn primary', onclick: () => startLeg(ride.li) }, t('onThe')));
  } else if (ride.phase === 'arrived') {
    add(out, h('h2', { id: 'h', tabindex: -1 }, last ? t('done') : t('arrivedChange')));
    if (!last) {
      const nx = ride.legs[ride.li + 1], sg = signFor(nx.line, nx.dir, nx.to);
      add(out, h('p', { class: 'card big' }, sentence('change', { st: nm(nx.from), to: signText(sg) }, nx.line)), h('p', {}, t('lookFor', { sign: signText(sg) })),
        sg.airportOnly && h('p', { class: 'warn' }, t('airport')),
        h('button', { type: 'button', class: 'btn primary', onclick: () => startLeg(ride.li + 1) }, t('onThe')));
    } else add(out, h('button', { type: 'button', class: 'btn primary', onclick: endRide }, t('end')));
    add(out, h('button', { type: 'button', class: 'btn quiet', onclick: stepBack }, t('notYet')));
  } else {
    refs.now = h('span'); refs.next = h('span'); refs.rem = h('span');
    add(out, h('h2', { id: 'h', tabindex: -1 }, sentence('riding', { to: signText(sign) }, lg.line)),
      h('div', { class: 'card stack' },
        h('p', {}, t('now') + ': ', h('span', { class: 'big' }, refs.now)),
        h('p', {}, t('nextSt') + ': ', h('span', { class: 'big' }, refs.next)),
        h('p', { class: 'big' }, t(last ? 'getOffAt' : 'changeAt', { st: nm(lg.to) }), ' · ', refs.rem)),
      h('button', { type: 'button', class: 'btn primary', onclick: stepForward }, t('arrived')),
      h('button', { type: 'button', class: 'btn quiet', onclick: stepBack }, t('backOne')),
      stopList(lg), h('p', { class: 'mut' }, t('est')),
      h('label', { class: 'choice' }, h('input', { type: 'checkbox', checked: speedOn(), onchange: e => { store.set('speed', e.target.checked); ride.nextAt = Date.now() + per(lg.line); saveRide(); reschedule(); } }), t('demo')));
  }
  if (ride.phase !== 'arrived' || !last) add(out, h('button', { type: 'button', class: 'btn quiet', onclick: endRide }, t('end')));
  return out;
}
function updateRide() {
  if (!refs.now || !ride) return;
  const lg = ride.legs[ride.li], n = lg.path.length - 1, rem = n - ride.cur, ms = Math.max(0, ride.nextAt - Date.now()) + Math.max(0, rem - 1) * per(lg.line);
  refs.now.textContent = nm(lg.path[ride.cur]);
  refs.next.textContent = ride.cur < n ? nm(lg.path[ride.cur + 1]) : '—';
  refs.rem.textContent = `${stopsText(rem)} · ${ms < 90000 ? t('aboutSec', { n: Math.round(ms / 1000) }) : t('aboutMin', { n: Math.ceil(ms / 60000) })}`;
  refs.items?.forEach((x, i) => {
    const here = i === ride.cur;
    if (here) x.li.setAttribute('aria-current', 'step'); else x.li.removeAttribute('aria-current');
    x.mark.textContent = here ? '◀ ' + t('here') : i === n ? '🔔' : '';
  });
}

// ------------------------------------------------------------ shell
function render({ focus = '#h' } = {}) {
  document.documentElement.lang = lang;
  document.title = t('title');
  $('title').textContent = t('title');
  $('langbtn').textContent = t('lang');
  $('banner-ok').textContent = t('ok');
  const view = screen === 'ride' && ride ? rideView() : screen === 'plan' && result?.legs ? planView() : askView();
  const root = $('app');
  root.replaceChildren(screen === 'ask' ? h('p', { class: 'hero' }, t('tag')) : '', view);
  $('foot').replaceChildren(h('p', {}, '✈ ' + t('offline') + ' · ', h('a', { href: appHref() }, t('fullApp'))),
    h('p', {}, h('a', { href: appHref('#/help') }, t('help'))), h('p', {}, t('svc')));
  if (screen === 'ride') updateRide();
  root.querySelector(focus)?.focus({ preventScroll: false });
}
$('langbtn').addEventListener('click', () => { lang = lang === 'el' ? 'en' : 'el'; store.set('lang', lang); render({ focus: '#langbtn' }); });
$('banner-ok').addEventListener('click', dismiss);
document.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (ride?.phase === 'riding') keepAwake(); } });
setInterval(tick, 1000);
native.init();
render();
