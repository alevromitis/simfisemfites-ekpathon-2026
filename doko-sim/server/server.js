#!/usr/bin/env node
'use strict';
/* Doko server: ingests data from ANY transport provider, keeps state + reliability metrics,
   and exposes a stable REST + SSE API to the rider app. Zero dependencies (Node 18+). */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 8080, KEY = process.env.INGEST_KEY || 'dev-key';
const FILE = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const S = { net: null, sens: null, st: {}, eqInfo: {}, eq: {}, doors: {}, vehicles: {}, arrivals: {}, snapTs: 0, events: [], seq: 0, clock: 0, metrics: { equipment: {}, door: {} } };

/* ---------- persistence ---------- */
try { Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8'))); index(); } catch (_) {}
function index() {
  S.st = {}; S.eqInfo = {};
  if (S.net) S.net.stations.forEach(s => S.st[s.id] = s);
  if (S.sens) S.sens.equipment_sensors.forEach(q => S.eqInfo[q.id] = q);
}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify({ net: S.net, sens: S.sens, eq: S.eq, doors: S.doors, events: S.events.slice(-300), seq: S.seq, clock: S.clock, metrics: S.metrics })); } catch (_) {} };
setInterval(save, 5000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { save(); process.exit(); });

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
function setBad(g, k, bad, ts) {
  const m = M(g, k);
  if (ts < m.since) m.since = ts;   // events arrive in batches after the snapshot that moved the clock; never count downtime before observation began
  if (bad) { if (m.downSince == null) { m.faults++; m.downSince = ts; } }
  else if (m.downSince != null) { m.repairs++; m.downMs += Math.max(0, ts - m.downSince); m.downSince = null; }
}
function report(k, m) {
  const open = m.downSince != null ? Math.max(0, S.clock - m.downSince) : 0, down = m.downMs + open, obs = Math.max(1, S.clock - m.since);
  return { id: k, faults: m.faults, repairs: m.repairs, down_ms: down, observed_ms: obs, uptime_pct: +(100 * Math.max(0, 1 - down / obs)).toFixed(2),
    mttr_ms: m.repairs ? Math.round(m.downMs / m.repairs) : null, mtbf_ms: m.faults ? Math.round((obs - down) / m.faults) : null, down_now: m.downSince != null };
}

/* ---------- ingest ---------- */
const clients = new Set();
function checkEvent(raw) {
  if (!raw || typeof raw !== 'object' || !S.sens.event_types[raw.type]) fail(400, 'unknown event type ' + (raw && raw.type));
  if (raw.equipment !== undefined && !S.eqInfo[raw.equipment]) fail(400, 'unknown equipment ' + raw.equipment);
}
function ingestEvent(raw) {
  need(); checkEvent(raw);
  const T = S.sens.event_types[raw.type];
  const ts = +raw.ts || Date.now(); S.clock = Math.max(S.clock, ts);
  const e = { id: ++S.seq, ts, type: raw.type, severity: T.severity, push: T.push, vibrate: T.vibrate };
  for (const k of ['vehicle', 'line', 'station', 'equipment', 'door', 'eta_s']) if (raw[k] !== undefined) e[k] = raw[k];
  if (e.equipment) { const q = S.eqInfo[e.equipment]; e.station = q.station; e.label = q.label; }
  e.msg = T.text.replace(/\{(\w+)\}/g, (_, k) => k === 'station_name' ? ((S.st[e.station] || {}).name || '') : (e[k] !== undefined ? e[k] : ''));
  const bad = /fault$/.test(e.type), change = /_(fault|restored)$/.test(e.type);
  if (change && e.equipment) { setBad('equipment', e.equipment, bad, ts); S.eq[e.equipment] = { ok: !bad, since: ts }; }
  if (change && e.vehicle && e.door !== undefined) { const k = e.vehicle + '#' + e.door; setBad('door', k, bad, ts); S.doors[k] = { ok: !bad, since: ts }; }
  S.events.push(e); if (S.events.length > 1000) S.events.shift();
  clients.forEach(c => { if (match(c, e)) c.res.write(`id: ${e.id}\nevent: doko\ndata: ${JSON.stringify(e)}\n\n`); });
  return e;
}
/* The provider states what is broken right now (sent with /ingest/register, e.g. after either side restarted).
   Whatever the server remembers differently is corrected through ordinary events, so metrics and riders stay in step. */
