// Doko app shell: settings → page, header/nav/footer, the "keeping an eye out" tray, and the router.
import { state, on, setSetting, loadState, save } from './store.js';
import { setLang, t, lang } from './i18n.js';
import { h, $, icon, sr } from './util.js';
import { announce, errorBox, distText, etaText, focusEl } from './ui.js';
import { initBanner, startEngine, setBaseTitle, registerWorker, removeWatch, pickLang } from './alerts.js';
import { activeTrip, stopTrip } from './trip.js';
import { doko } from './mascot.js';
import { demoData, detectDemo } from './api.js';

const ROUTES = [
  [/^$/, 'home'], [/^nearby$/, 'nearby'], [/^lines$/, 'lines'], [/^line\/(\d{1,9})$/, 'line'],
  [/^route\/(\d{1,9})$/, 'route'], [/^stop\/(\d{1,9})$/, 'stop'], [/^schedule\/(\d{1,9})$/, 'schedule'],
  [/^plan$/, 'plan'], [/^news$/, 'news'], [/^lifts$/, 'lifts'], [/^sensors$/, 'sensors'], [/^settings$/, 'settings'],
  [/^setup$/, 'setup'], [/^help$/, 'help'],
  [/^sim-station$/, 'sim-station'],
];
const NAV = [
  ['', 'navHome', ['home']],
  ['nearby', 'navNearby', ['nearby', 'stop']],
  ['lines', 'navLines', ['lines', 'line', 'route', 'schedule']],
  ['plan', 'navPlan', ['plan']],
  ['news', 'navNews', ['news']],
  ['lifts', 'navLifts', ['lifts']],
  ['sensors', 'navSensors', ['sensors']],
  ['help', 'navHelp', ['help']],
  ['settings', 'navSettings', ['settings', 'setup']],
];
// The demo runs on virtual sensors only: it has a Sensors page and no ΟΑΣΑ announcements feed.
const navItems = () => NAV.filter(([path]) => (demoData ? path !== 'news' : path !== 'sensors'));

// ------------------------------------------------------------ settings → page
const mqMotion = matchMedia('(prefers-reduced-motion: reduce)');
export function applySettings() {
  const s = state.settings;
  setLang(s.lang);
  const root = document.documentElement;
  root.lang = s.lang;
  if (s.theme === 'auto') delete root.dataset.theme; else root.dataset.theme = s.theme;
  root.style.fontSize = `${Math.max(100, Math.min(250, +s.textSize || 100))}%`;
  root.dataset.motion = s.motion === 'reduce' || (s.motion === 'auto' && mqMotion.matches) ? 'reduce' : 'full';
  root.dataset.demo = s.demo ? 'on' : 'off';
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('appTagline'));
  updateNarrow();
}

// ------------------------------------------------------------ shell
function renderShell() {
  $('#skip').textContent = t('skip');
  $('#skip').onclick = e => { e.preventDefault(); const m = $('#main'); m.focus(); m.scrollIntoView(); };
  $('#banner-label').textContent = t('alertLabel');
  $('#banner-ok').textContent = t('ok');
  $('#demo-notice').hidden = !demoData;
  $('#demo-notice').textContent = demoData ? t('demoNotice') : '';

  const langBtn = h('button', { type: 'button', class: 'btn btn-quiet lang-btn', lang: t('otherLangCode'),
    title: t('otherLangHint') }, t('otherLang'));
  langBtn.addEventListener('click', () => {
    setSetting('lang', t('otherLangCode'));
    applySettings(); renderShell(); route(); renderTray();
    announce(lang() === 'en' ? 'English' : 'Ελληνικά');
  });
  const net = h('p', { class: 'net', id: 'net' });
  $('#site-header').replaceChildren(
    h('a', { class: 'brand', href: '#/' }, doko('happy', 'mascot mascot-brand'),
      h('span', { class: 'brand-name' }, 'Doko')),
    h('div', { class: 'header-tools' }, net, langBtn));
  updateNet(false);

  // On narrow screens (relative to the chosen text size) the menu folds behind a disclosure button.
  const nav = $('#site-nav');
  nav.setAttribute('aria-label', t('navLabel'));
  nav.classList.remove('open');
  const menuBtn = h('button', { type: 'button', class: 'btn menu-btn', 'aria-expanded': 'false', 'aria-controls': 'nav-list' },
    icon('☰'), ' ', t('menu'));
  menuBtn.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  nav.onkeydown = e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { e.preventDefault(); closeMenu(); menuBtn.focus(); }
  };
  const links = navItems().map(([path, key]) => {
    const a = h('a', { href: '#/' + path, dataset: { nav: path } }, t(key));
    a.addEventListener('click', e => {
      if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
          !nav.classList.contains('open') || current.hash !== a.hash) return;
      e.preventDefault();
      closeMenu();
      $('#page-title')?.focus();
    });
    return h('li', {}, a);
  });
  nav.replaceChildren(menuBtn, h('ul', { id: 'nav-list', role: 'list' }, links));
  if (current.name) updateNav(current.name);

  $('#site-footer').replaceChildren(
    h('p', {}, t(demoData ? 'demoAbout' : 'about')),
    demoData ? '' : h('p', { class: 'muted' }, 'ΟΑΣΑ telematics · oasa.gr · stasy.gr · © OpenStreetMap')); // '' not null: replaceChildren prints null
}

