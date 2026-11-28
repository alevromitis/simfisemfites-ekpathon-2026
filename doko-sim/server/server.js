#!/usr/bin/env node
'use strict';
/* Doko server: ingests data from ANY transport provider, keeps state + reliability metrics,
   and exposes a stable REST + SSE API to the rider app. Zero dependencies (Node 18+). */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 8080, KEY = process.env.INGEST_KEY || 'dev-key';
const FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const S = { net: null, sens: null, st: {}, eqInfo: {}, eq: {}, doors: {}, sst: {}, vst: {}, vline: {}, vehicles: {}, arrivals: {}, snapTs: 0, events: [], seq: 0, clock: 0, metrics: { equipment: {}, door: {}, station: {}, vehicle: {} } };

/* ---------- persistence ---------- */
try { Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8'))); index(); } catch (_) {}
function index() {
  S.st = {}; S.eqInfo = {}; S.vline = {};
  ['equipment', 'door', 'station', 'vehicle'].forEach(g => S.metrics[g] = S.metrics[g] || {});
  if (S.net) S.net.lines.forEach(l => l.vehicles.forEach(v => S.vline[v.id] = l.id));
  if (S.net) S.net.stations.forEach(s => S.st[s.id] = s);
  if (S.sens) S.sens.equipment_sensors.forEach(q => S.eqInfo[q.id] = q);
}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify({ net: S.net, sens: S.sens, eq: S.eq, doors: S.doors, sst: S.sst, vst: S.vst, events: S.events.slice(-300), seq: S.seq, clock: S.clock, metrics: S.metrics })); } catch (_) {} };
setInterval(save, 5000); process.on('SIGINT', () => { save(); process.exit(); });

/* ---------- helpers ---------- */
const fail = (code, msg) => { throw Object.assign(new Error(msg), { code }); };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-ingest-key,last-event-id', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const send = (res, code, obj) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json' }, CORS)); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > 2e6) no(Object.assign(new Error('too large'), { code: 413 })); }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (_) { no(Object.assign(new Error('bad json'), { code: 400 })); } }); });
const need = () => { if (!S.net) fail(409, 'No provider has registered a network yet'); };
const csv = v => v ? new Set(v.split(',')) : null;
const match = (f, e) => (!f.station || f.station.has(e.station)) && (!f.vehicle || f.vehicle.has(e.vehicle));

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
  for (const k of ['vehicle', 'line', 'station', 'equipment', 'door', 'eta_s', 'reason']) if (raw[k] !== undefined) e[k] = raw[k];
  if (e.equipment) { const q = S.eqInfo[e.equipment]; if (!q) fail(400, 'unknown equipment ' + e.equipment); e.station = q.station; e.label = q.label; }
  e.msg = T.text.replace(/\{(\w+)\}/g, (_, k) => k === 'station_name' ? ((S.st[e.station] || {}).name || '') : (e[k] !== undefined ? e[k] : ''));
  if (e.vehicle) { if (!S.vline[e.vehicle]) fail(400, 'unknown vehicle ' + e.vehicle); e.line = e.line || S.vline[e.vehicle]; }
  if (e.station && !S.st[e.station]) fail(400, 'unknown station ' + e.station);
  const tr = TRANS[e.type];
  if (tr) {
    const k = tr[0] === 'equipment' ? e.equipment : tr[0] === 'door' ? (e.vehicle + '#' + e.door) : tr[0] === 'station' ? e.station : e.vehicle;
    if (!k || /undefined/.test(k)) fail(400, e.type + ' is missing its target id');
    const store = { equipment: S.eq, door: S.doors, station: S.sst, vehicle: S.vst }[tr[0]];
    setBad(tr[0], k, !!tr[1], ts, e.reason); store[k] = { ok: !tr[1], since: ts, reason: tr[1] ? (e.reason || null) : null };
  }
  S.events.push(e); if (S.events.length > 1000) S.events.shift();
  clients.forEach(c => { if (match(c, e)) c.res.write(`id: ${e.id}\nevent: doko\ndata: ${JSON.stringify(e)}\n\n`); });
  return e;
}

/* ---------- views ---------- */
const equipmentAt = id => Object.values(S.eqInfo).filter(q => q.station === id).map(q => ({ id: q.id, type: q.type, label: q.label, ok: (S.eq[q.id] || { ok: true }).ok, since: (S.eq[q.id] || {}).since || null }));
const isOpen = id => (S.sst[id] || { ok: true }).ok;
const stationView = id => { const eq = equipmentAt(id), ss = S.sst[id] || { ok: true }, sf = eq.every(q => q.ok); return Object.assign({}, S.st[id], { open: ss.ok, closed_since: ss.ok ? null : ss.since, closed_reason: ss.ok ? null : ss.reason || null, equipment: eq, step_free_ok: sf, accessible: ss.ok && sf, arrivals: ss.ok ? (S.arrivals[id] || []) : [], arrivals_as_of: S.snapTs || null }); };
const jammed = v => Object.keys(S.doors).filter(k => !S.doors[k].ok && (!v || k.split('#')[0] === v)).map(k => +k.split('#')[1]);
const okAll = ids => ids.every(i => (S.eq[i] || { ok: true }).ok);

/* ---------- routes ---------- */
const R = []; const route = (m, p, fn) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), fn]);
const API = '/api/v1';