function resync(state, ts) {
  const list = v => Array.isArray(v) ? v : [];
  const out = new Set(list(state.equipment_out)), jam = new Set(list(state.doors_jammed).filter(d => d && d.vehicle).map(d => d.vehicle + '#' + d.door));
  const lineOf = v => (S.net.lines.find(l => (l.vehicles || []).some(x => x.id === v)) || {}).id;
  const door = (k, bad) => { const [vehicle, n] = k.split('#'); return { type: bad ? 'vehicle.door_fault' : 'vehicle.door_restored', ts, vehicle, line: lineOf(vehicle), door: +n }; };
  const fix = [];
  Object.keys(S.eqInfo).forEach(id => { const bad = out.has(id); if ((S.eq[id] || { ok: true }).ok === bad) fix.push({ type: bad ? 'station.equipment_fault' : 'station.equipment_restored', ts, equipment: id }); });
  Object.keys(S.doors).forEach(k => { if (!S.doors[k].ok && !jam.has(k)) fix.push(door(k, false)); });
  jam.forEach(k => { if (!S.doors[k] || S.doors[k].ok) fix.push(door(k, true)); });
  const known = fix.filter(f => S.sens.event_types[f.type]);
  known.forEach(ingestEvent); return known.length;
}

/* ---------- views ---------- */
const equipmentAt = id => Object.values(S.eqInfo).filter(q => q.station === id).map(q => ({ id: q.id, type: q.type, label: q.label, ok: (S.eq[q.id] || { ok: true }).ok, since: (S.eq[q.id] || {}).since || null }));
const stationView = id => { const eq = equipmentAt(id); return Object.assign({}, S.st[id], { equipment: eq, step_free_ok: eq.every(q => q.ok), arrivals: S.arrivals[id] || [], arrivals_as_of: S.snapTs || null }); };
const jammed = v => Object.keys(S.doors).filter(k => !S.doors[k].ok && (!v || k.split('#')[0] === v)).map(k => +k.split('#')[1]);
const okAll = ids => ids.every(i => (S.eq[i] || { ok: true }).ok);

