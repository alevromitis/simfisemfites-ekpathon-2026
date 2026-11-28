// Talks only to Doko's own local server (same origin), which proxies the public sources.
import { normLineId, lineSort } from './util.js';

export let demoData = false;
export let simStationEnabled = false;
export async function detectDemo() {
  const health = await api('/api/health', {}, { timeout: 3000 }).catch(() => null);
  demoData = health?.data?.demo === true;
  simStationEnabled = demoData && health.data.simStation === true;
}

export class ApiError extends Error {
  constructor(kind, message, status) { super(message); this.kind = kind; this.status = status; }
}

/** GET by default; passing `body` sends it as a JSON POST (only the rider-report and sensor-trigger endpoints accept that). */
export async function api(path, params = {}, { signal, timeout = 20000, body: payload } = {}) {
  const url = new URL(path, window.DOKO_API_BASE || location.origin); // the phone app sets DOKO_API_BASE
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  const relay = () => ctrl.abort();
  signal?.addEventListener('abort', relay);
  const init = { signal: ctrl.signal, headers: { Accept: 'application/json' } };
  if (payload !== undefined) {
    init.method = 'POST';
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(payload);
  }
  try {
    const res = await fetch(url, init);
    let body = null;
    try { body = await res.json(); } catch { /* not JSON */ }
    if (!res.ok || !body || !('data' in body)) {
      const kind = res.status === 502 ? 'upstream' : res.status === 429 ? 'rate'
        : res.status === 400 || res.status === 404 ? 'bad' : 'server';
      throw new ApiError(kind, body?.message || res.statusText, res.status);
    }
    return body; // {data, fetchedAt, stale}
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (signal?.aborted) throw new ApiError('aborted', 'aborted');
    if (ctrl.signal.aborted) throw new ApiError('timeout', 'timeout');
    throw new ApiError(navigator.onLine === false ? 'offline' : 'server', String(e?.message || e));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', relay);
  }
}

// In-memory memo for data that rarely changes (the server caches too).
const memo = new Map();
function cached(key, fn, ttlMs = Infinity) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p;
  const p = fn().catch(e => { if (memo.get(key)?.p === p) memo.delete(key); throw e; });
  memo.set(key, { p, at: Date.now() });
  return p;
}

export const oasa = (act, params = [], opts) => api('/api/oasa', { act, p1: params[0], p2: params[1], p3: params[2] }, opts);
const oasaData = async (act, params) => {
  const r = await oasa(act, params);
  return Array.isArray(r.data) || typeof r.data === 'object' ? r.data : [];
};

// ------------------------------------------------------------ lines
/**
 * All lines, grouped by the number people know (LineID). A number can have several
 * "line codes": the main one (mld_master = 1) and variants such as "(ΑΠΟ ΓΚΥΖΗ)".
 */
export function getLines() {
  return cached('lines', async () => {
    const rows = await oasaData('webGetLinesWithMLInfo');
    const lines = rows.map(r => ({
      code: String(r.line_code), id: String(r.line_id), descr: r.line_descr || '', descrEng: r.line_descr_eng || '',
      ml: String(r.ml_code), sdc: String(r.sdc_code), master: r.mld_master === 1 || r.mld_master === '1',
    }));
    const byCode = new Map(lines.map(l => [l.code, l]));
    const groups = new Map();
    for (const l of lines) {
      if (!groups.has(l.id)) groups.set(l.id, { id: l.id, norm: normLineId(l.id), lines: [] });
      groups.get(l.id).lines.push(l);
    }
    for (const g of groups.values()) {
      g.lines.sort((a, b) => (b.master - a.master) || a.code.localeCompare(b.code));
      g.main = g.lines[0];
    }
    const sorted = [...groups.values()].sort((a, b) => lineSort(a.id, b.id));
    return { lines, byCode, groups: sorted, groupById: new Map(sorted.map(g => [g.id, g])) };
  }, 6 * 3600e3);
}

export const getRoutes = lineCode => cached('routes:' + lineCode, () => oasaData('webGetRoutes', [lineCode]), 6 * 3600e3);
export const getStops = routeCode => cached('stops:' + routeCode, async () => {
  const rows = await oasaData('webGetStops', [routeCode]);
  return rows.map(s => ({
    code: String(s.StopCode), id: s.StopID, descr: s.StopDescr || '', descrEng: s.StopDescrEng || '',
    street: s.StopStreet || '', streetEng: s.StopStreetEng || '', lat: +s.StopLat, lng: +s.StopLng,
    order: +s.RouteStopOrder, amea: s.StopAmea === 1 || s.StopAmea === '1',
  })).sort((a, b) => a.order - b.order);
}, 6 * 3600e3);
export const getShape = routeCode => cached('shape:' + routeCode, async () => {
  const rows = await oasaData('webRouteDetails', [routeCode]);
  return rows.slice().sort((a, b) => a.routed_order - b.routed_order).map(p => [+p.routed_y, +p.routed_x]);
}, 6 * 3600e3);
export const getRoutesForStop = stopCode => cached('rfs:' + stopCode, async () => {
  const rows = await oasaData('webRoutesForStop', [stopCode]);
  return rows.filter(r => !(r.hidden === 1 || r.hidden === '1')).map(r => ({
    route: String(r.RouteCode), line: String(r.LineCode), id: String(r.LineID), descr: r.RouteDescr || '',
    descrEng: r.RouteDescrEng || '', lineDescr: r.LineDescr || '', lineDescrEng: r.LineDescrEng || '', type: +r.RouteType,
  }));
}, 6 * 3600e3);
export const getStopInfo = stopCode => cached('stop:' + stopCode, async () => {
  const rows = await oasaData('getStopNameAndXY', [stopCode]);
  const s = rows[0];
  return s ? { code: String(stopCode), descr: s.stop_descr || '', descrEng: s.stop_descr_matrix_eng || '',
    lat: +s.stop_lat, lng: +s.stop_lng, heading: +s.stop_heading } : null;
}, 6 * 3600e3);

