#!/usr/bin/env node
'use strict';
/* Doko server: ingests data from ANY transport provider, keeps state + reliability metrics,
   and exposes a stable REST + SSE API to the rider app. Zero dependencies (Node 18+). */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 8080, KEY = process.env.INGEST_KEY || 'dev-key';
const FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const S = { net: null, sens: null, st: {}, eqInfo: {}, vline: {}, seq: 0 };
function resetProvider(session, start) {
  Object.assign(S, { session, clock: start, eq: {}, doors: {}, sst: {}, vst: {}, vehicles: {}, arrivals: {}, msgs: {},
    snapTs: 0, events: [], metrics: { equipment: {}, door: {}, station: {}, vehicle: {} } });
}
resetProvider(null, 0);
const webPush = require('./push.js');   /* Web Push: alerts for riders whose Doko is closed or offline (see API.md) */
const riderReports = require('./reports.js');   /* rider reports: a broken lift or a closed station, one tap (see API.md) */

/* ---------- persistence ---------- */
try { Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8'))); index(); } catch (_) {}
function index() {
  S.st = {}; S.eqInfo = {}; S.vline = {};
  ['equipment', 'door', 'station', 'vehicle'].forEach(g => S.metrics[g] = S.metrics[g] || {});
  if (S.net) S.net.lines.forEach(l => l.vehicles.forEach(v => S.vline[v.id] = l.id));
  if (S.net) S.net.stations.forEach(s => S.st[s.id] = s);
  if (S.sens) S.sens.equipment_sensors.forEach(q => S.eqInfo[q.id] = q);
}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify({ net: S.net, sens: S.sens, session: S.session, eq: S.eq, doors: S.doors, sst: S.sst, vst: S.vst, msgs: S.msgs, events: S.events.slice(-300), seq: S.seq, clock: S.clock, metrics: S.metrics })); } catch (_) {} };
setInterval(save, 5000); process.on('SIGINT', () => { save(); process.exit(); });

/* ---------- helpers ---------- */
const fail = (code, msg) => { throw Object.assign(new Error(msg), { code }); };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-ingest-key,last-event-id', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const send = (res, code, obj) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json' }, CORS)); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > 2e6) no(Object.assign(new Error('too large'), { code: 413 })); }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (_) { no(Object.assign(new Error('bad json'), { code: 400 })); } }); });
const need = () => { if (!S.net) fail(409, 'No provider has registered a network yet'); };
const csv = v => v ? new Set(v.split(',')) : null;
const filt = q => ({ station: csv(q.get('station')), vehicle: csv(q.get('vehicle')), line: csv(q.get('line')), type: csv(q.get('type')) });
const match = (f, e) => (!f.station || f.station.has(e.station)) && (!f.vehicle || f.vehicle.has(e.vehicle)) && (!f.line || f.line.has(e.line)) && (!f.type || f.type.has(e.type));
const MSG_TTL_S = 300;   /* a station message with no ttl_s stays on the board this long (provider seconds) */
const msgKey = e => [e.station, e.vehicle || '', e.topic, e.equipment || e.door || ''].join('|');
const APPROACH_S = 20;   /* lead time of the push event vehicle.approaching (set by the provider/sim) */
/* the terminal a vehicle heads for after it stops at `st` (2-terminal lines only) */
const destOf = (lineId, st) => { const l = S.net.lines.find(x => x.id === lineId); return l && l.stations.length === 2 && l.stations.includes(st) ? l.stations.find(x => x !== st) : null; };

/* ---------- metrics ---------- */
const M = (g, k) => S.metrics[g][k] || (S.metrics[g][k] = { faults: 0, repairs: 0, downMs: 0, downSince: null, since: S.clock });
function setBad(g, k, bad, ts, reason) {
  const m = M(g, k);
  if (bad) { if (m.downSince == null) { m.faults++; m.downSince = ts; if (reason) { m.reasons = m.reasons || {}; m.reasons[reason] = (m.reasons[reason] || 0) + 1; } } }
  else if (m.downSince != null) { m.repairs++; m.downMs += Math.max(0, ts - m.downSince); m.downSince = null; }
}
function report(k, m) {
  const open = m.downSince != null ? Math.max(0, S.clock - m.downSince) : 0, down = m.downMs + open, obs = Math.max(1, S.clock - m.since);
  return { id: k, faults: m.faults, repairs: m.repairs, down_ms: down, observed_ms: obs, uptime_pct: +(100 * (1 - down / obs)).toFixed(2),
    mttr_ms: m.repairs ? Math.round(m.downMs / m.repairs) : null, mtbf_ms: m.faults ? Math.round((obs - down) / m.faults) : null, down_now: m.downSince != null, reasons: m.reasons || {} };
}

