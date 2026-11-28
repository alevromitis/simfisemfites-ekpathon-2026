import { h, icon, sr, fmtClock } from '../util.js';
import { t, lang } from '../i18n.js';
import { on, state, save } from '../store.js';
import { section, loadingBox, errorBox, announce, staleNote, externalLink, liveBar, ageText, nameNode } from '../ui.js';
import { demoData, getLifts, getReports, sendReport, voteReport } from '../api.js';
import { addLiftWatch, findLiftWatch, removeWatch, normStation, forgetOldVotes } from '../alerts.js';

const ST = {
  ok: ['✓', 'stOk'], warning: ['⚠', 'stWarning'], error: ['✕', 'stError'], unknown: ['?', 'stUnknown'],
  escalator: ['⚠', 'stEscalator'], // the demo's sensors also cover escalators, which STASY does not publish
};
/** The official (or sensor) status. With `source`, it says "STASY:" or "Sensors:" so it reads apart from rider reports next to it. */
const chip = (status, source = false) => {
  const [ico, key] = ST[status] || ST.unknown;
  return h('span', { class: 'chip st-' + (ST[status] ? status : 'unknown') }, icon(ico), ' ',
    source ? t(demoData ? 'sensorLabel' : 'stasyLabel') + ' ' : '', t(key));
};
/** In the demo the page is fed by virtual sensors, so some texts have a sensor version (key + '_s'). */
const ts = (key, vars) => t(demoData ? key + '_s' : key, vars);
const itemName = x => (lang() === 'en' && x.nameEn ? x.nameEn : x.name);
const itemIcon = (x, ok) => (x.kind === 'escalator' ? (ok ? '↗' : '✕') : ok ? '✓' : '✕');
const since = x => (!x.ok && x.since ? ` (${t('liftSince', { time: fmtClock(x.since) })})` : '');
const stationNode = s => (s.nameEn ? nameNode(s.name, s.nameEn) : s.name);
const lineName = l => (lang() === 'en' && l.nameEn ? l.nameEn : l.name);

