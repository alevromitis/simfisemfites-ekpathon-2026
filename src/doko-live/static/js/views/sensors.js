// Virtual sensors (demo only): what Doko would show if buses, trains and stations had these sensors.
// They are hypothetical and simulated by the local server (sensors.py). Rider reports stay on the
// Metro lifts page, next to the sensor readings.
import { h, icon, sr, fmtClock } from '../util.js';
import { t, lang } from '../i18n.js';
import { on, state } from '../store.js';
import { section, errorBox, announce, liveBar, loadingBox, etaText, ageText } from '../ui.js';
import { demoData, getSensors, triggerSensor } from '../api.js';
import { findLineWatch, addLineWatch, findMetroWatch, addMetroWatch, removeWatch, sensorText } from '../alerts.js';
import { startRide, activeTrip, stopTrip } from '../trip.js';

const KIND_ICON = { pa: '📢', lift: '🛗', escalator: '↗', held: '⏸', released: '▶', screen: '🖥' };
const LEVEL = { bad: 'is-bad', warn: 'is-warn', good: 'is-good' };
const CONTROLS = ['escalator', 'lift', 'hold', 'announce', 'screen'];
const REFRESH_MS = 5000; // vehicles move every second; the pause button stops this (WCAG 2.2.2)

const name = s => (lang() === 'en' ? s.en : s.el);
const sideText = side => t(side === 'left' ? 'sideLeft' : 'sideRight');

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('sensorsTitle'));
  if (!demoData) {
    root.append(h('p', { class: 'notice notice-warn' }, icon('🧪'), ' ', t('sensorsDemoOnly')));
    return;
  }
  root.append(h('p', { class: 'lead' }, t('sensorsIntro')),
    h('p', { class: 'notice notice-warn' }, icon('🧪'), ' ', t('sensorsHypo')));
  const bar = liveBar({ onRefresh: () => load(true), onPause: paused => { if (!paused) load(true); } });
  const errBox = h('div');
  const loading = loadingBox();
  root.append(bar.el, errBox, loading);

  // ------------------------------------------------------------ toggles ("alert me"), kept in sync with the watches
  const toggles = new Set();
  function syncOne(b) {
    const pressed = !!b.isOn();
    b.setAttribute('aria-pressed', String(pressed));
    b.querySelector('.ico').textContent = pressed ? '🔔' : '🔕';
  }
  function sync() {
    for (const b of toggles) if (b.isConnected) syncOne(b); else toggles.delete(b);
  }
  ctx.onCleanup(on('watches', sync));
  function toggle({ key, text, srText, isOn, onClick }) {
    const b = h('button', { type: 'button', class: 'btn btn-small toggle', dataset: { key } },
      h('span', { class: 'ico', 'aria-hidden': 'true' }), ' ', text, srText ? sr(' ' + srText) : null);
    b.isOn = isOn;
    b.addEventListener('click', () => { onClick(); sync(); });
    toggles.add(b);
    syncOne(b);
    return b;
  }

  /** Redraws a live part only when what it shows changed, and keeps keyboard focus on the same control. */
  const shown = new Map();
  function update(box, json, build) {
    if (shown.get(box) === json) return;
    shown.set(box, json);
    const focused = box.contains(document.activeElement) ? document.activeElement : null;
    const key = focused?.closest('[data-key]')?.dataset.key;
    box.replaceChildren(...build().filter(Boolean)); // replaceChildren would print null as text
    if (focused) {
      const again = key && [...box.querySelectorAll('[data-key]')].find(x => x.dataset.key === key);
      const heading = box.closest('section')?.querySelector('h2');
      if (!again && heading) heading.setAttribute('tabindex', '-1');
      (again || heading)?.focus({ preventScroll: true });
    }
  }

  // ------------------------------------------------------------ 1. events (announcements as text, faults, held trains)
  const lineLabel = (line, mode) => t(mode === 'metro' ? 'lineMetro' : 'lineBus', { id: line });
  const lineToggle = (line, mode) => toggle({
    key: `line:${line}`, text: `${t('watchLine')}: ${lineLabel(line, mode)}`,
    isOn: () => findLineWatch(line),
    onClick: () => {
      const w = findLineWatch(line);
      if (w) removeWatch(w.id); else addLineWatch(line, mode);
      announce(t(w ? 'watchLineOff' : 'watchLineOn', { line: lineLabel(line, mode) }));
    },
  });
  const eventsOut = h('div');
  const eventsBox = section(t('sensorsEvents'), { id: 'sensor-events' },
    h('p', { class: 'hint' }, t('sensorsEventsHint')),
    h('div', { class: 'actions' }, lineToggle('3', 'metro'), lineToggle('901', 'bus')),
    eventsOut);

  // ------------------------------------------------------------ 2. ride with a vehicle's sensors
  const vehSel = h('select', { id: 'ride-vehicle' });
  const stopSel = h('select', { id: 'ride-stop', 'aria-describedby': 'ride-hint' });
  const rideErr = h('p', { class: 'field-error', id: 'ride-err', hidden: true });
  const rideNow = h('div', { class: 'ride-now' });
  const form = h('form', { class: 'stack', novalidate: true },
    h('p', { class: 'hint', id: 'ride-hint' }, t('rideHint')),
    h('div', { class: 'field' }, h('label', { for: 'ride-vehicle', class: 'label' }, t('rideVehicle')), vehSel),
    h('div', { class: 'field' }, h('label', { for: 'ride-stop', class: 'label' }, t('rideStop')), stopSel),
    rideErr,
    h('button', { type: 'submit', class: 'btn btn-primary' }, icon('▶'), ' ', t('rideGo')));
  const rideBox = section(t('rideTitle'), { id: 'ride' }, form, rideNow);

  const vehicles = () => (data ? [...data.buses, ...data.trains] : []);
  const optionLabel = v => (v.kind === 'bus'
    ? t('rideBusOption', { line: v.line, veh: v.id, to: name(v.to) })
    : t('rideTrainOption', { id: v.id, to: name(v.to) }));
  function fillVehicles() {
    const group = (label, list) => h('optgroup', { label }, list.map(v => h('option', { value: v.id }, optionLabel(v))));
    vehSel.replaceChildren(
      group(t('rideTrains', { line: name(data.metro.name) }), data.trains),
      group(t('rideBuses', { line: data.buses[0]?.line || '' }), data.buses));
    fillStops();
  }
  function fillStops() {
    const v = vehicles().find(x => x.id === vehSel.value);
    if (!v) return;
    const stops = data.routes[v.route].stops;
    const pos = v.phase === 'layover' ? 0 : v.at ?? v.from;
    const pick = Math.min(stops.length - 1, pos + 2);
    stopSel.replaceChildren(...stops.map((s, i) => (i === 0 ? null : h('option', { value: i, selected: i === pick }, `${i + 1}. ${name(s)}`))).filter(Boolean));
    clearError();
  }
  function clearError() {
    rideErr.hidden = true;
    stopSel.removeAttribute('aria-invalid');
    stopSel.setAttribute('aria-describedby', 'ride-hint');
  }
  vehSel.addEventListener('change', fillStops);
  stopSel.addEventListener('change', clearError);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const v = vehicles().find(x => x.id === vehSel.value);
    if (!v) return;
    const route = data.routes[v.route];
    const idx = +stopSel.value;
    const pos = v.phase === 'layover' ? 0 : v.at ?? v.from;
    if (pos >= idx) {
      rideErr.textContent = t('ridePassed', { stop: name(route.stops[idx]) });
      rideErr.hidden = false;
      stopSel.setAttribute('aria-invalid', 'true');
      stopSel.setAttribute('aria-describedby', 'ride-hint ride-err');
      stopSel.focus();
      announce(rideErr.textContent);
      return;
    }
    clearError();
    await startRide({ vehicle: v.id, kind: v.kind, lineId: v.line, routeCode: v.route, targetIdx: idx, label: optionLabel(v),
      stops: route.stops.map(s => ({ code: s.code, name: name(s) })) });
  });
  function showRide() {
    const tr = activeTrip();
    if (tr?.type !== 'ride') { rideNow.replaceChildren(); return; }
    if (rideNow.dataset.vehicle === tr.vehicle && rideNow.firstChild) return;
    rideNow.dataset.vehicle = tr.vehicle;
    rideNow.replaceChildren(h('p', { class: 'ride-status' }, icon('🎯'), ' ', t('rideNow', { what: tr.label }), ' ',
      t('tripTitle', { stop: tr.target.name })),
    h('button', { type: 'button', class: 'btn btn-quiet', on: { click: () => stopTrip() } }, icon('✕'), ' ', t('tripStop')));
  }
  ctx.onCleanup(on('trip', () => { if (activeTrip()?.type !== 'ride') rideNow.dataset.vehicle = ''; showRide(); }));

  // ------------------------------------------------------------ 3. metro: train positions from the tunnel
  const metroOut = h('div');
  const metroBox = section(t('sensorsMetro'), { id: 'sensor-metro' }, h('p', { class: 'hint' }, t('metroHint')), metroOut);
  function metroToggle(st, dir, to) {
    return toggle({
      key: `metro:${st.key}:${dir}`, text: t('notify'), srText: t('metroWatchFor', { to, station: name(st) }),
      isOn: () => findMetroWatch(st.key, dir),
      onClick: () => {
        const w = findMetroWatch(st.key, dir);
        if (w) { removeWatch(w.id); announce(t('metroWatchOff', { to })); return; }
        addMetroWatch({ station: st.key, stationName: name(st), dir, to, threshold: state.settings.threshold });
        announce(t('metroWatchOn', { to, station: name(st), n: state.settings.threshold }));
      },
    });
  }
  function trainText(v) {
    const stops = data.routes[v.route].stops;
    if (v.phase === 'layover') return t('trainStart', { st: name(stops[0]) });
    if (v.phase === 'dwell') return t('trainAt', { st: name(stops[v.at]), side: sideText(v.doorSide) });
    const between = t('trainBetween', { a: name(stops[v.from]), b: name(stops[v.next]) });
    return v.held ? `${between} · ${t('trainHeld', { age: ageText(v.heldFor * 1000) })}` : between;
  }
  function buildMetro() {
    const dirs = data.metro.directions;
    return [
      h('ul', { class: 'station-list' }, data.metro.stations.map(st => h('li', { dataset: { st: st.key } },
        h('p', { class: 'station-name' }, h('strong', {}, name(st))),
        ['up', 'down'].map(dir => {
          const to = name(dirs[dir]), next = st.next[dir];
          const terminus = name(dirs[dir]) === name(st);
          return h('div', { class: 'metro-dir' },
            h('span', {}, icon(dir === 'up' ? '→' : '←'), ' ', t('metroTo', { to }), ': '),
            h('span', { class: 'metro-times' }, terminus ? t('metroTerminus') : next.length ? next.map(x => etaText(x.min)).join(' · ') : t('metroNone')),
            next.some(x => x.held) ? h('span', { class: 'tag' }, icon('⚠'), ' ', t('metroDelayed')) : null,
            terminus ? null : metroToggle(st, dir, to));
        })))),
      h('h3', {}, t('sensorsTrains')),
      h('ul', { class: 'vehicle-list' }, data.trains.map(v => h('li', { class: v.held ? 'is-held' : null },
        icon(v.held ? '⏸' : '🚇'), ' ', h('strong', {}, t('trainName', { id: v.id, to: name(v.to) })), ': ', trainText(v)))),
    ];
  }

  // ------------------------------------------------------------ 4. buses: screen, doors, STOP
  const busOut = h('div');
  const busBox = section(t('sensorsBuses'), { id: 'sensor-buses' }, h('p', { class: 'hint' }, t('busesHint')), busOut,
    h('p', {}, h('a', { href: '#/route/9011' }, t('demoRoute'))));
  function busText(v) {
    const stops = data.routes[v.route].stops;
    const where = v.phase === 'layover' ? t('busStart', { st: name(stops[0]) })
      : v.phase === 'dwell' ? t('busAtStopNow', { st: name(stops[v.at]) }) : t('busHeading', { st: name(stops[v.next]) });
    return [where, t(v.doors === 'open' ? 'doorsOpen' : 'doorsClosed'),
      v.phase === 'move' ? t(v.stopRequested ? 'stopReqYes' : 'stopReqNo') : '',
      t(v.screen === 'ok' ? 'screenOk' : 'screenOff')].filter(Boolean).join(' · ');
  }
  const buildBuses = () => [h('ul', { class: 'vehicle-list' }, data.buses.map(v => h('li', { class: v.screen === 'off' ? 'is-warn' : null },
    icon(v.screen === 'off' ? '⚠' : '🚌'), ' ', h('strong', {}, t('busName', { veh: v.id, to: name(v.to) })), ': ', busText(v))))];

  // ------------------------------------------------------------ 5. lifts and escalators (details on the Metro lifts page)
  const equipOut = h('div');
  const equipBox = section(t('sensorsEquip'), { id: 'sensor-equip' }, equipOut, h('p', {}, h('a', { href: '#/lifts' }, t('equipLink'))));
  function buildEquip() {
    const lifts = data.equipment.filter(e => e.kind === 'lift'), esc = data.equipment.filter(e => e.kind === 'escalator');
    const down = data.equipment.filter(e => !e.ok);
    return [
      h('p', { class: 'summary' }, icon(down.length ? '⚠' : '✓'), ' ', t('equipSummary', {
        lifts: lifts.filter(e => !e.ok).length, liftsTotal: lifts.length, esc: esc.filter(e => !e.ok).length, escTotal: esc.length })),
      down.length ? h('ul', { class: 'lift-list' }, down.map(e => h('li', { class: 'lift-down' }, icon('✕'), ' ',
        `${lang() === 'en' ? e.stationEn : e.stationEl}: ${name(e.name)} (${t('liftSince', { time: fmtClock(e.since) })})`))) : null,
    ];
  }

  // ------------------------------------------------------------ 6. how it would work, 7. presenter controls
  const realBox = section(t('sensorsReal'), { id: 'sensor-real' },
    h('ul', { class: 'plain-list' }, ['realLift', 'realPa', 'realTrain', 'realBus', 'realReports'].map(k => h('li', {}, t(k)))));
  const ctrlMsg = h('p', { class: 'hint', role: 'status' });
  const ctrlBox = section(t('ctrlTitle'), { id: 'sensor-ctrl', cls: 'demo-box' }, h('p', { class: 'hint' }, t('ctrlHint')),
    h('ul', { class: 'ctrl-list' }, CONTROLS.map(action => h('li', {}, h('button', {
      type: 'button', class: 'btn',
      on: { click: async () => {
        try { await triggerSensor(action); ctrlMsg.textContent = t('ctrlDone'); }
        catch { ctrlMsg.textContent = t('crowdFail'); }
        setTimeout(() => load(true, true), 400);
      } },
    }, icon('⚡'), ' ', t('ctrl_' + action))))), ctrlMsg);

  // ------------------------------------------------------------ loading
  let data = null;
  function buildEvents() {
    const list = data.events.filter(e => !e.routine).slice(-8).reverse();
    if (!list.length) return [h('p', { class: 'muted' }, t('sensorsNoEvents'))];
    return [h('ol', { class: 'sensor-events' }, list.map(e => h('li', { class: 'ev ' + (LEVEL[e.level] || '') },
      h('p', { class: 'ev-meta' }, icon(KIND_ICON[e.kind] || '•'), ' ', h('strong', {}, t('sensorKind_' + e.kind)), ' · ',
        h('time', { datetime: new Date(e.at).toISOString() }, fmtClock(e.at))),
      h('p', { class: 'ev-text' }, sensorText(e)))))];
  }
  async function load(manual = false, quiet = false) {
    if (ctx.signal.aborted || (!manual && bar.isPaused())) return;
    let r;
    try { r = await getSensors(null, { signal: ctx.signal }); }
    catch (e) { if (e.kind !== 'aborted') errBox.replaceChildren(errorBox(e, () => load(true))); return; }
    if (ctx.signal.aborted) return;
    errBox.replaceChildren();
    const first = !data;
    data = r.data;
    bar.setUpdated(data.now, false);
    if (first) {
      loading.remove();
      root.append(h('div', { class: 'sensor-grid' }, eventsBox, rideBox), metroBox, h('div', { class: 'sensor-grid' }, busBox, equipBox),
        realBox, ctrlBox);
      fillVehicles();
      showRide();
    }
    const L = lang();
    update(eventsOut, JSON.stringify([L, data.events.filter(e => !e.routine).slice(-8).map(e => e.id)]), buildEvents);
    update(metroOut, JSON.stringify([L, data.metro.stations, data.trains.map(v => [v.phase, v.at, v.from, v.held, Math.floor(v.heldFor / 10)])]), buildMetro);
    update(busOut, JSON.stringify([L, data.buses.map(v => [v.phase, v.at, v.next, v.doors, v.stopRequested, v.screen])]), buildBuses);
    update(equipOut, JSON.stringify([L, data.equipment.map(e => [e.id, e.ok])]), buildEquip);
    sync();
    if (manual && !quiet) announce(t('updatedAt', { time: fmtClock(data.now, true) }));
  }
  await load();
  if (ctx.signal.aborted) return;
  const timer = setInterval(() => load(), REFRESH_MS);
  ctx.onCleanup(() => clearInterval(timer));
}