/* ---------- ingest ---------- */
const clients = new Set();
const TRANS = { 'station.equipment_fault': ['equipment', 1], 'station.equipment_restored': ['equipment', 0], 'vehicle.door_fault': ['door', 1], 'vehicle.door_restored': ['door', 0],
  'station.closed': ['station', 1], 'station.reopened': ['station', 0], 'vehicle.breakdown': ['vehicle', 1], 'vehicle.recovered': ['vehicle', 0] };
function ingestEvent(raw) {
  need();
  const T = S.sens.event_types[raw.type]; if (!T) fail(400, 'unknown event type ' + raw.type);
  const ts = +raw.ts || Date.now(); S.clock = Math.max(S.clock, ts);
  const e = { id: ++S.seq, ts, type: raw.type, severity: T.severity, push: T.push, vibrate: T.vibrate };
  for (const k of ['vehicle', 'line', 'station', 'equipment', 'door', 'eta_s', 'reason', 'destination', 'text', 'text_el', 'topic', 'ttl_s', 'platform']) if (raw[k] !== undefined) e[k] = raw[k];
  if (e.equipment) { const q = S.eqInfo[e.equipment]; if (!q) fail(400, 'unknown equipment ' + e.equipment); e.station = q.station; e.label = q.label; }
  e.msg = T.text.replace(/\{(\w+)\}/g, (_, k) => k === 'station_name' ? ((S.st[e.station] || {}).name || '') : (e[k] !== undefined ? e[k] : ''));
  if (e.vehicle) { if (!S.vline[e.vehicle]) fail(400, 'unknown vehicle ' + e.vehicle); e.line = e.line || S.vline[e.vehicle]; }
  if (e.station && !S.st[e.station]) fail(400, 'unknown station ' + e.station);
  if (e.type === 'vehicle.approaching' || e.type === 'vehicle.arrived' || e.destination) {
    const d = e.destination || destOf(e.line, e.station); if (d) { e.destination = d; e.destination_name = (S.st[d] || {}).name || d; }
  }
  /* after valid_until the warning is out of date: apps must not notify or vibrate for it (matters on catch-up replays) */
  if (e.type === 'vehicle.approaching' && e.eta_s !== undefined) e.valid_until = ts + Math.round(e.eta_s * 1000);
  if (e.type === 'station.message' || e.type === 'station.message_cleared') {
    if (!e.station) fail(400, e.type + ' needs station'); if (!e.topic) fail(400, e.type + ' needs topic');
    const key = msgKey(e);
    if (e.type === 'station.message_cleared') delete S.msgs[key];
    else {
      if (!e.text) fail(400, 'station.message needs text'); if (String(e.text).length > 500) fail(400, 'text too long (max 500 characters)');
      if (['info', 'ok', 'warn'].includes(raw.severity)) e.severity = raw.severity;   /* a message may be more or less urgent than the type default */
      const ttl = Math.min(Math.max(+raw.ttl_s || MSG_TTL_S, 1), 3600); e.ttl_s = ttl; e.valid_until = ts + ttl * 1000;
      Object.keys(S.msgs).forEach(k => { if (S.msgs[k].valid_until <= S.clock) delete S.msgs[k]; });
      const old = S.msgs[key];
      if (!old || old.ts <= ts) { const { type, push, vibrate, msg, ...m } = e; S.msgs[key] = Object.assign(m, { key, station_name: S.st[e.station].name }); }   /* newer message replaces the older one */
    }
  }
  const tr = TRANS[e.type];
  if (tr) {
    const k = tr[0] === 'equipment' ? e.equipment : tr[0] === 'door' ? (e.vehicle + '#' + e.door) : tr[0] === 'station' ? e.station : e.vehicle;
    if (!k || /undefined/.test(k)) fail(400, e.type + ' is missing its target id');
    const store = { equipment: S.eq, door: S.doors, station: S.sst, vehicle: S.vst }[tr[0]];
    setBad(tr[0], k, !!tr[1], ts, e.reason); store[k] = { ok: !tr[1], since: ts, reason: tr[1] ? (e.reason || null) : null };
  }
  S.events.push(e); if (S.events.length > 1000) S.events.shift();
  clients.forEach(c => { if (match(c, e)) c.res.write(`id: ${e.id}\nevent: doko\ndata: ${JSON.stringify(e)}\n\n`); });
  webPush.dispatch(e, S.clock, S);
  return e;
}