// live: never memoised
export async function getArrivals(stopCode, opts) {
  const r = await oasa('getStopArrivals', [stopCode], opts);
  r.data = (Array.isArray(r.data) ? r.data : []).map(a => ({ route: String(a.route_code), veh: String(a.veh_code), min: +a.btime2 }))
    .sort((a, b) => a.min - b.min);
  return r;
}
export async function getBuses(routeCode, opts) {
  const r = await oasa('getBusLocation', [routeCode], opts);
  r.data = (Array.isArray(r.data) ? r.data : []).map(b => ({ veh: String(b.VEH_NO), lat: +b.CS_LAT, lng: +b.CS_LNG,
    heading: +b.VEH_HEADING, at: b.CS_DATE })).filter(b => Number.isFinite(b.lat) && Number.isFinite(b.lng));
  return r;
}
export async function getClosest(lat, lng, opts) {
  const r = await oasa('getClosestStops', [lat.toFixed(6), lng.toFixed(6)], opts);
  return (Array.isArray(r.data) ? r.data : []).map(s => ({
    code: String(s.StopCode), descr: s.StopDescr || '', descrEng: s.StopDescrEng || '', street: s.StopStreet || '',
    streetEng: s.StopStreetEng || '', lat: +s.StopLat, lng: +s.StopLng,
  }));
}

// schedules
export const getDayTypes = lineCode => cached('sdays:' + lineCode, () => oasaData('getScheduleDaysMasterline', [lineCode]), 3600e3);
export const getDailySchedule = lineCode => cached('daily:' + lineCode, () => oasaData('getDailySchedule', [lineCode]), 1800e3);
export const getSchedule = (ml, sdc, lineCode) => cached(`sched:${ml}:${sdc}:${lineCode}`, () => oasaData('getSchedLines', [ml, sdc, lineCode]), 3600e3);

// other sources
export const getNews = lang => cached('news:' + lang, () => api('/api/alerts', { lang }), 5 * 60e3);
export const getLifts = (force = false) => {
  if (force) memo.delete('lifts');
  // STASY's page changes slowly (the server caches it too); the demo's sensors change at any second.
  return cached('lifts', () => api('/api/lifts'), demoData ? 5e3 : 3 * 60e3);
};
export const geocode = (q, lang) => cached(`geo:${lang}:${q}`, async () => (await api('/api/geocode', { q, lang })).data, 3600e3);

// ------------------------------------------------------------ rider reports
// A random ID so one phone counts once ("one device, one vote"). It says nothing about the person.
// In the demo it lives in sessionStorage, so each browser tab counts as a separate rider and two
// tabs can play two phones. Elsewhere it lives in localStorage.
let deviceId = null;
function device() {
  if (deviceId) return deviceId;
  let store = null;
  try { store = demoData ? window.sessionStorage : window.localStorage; } catch { /* storage blocked */ }
  try { deviceId = store?.getItem('doko.device') || null; } catch { /* ignore */ }
  if (!deviceId || !/^[A-Za-z0-9_-]{8,64}$/.test(deviceId)) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    deviceId = 'd' + [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
    try { store?.setItem('doko.device', deviceId); } catch { /* keep it in memory */ }
  }
  return deviceId;
}
export const getReports = opts => api('/api/reports', {}, opts);

// ------------------------------------------------------------ virtual sensors (demo only, see sensors.py)
/** Readings of every sensor, plus the events after `since` (an event id), or the recent ones without it. */
export const getSensors = (since, opts) => api('/api/sensors', { since: since ?? undefined }, opts);
export const getSimStation = signal => api('/api/sim-station', {}, { signal, timeout: 6500 });
export const triggerSensor = action => api('/api/sensors/trigger', {}, { body: { action } });
export const sendReport = (kind, station) => api('/api/reports', {}, { body: { kind, station, device: device() } });
export const voteReport = (id, vote) => api('/api/reports/vote', {}, { body: { id, vote, device: device() } });

export function forget(prefix) { for (const k of memo.keys()) if (k.startsWith(prefix)) memo.delete(k); }