function closeMenu() {
  const nav = $('#site-nav');
  nav.classList.remove('open');
  nav.querySelector('.menu-btn')?.setAttribute('aria-expanded', 'false');
}
function updateNarrow() {
  const scale = Math.max(100, +state.settings.textSize || 100) / 100;
  const narrow = innerWidth < 820 * scale;
  const active = document.activeElement;
  const nav = $('#site-nav');
  document.documentElement.dataset.narrow = narrow ? 'yes' : 'no';
  document.documentElement.dataset.tight = innerWidth < 440 * scale ? 'yes' : 'no';
  if (narrow && !nav.classList.contains('open') && active.closest?.('#nav-list')) nav.querySelector('.menu-btn')?.focus();
  if (!narrow && active.matches?.('.menu-btn')) (nav.querySelector('[aria-current]') || nav.querySelector('a'))?.focus();
}

function updateNav(name) {
  for (const a of document.querySelectorAll('#site-nav a')) {
    const item = NAV.find(n => n[0] === a.dataset.nav);
    if (item && item[2].includes(name)) a.setAttribute('aria-current', item[2][0] === name ? 'page' : 'location'); else a.removeAttribute('aria-current');
  }
}

function updateNet(speak) {
  const el = $('#net');
  if (!el) return;
  if (demoData) { el.hidden = true; return; }
  const onLine = navigator.onLine !== false;
  el.className = 'net ' + (onLine ? 'is-on' : 'is-off');
  el.replaceChildren(icon(onLine ? '●' : '✕'), ' ', onLine ? t('online') : t('offline'));
  if (speak) announce(onLine ? t('online') : t('offlineLong'));
}
addEventListener('online', () => updateNet(true));
addEventListener('offline', () => updateNet(true));