/* ---------- views ---------- */
/* active = not expired by provider time; warnings first, then newest first */
const activeMsgs = (f, topics) => Object.values(S.msgs).filter(m => m.valid_until > S.clock && match(Object.assign({}, f, { type: null }), m) && (!topics || topics.has(m.topic)))
  .sort((a, b) => (a.severity === 'warn' ? 0 : 1) - (b.severity === 'warn' ? 0 : 1) || b.ts - a.ts || b.id - a.id);
const equipmentAt = id => Object.values(S.eqInfo).filter(q => q.station === id).map(q => ({ id: q.id, type: q.type, label: q.label, ok: (S.eq[q.id] || { ok: true }).ok, since: (S.eq[q.id] || {}).since || null }));
const isOpen = id => (S.sst[id] || { ok: true }).ok;
const stationView = id => {
  const eq = equipmentAt(id), ss = S.sst[id] || { ok: true };
  const stepFree = eq.every(q => q.ok || (q.type !== 'elevator' && q.type !== 'ramp_lift'));
  return Object.assign({}, S.st[id], { open: ss.ok, closed_since: ss.ok ? null : ss.since,
    closed_reason: ss.ok ? null : ss.reason || null, equipment: eq, step_free_ok: stepFree, accessible: ss.ok && stepFree,
    messages: activeMsgs({ station: new Set([id]) }), arrivals: ss.ok ? (S.arrivals[id] || []) : [], arrivals_as_of: S.snapTs || null });
};
const jammed = v => Object.keys(S.doors).filter(k => !S.doors[k].ok && (!v || k.split('#')[0] === v)).map(k => +k.split('#')[1]);
const okAll = ids => ids.every(i => (S.eq[i] || { ok: true }).ok);

/* ---------- routes ---------- */
const R = []; const route = (m, p, fn) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), fn]);
const API = '/api/v1';

route('POST', '/ingest/register', ({ body }) => {
  if (!body.network || !body.sensors) fail(400, 'body needs {network, sensors}');
  const session = body.session ?? null;
  if (session !== null && (typeof session !== 'string' || !session || session.length > 128)) fail(400, 'invalid provider session');
  const ts = +body.ts || Date.now();
  // Explicit sessions make retries idempotent. Older producers can still signal a restart by rewinding time.
  if (!S.net || session !== S.session || session === null && ts < S.clock) {
    resetProvider(session, ts);
    webPush.resetClock();
  }
  S.net = body.network; S.sens = body.sensors; index();
  S.sens.equipment_sensors.forEach(q => { M('equipment', q.id); S.eq[q.id] = S.eq[q.id] || { ok: true, since: ts }; });
  save(); return { ok: true, stations: S.net.stations.length, equipment: S.sens.equipment_sensors.length };
});
function checkSession(body) {
  need();
  if (body.session != null && body.session !== S.session) fail(409, 'provider session has changed');
}
route('POST', '/ingest/events', ({ body }) => {
  checkSession(body);
  const list = Array.isArray(body.events) ? body.events : [body];
  return { ok: true, accepted: list.map(ingestEvent).length };
});
route('POST', '/ingest/snapshot', ({ body }) => {
  checkSession(body);
  const ts = +body.ts || Date.now();
  if (ts < S.snapTs) return { ok: true };
  S.clock = Math.max(S.clock, ts); S.snapTs = ts;
  S.vehicles = {}; (body.vehicles || []).forEach(v => S.vehicles[v.id] = v); S.arrivals = body.arrivals || {}; return { ok: true };
});

