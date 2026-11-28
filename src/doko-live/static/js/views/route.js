import { h, icon, sr, prepareLine, project, parseAthens } from '../util.js';
import { t, lang } from '../i18n.js';
import { state, on } from '../store.js';
import { section, nameNode, nameText, routeParts, lineBadge, loadingBox, errorBox, staleNote, liveBar, announce,
  focusEl, ageText, distText } from '../ui.js';
import { demoData, getStops, getShape, getRoutesForStop, getRoutes, getLines, getBuses } from '../api.js';
import { createMap } from '../map.js';
import { startTrip, activeTrip } from '../trip.js';
import { fetchReports, reportList, reportForm, kindText } from '../reports.js';

export async function render(ctx) {
  const { root } = ctx;
  const routeCode = ctx.params[0];
  const holder = h('div', {}, loadingBox());
  root.append(holder);

  let stops, shape, me, lines;
  try {
    [stops, shape, lines] = await Promise.all([getStops(routeCode), getShape(routeCode).catch(() => []), getLines()]);
    if (!stops.length) throw Object.assign(new Error('no stops'), { kind: 'bad' });
    me = (await getRoutesForStop(stops[0].code)).find(r => r.route === routeCode);
  } catch (e) {
    if (ctx.signal.aborted) return;
    ctx.heading(t('stopsOnRoute'));
    holder.replaceChildren(errorBox(e, ctx.rerender));
    return;
  }
  if (ctx.signal.aborted) return;

  const line = me ? lines.byCode.get(me.line) : null;
  const lineId = me?.id || line?.id || '?';
  // webGetRoutes keeps the time note ("[22:00-06:00]") that webRoutesForStop drops from the Greek name
  const siblings = me ? await getRoutes(me.line).catch(() => []) : [];
  if (ctx.signal.aborted) return;
  const self = siblings.find(r => String(r.RouteCode) === routeCode);
  const parts = self ? routeParts(self.RouteDescr, self.RouteDescrEng) : me ? routeParts(me.descr, me.descrEng)
    : { from: nameText(stops[0].descr, stops[0].descrEng), to: nameText(stops.at(-1).descr, stops.at(-1).descrEng), note: '' };
  const stopName = s => nameText(s.descr, s.descrEng);

  ctx.heading(t('routeTitle', { line: lineId, from: parts.from, to: parts.to }));
  holder.remove();

  // ---------- header actions
  const actions = h('div', { class: 'actions' });
  root.append(h('p', { class: 'muted' }, [parts.note, t('stopsCount', { n: stops.length })].filter(Boolean).join(' · ')), actions);
  if (me) {
    actions.append(h('a', { class: 'btn', href: '#/line/' + me.line }, lineBadge(lineId), ' ', t('line')),
      h('a', { class: 'btn', href: '#/schedule/' + me.line }, icon('🕑'), ' ', t('timetable')));
    // other routes of the same line: the opposite direction, or a variant such as the night route
    for (const r of siblings.filter(x => String(x.RouteCode) !== routeCode)) {
      const p = routeParts(r.RouteDescr, r.RouteDescrEng);
      const opposite = p.from === parts.to || p.to === parts.from;
      actions.append(h('a', { class: 'btn', href: '#/route/' + r.RouteCode }, icon(opposite ? '⇄' : '↪'), ' ',
        h('span', {}, opposite ? t('otherDirection') : t('otherVariant'), ': ', p.from, h('span', { 'aria-hidden': 'true' }, ' → '),
          sr(` ${t('to')} `), p.to, p.note ? ` (${p.note})` : '')));
    }
  }

  // ---------- geometry: where is each stop along the route
  const geo = prepareLine(shape.length >= 2 ? shape : stops.map(s => [s.lat, s.lng]));
  let minAlong = -Infinity;
  for (const s of stops) { const p = project(geo, s.lat, s.lng, minAlong); s.along = p.along; minAlong = p.along; }

  // ---------- live bar + bus summary
  const bar = liveBar({ onRefresh: () => refresh(true), onPause: p => { if (!p) refresh(true); } });
  const busCount = h('p', { class: 'bus-count' });
  const busList = h('ul', { class: 'bus-list' });
  const staleBox = h('div');
  root.append(bar.el, section(t('busesOnRoute'), { id: 'buses' }, busCount, busList), staleBox);

  // ---------- rider reports for this line's buses (only when the line number is known)
  let lastBuses = [];
  const reports = me ? reportList({ emptyText: t('reportsLineNone'), onUpdate: () => { if (lastBuses.length) refresh(false); },
    load: () => fetchReports({ lines: lineId }, { signal: ctx.signal }) }) : null;
  const reportFormApi = me ? reportForm({ emptyText: t('reportNoBus'), onSent: () => loadReports(),
    targets: () => lastBuses.filter(b => !b.off).map(b => ({ value: b.veh,
      label: t('tgVehicleTo', { veh: b.veh, line: lineId, to: parts.to }),
      target: { type: 'vehicle', code: b.veh, line: lineId, route: routeCode } })) }) : null;
  if (me) {
    root.append(section(t('reportsLine', { line: lineId }), { id: 'reports-line' }, reports.el,
      h('details', { class: 'report-details' }, h('summary', {}, icon('📣'), ' ', t('reportProblem')), reportFormApi.el)));
  }
  const loadReports = () => reports?.refresh();
  const busReport = veh => {
    const r = reports?.reports.find(x => x.target.code === veh && x.target.line === lineId);
    return r ? ` · ${t(r.status === 'confirmed' ? 'arrConfirmed' : 'arrReported', { what: kindText(r.kind, true) })}` : '';
  };

  // ---------- map (optional, visual extra)
  let mapApi = null;
  const mapHost = h('div', { id: 'route-map', hidden: !state.settings.showMap });
  const mapBtn = h('button', { type: 'button', class: 'btn btn-quiet', 'aria-expanded': String(state.settings.showMap), 'aria-controls': 'route-map' },
    icon('🗺'), ' ', t('map'));
  mapBtn.addEventListener('click', async () => {
    const open = mapBtn.getAttribute('aria-expanded') !== 'true';
    mapBtn.setAttribute('aria-expanded', String(open));
    mapHost.hidden = !open;
    if (open) await ensureMap(); else mapApi?.fit();
  });
  root.append(h('div', { class: 'map-toggle' }, mapBtn), mapHost);
  async function ensureMap() {
    if (mapApi) { mapApi.fit(); return; }
    try {
      mapApi = await createMap(mapHost, { label: t('routeMapLabel', { line: lineId, stops: stops.length, buses: lastBuses.length }) });
      if (ctx.signal.aborted) return mapApi.destroy();
      mapApi.setRoute(geo.points);
      mapApi.setStops(stops, { onClick: s => { location.hash = '#/stop/' + s.code; }, highlight: activeTrip()?.routeCode === routeCode ? activeTrip().target.code : null });
      mapApi.setBuses(lastBuses);
      mapApi.fit();
    } catch (e) { mapHost.replaceChildren(errorBox(e)); }
  }
  ctx.onCleanup(() => mapApi?.destroy());

  // ---------- demo: simulate a trip
  if (demoData || state.settings.demo) {
    const sel = h('select', { id: 'sim-stop' }, stops.map((s, i) => h('option', { value: i, selected: i === Math.min(stops.length - 1, 6) }, `${i + 1}. ${stopName(s)}`)));
    const go = h('button', { type: 'button', class: 'btn' }, icon('▶'), ' ', t('tripSimulate'));
    go.addEventListener('click', () => beginTrip(sel.value, true));
    root.append(h('div', { class: 'card demo-box' }, h('label', { for: 'sim-stop', class: 'label' }, t('tripSimulate')), h('div', { class: 'inline' }, sel, go)));
  }

  // ---------- the stop list (the accessible "map")
  const rowsByIdx = []; // by position: a circular route lists its terminal twice
  const ol = h('ol', { class: 'stops' }, stops.map((s, i) => {
    const busHere = h('div', { class: 'bus-here' });
    const target = h('p', { class: 'target-tag', hidden: true }, icon('🎯'), ' ', t('tripTitle', { stop: stopName(s) }));
    const btn = h('button', { type: 'button', class: 'btn btn-small' }, icon('📳'), ' ', t('getOffHere'),
      sr(' – ' + t('getOffHereFor', { stop: stopName(s) })));
    btn.addEventListener('click', () => beginTrip(i, demoData));
    const li = h('li', { id: 'st-' + i, class: 'stop' + (i === 0 ? ' is-first' : i === stops.length - 1 ? ' is-last' : '') },
      h('div', { class: 'stop-main' },
        h('a', { href: '#/stop/' + s.code, class: 'stop-link' }, nameNode(s.descr, s.descrEng)),
        s.street && s.street !== s.descr ? h('span', { class: 'muted stop-street' }, ' · ', nameNode(s.street, s.streetEng)) : null,
        s.amea ? h('span', { class: 'tag' }, icon('♿'), ' ', t('accessibleStop')) : null),
      target, busHere, h('div', { class: 'stop-actions' }, btn));
    rowsByIdx[i] = { li, busHere, target, code: s.code };
    return li;
  }));
  root.append(section(t('stopsOnRoute'), { id: 'stops' }, ol));

  async function beginTrip(idx, simulate) {
    const tr = await startTrip({ routeCode, lineId, stops, shape: geo.points, targetIdx: idx, nameOf: stopName, simulate });
    if (tr) markTarget();
  }
  function markTarget() {
    const tr = activeTrip();
    rowsByIdx.forEach((x, i) => { x.target.hidden = !(tr && tr.routeCode === routeCode && tr.idx === i); });
    if (mapApi) mapApi.setStops(stops, { onClick: s => { location.hash = '#/stop/' + s.code; }, highlight: tr?.routeCode === routeCode ? tr.target.code : null });
    if (mapApi && tr?.info?.lat) mapApi.setMe(tr.info.lat, tr.info.lng, tr.info.accuracy);
  }
  ctx.onCleanup(on('trip', markTarget));
  markTarget();

  // ---------- live buses
  const busRows = new Map();
  function place(b) {
    const p = project(geo, b.lat, b.lng);
    const age = Date.now() - parseAthens(b.at);
    const old = !(age < 180e3);
    if (p.off > 300) return { ...b, off: true, old, age };
    let idx = 0;
    for (let i = 0; i < stops.length; i++) if (stops[i].along <= p.along + 25) idx = i;
    const atStop = Math.abs(stops[idx].along - p.along) < 40;
    return { ...b, idx, atStop, old, age };
  }
  async function refresh(manual) {
    if (bar.isPaused() && !manual) return;
    try {
      const r = await getBuses(routeCode, { signal: ctx.signal });
      if (ctx.signal.aborted) return;
      const buses = r.data.map(place).sort((a, b) => (a.off - b.off) || ((a.idx ?? 0) - (b.idx ?? 0)));
      const changed = buses.length !== lastBuses.length;
      lastBuses = buses;
      bar.setUpdated(r.fetchedAt, r.stale);
      staleBox.replaceChildren(r.stale ? staleNote(r.fetchedAt) : '');
      busCount.textContent = t('busesCount', { n: buses.length });
      // per-stop markers
      for (const { busHere } of rowsByIdx) busHere.replaceChildren();
      for (const b of buses) {
        if (b.off) continue;
        const x = rowsByIdx[b.idx];
        x.busHere.append(h('p', { class: 'bus-chip' + (b.atStop ? ' at-stop' : '') + (b.old ? ' is-old' : '') }, icon('🚌'), ' ',
          t(b.atStop ? 'busAtStop' : 'busAfterStop', { veh: b.veh }), ' · ', b.old ? t('busOld') : t('busAge', { age: ageText(b.age) })));
      }
      // summary list, keyed by vehicle so focus survives refreshes
      const focused = busList.contains(document.activeElement) ? document.activeElement : null;
      const seen = new Set();
      buses.forEach((b, i) => {
        seen.add(b.veh);
        let row = busRows.get(b.veh);
        if (!row) {
          const text = h('span');
          const btn = h('button', { type: 'button', class: 'btn btn-small btn-quiet' }, t('showStop'));
          btn.addEventListener('click', () => { const cur = busRows.get(b.veh); if (cur?.idx !== undefined) focusEl(rowsByIdx[cur.idx].li); });
          row = { li: h('li', {}, icon('🚌'), ' ', text, ' ', btn), text, btn };
          busRows.set(b.veh, row);
        }
        row.idx = b.off ? undefined : b.idx;
        row.btn.hidden = b.off;
        const txt = b.off ? t('busOffRoute', { veh: b.veh })
          : `${t('vehicle', { n: b.veh })}: ${t('busNear', { n: b.idx + 1, name: stopName(stops[b.idx]) })} · ${b.old ? t('busOld') : t('busAge', { age: ageText(b.age) })}${busReport(b.veh)}`;
        if (row.text.textContent !== txt) row.text.textContent = txt;
        if (busList.children[i] !== row.li) busList.insertBefore(row.li, busList.children[i] || null);
      });
      for (const [veh, row] of busRows) if (!seen.has(veh)) { row.li.remove(); busRows.delete(veh); }
      if (focused && (!focused.isConnected || focused.hidden)) focusEl(busCount);
      else if (focused && document.activeElement !== focused) focused.focus({ preventScroll: true });
      reportFormApi?.refresh();
      if (mapApi) {
        mapApi.setBuses(buses.filter(b => !b.off));
        mapApi.setLabel(t('routeMapLabel', { line: lineId, stops: stops.length, buses: buses.length }));
      }
      if (changed && (manual || state.settings.srAnnounce)) announce(busCount.textContent);
    } catch (e) {
      if (e.kind === 'aborted') return;
      staleBox.replaceChildren(errorBox(e, () => refresh(true)));
    }
  }
  await Promise.all([refresh(false), loadReports()]);
  if (ctx.signal.aborted) return;
  if (state.settings.showMap) ensureMap();
  const timer = setInterval(() => refresh(false), Math.max(10, state.settings.refresh) * 1000);
  const reportTimer = setInterval(() => { if (!bar.isPaused()) loadReports(); }, 60e3);
  ctx.onCleanup(() => { clearInterval(timer); clearInterval(reportTimer); });
}
