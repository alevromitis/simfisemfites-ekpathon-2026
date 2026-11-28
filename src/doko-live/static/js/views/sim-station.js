import { getSimStation, simStationEnabled } from '../api.js';
import { alertUser } from '../alerts.js';
import { lang, t } from '../i18n.js';
import { liveBar, section } from '../ui.js';
import { h } from '../util.js';

const POLL_MS = 1000;
const STALE_MS = 5000;

export async function render(ctx) {
  const { root, signal } = ctx;
  ctx.heading(t('simStationTitle'));
  if (!simStationEnabled) {
    root.append(h('p', {}, t('simStationDisabled')));
    return;
  }

  let watching = false;
  let pending = false;
  let snapshot = null;
  let sequence = null;
  let advancedAt = null;
  let lastUpdate = null;
  let cursor = null;
  const startedAt = performance.now();

  const bar = liveBar({
    onRefresh: () => refresh(true),
    onPause: paused => {
      cursor = null;
      if (paused) status('paused'); else refresh();
    },
  });
  const feedStatus = h('p', { role: 'status' });
  const closure = h('p', { class: 'notice notice-warn', hidden: true }, t('simStationClosed'));
  const board = h('ul', { id: 'sim-messages' });
  const noMessages = h('p', { class: 'muted', hidden: true }, t('simStationNoMessages'));
  const arrivals = h('div', { id: 'sim-approaching' });
  const watch = h('button', { type: 'button', class: 'btn toggle', 'aria-pressed': 'false',
    'aria-describedby': 'sim-watch-hint' }, t('simStationWatch'));
  watch.addEventListener('click', () => {
    watching = !watching;
    cursor = null;
    watch.setAttribute('aria-pressed', String(watching));
    if (watching) refresh();
  });

  root.append(h('p', { class: 'lead' }, t('simStationIntro')), bar.el, feedStatus, closure,
    section(t('simStationBoard'), { id: 'sim-board' }, board, noMessages),
    section(t('simStationArrivals'), { id: 'sim-arrivals' }, arrivals, watch,
      h('p', { class: 'hint', id: 'sim-watch-hint' }, t('simStationWatchHint'))));
  status('simStationWaiting');

  function status(key) {
    const text = t(key);
    if (feedStatus.textContent !== text) feedStatus.textContent = text;
  }

  // Update rows by message key without replacing the list or surrounding controls.
  const messageRows = new Map();
  function renderBoard(messages) {
    const keys = new Set(messages.map(message => message.key));
    for (const [key, row] of messageRows) {
      if (keys.has(key)) continue;
      row.remove();
      messageRows.delete(key);
    }
    messages.forEach((message, index) => {
      const greek = lang() === 'el' && message.text_el;
      const textLanguage = greek ? 'el' : 'en';
      let row = messageRows.get(message.key);
      if (!row) {
        row = h('li', { dataset: { key: message.key } }, h('strong', {}), h('span', {}));
        messageRows.set(message.key, row);
      }
      const [label, body] = row.children;
      const warning = message.severity === 'warn' ? `${t('simStationWarning')} ` : '';
      const text = greek || message.text;
      if (label.textContent !== warning) label.textContent = warning;
      if (body.lang !== textLanguage) body.lang = textLanguage;
      if (body.textContent !== text) body.textContent = text;
      const next = board.children[index];
      if (row !== next) board.insertBefore(row, next ?? null);
    });
    noMessages.hidden = messages.length > 0;
  }

  let arrivalText = '';
  function renderArrivals(approaching) {
    const lines = approaching?.map(a => t('simStationEta', { line: a.line, vehicle: a.vehicle, seconds: a.eta_s }));
    const key = JSON.stringify(lines);
    if (key === arrivalText) return;
    arrivalText = key;
    arrivals.replaceChildren(lines?.length
      ? h('ul', {}, lines.map(line => h('li', {}, line)))
      : h('p', { class: 'muted' }, t(lines ? 'simStationNoArrivals' : 'simStationArrivalsWaiting')));
  }

  async function refresh(manual = false) {
    if (signal.aborted || pending || (bar.isPaused() && !manual)) return;
    pending = true;
    try {
      const { data, fetchedAt } = await getSimStation(signal);
      if (signal.aborted || (bar.isPaused() && !manual)) return;
      const now = performance.now();
      if (advancedAt !== null && now - advancedAt >= STALE_MS) cursor = null;
      if (!data.snapshot || snapshot === null || data.snapshot < snapshot || data.sequence < sequence) {
        advancedAt = null;
        cursor = null;
      } else if (data.snapshot > snapshot) {
        advancedAt = now;
      }
      if (data.snapshot && data.snapshot !== snapshot) lastUpdate = fetchedAt;
      snapshot = data.snapshot;
      sequence = data.sequence;
      const fresh = advancedAt !== null && now - advancedAt < STALE_MS;
      if (lastUpdate !== null) bar.setUpdated(lastUpdate, !fresh);
      if (bar.isPaused()) status('paused');
      else if (fresh) status('simStationLive');
      else if (now - startedAt < STALE_MS) status('simStationWaiting');
      else status('simStationStale');
      closure.hidden = data.open;
      renderBoard(data.messages.filter(message => message.valid_until > data.asOf));
      renderArrivals(fresh ? data.approaching : null);

      if (!fresh || !watching || bar.isPaused() || !data.open) {
        cursor = null;
        return;
      }
      // Establish a baseline on watch start or recovery. A poll may replay old events.
      const nextCursor = Math.max(cursor ?? 0, ...data.events.map(event => event.id));
      const alerts = cursor === null ? [] : data.events.filter(event =>
        event.id > cursor && event.push && event.valid_until > data.asOf);
      cursor = nextCursor;
      if (alerts.length) {
        alertUser({ kind: 'train', text: alerts.map(event => t('simStationAlert', event)).join('\n') });
      }
    } catch {
      if (signal.aborted || (bar.isPaused() && !manual)) return;
      advancedAt = null;
      cursor = null;
      if (lastUpdate !== null) bar.setUpdated(lastUpdate, true);
      status(bar.isPaused() ? 'paused' : 'simStationStale');
      renderArrivals(null);
    } finally {
      pending = false;
    }
  }

  const timer = setInterval(refresh, POLL_MS);
  const reconnect = () => refresh();
  window.addEventListener('online', reconnect);
  document.addEventListener('visibilitychange', reconnect);
  ctx.onCleanup(() => {
    clearInterval(timer);
    window.removeEventListener('online', reconnect);
    document.removeEventListener('visibilitychange', reconnect);
  });
  await refresh();
}