route('GET', API, () => ({ name: 'Doko API', version: 1, endpoints: [
  'GET /api/v1/health', 'GET /api/v1/network', 'GET /api/v1/stations', 'GET /api/v1/stations/:id', 'GET /api/v1/vehicles', 'GET /api/v1/approaching?station=&line=&vehicle=&within_s=', 'GET /api/v1/messages?station=&line=&vehicle=&topic=', 'GET /api/v1/stations/:id/messages', 'GET /api/v1/transfers',
  'GET /api/v1/status', 'GET /api/v1/events?since=&limit=&station=&vehicle=&line=&type=', 'GET /api/v1/stream?station=A,B&vehicle=X&line=M1&type=vehicle.approaching  (SSE)', 'GET /api/v1/metrics', 'GET /api/v1/metrics/:kind  (stations|vehicles|lines|equipment|doors)', 'GET /metrics  (Prometheus text format)',
  'GET /api/v1/push', 'POST /api/v1/push/subscribe', 'POST /api/v1/push/unsubscribe',
  'GET /api/v1/reports?station=', 'POST /api/v1/reports', 'POST /api/v1/reports/vote'] }));
route('GET', API + '/health', () => ({ ok: true, provider_registered: !!S.net, provider_session: S.session,
  data_as_of: S.clock || null, last_snapshot: S.snapTs || null, events: S.seq }));
route('GET', API + '/network', () => { need(); return { network: S.net, equipment_sensors: S.sens.equipment_sensors, event_types: S.sens.event_types }; });
route('GET', API + '/stations', () => { need(); return S.net.stations.map(s => { const v = stationView(s.id); return { id: s.id, name: s.name, name_el: s.name_el, mode: s.mode, lines: s.lines, open: v.open, closed_reason: v.closed_reason, accessible: v.accessible, step_free_ok: v.step_free_ok, equipment_out: v.equipment.filter(q => !q.ok).length }; }); });
route('GET', API + '/stations/:id', ({ params }) => { need(); if (!S.st[params.id]) fail(404, 'unknown station'); const v = stationView(params.id), m = {}; v.equipment.forEach(q => { if (S.metrics.equipment[q.id]) m[q.id] = report(q.id, S.metrics.equipment[q.id]); }); v.metrics = m; return v; });
route('GET', API + '/vehicles', () => { need(); return Object.values(S.vehicles).map(v => Object.assign({}, v, { doors_jammed: jammed(v.id), broken: !!(S.vst[v.id] && !S.vst[v.id].ok), breakdown_since: S.vst[v.id] && !S.vst[v.id].ok ? S.vst[v.id].since : null, breakdown_reason: S.vst[v.id] && !S.vst[v.id].ok ? S.vst[v.id].reason : null })); });
/* What is about to arrive, as state (not an event). For apps that were asleep, reconnecting or polling.
   Computed from the latest snapshot; skips broken vehicles and closed stations. */
route('GET', API + '/approaching', ({ q }) => {
  need(); const f = filt(q), within = Math.min(Math.max(+q.get('within_s') || APPROACH_S, 1), 600), T = S.sens.event_types['vehicle.approaching'] || {};
  const age = S.snapTs ? Math.max(0, (S.clock - S.snapTs) / 1000) : 0, out = [];
  Object.values(S.vehicles).forEach(v => {
    if (v.state !== 'moving' || !v.to || v.seconds_left == null || !isOpen(v.to)) return;
    if (S.vst[v.id] && !S.vst[v.id].ok) return;
    const eta = Math.max(0, Math.round(v.seconds_left - age)), e = { vehicle: v.id, line: v.line, station: v.to };
    if (eta > within || !match(f, e)) return;
    const d = v.destination && S.st[v.destination] ? v.destination : destOf(v.line, v.to);
    const name = (S.st[v.to] || {}).name || v.to;
    out.push(Object.assign(e, { station_name: name, destination: d, destination_name: d ? S.st[d].name : null, from: v.from || null, eta_s: eta, valid_until: S.clock + eta * 1000,
      severity: T.severity || 'info', push: T.push !== false, vibrate: T.vibrate || [100, 80, 100], msg: (T.text || '{vehicle} reaches {station_name} in {eta_s} s').replace(/\{(\w+)\}/g, (_, k) => k === 'station_name' ? name : k === 'eta_s' ? eta : e[k] !== undefined ? e[k] : '') }));
  });
  return { as_of: S.clock, within_s: within, approaching: out.sort((a, b) => a.eta_s - b.eta_s) };
});
/* Station display / announcement messages about vehicles (text for people who cannot hear the announcements). */
route('GET', API + '/messages', ({ q }) => { need(); const m = activeMsgs(filt(q), csv(q.get('topic'))); return { as_of: S.clock, messages: m }; });
route('GET', API + '/stations/:id/messages', ({ params, q }) => { need(); if (!S.st[params.id]) fail(404, 'unknown station'); const f = filt(q); f.station = new Set([params.id]);
  return { station: params.id, as_of: S.clock, messages: activeMsgs(f, csv(q.get('topic'))) }; });
