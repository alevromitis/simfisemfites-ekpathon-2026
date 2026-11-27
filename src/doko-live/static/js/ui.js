// Shared, accessible building blocks used by every view.
import { h, sr, icon, niceName, splitRoute, fmtNumber, fmtClock } from './util.js';
import { t, lang } from './i18n.js';
import { state } from './store.js';
import { doko } from './mascot.js';

// ------------------------------------------------------------ live regions
// Both regions exist in index.html from the start, so screen readers register them.
let politeTimer;
/** Polite announcement (does not interrupt). Clearing first makes repeated messages re-announce. */
export function announce(text) {
  const el = document.getElementById('sr-status');
  if (!el) return;
  clearTimeout(politeTimer);
  el.textContent = '';
  politeTimer = setTimeout(() => { el.textContent = text; }, 120);
}
export function announceNow(text) {
  const el = document.getElementById('sr-alert');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => { el.textContent = text; }, 60);
}

// ------------------------------------------------------------ names
const caseMode = () => state.settings.nameCase;
export const nice = s => niceName(s, caseMode());

/**
 * A place or line name. Greek UI: the Greek name. English UI: the transliteration first, then
 * the Greek original marked lang="el" so a screen reader switches to a Greek voice for it.
 */
export function nameNode(gr, en, { tag = 'span', cls = '' } = {}) {
  const g = nice(gr), e = nice(en);
  if (lang() === 'en' && e && e !== g) {
    return h(tag, { class: cls }, e, ' ', h('span', { class: 'alt', lang: 'el' }, g));
  }
  return h(tag, { class: cls, lang: lang() === 'en' ? 'el' : null }, g || e);
}
/** Plain-text version for labels, titles and alerts. */
export function nameText(gr, en) {
  const g = nice(gr), e = nice(en);
  return lang() === 'en' && e ? e : g || e;
}
export function routeParts(gr, en) {
  const src = lang() === 'en' && en ? en : gr;
  const p = splitRoute(src);
  return { from: nice(p.from), to: nice(p.to || p.from), note: p.note };
}

export function lineBadge(id, { big = false } = {}) {
  const cls = ['badge'];
  if (/^[XΧ]/i.test(id)) cls.push('badge-x');
  if (big) cls.push('badge-big');
  return h('span', { class: cls.join(' ') }, sr(t('line') + ' '), id);
}

// ------------------------------------------------------------ formatting
export const etaText = min => t('inMinutes', { n: Math.max(0, Math.round(min)) });
export const clockIn = min => fmtClock(Date.now() + min * 60000);
export function distText(m) {
  if (!Number.isFinite(m)) return '';
  if (m < 950) return t('metres', { n: fmtNumber(Math.max(10, Math.round(m / 10) * 10), lang()) });
  return t('km', { n: fmtNumber(m / 1000, lang(), 1) });
}
export const walkMinutes = m => Math.max(1, Math.round(m / 75)); // ~4.5 km/h
export function compassText(deg) {
  const names = t('compass');
  return names[Math.round(deg / 45) % 8];
}
export function ageText(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 90 ? t('secondsAgo', { n: s }) : t('minutesAgo', { n: Math.round(s / 60) });
}

// ------------------------------------------------------------ blocks
export function section(title, { id, level = 2, cls = '' } = {}, ...kids) {
  const hid = id ? id + '-h' : 'h-' + Math.random().toString(36).slice(2, 8);
  return h('section', { class: 'card ' + cls, 'aria-labelledby': hid, id },
    h('h' + level, { id: hid }, title), ...kids);
}

export function loadingBox(text = t('loading')) {
  return h('div', { class: 'loading', role: 'status' }, doko('happy', 'mascot mascot-sm bob'), h('span', {}, text));
}

export function errorText(err) {
  switch (err?.kind) {
    case 'offline': return t('errOffline');
    case 'upstream': return t('errUpstream');
    case 'timeout': return t('errTimeout');
    case 'bad': return t('errBad');
    case 'server': return err.status ? t('errUpstream') : t('errServer');
    default: return t('errUpstream');
  }
}
export function errorBox(err, onRetry) {
  return h('div', { class: 'notice notice-bad', role: 'alert' },
    doko('oops', 'mascot mascot-sm'),
    h('div', {},
      h('p', { class: 'notice-title' }, t('errTitle')),
      h('p', {}, errorText(err)),
      onRetry ? h('button', { type: 'button', class: 'btn', on: { click: onRetry } }, icon('↻'), ' ', t('retry')) : null));
}
export function staleNote(fetchedAt) {
  return h('p', { class: 'notice notice-warn' }, icon('⚠'), ' ', t('stale', { time: fmtClock(fetchedAt) }));
}

export function externalLink(href, text, cls = '') {
  return h('a', { href, target: '_blank', rel: 'noopener noreferrer', class: cls },
    text, ' ', icon('↗'), sr(' ' + t('newTab')));
}

/** A toggle button with aria-pressed. The visible text is the accessible name (WCAG 2.5.3). */
export function toggleButton({ pressed, text, extra, iconOn = '★', iconOff = '☆', cls = 'btn', onToggle }) {
  const ico = icon(pressed ? iconOn : iconOff);
  const btn = h('button', { type: 'button', class: cls + ' toggle', 'aria-pressed': String(!!pressed) }, ico, ' ', text, extra ? sr(' ' + extra) : null);
  btn.addEventListener('click', () => {
    const next = onToggle(btn.getAttribute('aria-pressed') !== 'true');
    btn.setAttribute('aria-pressed', String(!!next));
    ico.textContent = next ? iconOn : iconOff;
  });
  return btn;
}

/**
 * Live data bar: "Updated 23:50:12", a refresh button and a pause toggle (WCAG 2.2.2).
 * Returns {el, setUpdated(ms, stale), isPaused()}.
 */
export function liveBar({ onRefresh, onPause }) {
  const time = h('span', { class: 'live-time' });
  const dot = h('span', { class: 'live-dot', 'aria-hidden': 'true' });
  let paused = false;
  const pauseBtn = h('button', { type: 'button', class: 'btn btn-quiet toggle', 'aria-pressed': 'false' }, icon('⏸'), ' ', t('pause'));
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    el.classList.toggle('is-paused', paused);
    announce(paused ? t('paused') : t('refresh'));
    onPause?.(paused);
  });
  const refreshBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('↻'), ' ', t('refresh'));
  refreshBtn.addEventListener('click', () => onRefresh?.(true));
  const el = h('div', { class: 'livebar' }, h('p', { class: 'live-status' }, dot, time), h('div', { class: 'live-actions' }, refreshBtn, pauseBtn));
  return {
    el,
    setUpdated(ms, stale) {
      time.textContent = t('updatedAt', { time: fmtClock(ms, true) });
      el.classList.toggle('is-stale', !!stale);
    },
    isPaused: () => paused,
  };
}

/** Moves focus to an element without scrolling surprises, making it focusable if needed. */
export function focusEl(el) {
  if (!el) return;
  if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'center', behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth' });
}
