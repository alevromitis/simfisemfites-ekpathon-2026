'use strict';
/* Rider reports for Doko, with no dependencies: a rider reports a broken lift or escalator, or a closed station,
   with one tap, and riders who pass answer "still broken?" (docs/doko-crowdsourcing.md; the same rules as the
   Python app's reports in src/doko-live/server.py). Reports sit next to the provider's sensor data, never instead
   of it, so a problem no sensor catches still reaches deaf riders.

   Safe on a public server: there is no free text, only a kind plus a station or equipment id that the provider's
   network lists, so nobody can post words for others to read. A second report of the same thing counts as a
   confirmation, so there can never be more open reports than stations plus equipment. Reports live in memory
   only, and device ids (random strings made by the app) never leave the server. */
const crypto = require('crypto');

const TTL_MS = { equipment: 3 * 3600e3, closed: 3600e3 };   /* after the last "still broken" */
const CLEAR_VOTES = 2;      /* "it works now" answers that remove a report (Waze used 2 in 2016) */
const CONFIRMED = 2;        /* riders, reporter included, before a report shows as confirmed */
const GAP_MS = 60e3;        /* one new report a minute per device */
const DEVICE = /^[A-Za-z0-9_-]{8,64}$/, REPORT_ID = /^[A-Za-z0-9_-]{6,32}$/;

const active = new Map();    /* id -> { id, kind, station, equipment, created, yes: Map(device -> ms), no: Map } */
let cleared = [];            /* recently fixed, so the app can say "a rider says it works again" */
const lastNew = new Map();   /* device -> ms */

const last = r => Math.max(r.created, ...r.yes.values());
function prune(now) {
  for (const [id, r] of active) if (now - last(r) > TTL_MS[r.kind]) active.delete(id);
  cleared = cleared.filter(c => now - c.at < 3600e3);
  for (const [d, at] of lastNew) if (now - at > GAP_MS) lastNew.delete(d);
}
const view = r => ({
  id: r.id, kind: r.kind, station: r.station, equipment: r.equipment || null, created: r.created,
  last_confirmed: last(r), riders: r.yes.size, fixed_votes: r.no.size, confirmed: r.yes.size >= CONFIRMED,
  expires: last(r) + TTL_MS[r.kind],
});

function attach({ route, API, need, fail, S }) {
  const device = d => { if (typeof d !== 'string' || !DEVICE.test(d)) fail(400, 'device must be 8-64 letters, digits, - or _'); return d; };

  route('GET', API + '/reports', ({ q }) => {
    prune(Date.now());
    const st = q.get('station');
    const list = [...active.values()].filter(r => !st || r.station === st).sort((a, b) => last(b) - last(a)).map(view);
    return { active: list, cleared: cleared.filter(c => !st || c.station === st),
      rules: { clear_votes: CLEAR_VOTES, confirmed: CONFIRMED, ttl_minutes: { equipment: TTL_MS.equipment / 60e3, closed: TTL_MS.closed / 60e3 } } };
  });

  route('POST', API + '/reports', ({ body }) => {
    need();
    const now = Date.now(), dev = device(body.device), kind = body.kind;
    if (!(kind in TTL_MS)) fail(400, 'kind must be equipment or closed');
    if (!S.st[body.station]) fail(400, 'unknown station');
    let equipment = null;
    if (kind === 'equipment') {
      const q = S.eqInfo[body.equipment];
      if (!q || q.station !== body.station) fail(400, 'unknown equipment at this station');
      equipment = q.id;
    }
    prune(now);
    const same = [...active.values()].find(r => r.kind === kind && r.station === body.station && r.equipment === equipment);
    if (same) {   /* already reported: count this as a "still broken" answer instead of a duplicate */
      same.no.delete(dev); same.yes.set(dev, now);
      return { report: view(same), merged: true };
    }
    if (lastNew.has(dev)) fail(429, 'one new report a minute, please');
    const id = crypto.randomBytes(9).toString('base64url');
    const r = { id, kind, station: body.station, equipment, created: now, yes: new Map([[dev, now]]), no: new Map() };
    active.set(id, r); lastNew.set(dev, now);
    return { report: view(r), merged: false };
  });

  route('POST', API + '/reports/vote', ({ body }) => {
    const now = Date.now(), dev = device(body.device);
    if (typeof body.id !== 'string' || !REPORT_ID.test(body.id)) fail(400, 'bad report id');
    if (body.vote !== 'yes' && body.vote !== 'no') fail(400, 'vote must be yes or no');
    prune(now);
    const r = active.get(body.id);
    if (!r) return { report: null, cleared: true };   /* already fixed or expired */
    const [mine, other] = body.vote === 'yes' ? [r.yes, r.no] : [r.no, r.yes];
    other.delete(dev); mine.set(dev, now);
    /* Cleared when enough riders say it works, or when nobody still says it is broken (the reporter takes it back). */
    if (r.no.size >= CLEAR_VOTES || !r.yes.size) {
      active.delete(r.id);
      cleared.push({ id: r.id, kind: r.kind, station: r.station, equipment: r.equipment, at: now,
        by: r.no.size >= CLEAR_VOTES ? 'riders' : 'reporter' });   /* riders said fixed, or the reporter took it back */
      return { report: null, cleared: true };
    }
    return { report: view(r), cleared: false };
  });
}

module.exports = { attach };
