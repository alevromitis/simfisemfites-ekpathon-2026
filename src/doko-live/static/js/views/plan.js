import { h, icon, sr, distance } from '../util.js';
import { t } from '../i18n.js';
import { nameText, routeParts, lineBadge, loadingBox, errorBox, announce, focusEl, distText, walkMinutes, etaText, externalLink } from '../ui.js';
import { demoData, getClosest, getRoutesForStop, getStops, getArrivals } from '../api.js';
import { addressForm, samplePlace } from './nearby.js';

const WALK_MAX = 750;    // metres to or from a stop
const MIN_PER_STOP = 1.4; // rough bus pace in Athens, for the estimate only

let saved = { from: null, to: null }; // in memory only

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('planTitle'));
  root.append(h('p', { class: 'lead' }, t('planIntro')));

  const fromPick = picker('from', t('planFrom'), true);
  const toPick = picker('to', t('planTo'), false);
  const goBtn = h('button', { type: 'button', class: 'btn btn-primary btn-big' }, icon('🔎'), ' ', t('planGo'));
  const msg = h('p', { class: 'field-error', hidden: true });
  const results = h('section', { class: 'card', 'aria-labelledby': 'plan-h', hidden: true }, h('h2', { id: 'plan-h', tabindex: '-1' }, t('planResults')));
  const google = h('p', { class: 'hint' });
  root.append(fromPick.el, toPick.el, h('div', { class: 'card stack' }, goBtn, msg, demoData ? null : google), results);

  function updateGoogle() {
    if (demoData) return;
    const f = saved.from, d = saved.to;
    google.replaceChildren(t('planGoogleHint'), ' ',
      f && d ? externalLink(`https://www.google.com/maps/dir/?api=1&origin=${f.lat},${f.lng}&destination=${d.lat},${d.lng}&travelmode=transit`, t('planGoogle')) : null);
  }
  updateGoogle();

  goBtn.addEventListener('click', async () => {
    if (!saved.from || !saved.to) { msg.hidden = false; msg.textContent = t('planNeedBoth'); announce(t('planNeedBoth')); return; }
    msg.hidden = true;
    results.hidden = false;
    const head = results.querySelector('h2');
    for (const el of [...results.children]) if (el !== head) el.remove();
    results.append(loadingBox(t('planSearching')));
    focusEl(head);
    try {
      const options = await findDirect(saved.from, saved.to, ctx.signal);
      if (ctx.signal.aborted) return;
      results.querySelector('.loading')?.remove();
      if (!options.length) { results.append(h('p', {}, t('planNone'))); announce(t('planNone')); return; }
      results.append(h('ol', { class: 'options' }, options.map(optionCard)));
      announce(`${t('planResults')}: ${options.length}`);
    } catch (e) {
      if (e.kind === 'aborted') return;
      results.querySelector('.loading')?.remove();
      results.append(errorBox(e));
    }
  });

  function picker(which, legend, allowMe) {
    const chosen = h('div', { class: 'chosen', hidden: true });
    const body = h('div', { class: 'stack' });
    const el = h('fieldset', { class: 'card picker' }, h('legend', {}, legend), chosen, body);
    const set = place => {
      saved[which] = place;
      updateGoogle();
      show();
      announce(t('planChosen', { name: place.name }));
      chosen.querySelector('button')?.focus();
    };
    function show() {
      const place = saved[which];
      chosen.hidden = !place;
      body.hidden = !!place;
      if (place) {
        const change = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('✎'), ' ', t('planChange'), sr(' – ' + legend));
        change.addEventListener('click', () => { saved[which] = null; updateGoogle(); show(); body.querySelector('input')?.focus(); });
        chosen.replaceChildren(h('p', {}, icon('📌'), ' ', t('planChosen', { name: place.name })), change);
      }
    }
    if (allowMe) {
      const me = h('button', { type: 'button', class: 'btn' }, icon('📍'), ' ', t(demoData ? 'demoLocation' : 'planFromMe'));
      const status = h('p', { class: 'hint' });
      me.addEventListener('click', () => {
        if (demoData) { set(samplePlace()); return; }
        if (!navigator.geolocation) { status.textContent = t('locUnavailable'); return; }
        status.textContent = t('locating');
        announce(t('locating'));
        navigator.geolocation.getCurrentPosition(
          p => { if (!ctx.signal.aborted) { status.textContent = ''; set({ lat: p.coords.latitude, lng: p.coords.longitude, name: t('myLocation') }); } },
          err => {
            if (ctx.signal.aborted) return;
            status.textContent = err.code === 1 ? t('locDenied') : t('locUnavailable');
            announce(status.textContent);
          },
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
      });
      body.append(me, status);
    }
    const form = addressForm(set, { idPrefix: 'plan-' + which, label: t('planSearchPlace'), searchName: legend });
    form.classList.remove('card');
    body.append(form);
    show();
    return { el };
  }
}