// Rider reports: what can be reported, with a decorative icon.
const KINDS = [['lift', '🛗'], ['escalator', '↗'], ['closed', '⛔']];
const kindIcon = kind => (KINDS.find(([k]) => k === kind) || [null, '⚠'])[1];
const ageLabel = at => t('crowdAge', { age: ageText(Date.now() - at) });

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(ts('liftsTitle'));
  root.append(h('p', { class: 'lead' }, ts('liftsIntro')));
  root.append(h('p', { class: 'crowd-how' }, icon('👥'), ' ', ts('crowdHow')));
  const bar = liveBar({ onRefresh: () => load({ manual: true }), onPause: paused => { if (!paused) load({ manual: true }); } });
  const out = h('div', {}, loadingBox());
  root.append(bar.el, out);

  const bells = new Set();
  let reports = null;          // {active, cleared} from the server, or null if it could not be read
  const messages = new Map();  // station key -> {text, bad, at}: feedback shown next to the station
  const reportsFor = name => (reports?.active || []).filter(r => normStation(r.station) === normStation(name));

  function watchBtn(station, status) {
    const btn = h('button', { type: 'button', class: 'btn btn-small toggle', dataset: { station, key: 'watch:' + station } },
      h('span', { class: 'ico', 'aria-hidden': 'true' }), ' ', t('watchStation'), sr(' ' + t('watchStationFor', { station })));
    btn.addEventListener('click', () => {
      const w = findLiftWatch(station);
      if (w) removeWatch(w.id); else addLiftWatch(station, btn.dataset.status, reportsFor(station).map(r => r.id));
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

  // ------------------------------------------------------------ rider reports
  function say(station, text, bad = false) {
    messages.set(normStation(station), { text, bad, at: Date.now() });
    announce(text);
  }
  async function report(kind, station) {
    try {
      const r = await sendReport(kind, station);
      state.reportVotes[r.data.report.id] = 'yes'; // the reporter counts as the first "still broken"
      save();
      say(station, r.data.merged ? t('crowdAgreed') : t('crowdSent'));
    } catch (e) {
      say(station, e.kind === 'rate' ? t('crowdRate') : t('crowdFail'), true);
    }
    await load({ manual: true, force: false, quiet: true });
  }
  async function vote(r, answer, station) {
    try {
      const res = await voteReport(r.id, answer);
      state.reportVotes[r.id] = answer;
      save();
      say(station, res.data.cleared ? t('crowdCleared') : answer === 'yes' ? t('crowdVotedYes') : t('crowdVotedNo'));
    } catch (e) {
      say(station, t('crowdFail'), true);
    }
    await load({ manual: true, force: false, quiet: true });
  }

  let seq = 0;
  function reportItem(r, station) {
    const what = t('crowdKind_' + r.kind);
    const mine = state.reportVotes[r.id];
    const qid = 'crowd-q-' + (++seq);
    const btn = (answer, ico, text) => h('button', {
      type: 'button', class: 'btn btn-small toggle', 'aria-pressed': String(mine === answer),
      dataset: { key: `vote:${r.id}:${answer}` }, on: { click: () => vote(r, answer, station) },
    }, icon(ico), ' ', text, sr(' – ' + t('crowdFor', { what, station })));
    return h('li', { class: 'crowd' + (r.confirmed ? ' is-confirmed' : '') },
      h('p', { class: 'crowd-what' }, icon(kindIcon(r.kind)), ' ', what),
      h('p', { class: 'crowd-meta' }, icon('👥'), ' ', r.confirmed ? t('crowdConfirmed', { n: r.riders }) : t('crowdUnconfirmed'),
        ' · ', h('span', { dataset: { at: String(r.lastConfirmed) } }, ageLabel(r.lastConfirmed))),
      h('div', { class: 'crowd-vote', role: 'group', 'aria-labelledby': qid },
        h('span', { class: 'crowd-q', id: qid }, t('crowdStill_' + r.kind)),
        btn('yes', '✕', t('crowdYes')), btn('no', '✓', t('crowdNo'))));
  }
  function reportPanel(station) {
    return h('details', { class: 'report-panel', dataset: { key: 'panel:' + station } },
      h('summary', { dataset: { key: 'panel-summary:' + station } }, icon('📣'), ' ', t('crowdReport'),
        sr(' ' + t('watchStationFor', { station }))),
      h('p', { class: 'muted' }, ts('crowdReportHint')),
      h('ul', { class: 'report-options' }, KINDS.map(([kind, ico]) => h('li', {},
        h('button', { type: 'button', class: 'btn', dataset: { key: `report:${station}:${kind}` }, on: { click: () => report(kind, station) } },
          icon(ico), ' ', t('crowdKind_' + kind), sr(' – ' + t('watchStationFor', { station })))))));
  }
  function crowdBlock(station) {
    const reps = reportsFor(station);
    const msg = messages.get(normStation(station));
    return [
      reps.length ? h('ul', { class: 'crowd-list' }, reps.map(r => reportItem(r, station))) : null,
      msg && Date.now() - msg.at < 60e3 ? h('p', { class: 'crowd-msg' + (msg.bad ? ' is-bad' : '') }, icon(msg.bad ? '⚠' : '🎉'), ' ', msg.text) : null,
      reports ? reportPanel(station) : null,
    ];
  }

  // ------------------------------------------------------------ loading and rendering
  async function load({ manual = false, force = manual, quiet = false } = {}) {
    if (ctx.signal.aborted || (!manual && bar.isPaused())) return;
    let r;
    const crowd = getReports().then(x => x.data, () => null);
    try { r = await getLifts(force); }
    catch (e) { if (e.kind !== 'aborted') out.replaceChildren(errorBox(e, () => load({ manual: true }))); return; }
    reports = await crowd;
    if (ctx.signal.aborted) return;
    if (reports && forgetOldVotes(reports.active, reports.cleared)) save(); // write only when something changed
    bar.setUpdated(r.fetchedAt, r.stale);
    // Re-render only when something changed, and keep keyboard focus and open panels where they were.
    const visibleMessages = [...messages].filter(([, m]) => Date.now() - m.at < 60e3);
    const json = JSON.stringify([r.data.lines, r.stale, reports && reports.active, state.reportVotes, visibleMessages]);
    if (json === lastJson) {
      for (const el of out.querySelectorAll('[data-at]')) el.textContent = ageLabel(+el.dataset.at); // just the ages
      if (manual && !quiet) announce(lastSummary);
      return;
    }
    lastJson = json;
    const focused = out.contains(document.activeElement) ? document.activeElement : null;
    const keyed = focused?.closest('[data-key]');
    const refocus = focused && { key: keyed?.dataset.key, section: focused.closest('section')?.id,
      station: focused.closest('li[data-st]')?.dataset.st };
    const open = new Set([...out.querySelectorAll('details[open][data-key]')].map(d => d.closest('section')?.id + '|' + d.dataset.key));
    const lines = r.data.lines;
    const all = lines.flatMap(l => l.stations.flatMap(s => s.lifts));
    const down = all.filter(l => !l.ok).length;
    const lifts = all.filter(x => x.kind !== 'escalator'), escalators = all.filter(x => x.kind === 'escalator');
    const summaryText = escalators.length
      ? t('equipSummary', { lifts: lifts.filter(x => !x.ok).length, liftsTotal: lifts.length, esc: escalators.filter(x => !x.ok).length, escTotal: escalators.length })
      : t('liftsSummary', { down, total: all.length });
    const seenProblem = new Set();
    const problems = lines.flatMap(l => l.stations
      .filter(s => s.status === 'warning' || s.status === 'error' || s.status === 'escalator' || reportsFor(s.name).length).map(s => ({ s, l })))
      .filter(({ s }) => !seenProblem.has(s.name) && seenProblem.add(s.name));
    const crowdCount = reports?.active.length || 0;

    out.replaceChildren(...[ // replaceChildren would print null as text, so drop the empty slots
      r.stale ? staleNote(r.fetchedAt) : '',
      h('p', { class: 'summary' + (down ? ' has-problems' : '') }, icon(down ? '⚠' : '✓'), ' ', summaryText),
      crowdCount ? h('p', { class: 'summary-crowd' }, icon('👥'), ' ', ts('crowdSummaryLine', { n: crowdCount })) : null,
      reports ? null : h('p', { class: 'notice notice-warn' }, icon('⚠'), ' ', t('crowdUnavailable')),
      section(t('liftsProblems'), { id: 'lift-problems' },
        problems.length ? h('ul', { class: 'station-list' }, problems.map(({ s, l }) => h('li', { dataset: { st: s.name } },
          h('p', { class: 'station-name' }, h('strong', {}, stationNode(s)), ' ', h('span', { class: 'muted' }, `(${t('lineN', { id: l.id })})`)),
          chip(s.status, reportsFor(s.name).length > 0),
          s.lifts.some(x => !x.ok) ? h('ul', { class: 'lift-list' }, s.lifts.filter(x => !x.ok).map(x => h('li', { class: 'lift-down' }, icon('✕'), ' ', itemName(x), ': ', t('liftDown'), since(x)))) : null,
          watchBtn(s.name, s.status),
          crowdBlock(s.name))))
          : h('p', {}, icon('🎉'), ' ', t('liftsNoProblems'))),
      ...lines.map(l => section(t('liftsLine', { id: l.id, name: lineName(l) }), { id: 'lift-line-' + l.id },
        h('ul', { class: 'station-list' }, l.stations.map(s => h('li', { dataset: { st: s.name } },
          h('p', { class: 'station-name' }, h('strong', {}, stationNode(s))), chip(s.status, reportsFor(s.name).length > 0),
          s.lifts.length ? h('details', { dataset: { key: 'lifts:' + s.name } },
            h('summary', { dataset: { key: 'lifts-summary:' + s.name } }, ts('liftsDetails', { n: s.lifts.length })),
            h('ul', { class: 'lift-list' }, s.lifts.map(x => h('li', { class: x.ok ? 'lift-ok' : 'lift-down' },
              icon(itemIcon(x, x.ok)), ' ', itemName(x), ': ', x.ok ? t('liftOk') : t('liftDown'), since(x))))) : null,
          watchBtn(s.name, s.status),
          crowdBlock(s.name)))))),
      r.data.source ? h('p', { class: 'muted' }, externalLink(r.data.source, t('liftsSource'))) : null,
    ].filter(Boolean));
    sync();
    for (const d of out.querySelectorAll('details[data-key]')) {
      if (open.has(d.closest('section')?.id + '|' + d.dataset.key)) d.open = true;
    }
    lastSummary = summaryText + (crowdCount ? ' ' + ts('crowdSummaryLine', { n: crowdCount }) : '');
    if (manual && !quiet) announce(lastSummary);
    if (refocus) {
      const sec = refocus.section && document.getElementById(refocus.section);
      const byKey = scope => scope && refocus.key && [...scope.querySelectorAll('[data-key]')].find(x => x.dataset.key === refocus.key);
      // Same control in the same section; else the same station's alert button; else the page title.
      const stationLi = sec && [...sec.querySelectorAll('li[data-st]')].find(li => li.dataset.st === refocus.station);
      const el = byKey(sec) || byKey(out) || stationLi?.querySelector('[data-station]');
      (el || document.getElementById('page-title'))?.focus({ preventScroll: true });
    }
  }
  let lastJson = '', lastSummary = '';
  await load();
  if (ctx.signal.aborted) return;
  // Rider reports change faster than STASY's page: check them at the app's refresh rate.
  // getLifts keeps STASY's answer for 3 minutes, so this does not poll STASY more often.
  const timer = setInterval(() => load(), Math.max(10, +state.settings.refresh || 20) * 1000);
  ctx.onCleanup(() => clearInterval(timer));
}