route('POST', '/ingest/register', ({ body }) => {
  if (!body.network || !body.sensors) fail(400, 'body needs {network, sensors}');
  S.net = body.network; S.sens = body.sensors; index();
  const ts = +body.ts || Date.now(); if (!S.clock) S.clock = ts;
  S.sens.equipment_sensors.forEach(q => { M('equipment', q.id); S.eq[q.id] = S.eq[q.id] || { ok: true, since: ts }; });
  save(); return { ok: true, stations: S.net.stations.length, equipment: S.sens.equipment_sensors.length };
});
route('POST', '/ingest/events', ({ body }) => { const list = Array.isArray(body.events) ? body.events : [body]; return { ok: true, accepted: list.map(ingestEvent).length }; });
route('POST', '/ingest/snapshot', ({ body }) => {
  need(); const ts = +body.ts || Date.now(); S.clock = Math.max(S.clock, ts); S.snapTs = ts;
  S.vehicles = {}; (body.vehicles || []).forEach(v => S.vehicles[v.id] = v); S.arrivals = body.arrivals || {}; return { ok: true };
});

route('GET', API, () => ({ name: 'Doko API', version: 1, endpoints: [
  'GET /api/v1/health', 'GET /api/v1/network', 'GET /api/v1/stations', 'GET /api/v1/stations/:id', 'GET /api/v1/vehicles', 'GET /api/v1/transfers',
  'GET /api/v1/status', 'GET /api/v1/events?since=&limit=&station=&vehicle=', 'GET /api/v1/stream?station=A,B&vehicle=X  (SSE)', 'GET /api/v1/metrics', 'GET /api/v1/metrics/:kind  (stations|vehicles|lines|equipment|doors)', 'GET /metrics  (Prometheus text format)'] }));
route('GET', API + '/health', () => ({ ok: true, provider_registered: !!S.net, data_as_of: S.clock || null, last_snapshot: S.snapTs || null, events: S.seq }));
route('GET', API + '/network', () => { need(); return { network: S.net, equipment_sensors: S.sens.equipment_sensors, event_types: S.sens.event_types }; });
route('GET', API + '/stations', () => { need(); return S.net.stations.map(s => { const v = stationView(s.id); return { id: s.id, name: s.name, name_el: s.name_el, mode: s.mode, lines: s.lines, open: v.open, closed_reason: v.closed_reason, accessible: v.accessible, step_free_ok: v.step_free_ok, equipment_out: v.equipment.filter(q => !q.ok).length }; }); });
route('GET', API + '/stations/:id', ({ params }) => { need(); if (!S.st[params.id]) fail(404, 'unknown station'); const v = stationView(params.id), m = {}; v.equipment.forEach(q => { if (S.metrics.equipment[q.id]) m[q.id] = report(q.id, S.metrics.equipment[q.id]); }); v.metrics = m; return v; });
route('GET', API + '/vehicles', () => { need(); return Object.values(S.vehicles).map(v => Object.assign({}, v, { doors_jammed: jammed(v.id), broken: !!(S.vst[v.id] && !S.vst[v.id].ok), breakdown_since: S.vst[v.id] && !S.vst[v.id].ok ? S.vst[v.id].since : null, breakdown_reason: S.vst[v.id] && !S.vst[v.id].ok ? S.vst[v.id].reason : null })); });
route('GET', API + '/transfers', () => { need(); return S.net.transfers.map(t => Object.assign({}, t, { usable_now: isOpen(t.from) && isOpen(t.to), step_free_now: t.step_free && isOpen(t.from) && isOpen(t.to) && okAll(t.requires_equipment || []) })); });
route('GET', API + '/status', () => { need(); return { as_of: S.clock,
  stations_closed: Object.keys(S.sst).filter(k => !S.sst[k].ok).map(k => ({ id: k, name: S.st[k].name, since: S.sst[k].since, reason: S.sst[k].reason })),
  vehicles_broken: Object.keys(S.vst).filter(k => !S.vst[k].ok).map(k => ({ vehicle: k, line: S.vline[k], since: S.vst[k].since, reason: S.vst[k].reason })),
  equipment_out: Object.keys(S.eq).filter(k => !S.eq[k].ok).map(k => ({ id: k, station: S.eqInfo[k].station, type: S.eqInfo[k].type, label: S.eqInfo[k].label, since: S.eq[k].since })),
  doors_jammed: Object.keys(S.doors).filter(k => !S.doors[k].ok).map(k => ({ vehicle: k.split('#')[0], door: +k.split('#')[1], since: S.doors[k].since })) }; });
route('GET', API + '/events', ({ q }) => { const f = { station: csv(q.get('station')), vehicle: csv(q.get('vehicle')) }, since = +q.get('since') || 0, lim = Math.min(+q.get('limit') || 50, 500);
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
  const c = { res, station: csv(q.get('station')), vehicle: csv(q.get('vehicle')) }, since = +(req.headers['last-event-id'] || q.get('since') || 0);
  res.writeHead(200, Object.assign({ 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' }, CORS));
  res.write(': connected\n\n');
  if (since) S.events.filter(e => e.id > since && match(c, e)).forEach(e => res.write(`id: ${e.id}\nevent: doko\ndata: ${JSON.stringify(e)}\n\n`));
  clients.add(c); req.on('close', () => clients.delete(c));
  return undefined;
});
setInterval(() => clients.forEach(c => c.res.write(': hb\n\n')), 20000);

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
