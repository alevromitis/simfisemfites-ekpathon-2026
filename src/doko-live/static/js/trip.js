// "Wake me before my stop": deaf riders cannot hear the next-stop announcement and the on-board
// screen is not always working. Doko follows the phone's GPS along the route and alerts
// one stop before the chosen stop ("get ready") and again when arriving ("get off now").
import { emit } from './store.js';
import { t } from './i18n.js';
import { alertUser } from './alerts.js';
import { prepareLine, project, distance } from './util.js';
import { announce, distText } from './ui.js';

let trip = null;
export const activeTrip = () => trip;

export async function startTrip({ routeCode, lineId, stops, shape, targetIdx, nameOf, simulate = false }) {
  stopTrip(true);
  const line = prepareLine(shape && shape.length >= 2 ? shape : stops.map(s => [s.lat, s.lng]));
  let minAlong = -Infinity;
  const st = stops.map(s => {
    const p = project(line, s.lat, s.lng, minAlong);
    minAlong = p.along;
    return { code: String(s.code), name: nameOf(s), lat: s.lat, lng: s.lng, along: p.along };
  });
  const idx = +targetIdx;
  if (!(idx >= 0 && idx < st.length)) return null;
  trip = { routeCode, lineId, line, stops: st, idx, target: st[idx], fired: {}, info: null, lastAlong: -Infinity, simulate };

  if (simulate) startSimulation();
  else if (!navigator.geolocation) { trip.info = { error: t('tripNoGps') }; }
  else {
    trip.watchId = navigator.geolocation.watchPosition(onPosition, onError,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
  }
  await keepAwake();
  announce(t('tripStarted', { stop: trip.target.name }));
  emit('trip');
  return trip;
}

export function stopTrip(silent = false) {
  if (!trip) return;
  if (trip.watchId !== undefined) navigator.geolocation.clearWatch(trip.watchId);
  clearInterval(trip.simTimer);
  try { trip.wake?.release(); } catch { /* already released */ }
  trip = null;
  if (!silent) announce(t('tripEnded'));
  emit('trip');
}

async function keepAwake() {
  if (!trip || !('wakeLock' in navigator)) return;
  try { trip.wake = await navigator.wakeLock.request('screen'); } catch { /* not allowed now */ }
}
document.addEventListener('visibilitychange', () => { if (trip && document.visibilityState === 'visible') keepAwake(); });

function onError(err) {
  if (!trip) return;
  trip.info = { ...(trip.info || {}), error: err.code === 1 ? t('locDenied') : t('locUnavailable') };
  emit('trip');
}

function onPosition(pos) {
  update(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
}

function update(lat, lng, accuracy) {
  if (!trip) return;
  const p = project(trip.line, lat, lng, trip.lastAlong - 200);
  const hasAccuracy = Number.isFinite(accuracy);
  const weak = !hasAccuracy || accuracy >= 150;
  const off = !weak && p.off > 250 ? p.off : 0;
  if (weak || off) {
    // Keep the last confirmed progress so a bad fix cannot advance the trip.
    let error = null;
    if (!hasAccuracy) error = t('locUnavailable');
    else if (trip.info?.stopsLeft === undefined) {
      error = off ? t('tripOff', { dist: distText(off) }) : t('tripWeak', { m: Math.round(accuracy) });
    }
    trip.info = { ...trip.info, error, off, lat, lng, accuracy };
    emit('trip');
    return;
  }
  const along = p.along;
  trip.lastAlong = Math.max(trip.lastAlong, along);
  const target = trip.target;
  const remaining = target.along - along;
  const straight = distance(lat, lng, target.lat, target.lng);
  const ahead = trip.stops.filter((s, i) => i <= trip.idx && s.along > along + 15);
  const stopsLeft = ahead.length;
  const prev = trip.info?.stopsLeft;
  trip.info = { stopsLeft, remaining: Math.max(0, remaining), accuracy, lat, lng };

  if (!trip.fired.prepare && remaining > -150 && ((stopsLeft === 1 && remaining < 2000) || remaining < 400)) {
    trip.fired.prepare = true;
    alertUser({ kind: 'prepare', mood: 'alert', text: t('alertPrepare', { stop: target.name }) });
  }
  if (!trip.fired.getoff && Math.abs(remaining) < 150 && straight < 150) {
    trip.fired.getoff = true;
    trip.fired.prepare = true;
    alertUser({ kind: 'getoff', mood: 'alert', text: t('alertGetoff', { stop: target.name }) });
    setTimeout(() => { if (trip && trip.fired.getoff) stopTrip(); }, 90e3);
  }
  if (prev !== undefined && prev !== stopsLeft && stopsLeft > 0) announce(t('tripLeft', { n: stopsLeft }));
  emit('trip');
}

// Demo: drive along the route from a few stops before the target, at a quick pace.
function startSimulation() {
  const startAlong = trip.stops[Math.max(0, trip.idx - 4)].along;
  const endAlong = trip.target.along + 60;
  let along = startAlong;
  const pts = trip.line.points, cum = trip.line.cum;
  trip.simTimer = setInterval(() => {
    if (!trip) return;
    along = Math.min(endAlong, along + 45); // 45 m per second ≈ fast-forward
    let i = cum.findIndex(c => c >= along);
    if (i <= 0) i = 1;
    if (i === -1 || i >= pts.length) i = pts.length - 1;
    const seg = cum[i] - cum[i - 1] || 1, f = Math.max(0, Math.min(1, (along - cum[i - 1]) / seg));
    const lat = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, lng = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
    update(lat, lng, 8);
    if (along >= endAlong) clearInterval(trip.simTimer);
  }, 1000);
}
