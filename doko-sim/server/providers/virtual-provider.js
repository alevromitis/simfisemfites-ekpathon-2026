#!/usr/bin/env node
'use strict';
/* Provider adapter for the virtual network. Any real provider (ΟΑΣΑ, STASY, ...) writes an adapter
   that does the same three things: register -> post events -> post snapshots. Node 18+ (global fetch). */
const DokoSim = require('../../sim.js');
const net = require('../../network.json'), sens = require('../../sensors.json');
const BASE = process.env.DOKO_URL || 'http://localhost:8080', KEY = process.env.INGEST_KEY || 'dev-key';
const SPEED = +process.env.SPEED || 5, CHAOS = process.env.CHAOS !== '0';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const sim = new DokoSim(JSON.parse(JSON.stringify(net)), sens);   // clone: the sim decorates its copy
sim.chaos = CHAOS;
let base = Date.now(), registering = null;
const ts = () => base + Math.round(sim.t * 1000), buf = [];
sim.on(e => { const o = { type: e.type, ts: ts() }; for (const k of ['vehicle', 'line', 'station', 'equipment', 'door', 'eta_s']) if (e[k] !== undefined) o[k] = e[k]; buf.push(o); });

/* What is broken right now. Sent with every registration so the server can correct what it remembers. */
const state = () => ({
  equipment_out: Object.values(sim.eq).filter(q => !q.ok).map(q => q.id),
  doors_jammed: sim.veh.flatMap(v => [...v.doorFault].map(door => ({ vehicle: v.id, door }))),
});

const post = (p, b) => fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ingest-key': KEY }, body: JSON.stringify(b) })
  .then(async r => {
    if (r.status === 409 && p !== '/ingest/register') register();   // the server lost its network (restarted without its data file)
    else if (!r.ok) console.error(p, r.status, await r.text());
    return r.ok;
  })
  .catch(e => { console.error(p, e.message); return false; });

/* Register, retrying until the server accepts. Buffered events are dropped: the state sent here replaces them. */
function register() {
  return registering || (registering = (async () => {
    for (;;) {
      buf.length = 0;
      if (await post('/ingest/register', { network: net, sensors: sens, ts: ts(), state: state() })) break;
      await sleep(3000);
    }
    registering = null;
  })());
}

(async () => {
  /* Provider time runs SPEED times faster than real time, so after a provider restart Date.now() can be
     earlier than the clock the server already stored. Continue from the server's clock instead. */
  for (;;) {
    const h = await fetch(BASE + '/api/v1/health').then(r => r.json()).catch(() => null);
    if (h) { if (h.data_as_of) base = Math.max(base, h.data_as_of + 1000); break; }
    console.error(`Doko server not reachable at ${BASE}, retrying in 3 s`);
    await sleep(3000);
  }
  await register();
  console.log(`Virtual provider -> ${BASE} at ${SPEED}x, random faults ${CHAOS ? 'on' : 'off'}`);
  let last = Date.now();
  setInterval(() => {
    const n = Date.now(); let dt = Math.min(n - last, 2000) / 1000 * SPEED; last = n;   // a paused laptop must not jump the network forward
    while (dt > 0) { const s = Math.min(dt, 1); sim.step(s); dt -= s; }                // 1 s steps, so no short dwell is skipped at high speed
  }, 200);
  setInterval(() => { if (buf.length && !registering) post('/ingest/events', { events: buf.splice(0) }); }, 500);
  setInterval(() => { if (!registering) post('/ingest/snapshot', { ts: ts(),
    vehicles: sim.veh.map(v => { const w = sim.where(v); return { id: v.id, line: v.line.id, state: w.state === 'dwell' ? 'at_station' : 'moving', station: w.at, from: w.from, to: w.to, progress: w.p, seconds_left: Math.round(w.rem) }; }),
    arrivals: Object.fromEntries(Object.keys(sim.st).map(id => [id, sim.eta(id).map(a => ({ vehicle: a.vehicle, line: a.line, destination: a.dest, eta_s: Math.round(a.eta), here: a.here }))])) }); }, 1000);
})();
