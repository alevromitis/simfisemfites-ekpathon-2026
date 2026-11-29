#!/usr/bin/env node
'use strict';
/* Provider adapter for the virtual network. Any real provider (ΟΑΣΑ, STASY, ...) writes an adapter
   that does the same three things: register -> post events -> post snapshots. Node 18+ (global fetch). */
const DokoSim = require('../../sim.js');
const { randomUUID } = require('node:crypto');
const net = require('../../network.json'), sens = require('../../sensors.json');
const BASE = process.env.DOKO_URL || 'http://localhost:8080', KEY = process.env.INGEST_KEY || 'dev-key';
const SPEED = +process.env.SPEED || 5, CHAOS = process.env.CHAOS !== '0';
const session = randomUUID();
const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-key': KEY },
  body: JSON.stringify({ ...b, session }), signal: AbortSignal.timeout(5000) })
  .then(async r => { if (!r.ok) console.error(p, r.status, await r.text()); return r.ok; })
  .catch(e => { console.error(p, e.message); return false; });

const sim = new DokoSim(JSON.parse(JSON.stringify(net)), sens);   // clone: the sim decorates its copy
sim.chaos = CHAOS;
const base = Date.now(), ts = () => base + Math.round(sim.t * 1000), buf = [];
sim.on(e => { const o = { type: e.type, ts: ts() }; for (const k of ['vehicle', 'line', 'station', 'equipment', 'door', 'eta_s', 'reason', 'text', 'text_el', 'topic', 'ttl_s', 'platform', 'destination', 'severity']) if (e[k] !== undefined) o[k] = e[k]; buf.push(o); });

(async () => {
  while (!await post('/ingest/register', { network: net, sensors: sens, ts: base })) {
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  console.log(`Virtual provider -> ${BASE} at ${SPEED}x, random faults ${CHAOS ? 'on' : 'off'}`);
  let last = Date.now();
  setInterval(() => { const n = Date.now(); sim.step((n - last) / 1000 * SPEED); last = n; }, 200);
  setInterval(() => { if (buf.length) post('/ingest/events', { events: buf.splice(0) }); }, 500);
  setInterval(() => post('/ingest/snapshot', { ts: ts(),
    vehicles: sim.veh.map(v => { const w = sim.where(v); return { id: v.id, line: v.line.id, state: v.broken ? 'broken' : w.state === 'dwell' ? 'at_station' : 'moving', station: w.at, from: w.from, to: w.to, destination: w.destination, progress: w.p, seconds_left: Math.round(w.rem) }; }),
    arrivals: Object.fromEntries(Object.keys(sim.st).map(id => [id, sim.eta(id).map(a => ({ vehicle: a.vehicle, line: a.line, destination: a.dest, eta_s: Math.round(a.eta), here: a.here }))])) }), 1000);
})();
