// Doko's alerts. Every alert goes out on several channels at once, never sound:
//   1. a banner that stays until dismissed (or for a chosen time), with the mascot
//   2. a screen-edge flash (off / soft / strong; never more than 3 flashes a second, WCAG 2.3.1)
//   3. a vibration pattern that is different for each kind of alert (bus, get off, lift …)
//   4. a system notification when the page is in the background (if the user allowed it)
//   5. a screen-reader announcement, and an entry in the alert history (for anyone who missed it)
import { state, save, addLog, emit } from './store.js';
import { t, lang } from './i18n.js';
import { getArrivals, getLifts, getNews, getLines, getReports, getSensors, demoData } from './api.js';
import { dokoSvg } from './mascot.js';
import { announceNow, announce, etaText } from './ui.js';
import { uid, linesInText, stripAccents } from './util.js';
import { native } from './native.js';

export const PATTERNS = {
  bus: [150, 120, 150],                          // two short
  prepare: [350, 200, 350],                      // two medium
  getoff: [700, 250, 700, 250, 700],             // three long
  lift: [90, 70, 90, 70, 90, 70, 90, 70, 90],    // five very short
  news: [350],                                   // one medium
  problem: [1000],                               // one long
  test: [150, 120, 150],
};
PATTERNS.train = PATTERNS.bus; // "your vehicle is coming": the same two short pulses for a bus or a train
// Each kind of alert has its own symbol and title, so it is recognisable at a glance and without reading
// (universal design principle 4, perceptible information; UDL 1.2 and 2.1). The symbol is decorative:
// the title is real text, read by screen readers and repeated in the history and notifications.
export const ALERT_ICONS = { bus: '🚌', train: '🚇', prepare: '🔔', getoff: '🚪', lift: '🛗', news: '📢', problem: '⚠️', test: '✓' };
export const alertTitle = kind => t('alertT_' + (ALERT_ICONS[kind] ? kind : 'news'));
export const canVibrate = () => native.isNative || typeof navigator.vibrate === 'function';
export function vibrate(kind, force = false) {
  if ((!state.settings.vibrate && !force) || !canVibrate()) return false;
  const pattern = PATTERNS[kind] || PATTERNS.test;
  if (native.isNative) return native.vibratePattern(pattern);
  try { return navigator.vibrate(pattern); } catch { return false; }
}

// ------------------------------------------------------------ page title cue
let baseTitle = document.title;
let titleAlert = false;
export function setBaseTitle(title) { baseTitle = title; document.title = (titleAlert ? '🔔 ' : '') + baseTitle; }
function setTitleAlert(on) { titleAlert = on; document.title = (on ? '🔔 ' : '') + baseTitle; }

// ------------------------------------------------------------ banner + flash
let hideTimer;
let focusBeforeBanner;
let lastFlash = -Infinity;
function reducedMotion() { return document.documentElement.dataset.motion === 'reduce'; }

function keepFocusVisible(banner, target) {
  if (banner.hidden || !(target instanceof HTMLElement) || target === document.body || banner.contains(target)) return;
  const panel = banner.getBoundingClientRect();
  const focused = target.getBoundingClientRect();
  if (focused.bottom > panel.top - 8 && focused.top < panel.bottom &&
      focused.right > panel.left && focused.left < panel.right) {
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}

function updateBannerSpace(banner) {
  const space = banner.hidden ? 0 : window.innerHeight - banner.getBoundingClientRect().top;
  document.documentElement.style.setProperty('--banner-space', space + 'px');
  keepFocusVisible(banner, document.activeElement);
}

function flash(bad) {
  const f = document.getElementById('flash');
  const mode = state.settings.flash;
  if (!f || mode === 'off') return;
  // Keep closely spaced arrivals from restarting an active pulse sequence.
  const now = performance.now();
  if (now - lastFlash < 1600) return;
  lastFlash = now;
  f.className = '';
  void f.offsetWidth; // restart the animation
  f.className = (mode === 'strong' && !reducedMotion() ? 'flash-strong' : 'flash-soft') + (bad ? ' is-bad' : '');
}

async function notifySystem(text, kind) {
  const title = `Doko · ${alertTitle(kind)}`;
  if (native.isNative) { if (document.hidden && state.settings.notify !== false) native.notify(title, text, kind); return; }
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  const opts = { body: text, tag: 'doko-' + kind, silent: true, icon: '/icon.svg', lang: lang() };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void reg.showNotification(title, opts);
    new Notification(title, opts);
  } catch { /* some browsers only allow notifications from a service worker */ }
}

