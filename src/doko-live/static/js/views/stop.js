import { h, icon, sr, lineSort } from '../util.js';
import { t, lang } from '../i18n.js';
import { state, on, toggleFavStop, isFavStop } from '../store.js';
import { section, nameText, routeParts, lineBadge, loadingBox, errorBox, staleNote, liveBar, announce,
  toggleButton, externalLink, etaText, clockIn, nice, focusEl } from '../ui.js';
import { getStopInfo, getRoutesForStop, getArrivals } from '../api.js';
import { addArrivalWatch, findArrivalWatch, removeWatch } from '../alerts.js';
import { createMap } from '../map.js';
import { fetchReports, reportList, reportForm, kindText } from '../reports.js';

export async function render(ctx) {
  const { root } = ctx;
  const code = ctx.params[0];
  const holder = h('div', {}, loadingBox());
  root.append(holder);
  let info, routes;
  try {
    [info, routes] = await Promise.all([getStopInfo(code), getRoutesForStop(code).catch(() => [])]);
  } catch (e) {
    ctx.heading(t('stop') + ' ' + code);
    holder.replaceChildren(errorBox(e, ctx.rerender));
    return;
  }
  if (ctx.signal.aborted) return;
  if (!info) {
    ctx.heading(t('stopNotFound', { code }));
    holder.replaceChildren(h('p', {}, h('a', { href: '#/nearby' }, t('nearbyTitle'))), h('p', {}, h('a', { href: '#/' }, t('notFoundHelp'))));
    return;
  }
  holder.remove();
  const name = nameText(info.descr, info.descrEng);
  ctx.heading(t('stopTitle', { name }));

  const routeById = new Map(routes.map(r => [r.route, r]));
  const lineIds = [...new Set(routes.map(r => r.id))].sort(lineSort);
  root.append(h('p', { class: 'muted' }, t('stopCode', { code }),
    lang() === 'en' && info.descrEng ? [' · ', h('span', { lang: 'el' }, nice(info.descr))] : null));

  // ---------- actions
  const thresholdSel = h('select', { id: 'thr' }, Array.from({ length: 15 }, (_, i) => i + 1).map(n =>
    h('option', { value: n, selected: n === +state.settings.threshold }, t('minutes', { n }))));
  const stopActions = h('div', { class: 'actions' },
    toggleButton({ pressed: isFavStop(code), text: t('favStop'), onToggle: () => {
      const on = toggleFavStop(code, info.descr);
      announce(on ? t('favAdded') : t('favRemoved'));
      return on;
    } }),
    externalLink(`https://www.openstreetmap.org/?mlat=${info.lat}&mlon=${info.lng}#map=18/${info.lat}/${info.lng}`, t('openInMaps'), 'btn btn-quiet'));

  // ---------- notify toggles (one per line number, shared by both lists)
  const bells = new Set();
  function bell(lineId, to) {
    const btn = h('button', { type: 'button', class: 'btn btn-small toggle bell', dataset: { line: lineId } },
      h('span', { class: 'ico', 'aria-hidden': 'true' }), ' ', t('notify'), sr(' ' + t('notifyFor', { line: lineId, to })));
    btn.addEventListener('click', () => {
      const w = findArrivalWatch(code, lineId);
      if (w) {
        removeWatch(w.id);
        announce(t('notifyOff', { line: lineId }));
      } else {
        const rs = routes.filter(r => r.id === lineId);
        addArrivalWatch({ stop: code, stopName: name, lineId, lineCode: rs[0]?.line, routes: rs.map(r => r.route), to,
          threshold: +thresholdSel.value });
        announce(t('notifyOn', { line: lineId, n: thresholdSel.value, stop: name }));
      }
      syncBells();
    });
    bells.add(btn);
    syncBell(btn);
    return btn;
  }
  function syncBell(btn) {
    const on = !!findArrivalWatch(code, btn.dataset.line);
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.ico').textContent = on ? '🔔' : '🔕';
  }
  function syncBells() { for (const b of bells) if (b.isConnected) syncBell(b); else bells.delete(b); }
  ctx.onCleanup(on('watches', syncBells));

  // ---------- arrivals
  const bar = liveBar({ onRefresh: () => refresh(true), onPause: p => { if (!p) refresh(true); } });
  const list = h('ul', { class: 'arrivals', id: 'arrivals' });
  const empty = h('div', { class: 'empty', hidden: true }, h('p', {}, t('arrivalsNone')), h('p', { class: 'hint' }, t('arrivalsNoneHint')));
  const staleBox = h('div');
  const arrivals = section(t('arrivals'), { id: 'arr' }, bar.el,
    h('div', { class: 'inline threshold' }, h('label', { for: 'thr' }, t('threshold')), thresholdSel),
    staleBox, list, empty);
  root.append(arrivals, stopActions);

  // ---------- rider reports: this stop, and buses of the lines that call here
  let lastArrivals = [];
  const reports = reportList({ emptyText: t('reportsHereNone'), onUpdate: () => markReports(),
    load: () => fetchReports({ stop: code, lines: lineIds.join(',') }, { signal: ctx.signal }) });
  const form = reportForm({ emptyText: '', onSent: () => loadReports(),
    targets: () => {
      const out = [{ value: 'stop', label: t('tgThisStop', { name }), target: { type: 'stop', code } }];
      const seenVeh = new Set();
      for (const a of lastArrivals) {
        const rt = routeById.get(a.route);
        if (!rt || seenVeh.has(a.veh)) continue;
        seenVeh.add(a.veh);
        out.push({ value: 'veh:' + a.veh, label: t('tgVehicleTo', { veh: a.veh, line: rt.id, to: routeParts(rt.descr, rt.descrEng).to }),
          target: { type: 'vehicle', code: a.veh, line: rt.id, route: a.route } });
      }
      return out;
    } });
  root.append(section(t('reportsHere'), { id: 'reports-here' }, reports.el,
    h('details', { class: 'report-details' }, h('summary', {}, icon('📣'), ' ', t('reportProblem')), form.el)));
  const loadReports = () => reports.refresh();
  /** Tags arriving buses that riders reported, e.g. "Confirmed: bus screen off or wrong". */
  function markReports() {
    for (const row of rows.values()) {
      const r = reports.reports.find(x => x.target.type === 'vehicle' && x.target.code === row.veh && x.target.line === row.lineId);
      const text = r ? t(r.status === 'confirmed' ? 'arrConfirmed' : 'arrReported', { what: kindText(r.kind, true) }) : '';
      if (row.rep.dataset.text === text) continue;
      row.rep.dataset.text = text;
      row.rep.classList.toggle('is-confirmed', r?.status === 'confirmed');
      row.rep.replaceChildren(...(r ? [' · ', icon(r.status === 'confirmed' ? '⚠' : '⏳'), ' ', text] : []));
    }
  }

  // ---------- lines at this stop
  root.append(section(t('linesHere'), { id: 'lines-here' },
    lineIds.length ? h('ul', { class: 'lines-here' }, lineIds.map(id => {
      const rs = routes.filter(r => r.id === id);
      const p = routeParts(rs[0].descr, rs[0].descrEng);
      return h('li', {},
        h('a', { href: '#/route/' + rs[0].route, class: 'line-row' }, lineBadge(id),
          h('span', {}, h('span', { 'aria-hidden': 'true' }, '→ '), h('span', { class: 'sr-only' }, t('to') + ' '), p.to)),
        bell(id, p.to));
    })) : h('p', { class: 'muted' }, t('noRoutes'))));

  // ---------- small map
  if (state.settings.showMap) {
    const host = h('div', { class: 'stop-map' });
    root.append(section(t('map'), { id: 'stop-map' }, host));
    createMap(host, { label: t('stopTitle', { name }) }).then(m => {
      if (ctx.signal.aborted) return m.destroy();
      m.setStops([{ code, lat: info.lat, lng: info.lng }], { highlight: code });
      m.fitTo([[info.lat - 0.002, info.lng - 0.003], [info.lat + 0.002, info.lng + 0.003]]);
      ctx.onCleanup(() => m.destroy());
    }).catch(() => host.remove());
  }

  const rows = new Map();
  let lastFirst = null;
  async function refresh(manual) {
    if (bar.isPaused() && !manual) return;
    try {
      const r = await getArrivals(code, { signal: ctx.signal });
      if (ctx.signal.aborted) return;
      bar.setUpdated(r.fetchedAt, r.stale);
      staleBox.replaceChildren(r.stale ? staleNote(r.fetchedAt) : '');
      empty.hidden = r.data.length > 0;
      const focused = document.activeElement;
      const focusedRow = list.contains(focused) ? focused.closest('.arrival') : null;
      const focusedIndex = focusedRow ? Array.from(list.children).indexOf(focusedRow) : -1;
      const seen = new Set();
      r.data.forEach((a, i) => {
        const key = a.route + ':' + a.veh;
        seen.add(key);
        let row = rows.get(key);
        const rt = routeById.get(a.route);
        const lineId = rt?.id || '?';
        const to = rt ? routeParts(rt.descr, rt.descrEng).to : '';
        if (!row) {
          const eta = h('span', { class: 'arr-eta' });
          const rep = h('span', { class: 'arr-rep' });
          row = { eta, rep, veh: a.veh, lineId, li: h('li', { class: 'arrival' },
            h('span', { class: 'arr-line' }, lineBadge(lineId)),
            h('span', { class: 'arr-dest' }, h('span', { 'aria-hidden': 'true' }, '→ '), h('span', { class: 'sr-only' }, t('to') + ' '), to),
            eta,
            h('span', { class: 'arr-veh' }, h('span', { class: 'muted' }, t('vehicle', { n: a.veh })), rep),
            rt ? bell(lineId, to) : null) };
          rows.set(key, row);
        }
        const soon = a.min <= 2;
        row.li.classList.toggle('is-soon', soon);
        const txt = a.min <= 0 ? t('now') : etaText(a.min);
        if (row.eta.dataset.min !== String(a.min)) {
          row.eta.dataset.min = String(a.min);
          row.eta.replaceChildren(h('strong', {}, txt), ' ', h('span', { class: 'muted' }, '(' + clockIn(a.min) + ')'));
        }
        if (list.children[i] !== row.li) list.insertBefore(row.li, list.children[i] || null);
      });
      for (const [k, row] of rows) if (!seen.has(k)) { row.li.remove(); rows.delete(k); }
      lastArrivals = r.data;
      form.refresh();
      markReports();
      if (focusedRow && document.activeElement !== focused) {
        const nextRow = list.children[Math.min(focusedIndex, list.children.length - 1)];
        const target = focusedRow.isConnected ? focused : nextRow?.querySelector('button');
        focusEl(target || arrivals.querySelector('h2'));
      }
      const first = r.data[0] ? `${routeById.get(r.data[0].route)?.id || ''} ${etaText(r.data[0].min)}` : t('arrivalsNone');
      if (manual || (state.settings.srAnnounce && first !== lastFirst)) announce(`${t('arrivals')}: ${first}`);
      lastFirst = first;
    } catch (e) {
      if (e.kind === 'aborted') return;
      staleBox.replaceChildren(errorBox(e, () => refresh(true)));
    }
  }
  await Promise.all([refresh(false), loadReports()]);
  const timer = setInterval(() => refresh(false), Math.max(10, state.settings.refresh) * 1000);
  const reportTimer = setInterval(() => { if (!bar.isPaused()) loadReports(); }, 60e3);
  ctx.onCleanup(() => { clearInterval(timer); clearInterval(reportTimer); });
}
