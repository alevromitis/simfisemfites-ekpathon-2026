import { h, icon, sr } from '../util.js';
import { t } from '../i18n.js';
import { on } from '../store.js';
import { section, loadingBox, errorBox, announce, staleNote, externalLink, liveBar } from '../ui.js';
import { demoData, getLifts } from '../api.js';
import { addLiftWatch, findLiftWatch, removeWatch } from '../alerts.js';
import { fetchReports, reportList, reportForm } from '../reports.js';

const ST = {
  ok: ['✓', 'stOk'], warning: ['⚠', 'stWarning'], error: ['✕', 'stError'], unknown: ['?', 'stUnknown'],
};
const chip = status => {
  const [ico, key] = ST[status] || ST.unknown;
  return h('span', { class: 'chip st-' + status }, icon(ico), ' ', t(key));
};

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('liftsTitle'));
  if (!demoData) root.append(h('p', { class: 'lead' }, t('liftsIntro')));
  const bar = liveBar({ onRefresh: () => load(true), onPause: paused => { if (!paused) load(true); } });
  const out = h('div', {}, loadingBox());

  // ---------- rider reports for stations: they confirm STASY's list, or catch what it misses (escalators)
  let stationNames = [];
  const reports = reportList({ emptyText: t('reportsStationsNone'), load: async () => {
    const d = await fetchReports({}, { signal: ctx.signal });
    return { ...d, reports: d.reports.filter(r => r.target.type === 'station') };
  } });
  const form = reportForm({ emptyText: t('reportNoStation'), onSent: () => reports.refresh(),
    targets: () => stationNames.map(n => ({ value: n, label: n, target: { type: 'station', code: n } })) });
  root.append(bar.el, section(t('reportsStations'), { id: 'reports-stations' }, reports.el,
    h('details', { class: 'report-details' }, h('summary', {}, icon('📣'), ' ', t('reportProblem')), form.el)), out);

  const bells = new Set();
  function watchBtn(station, status) {
    const btn = h('button', { type: 'button', class: 'btn btn-small toggle', dataset: { station } },
      h('span', { class: 'ico', 'aria-hidden': 'true' }), ' ', t('watchStation'), sr(' ' + t('watchStationFor', { station })));
    btn.addEventListener('click', () => {
      const w = findLiftWatch(station);
      if (w) removeWatch(w.id); else addLiftWatch(station, btn.dataset.status);
      announce(w ? t('notifyOff', { line: station }) : `${t('watchStation')} ${t('watchStationFor', { station })}`);
      sync();
    });
    btn.dataset.status = status;
    bells.add(btn);
    return btn;
  }
  function sync() {
    for (const b of bells) {
      if (!b.isConnected) { bells.delete(b); continue; }
      const on = !!findLiftWatch(b.dataset.station);
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('.ico').textContent = on ? '🔔' : '🔕';
    }
  }
  ctx.onCleanup(on('watches', sync));

  async function load(manual) {
    if (ctx.signal.aborted || (!manual && bar.isPaused())) return;
    let r;
    try { r = await getLifts(manual); }
    catch (e) { if (e.kind !== 'aborted') out.replaceChildren(errorBox(e, () => load(true))); return; }
    if (ctx.signal.aborted) return;
    bar.setUpdated(r.fetchedAt, r.stale);
    if (manual) reports.refresh();
    stationNames = [...new Set(r.data.lines.flatMap(l => l.stations.map(s => s.name)))].sort((a, b) => a.localeCompare(b, 'el'));
    form.refresh();
    // Re-render only when something changed, and keep keyboard focus where it was.
    const json = JSON.stringify(r.data.lines) + r.stale;
    if (json === lastJson) { if (manual) announce(lastSummary); return; }
    lastJson = json;
    const focused = out.contains(document.activeElement) ? document.activeElement : null;
    const refocus = focused && { station: focused.closest('li')?.querySelector('[data-station]')?.dataset.station,
      section: focused.closest('section')?.id, tag: focused.tagName };
    const lines = r.data.lines;
    const all = lines.flatMap(l => l.stations.flatMap(s => s.lifts));
    const down = all.filter(l => !l.ok).length;
    const seenProblem = new Set();
    const problems = lines.flatMap(l => l.stations.filter(s => s.status === 'warning' || s.status === 'error').map(s => ({ s, l })))
      .filter(({ s }) => !seenProblem.has(s.name) && seenProblem.add(s.name));

    out.replaceChildren(
      r.stale ? staleNote(r.fetchedAt) : '',
      h('p', { class: 'summary' + (down ? ' has-problems' : '') }, icon(down ? '⚠' : '✓'), ' ', t('liftsSummary', { down, total: all.length })),
      section(t('liftsProblems'), { id: 'lift-problems' },
        problems.length ? h('ul', { class: 'station-list' }, problems.map(({ s, l }) => h('li', {},
          h('p', { class: 'station-name' }, h('strong', {}, s.name), ' ', h('span', { class: 'muted' }, `(${t('lineN', { id: l.id })})`)), chip(s.status),
          h('ul', { class: 'lift-list' }, s.lifts.filter(x => !x.ok).map(x => h('li', { class: 'lift-down' }, icon('✕'), ' ', x.name, ': ', t('liftDown')))),
          watchBtn(s.name, s.status))))
          : h('p', {}, icon('🎉'), ' ', t('liftsNoProblems'))),
      ...lines.map(l => section(t('liftsLine', { id: l.id, name: l.name }), { id: 'lift-line-' + l.id },
        h('ul', { class: 'station-list' }, l.stations.map(s => h('li', {},
          h('p', { class: 'station-name' }, h('strong', {}, s.name)), chip(s.status),
          s.lifts.length ? h('details', {}, h('summary', {}, t('liftsDetails', { n: s.lifts.length })),
            h('ul', { class: 'lift-list' }, s.lifts.map(x => h('li', { class: x.ok ? 'lift-ok' : 'lift-down' },
              icon(x.ok ? '✓' : '✕'), ' ', x.name, ': ', x.ok ? t('liftOk') : t('liftDown'))))) : null,
          watchBtn(s.name, s.status)))))),
      r.data.source ? h('p', { class: 'muted' }, externalLink(r.data.source, t('liftsSource'))) : null);
    sync();
    lastSummary = t('liftsSummary', { down, total: all.length });
    if (manual) announce(lastSummary);
    if (refocus) {
      const sec = refocus.section && document.getElementById(refocus.section);
      const btn = sec && [...sec.querySelectorAll('[data-station]')].find(b => b.dataset.station === refocus.station);
      const el = refocus.tag === 'SUMMARY' ? btn?.closest('li')?.querySelector('summary') : btn;
      (el || document.getElementById('page-title'))?.focus({ preventScroll: true });
    }
  }
  let lastJson = '', lastSummary = '';
  await Promise.all([load(false), reports.refresh()]);
  if (ctx.signal.aborted) return;
  const timer = setInterval(() => load(false), 180e3);
  const reportTimer = setInterval(() => { if (!bar.isPaused()) reports.refresh(); }, 60e3);
  ctx.onCleanup(() => { clearInterval(timer); clearInterval(reportTimer); });
}