export function alertUser({ text, kind = 'bus', mood = 'alert', bad = false, quiet = false }) {
  const banner = document.getElementById('banner');
  const title = alertTitle(kind);
  document.getElementById('banner-face').innerHTML = dokoSvg(mood);
  document.getElementById('banner-icon').textContent = ALERT_ICONS[kind] || ALERT_ICONS.news;
  document.getElementById('banner-title').textContent = title;
  document.getElementById('banner-text').textContent = text;
  banner.classList.toggle('is-bad', bad);
  banner.hidden = false;
  updateBannerSpace(banner);
  if (!quiet) flash(bad);
  vibrate(kind);
  notifySystem(text, kind);
  announceNow(`${title}: ${text}`);
  addLog(kind, text);
  setTitleAlert(true);
  clearTimeout(hideTimer);
  const secs = +state.settings.bannerSeconds;
  if (secs > 0) hideTimer = setTimeout(dismissAlert, secs * 1000);
}

export function dismissAlert() {
  const banner = document.getElementById('banner');
  const hadFocus = banner.contains(document.activeElement);
  banner.hidden = true;
  updateBannerSpace(banner);
  document.getElementById('sr-alert').textContent = '';
  setTitleAlert(false);
  if (hadFocus) {
    const target = focusBeforeBanner?.isConnected ? focusBeforeBanner : document.getElementById('main');
    target?.focus();
  }
  focusBeforeBanner = null;
}

export function initBanner() {
  const banner = document.getElementById('banner');
  new ResizeObserver(() => updateBannerSpace(banner)).observe(banner);
  document.getElementById('banner-ok').addEventListener('click', dismissAlert);
  document.addEventListener('focusin', e => {
    if (banner.contains(e.target) && e.relatedTarget instanceof HTMLElement && !banner.contains(e.relatedTarget)) {
      focusBeforeBanner = e.relatedTarget;
    }
    keepFocusVisible(banner, e.target);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && !banner.hidden) dismissAlert();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.getElementById('banner').hidden) setTitleAlert(false); });
}