async function findDirect(from, to, signal) {
  const near = async place => (await getClosest(place.lat, place.lng, { signal }))
    .map(s => ({ ...s, walk: distance(place.lat, place.lng, s.lat, s.lng) }))
    .filter(s => s.walk <= WALK_MAX).slice(0, 10);
  const [A, B] = await Promise.all([near(from), near(to)]);
  const withRoutes = list => Promise.all(list.map(s => getRoutesForStop(s.code).then(rs => ({ s, rs })).catch(() => ({ s, rs: [] }))));
  const [rA, rB] = await Promise.all([withRoutes(A), withRoutes(B)]);
  const atB = new Map();
  for (const { s, rs } of rB) for (const r of rs) { if (!atB.has(r.route)) atB.set(r.route, []); atB.get(r.route).push(s); }
  const cands = new Map();
  for (const { s, rs } of rA) for (const r of rs) {
    if (!atB.has(r.route)) continue;
    if (!cands.has(r.route)) cands.set(r.route, { r, origins: [], dests: atB.get(r.route) });
    cands.get(r.route).origins.push(s);
  }
  const options = [];
  await Promise.all([...cands.values()].slice(0, 14).map(async c => {
    let stops;
    try { stops = await getStops(c.r.route); } catch { return; }
    const order = new Map();
    for (const s of stops) if (!order.has(s.code)) order.set(s.code, s.order); // a loop lists its terminal twice
    // Circular lines (first stop = last stop) keep going round, so the ride may pass the terminal.
    const circular = stops.length > 2 && stops[0].code === stops.at(-1).code;
    const first = stops[0]?.order ?? 1, last = stops.at(-1)?.order ?? 0;
    let best = null;
    for (const o of c.origins) for (const d of c.dests) {
      const oa = order.get(o.code), ob = order.get(d.code);
      if (oa === undefined || ob === undefined || ob === oa) continue;
      if (ob < oa && !circular) continue;
      const n = ob > oa ? ob - oa : (last - oa) + (ob - first);
      const score = walkMinutes(o.walk) + walkMinutes(d.walk) + n * MIN_PER_STOP;
      if (!best || score < best.score) best = { o, d, n, score };
    }
    if (best) options.push({ ...best, r: c.r });
  }));
  // one option per line number, best first
  const byLine = new Map();
  for (const op of options.sort((a, b) => a.score - b.score)) if (!byLine.has(op.r.id)) byLine.set(op.r.id, op);
  const top = [...byLine.values()].slice(0, 6);
  // live next bus at each boarding stop
  await Promise.all(top.map(async op => {
    try {
      const arr = await getArrivals(op.o.code, { signal });
      if (arr.stale) return;
      const mine = arr.data.find(a => a.route === op.r.route);
      op.wait = mine ? mine.min : null;
    } catch { op.wait = undefined; }
    const walkTo = walkMinutes(op.o.walk);
    op.total = Math.round(Math.max(walkTo, op.wait ?? walkTo) + op.n * MIN_PER_STOP + walkMinutes(op.d.walk));
  }));
  return top.sort((a, b) => a.total - b.total);
}

function optionCard(op) {
  const p = routeParts(op.r.descr, op.r.descrEng);
  const oName = nameText(op.o.descr, op.o.descrEng), dName = nameText(op.d.descr, op.d.descrEng);
  return h('li', { class: 'option' },
    h('h3', {}, lineBadge(op.r.id), ' ', t('planOption', { line: op.r.id, to: p.to }), h('span', { class: 'muted' }, ' · ', t('planTotal', { n: op.total }))),
    h('ol', { class: 'steps' },
      h('li', {}, icon('🚶'), ' ', t('planWalkTo', { dist: distText(op.o.walk), stop: oName })),
      h('li', {}, icon('🚌'), ' ', t('planRide', { line: op.r.id, n: t('planRideStops', { n: op.n }) }), ' · ',
        h('strong', {}, op.wait === null ? t('planNextNone') : op.wait === undefined ? t('errUpstream') : t('planNext', { eta: etaText(op.wait) }))),
      h('li', {}, icon('🏁'), ' ', t('planAlight', { stop: dName, dist: distText(op.d.walk) }))),
    h('p', { class: 'actions' },
      h('a', { class: 'btn btn-small', href: '#/stop/' + op.o.code }, icon('🚏'), ' ', oName),
      h('a', { class: 'btn btn-small', href: '#/route/' + op.r.route }, icon('🗺'), ' ', t('stopsOnRoute'), sr(` – ${op.r.id}`))));
}