route('GET', API + '/transfers', () => { need(); return S.net.transfers.map(t => Object.assign({}, t, { usable_now: isOpen(t.from) && isOpen(t.to), step_free_now: t.step_free && isOpen(t.from) && isOpen(t.to) && okAll(t.requires_equipment || []) })); });
route('GET', API + '/status', () => { need(); return { as_of: S.clock,
  stations_closed: Object.keys(S.sst).filter(k => !S.sst[k].ok).map(k => ({ id: k, name: S.st[k].name, since: S.sst[k].since, reason: S.sst[k].reason })),
  vehicles_broken: Object.keys(S.vst).filter(k => !S.vst[k].ok).map(k => ({ vehicle: k, line: S.vline[k], since: S.vst[k].since, reason: S.vst[k].reason })),
  equipment_out: Object.keys(S.eq).filter(k => !S.eq[k].ok).map(k => ({ id: k, station: S.eqInfo[k].station, type: S.eqInfo[k].type, label: S.eqInfo[k].label, since: S.eq[k].since })),
  doors_jammed: Object.keys(S.doors).filter(k => !S.doors[k].ok).map(k => ({ vehicle: k.split('#')[0], door: +k.split('#')[1], since: S.doors[k].since })) }; });
route('GET', API + '/events', ({ q }) => { const f = filt(q), since = +q.get('since') || 0, lim = Math.min(+q.get('limit') || 50, 500);
  return S.events.filter(e => e.id > since && match(f, e)).slice(-lim); });