// ------------------------------------------------------------ notifications permission
export async function registerWorker() {
  if (native.isNative) return native.init(); // the app has its own notifications, no service worker needed
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  try { await navigator.serviceWorker.register('/sw.js'); } catch { /* optional */ }
}
export async function notificationStatus() {
  if (native.isNative) return native.notifyPermission();
  return 'Notification' in window ? Notification.permission : 'unsupported';
}
export async function requestNotifications() {
  if (native.isNative) return native.requestNotifyPermission();
  if (!('Notification' in window)) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

// ------------------------------------------------------------ watches
// arrival watch: {id, kind:'arrival', stop, stopName, lineId, lineCode, routes:[routeCode], to, threshold, fired:[veh], last}
// lift watch:    {id, kind:'lift', station, status, seenReports:[reportId], crowd: number of rider reports now}
// line watch:    {id, kind:'line', line, mode:'bus'|'metro', lastText}   every sensor event on a line (demo)
// metro watch:   {id, kind:'metro', station, stationName, dir, to, threshold, fired:[trainId], last}   (demo)
export const arrivalWatches = () => state.watches.filter(w => w.kind === 'arrival');
export const findArrivalWatch = (stop, lineId) => state.watches.find(w => w.kind === 'arrival' && w.stop === String(stop) && w.lineId === lineId);
export function addArrivalWatch({ stop, stopName, lineId, lineCode, routes, to, threshold }) {
  const w = { id: uid(), kind: 'arrival', stop: String(stop), stopName, lineId, lineCode, routes: routes.map(String), to,
    threshold: +threshold || state.settings.threshold, fired: [], last: null, created: Date.now() };
  state.watches.push(w);
  save('watches');
  requestTick();
  return w;
}
export function removeWatch(id) {
  state.watches = state.watches.filter(w => w.id !== id);
  save('watches');
}
export const normStation = s => stripAccents(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const findLiftWatch = station => state.watches.find(w => w.kind === 'lift' && normStation(w.station) === normStation(station));
/** `reportIds`: rider reports already on screen when the rider starts watching; they don't alert again. */
export function addLiftWatch(station, status, reportIds = []) {
  state.watches.push({ id: uid(), kind: 'lift', station, status, seenReports: [...reportIds], crowd: reportIds.length, created: Date.now() });
  save('watches');
  requestTick();
}

export const findLineWatch = line => state.watches.find(w => w.kind === 'line' && w.line === line);
export function addLineWatch(line, mode) {
  state.watches.push({ id: uid(), kind: 'line', line, mode, lastText: '', created: Date.now() });
  save('watches');
  requestTick();
}
export const findMetroWatch = (station, dir) => state.watches.find(w => w.kind === 'metro' && w.station === station && w.dir === dir);
export function addMetroWatch({ station, stationName, dir, to, threshold }) {
  state.watches.push({ id: uid(), kind: 'metro', station, stationName, dir, to, threshold: +threshold || state.settings.threshold,
    fired: [], last: null, created: Date.now() });
  save('watches');
  requestTick();
}

// ------------------------------------------------------------ the engine
let timer = null, running = false, failures = 0, problemShown = false, lastLift = 0, lastNews = 0;
let tickQueued = false;

function requestTick() {
  if (tickQueued) return;
  tickQueued = true;
  setTimeout(() => { tickQueued = false; tick(); }, 300);
}

async function checkArrivals() {
  const watches = arrivalWatches();
  if (!watches.length) { failures = 0; return; }
  let anyOk = false, anyFail = false;
  for (const stop of new Set(watches.map(w => w.stop))) {
    try {
      const r = await getArrivals(stop);
      anyOk = true;
      for (const w of arrivalWatches().filter(x => x.stop === stop)) {
        const mine = r.data.filter(a => w.routes.includes(a.route));
        w.last = { min: mine.length ? mine[0].min : null, at: r.fetchedAt, stale: r.stale, err: false };
        if (r.stale) continue;
        const hit = mine.find(a => a.min <= w.threshold && !w.fired.includes(a.veh));
        if (hit) {
          w.fired.push(hit.veh);
          alertUser({ kind: 'bus', mood: 'alert',
            text: t('alertBus', { line: w.lineId, to: w.to, stop: w.stopName, eta: etaText(hit.min) }) });
          removeWatch(w.id); // one alert per request: the rider re-arms it if they want the next bus
        } else if (state.settings.srAnnounce && mine.length && w.lastAnnounced !== mine[0].min && mine[0].min <= w.threshold + 3) {
          w.lastAnnounced = mine[0].min;
          announce(`${w.lineId}: ${etaText(mine[0].min)}`);
        }
      }
    } catch (e) {
      anyFail = true;
      for (const w of watches.filter(x => x.stop === stop)) w.last = { ...(w.last || {}), err: true };
    }
  }
  if (anyFail && !anyOk) failures++; else if (anyOk) failures = 0;
  if (failures >= 3 && !problemShown) {
    problemShown = true;
    alertUser({ kind: 'problem', mood: 'oops', bad: true, text: t('alertProblem') });
  } else if (failures === 0 && problemShown) {
    problemShown = false;
    alertUser({ kind: 'news', mood: 'happy', quiet: true, text: t('alertRecovered') });
  }
  save();
}

const liftStatusText = s => t({ ok: 'stOk', warning: 'stWarning', error: 'stError' }[s] || 'stUnknown');
async function checkLifts(force) {
  if (demoData) return; // the demo's lift and escalator sensors report changes themselves (checkSensors)
  const watches = state.watches.filter(w => w.kind === 'lift');
  if (!watches.length || (!force && Date.now() - lastLift < 170e3)) return;
  lastLift = Date.now();
  try {
    const r = await getLifts(true);
    const stations = r.data.lines.flatMap(l => l.stations);
    for (const w of watches) {
      const st = stations.find(s => normStation(s.name) === normStation(w.station));
      if (!st || st.status === w.status) continue;
      const worse = ['ok', 'unknown', 'warning', 'error'].indexOf(st.status) > ['ok', 'unknown', 'warning', 'error'].indexOf(w.status);
      w.status = st.status;
      alertUser({ kind: 'lift', mood: worse ? 'oops' : 'happy', bad: worse,
        text: t('liftChanged', { station: w.station, status: liftStatusText(st.status) }) });
    }
    save();
  } catch { /* try again next round */ }
}

// Rider reports (Waze-style, see docs/doko-crowdsourcing.md) for watched stations. They alert as
// "not confirmed" and never change the STASY status stored on the watch.
async function checkReports() {
  const watches = state.watches.filter(w => w.kind === 'lift');
  if (!watches.length) return;
  let r;
  try { r = await getReports(); } catch { return; /* try again next round */ }
  const active = Array.isArray(r.data?.active) ? r.data.active : [];
  const cleared = Array.isArray(r.data?.cleared) ? r.data.cleared : [];
  const what = x => t('crowdKind_' + x.kind);
  for (const w of watches) {
    const here = active.filter(x => normStation(x.station) === normStation(w.station));
    w.crowd = here.length;
    if (!Array.isArray(w.seenReports)) { w.seenReports = here.map(x => x.id); continue; } // watch from before reports existed
    for (const x of here) {
      if (w.seenReports.includes(x.id)) continue;
      w.seenReports.push(x.id);
      if (state.reportVotes[x.id]) continue; // this phone sent it or already answered it
      alertUser({ kind: 'lift', mood: 'oops', bad: true, text: t('crowdAlertNew', { station: w.station, what: what(x) }) });
    }
    for (const c of cleared) {
      if (!w.seenReports.includes(c.id)) continue;
      w.seenReports = w.seenReports.filter(id => id !== c.id);
      if (state.reportVotes[c.id] === 'no') continue; // this phone said it works, so it knows
      alertUser({ kind: 'lift', mood: 'happy', text: t('crowdAlertFixed', { station: w.station, what: what(c) }) });
    }
    const live = new Set(here.map(x => x.id));
    w.seenReports = w.seenReports.filter(id => live.has(id)); // expired reports go quietly
  }
  forgetOldVotes(active, cleared);
  save();
}
/** Drops this phone's answers for reports the server no longer knows about. Returns true if any were dropped. */
export function forgetOldVotes(active, cleared) {
  const known = new Set([...active, ...cleared].map(x => x.id));
  let changed = false;
  for (const id of Object.keys(state.reportVotes)) if (!known.has(id)) { delete state.reportVotes[id]; changed = true; }
  return changed;
}

// ------------------------------------------------------------ virtual sensors (demo only, see sensors.py)
// Each sensor event alerts once, even when a ride and several watches all match it.
const alerted = new Set();
export const sensorSeen = id => alerted.has(id);
function markSensor(id) {
  alerted.add(id);
  if (alerted.size > 500) alerted.delete(alerted.values().next().value);
}
/** The Greek or English version of a {el, en} pair from the server. */
export const pickLang = o => (o && (o[lang()] || o.el)) || '';
export const sensorText = e => (e.kind === 'pa' ? t('paText', { source: pickLang(e.source), text: pickLang(e.text) }) : pickLang(e.text));
/** One alert for all the new events at once (a held train and its announcement arrive together), one line each. */
export function sensorAlert(events) {
  const list = [].concat(events).filter(e => !sensorSeen(e.id));
  if (!list.length) return;
  list.forEach(e => markSensor(e.id));
  const bad = list.some(e => e.level === 'bad');
  const good = list.every(e => e.level === 'good');
  alertUser({ kind: list.some(e => e.sensor === 'lift' || e.sensor === 'escalator') ? 'lift' : 'news',
    mood: bad ? 'oops' : good ? 'happy' : 'alert', bad, text: list.map(sensorText).join('\n') });
}

let sensorCursor = null; // the last event id seen; null = not read yet, so old events never alert
async function checkSensors() {
  if (!demoData) return;
  const watching = state.watches.some(w => w.kind === 'lift' || w.kind === 'line' || w.kind === 'metro');
  if (!watching) { sensorCursor = null; return; }
  let r;
  try { r = await getSensors(sensorCursor); } catch { return; /* try again next round */ }
  const d = r.data;
  // After a server restart the ids start again from 1: take the new ones as the baseline, without alerts.
  const fresh = sensorCursor !== null && d.lastId >= sensorCursor;
  const events = fresh ? d.events.filter(e => e.id > sensorCursor && !e.routine) : [];
  sensorCursor = d.lastId;
  for (const w of state.watches) {
    const last = w.kind === 'line' && events.filter(e => e.line === w.line).at(-1);
    if (last) w.lastText = last.text; // {el, en}: the tray shows it in the current language
  }
  sensorAlert(events.filter(e => state.watches.some(w => {
    if (w.kind === 'lift') return !!e.station && normStation(e.station) === normStation(w.station);
    if (w.kind === 'line') return e.line === w.line;
    return w.kind === 'metro' && (e.kind === 'held' || e.kind === 'released') && e.dir === w.dir;
  })));
  for (const w of state.watches) {
    if (w.kind === 'lift') {
      const st = d.metro.stations.find(s => normStation(s.key) === normStation(w.station));
      if (st) w.status = st.status;
    } else if (w.kind === 'metro') {
      const next = d.metro.stations.find(s => s.key === w.station)?.next?.[w.dir] || [];
      w.last = { min: next.length ? next[0].min : null, held: !!next[0]?.held };
      const hit = next.find(x => x.min <= w.threshold && !w.fired.includes(x.train));
      if (hit) {
        w.fired.push(hit.train);
        alertUser({ kind: 'train', mood: 'alert', text: t('alertMetro', { to: w.to, station: w.stationName, eta: etaText(hit.min) }) });
        removeWatch(w.id); // one alert per request, like a bus alert
      }
    }
  }
  save();
}

async function checkNews(force) {
  if (!state.settings.newsAlerts || (!force && Date.now() - lastNews < 9.5 * 60e3)) return;
  lastNews = Date.now();
  try {
    const [news, lines] = await Promise.all([getNews(lang()), getLines()]);
    const byNorm = linesIndex(lines);
    const first = state.seenNews.length === 0;
    const mine = new Set(state.favLines.map(l => l.id));
    for (const a of news.data) {
      if (state.seenNews.includes(a.id)) continue;
      state.seenNews.push(a.id);
      if (first) continue; // first run: remember what exists, alert only about new ones
      const hit = linesInText(a.title + ' ' + (a.blocks[0]?.text || ''), byNorm).find(id => mine.has(id));
      if (hit) alertUser({ kind: 'news', mood: 'alert', text: t('newsAlert', { line: hit, title: a.title }) });
    }
    save();
  } catch { /* try later */ }
}

let indexCache = null;
export function linesIndex(lines) {
  if (indexCache?.src === lines) return indexCache.map;
  const map = new Map(lines.groups.map(g => [g.norm, g]));
  indexCache = { src: lines, map };
  return map;
}

async function tick() {
  if (running) return;
  running = true;
  try {
    await checkArrivals();
    await checkLifts();
    await checkReports();
    await checkSensors();
    await checkNews();
  } finally {
    running = false;
    emit('tray');
  }
}

export function startEngine() {
  clearInterval(timer);
  const every = Math.max(10, +state.settings.refresh || 20) * 1000;
  timer = setInterval(tick, every);
  requestTick();
}
export function checkNow() { lastLift = 0; requestTick(); }