// ------------------------------------------------------------ tray ("keeping an eye out")
// Updated in place, keyed by id, so a focused "Stop" button never loses focus on refresh.
function renderTray() {
  const tray = $('#tray');
  const watches = state.watches;
  const trip = activeTrip();
  if (!watches.length && !trip) {
    if (tray.contains(document.activeElement)) focusEl($('#page-title') || $('#main'));
    tray.hidden = true;
    tray.replaceChildren(h('h2', { id: 'tray-h' }, t('trayTitle')));
    return;
  }
  tray.hidden = false;
  let list = tray.querySelector('ul');
  if (!list || tray.dataset.lang !== lang()) {
    tray.dataset.lang = lang();
    tray.replaceChildren(h('h2', { id: 'tray-h' }, doko('alert', 'mascot mascot-xs'), ' ', t('trayTitle')), (list = h('ul', { class: 'tray-list' })));
  }
  const want = [];
  if (trip) want.push({ id: 'trip', trip });
  for (const w of watches) want.push({ id: w.id, w });
  const existing = new Map([...list.children].map(li => [li.dataset.id, li]));
  want.forEach((item, i) => {
    let li = existing.get(item.id);
    if (!li) {
      li = h('li', { dataset: { id: item.id } }, h('p', { class: 'tray-what' }), h('p', { class: 'tray-now' }),
        h('button', { type: 'button', class: 'btn btn-quiet' }));
      li.querySelector('button').addEventListener('click', () => {
        // Tolerance for error: ending a trip asks first; a stopped alert can be undone.
        if (item.id === 'trip') { if (confirm(t('tripStopConfirm'))) stopTrip(); return; }
        const w = state.watches.find(x => x.id === item.id);
        const what = li.querySelector('.tray-what')?.textContent || '';
        removeWatch(item.id);
        if (w) offerUndo(t('undoStopped', { what }), () => { state.watches.push(w); save('watches'); announce(t('undone')); });
      });
    }
    existing.delete(item.id);
    const [what, now, btn] = li.children;
    let whatText = '', nowText = '', btnText = t('stopWatching'), btnSr = '';
    if (item.trip?.type === 'ride') {
      const tr = item.trip, info = tr.info;
      whatText = `${t('tripTitle', { stop: tr.target.name })} · ${tr.label}`;
      nowText = !info ? t('loading') : info.error ? info.error : [
        t('tripLeft', { n: info.stopsLeft }),
        info.held ? t('rideHeld') : info.atStop ? t('doorsOpen') : info.next ? t('rideNext', { stop: info.next }) : '',
        tr.kind === 'bus' && !info.atStop ? t(info.stopRequested ? 'stopReqYes' : 'stopReqNo') : '',
        tr.kind === 'bus' && info.screen === 'off' ? t('screenOff') : '',
        info.caption ? t('rideCaption', { text: info.caption }) : '',
      ].filter(Boolean).join(' · ');
      btnText = t('tripStop');
    } else if (item.trip) {
      const tr = item.trip, info = tr.info;
      whatText = t('tripTitle', { stop: tr.target.name });
      nowText = !info ? t('tripWaiting') : info.error ? info.error
        : [t('tripLeft', { n: info.stopsLeft }), t('tripDist', { dist: distText(info.remaining) }),
           info.off ? t('tripOff', { dist: distText(info.off) }) : info.accuracy > 60 ? t('tripWeak', { m: Math.round(info.accuracy) }) : '']
          .filter(Boolean).join(' · ');
      btnText = t('tripStop');
    } else if (item.w.kind === 'arrival') {
      const w = item.w;
      whatText = t('watchArrival', { line: w.lineId, stop: w.stopName, n: w.threshold });
      nowText = !w.last ? t('loading') : w.last.err ? t('watchError') : w.last.min === null ? t('watchNoBus') : t('watchNow', { eta: etaText(w.last.min) });
      btnSr = t('stopWatchingFor', { what: `${w.lineId} · ${w.stopName}` });
    } else if (item.w.kind === 'line') {
      const w = item.w, line = t(w.mode === 'metro' ? 'lineMetro' : 'lineBus', { id: w.line });
      whatText = t('watchLineTray', { line });
      const last = typeof w.lastText === 'string' ? w.lastText : pickLang(w.lastText);
      nowText = last ? t('watchLineLast', { text: last }) : t('watchLineWaiting');
      btnSr = t('stopWatchingFor', { what: line });
    } else if (item.w.kind === 'metro') {
      const w = item.w;
      whatText = t('watchMetro', { station: w.stationName, to: w.to, n: w.threshold });
      nowText = !w.last ? t('loading') : w.last.min === null ? t('watchNoBus')
        : t('watchNow', { eta: etaText(w.last.min) }) + (w.last.held ? ' · ' + t('metroDelayed') : '');
      btnSr = t('stopWatchingFor', { what: `${w.stationName} → ${w.to}` });
    } else {
      whatText = t(demoData ? 'watchLift_s' : 'watchLift', { station: item.w.station });
      nowText = t({ ok: 'stOk', warning: 'stWarning', error: 'stError', escalator: 'stEscalator' }[item.w.status] || 'stUnknown');
      if (item.w.crowd > 0) nowText += ' · ' + t('crowdSummary', { n: item.w.crowd });
      btnSr = t('stopWatchingFor', { what: item.w.station });
    }
    if (what.textContent !== whatText) what.textContent = whatText;
    if (now.textContent !== nowText) now.textContent = nowText;
    const label = btnSr || btnText;
    if (btn.dataset.label !== label) {
      btn.dataset.label = label;
      btn.replaceChildren(icon('✕'), ' ', btnText, btnSr ? sr(' – ' + btnSr) : '');
    }
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
  });
  existing.forEach(li => {
    if (li.contains(document.activeElement)) focusEl(list.firstElementChild === li
      ? li.nextElementSibling?.querySelector('button') || $('#tray-h')
      : list.firstElementChild.querySelector('button'));
    li.remove();
  });
}
on('watches', renderTray);
on('tray', renderTray);