/* ---------- routes ---------- */
const R = []; const route = (m, p, fn) => R.push([m, new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$'), fn]);
const API = '/api/v1';

route('POST', '/ingest/register', ({ body }) => {
  if (!body.network || !body.sensors) fail(400, 'body needs {network, sensors}');
  if (!Array.isArray(body.network.stations) || !Array.isArray(body.network.lines)) fail(400, 'network needs stations[] and lines[]');
  if (!Array.isArray(body.sensors.equipment_sensors) || !body.sensors.event_types) fail(400, 'sensors needs equipment_sensors[] and event_types');
  S.net = body.network; S.sens = body.sensors; index();
  const ts = +body.ts || Date.now(); if (!S.clock) S.clock = ts;
  Object.keys(S.eq).forEach(k => { if (!S.eqInfo[k]) delete S.eq[k]; });   // equipment the provider no longer reports
  S.sens.equipment_sensors.forEach(q => { M('equipment', q.id); S.eq[q.id] = S.eq[q.id] || { ok: true, since: ts }; });
  const resynced = body.state ? resync(body.state, Math.max(ts, S.clock)) : 0;
  save(); return { ok: true, stations: S.net.stations.length, equipment: S.sens.equipment_sensors.length, resynced };
});
route('POST', '/ingest/events', ({ body }) => {
  need(); const list = Array.isArray(body.events) ? body.events : [body];
  list.forEach(checkEvent);   // all or nothing: a bad event must not leave half a batch applied
  return { ok: true, accepted: list.map(ingestEvent).length };
});
route('POST', '/ingest/snapshot', ({ body }) => {
  need(); const ts = +body.ts || Date.now(); S.clock = Math.max(S.clock, ts); S.snapTs = ts;
  S.vehicles = {}; (body.vehicles || []).forEach(v => S.vehicles[v.id] = v); S.arrivals = body.arrivals || {}; return { ok: true };
});

route('GET', API, () => ({ name: 'Doko API', version: 1, endpoints: [
  'GET /api/v1/health', 'GET /api/v1/network', 'GET /api/v1/stations', 'GET /api/v1/stations/:id', 'GET /api/v1/vehicles', 'GET /api/v1/transfers',
  'GET /api/v1/status', 'GET /api/v1/events?since=&limit=&station=&vehicle=', 'GET /api/v1/stream?station=A,B&vehicle=X  (SSE)', 'GET /api/v1/metrics'] }));
route('GET', API + '/health', () => ({ ok: true, provider_registered: !!S.net, data_as_of: S.clock || null, last_snapshot: S.snapTs || null, events: S.seq }));
route('GET', API + '/network', () => { need(); return { network: S.net, equipment_sensors: S.sens.equipment_sensors, event_types: S.sens.event_types }; });
route('GET', API + '/stations', () => { need(); return S.net.stations.map(s => { const v = stationView(s.id); return { id: s.id, name: s.name, name_el: s.name_el, mode: s.mode, lines: s.lines, step_free_ok: v.step_free_ok, equipment_out: v.equipment.filter(q => !q.ok).length }; }); });
route('GET', API + '/stations/:id', ({ params }) => { need(); if (!S.st[params.id]) fail(404, 'unknown station'); const v = stationView(params.id), m = {}; v.equipment.forEach(q => { if (S.metrics.equipment[q.id]) m[q.id] = report(q.id, S.metrics.equipment[q.id]); }); v.metrics = m; return v; });
route('GET', API + '/vehicles', () => { need(); return Object.values(S.vehicles).map(v => Object.assign({}, v, { doors_jammed: jammed(v.id) })); });
route('GET', API + '/transfers', () => { need(); return S.net.transfers.map(t => Object.assign({}, t, { step_free_now: t.step_free && okAll(t.requires_equipment || []) })); });
route('GET', API + '/status', () => { need(); return { as_of: S.clock,
  equipment_out: Object.keys(S.eq).filter(k => !S.eq[k].ok).map(k => ({ id: k, station: S.eqInfo[k].station, type: S.eqInfo[k].type, label: S.eqInfo[k].label, since: S.eq[k].since })),
  doors_jammed: Object.keys(S.doors).filter(k => !S.doors[k].ok).map(k => ({ vehicle: k.split('#')[0], door: +k.split('#')[1], since: S.doors[k].since })) }; });
route('GET', API + '/events', ({ q }) => { const f = { station: csv(q.get('station')), vehicle: csv(q.get('vehicle')) }, since = +q.get('since') || 0, lim = Math.min(+q.get('limit') || 50, 500);
  return S.events.filter(e => e.id > since && match(f, e)).slice(-lim); });
route('GET', API + '/metrics', () => { need(); const eq = Object.entries(S.metrics.equipment).map(([k, m]) => Object.assign(report(k, m), { station: S.eqInfo[k] && S.eqInfo[k].station, type: S.eqInfo[k] && S.eqInfo[k].type, label: S.eqInfo[k] && S.eqInfo[k].label })).sort((a, b) => b.faults - a.faults);
  const doors = Object.entries(S.metrics.door).map(([k, m]) => Object.assign(report(k, m), { vehicle: k.split('#')[0], door: +k.split('#')[1] })).sort((a, b) => b.faults - a.faults);
  const by = {}; eq.forEach(r => { const s = by[r.station] || (by[r.station] = { station: r.station, faults: 0, down_ms: 0 }); s.faults += r.faults; s.down_ms += r.down_ms; });
  return { as_of: S.clock, equipment: eq, doors, stations: Object.values(by).sort((a, b) => b.faults - a.faults) }; });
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
