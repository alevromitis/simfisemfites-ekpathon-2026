// Everything Doko remembers lives in localStorage, in this browser only.
// Every access is wrapped: private mode or a full disk must never break the app.

let storageKey = 'doko.v1';
export const DEFAULT_SETTINGS = {
  lang: 'el',
  theme: 'auto',        // auto | light | dark | contrast
  textSize: 100,        // percent
  nameCase: 'auto',     // auto | normal | caps
  motion: 'auto',       // auto | reduce | full
  showMap: true,
  flash: 'soft',        // off | soft | strong
  vibrate: true,
  bannerSeconds: 0,     // 0 = stays until dismissed
  threshold: 3,         // minutes
  refresh: 20,          // seconds between live updates
  srAnnounce: false,
  newsAlerts: true,
  demo: false,
  // "What do you need here?" (views/setup.js): needs, never a diagnosis. Comma-separated, e.g. "sound,stepfree".
  needs: '',
  setupSeen: false,     // the home page stops offering the setup once it was done or put off
};
export const hasNeed = need => String(state.settings?.needs || '').split(',').includes(need);

function read() {
  try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { return {}; }
}

export const state = {};
export function loadState(demoData) {
  storageKey = demoData ? 'doko.demo.v1' : 'doko.v1';
  const raw = read();
  // Version 1 stored every setting, so an old default looked like a user choice.
  if (raw.v !== 2 && raw.settings) delete raw.settings.nameCase;
  Object.assign(state, {
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
    favStops: Array.isArray(raw.favStops) ? raw.favStops : [],
    favLines: Array.isArray(raw.favLines) ? raw.favLines : [],
    watches: Array.isArray(raw.watches) ? raw.watches : [],
    log: Array.isArray(raw.log) ? raw.log : [],
    seenNews: Array.isArray(raw.seenNews) ? raw.seenNews : [],
    // rider reports this phone sent or answered: {reportId: 'yes' | 'no'}
    reportVotes: raw.reportVotes && typeof raw.reportVotes === 'object' && !Array.isArray(raw.reportVotes) ? raw.reportVotes : {},
  });
}

const listeners = new Map();
export function on(topic, fn) {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic).add(fn);
  return () => listeners.get(topic).delete(fn);
}
export function emit(topic, payload) {
  for (const fn of listeners.get(topic) || []) {
    try { fn(payload); } catch (e) { console.error(e); }
  }
}

/** Writes everything at once (synchronously, so nothing is lost if the tab closes right after). */
export function save(topic) {
  try {
    // Store only settings that differ from the defaults, so improved defaults reach existing users.
    const changed = Object.fromEntries(Object.entries(state.settings).filter(([k, v]) => DEFAULT_SETTINGS[k] !== v));
    localStorage.setItem(storageKey, JSON.stringify({
      v: 2, settings: changed, favStops: state.favStops, favLines: state.favLines,
      watches: state.watches, log: state.log.slice(0, 50), seenNews: state.seenNews.slice(-300),
      reportVotes: Object.fromEntries(Object.entries(state.reportVotes).slice(-200)),
    }));
  } catch { /* storage full or blocked: keep working in memory */ }
  if (topic) emit(topic);
}

export function setSetting(key, value) {
  state.settings[key] = value;
  save('settings');
}

export function resetAll() {
  try { localStorage.removeItem(storageKey); } catch { /* ignore */ }
  // The random rider-report device ID too (api.js); a new one is made after the next reload.
  try { localStorage.removeItem('doko.device'); sessionStorage.removeItem('doko.device'); } catch { /* ignore */ }
  state.settings = { ...DEFAULT_SETTINGS };
  state.favStops = []; state.favLines = []; state.watches = []; state.log = []; state.seenNews = []; state.reportVotes = {};
  emit('settings'); emit('favs'); emit('watches'); emit('log');
}

// ------------------------------------------------------------ favourites
export const isFavStop = code => state.favStops.some(s => String(s.code) === String(code));
export function toggleFavStop(code, name) {
  if (isFavStop(code)) state.favStops = state.favStops.filter(s => String(s.code) !== String(code));
  else state.favStops.unshift({ code: String(code), name });
  save('favs');
  return isFavStop(code);
}
export const isFavLine = code => state.favLines.some(l => String(l.code) === String(code));
export function toggleFavLine(code, id, name) {
  if (isFavLine(code)) state.favLines = state.favLines.filter(l => String(l.code) !== String(code));
  else state.favLines.unshift({ code: String(code), id, name });
  save('favs');
  return isFavLine(code);
}

// ------------------------------------------------------------ alert history
export function addLog(kind, text) {
  state.log.unshift({ at: Date.now(), kind, text });
  state.log = state.log.slice(0, 50);
  save('log');
}