function buildMetrics() {
  const info = k => S.eqInfo[k] || {};
  const equipment = Object.entries(S.metrics.equipment).map(([k, m]) => Object.assign(report(k, m), { station: info(k).station, type: info(k).type, label: info(k).label })).sort((a, b) => b.faults - a.faults);
  const doors = Object.entries(S.metrics.door).map(([k, m]) => Object.assign(report(k, m), { vehicle: k.split('#')[0], door: +k.split('#')[1] })).sort((a, b) => b.faults - a.faults);
  const sum = (a, f) => a.reduce((x, r) => x + r[f], 0);
  const stations = Object.values(S.st).map(s => {
    const c = S.metrics.station[s.id] ? report(s.id, S.metrics.station[s.id]) : null, q = equipment.filter(r => r.station === s.id);
    const ef = sum(q, 'faults'), cl = c ? c.faults : 0;
    return { station: s.id, name: s.name, mode: s.mode, closures: cl, closed_ms: c ? c.down_ms : 0, open_pct: c ? c.uptime_pct : 100, closed_now: c ? c.down_now : false,
      mttr_ms: c ? c.mttr_ms : null, mtbf_ms: c ? c.mtbf_ms : null, closure_reasons: c ? c.reasons : {}, equipment_faults: ef, equipment_down_ms: sum(q, 'down_ms'), incidents: cl + ef };
  }).sort((a, b) => b.incidents - a.incidents || b.closed_ms - a.closed_ms);
  const vehicles = Object.keys(S.vline).map(id => {
    const b = S.metrics.vehicle[id] ? report(id, S.metrics.vehicle[id]) : null, df = sum(doors.filter(r => r.vehicle === id), 'faults'), bd = b ? b.faults : 0;
    return { vehicle: id, line: S.vline[id], breakdowns: bd, broken_ms: b ? b.down_ms : 0, running_pct: b ? b.uptime_pct : 100, broken_now: b ? b.down_now : false,
      mttr_ms: b ? b.mttr_ms : null, mtbf_ms: b ? b.mtbf_ms : null, breakdown_reasons: b ? b.reasons : {}, door_faults: df, incidents: bd + df };
  }).sort((a, b) => b.incidents - a.incidents || b.broken_ms - a.broken_ms);
  const L = {}; vehicles.forEach(v => { const l = L[v.line] || (L[v.line] = { line: v.line, vehicles: 0, breakdowns: 0, door_faults: 0, broken_ms: 0, incidents: 0 }); l.vehicles++; l.breakdowns += v.breakdowns; l.door_faults += v.door_faults; l.broken_ms += v.broken_ms; l.incidents += v.incidents; });
  const lines = Object.values(L).sort((a, b) => b.incidents - a.incidents);
  return { as_of: S.clock, stations, vehicles, lines, equipment, doors };
}
route('GET', API + '/metrics', () => { need(); return buildMetrics(); });
route('GET', API + '/metrics/:kind', ({ params }) => { need(); const m = buildMetrics(); if (params.kind === 'as_of' || !(params.kind in m)) fail(404, 'kind must be stations, vehicles, lines, equipment or doors'); return { as_of: m.as_of, [params.kind]: m[params.kind] }; });
/* Prometheus text format for standard collectors: GET /metrics (provider time, seconds) */
route('GET', '/metrics', ({ res }) => {
  need(); const m = buildMetrics(), out = [], esc = v => String(v).replace(/"/g, ''), lab = o => '{' + Object.entries(o).map(([k, v]) => `${k}="${esc(v)}"`).join(',') + '}';
  const g = (name, type, rows) => { out.push(`# TYPE ${name} ${type}`); rows.forEach(([l, v]) => out.push(`${name}${lab(l)} ${v}`)); };
  g('doko_station_closures_total', 'counter', m.stations.map(s => [{ station: s.station }, s.closures]));
  g('doko_station_closed', 'gauge', m.stations.map(s => [{ station: s.station }, s.closed_now ? 1 : 0]));
  g('doko_station_closed_seconds_total', 'counter', m.stations.map(s => [{ station: s.station }, (s.closed_ms / 1000).toFixed(1)]));
  g('doko_vehicle_breakdowns_total', 'counter', m.vehicles.map(v => [{ vehicle: v.vehicle, line: v.line }, v.breakdowns]));
  g('doko_vehicle_broken', 'gauge', m.vehicles.map(v => [{ vehicle: v.vehicle, line: v.line }, v.broken_now ? 1 : 0]));
  g('doko_vehicle_door_faults_total', 'counter', m.vehicles.map(v => [{ vehicle: v.vehicle, line: v.line }, v.door_faults]));
  g('doko_equipment_faults_total', 'counter', m.equipment.map(e => [{ equipment: e.id, station: e.station, type: e.type }, e.faults]));
  g('doko_equipment_out', 'gauge', m.equipment.map(e => [{ equipment: e.id, station: e.station, type: e.type }, e.down_now ? 1 : 0]));
  g('doko_equipment_down_seconds_total', 'counter', m.equipment.map(e => [{ equipment: e.id, station: e.station, type: e.type }, (e.down_ms / 1000).toFixed(1)]));
  res.writeHead(200, Object.assign({ 'content-type': 'text/plain; version=0.0.4' }, CORS)); res.end(out.join('\n') + '\n'); return undefined;
});
route('GET', API + '/stream', ({ req, res, q }) => {
  const c = Object.assign({ res }, filt(q)), cursor = req.headers['last-event-id'] || q.get('since');
  const since = cursor ? Number(cursor) : NaN;
  res.writeHead(200, Object.assign({ 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' }, CORS));
  res.write(': connected\n\n');
  if (Number.isInteger(since) && since >= 0) S.events.filter(e => e.id > since && match(c, e)).forEach(e => res.write(`id: ${e.id}\nevent: doko\ndata: ${JSON.stringify(e)}\n\n`));
  clients.add(c); req.on('close', () => clients.delete(c));
  return undefined;
});
setInterval(() => clients.forEach(c => c.res.write(': hb\n\n')), 20000);
webPush.attach({ route, API, need, fail, S });
riderReports.attach({ route, API, need, fail, S });


http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  const u = new URL(req.url, 'http://x');
  try {
    for (const [m, re, fn] of R) {
      if (m !== req.method) continue; const x = re.exec(u.pathname); if (!x) continue;
      if (u.pathname.startsWith('/ingest') && req.headers['x-ingest-key'] !== KEY) fail(401, 'bad or missing x-ingest-key');
      const out = await fn({ params: x.groups || {}, q: u.searchParams, req, res, body: m === 'POST' ? await readBody(req) : null });
      if (out !== undefined) send(res, 200, out); return;
    }
    fail(404, 'not found');
  } catch (e) { send(res, typeof e.code === 'number' ? e.code : 500, { error: e.message }); }
}).listen(PORT, () => console.log(`Doko server on http://localhost:${PORT}${API}  (ingest key: ${KEY})`));