// ------------------------------------------------------------ undo
// Shown under the tray for 15 s after an alert is stopped. Focus moves to the button, so keyboard
// and screen-reader users can undo at once; the message is also announced.
let undoTimer;
function offerUndo(text, restore) {
  const box = $('#undo'), btn = $('#undo-btn');
  clearTimeout(undoTimer);
  $('#undo-text').textContent = text;
  btn.textContent = t('undo');
  box.hidden = false;
  const close = () => {
    clearTimeout(undoTimer);
    const hadFocus = box.contains(document.activeElement);
    box.hidden = true;
    btn.onclick = null;
    if (hadFocus) focusEl($('#tray:not([hidden]) button') || $('#page-title') || $('#main'));
  };
  btn.onclick = () => { restore(); close(); };
  announce(text);
  btn.focus();
  undoTimer = setTimeout(close, 15000);
}
on('trip', renderTray);

// ------------------------------------------------------------ router
let current = { name: '', ctrl: null, cleanup: [] };
let firstLoad = true;

export async function route() {
  // A plain "#id" is an in-page link (such as the skip link), not a page: just move focus there.
  if (location.hash && !location.hash.startsWith('#/')) {
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch { /* malformed in-page fragment */ }
    const target = document.getElementById(id);
    if (current.name) {
      history.replaceState(null, '', current.hash || '#/');
      if (target) { if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1'); target.focus(); }
      return;
    }
    history.replaceState(null, '', '#/');
  }
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, qs] = raw.split('?');
  let path = pathPart;
  try { path = decodeURIComponent(pathPart); } catch { /* keep raw */ }
  let name = 'notfound', params = [];
  for (const [re, n] of ROUTES) {
    const m = path.match(re);
    if (m) { name = n; params = m.slice(1); break; }
  }
  current.ctrl?.abort();
  for (const fn of current.cleanup) { try { fn(); } catch (e) { console.error(e); } }
  const ctrl = new AbortController();
  const cleanup = [];
  current = { name, ctrl, cleanup, hash: location.hash || '#/' };
  const main = $('#main');
  main.replaceChildren();
  main.setAttribute('aria-busy', 'true');
  updateNav(name);
  closeMenu();
  $('#sr-status').textContent = ''; // no stale announcements from the previous page
  const navigated = !firstLoad;
  firstLoad = false;

  const ctx = {
    root: main, params, query: new URLSearchParams(qs || ''), signal: ctrl.signal,
    onCleanup: fn => cleanup.push(fn),
    rerender: route,
    /** Creates the page heading, sets the document title and moves focus to it after navigation. */
    heading(text, ...extra) {
      const h1 = h('h1', { tabindex: '-1', id: 'page-title' }, text, ...extra);
      main.prepend(h1);
      setBaseTitle(`${typeof text === 'string' ? text : h1.textContent} · Doko`);
      if (navigated) { h1.focus({ preventScroll: true }); window.scrollTo(0, 0); }
      main.removeAttribute('aria-busy');
      return h1;
    },
    setTitle(text) { setBaseTitle(`${text} · Doko`); const h1 = $('#page-title'); if (h1 && h1.firstChild?.nodeType === 3) h1.firstChild.textContent = text; },
  };
  try {
    const mod = await import(`./views/${name}.js`);
    if (ctrl.signal.aborted) return;
    await mod.render(ctx);
  } catch (e) {
    if (ctrl.signal.aborted || e?.kind === 'aborted') return;
    console.error(e);
    if (!$('#page-title')) ctx.heading(t('errTitle'));
    main.append(errorBox(e, () => route()));
  } finally {
    if (!ctrl.signal.aborted) main.removeAttribute('aria-busy');
  }
}

/** Re-applies settings and redraws everything (after a language or reset change). */
export function relang() {
  applySettings();
  renderShell();
  renderTray();
  return route();
}

// ------------------------------------------------------------ start
await detectDemo();
loadState(demoData);
applySettings();
mqMotion.addEventListener?.('change', applySettings);
addEventListener('resize', updateNarrow);
renderShell();
initBanner();
renderTray();
on('settings', () => { applySettings(); });
addEventListener('hashchange', route);
route();
startEngine();
registerWorker();
