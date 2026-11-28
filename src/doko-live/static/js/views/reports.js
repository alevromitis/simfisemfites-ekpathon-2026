// Rider reports: what is open now (with vote buttons), a scorecard for operators, and the rules.
import { h, icon, fmtNumber, fmtDate } from '../util.js';
import { t, lang } from '../i18n.js';
import { section, loadingBox, errorBox, announce } from '../ui.js';
import { fetchReports, reportList, KINDS, kindText, targetText, relTime } from '../reports.js';

let tableN = 0;
/** An accessible data table: caption, column headers, row headers, and a keyboard-scrollable wrapper. */
function table(caption, cols, rows) {
  const cid = 'tcap-' + (++tableN);
  return h('div', { class: 'table-scroll', role: 'region', 'aria-labelledby': cid, tabindex: '0' },
    h('table', { class: 'data-table' },
      h('caption', { id: cid }, caption),
      h('thead', {}, h('tr', {}, cols.map(([label, num]) => h('th', { scope: 'col', class: num ? 'num' : null }, label)))),
      h('tbody', {}, rows.map(cells => h('tr', {}, cells.map((c, i) => i === 0
        ? h('th', { scope: 'row' }, c)
        : h('td', { class: cols[i][1] ? 'num' : null }, c)))))));
}

function scorecard(reports, days) {
  const n = x => fmtNumber(x, lang());
  const shown = reports.filter(r => r.status !== 'hidden');
  if (!shown.length) return [h('p', {}, t('scoreEmpty'))];
  const confirmed = shown.filter(r => r.confirmedAt);
  const tiles = [
    ['tileTotal', shown.length], ['tileConfirmed', confirmed.length], ['tileOpen', shown.filter(r => r.active).length],
    ['tileDismissed', shown.filter(r => r.status === 'dismissed').length], ['tileHidden', reports.length - shown.length],
  ];
  const out = [h('dl', { class: 'tiles' }, tiles.map(([k, v]) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, n(v)))))];

  // by problem type
  out.push(table(t('byKind'), [[t('colProblem')], [t('colReports'), true], [t('colConfirmed'), true]],
    Object.keys(KINDS).map(k => [h('span', {}, icon(KINDS[k].icon), ' ', kindText(k, true)),
      n(shown.filter(r => r.kind === k).length), n(confirmed.filter(r => r.kind === k).length)])));

  // buses by line: confirmed screen and sound-only problems
  const lines = [...new Set(confirmed.filter(r => r.target.type === 'vehicle').map(r => r.target.line))].sort();
  if (lines.length) {
    const count = (line, kind) => confirmed.filter(r => r.target.type === 'vehicle' && r.target.line === line && (!kind || r.kind === kind)).length;
    out.push(table(t('byLine'), [[t('colLine')], [kindText('screen', true), true], [kindText('announce', true), true], [t('colTotal'), true]],
      lines.map(l => [h('a', { href: `#/lines?q=${encodeURIComponent(l)}` }, t('lineN', { id: l })), n(count(l, 'screen')), n(count(l, 'announce')), n(count(l))])));
  }

  // where confirmed problems repeat
  const groups = new Map();
  for (const r of confirmed) {
    const key = `${r.kind}|${r.target.type}|${r.target.code}|${r.target.line || ''}`;
    const g = groups.get(key) || { r, count: 0, last: 0 };
    g.count++;
    g.last = Math.max(g.last, r.created);
    groups.set(key, g);
  }
  const top = [...groups.values()].sort((a, b) => b.count - a.count || b.last - a.last).slice(0, 10);
  out.push(top.length
    ? table(t('repeats'), [[t('colWhere')], [t('colProblem')], [t('colConfirmed'), true], [t('colLast')]],
      top.map(g => [targetText(g.r.target), kindText(g.r.kind, true), n(g.count),
        h('time', { datetime: new Date(g.last).toISOString(), title: fmtDate(g.last, lang()) }, relTime(g.last))]))
    : h('p', {}, t('repeatsNone')));

  out.push(h('p', {}, h('a', { href: `/api/reports?days=${days}`, download: `doko-reports-${days}d.json` }, icon('⬇'), ' ', t('scoreDownload'))));
  return out;
}

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('reportsTitle'));
  root.append(h('p', { class: 'lead' }, t('reportsIntro')));

  // ---------- open now
  const list = reportList({ emptyText: t('reportsNoneNow'), load: () => fetchReports({}, { signal: ctx.signal }) });
  root.append(section(t('reportsNow'), { id: 'reports-now' }, list.el, h('p', { class: 'hint' }, t('reportsHow'))));

  // ---------- scorecard for operators
  const period = h('select', { id: 'score-days' }, [1, 7, 30].map(d => h('option', { value: d, selected: d === 7 }, t('scoreDays', { n: d }))));
  const body = h('div', { id: 'score-body' }, loadingBox());
  root.append(section(t('scoreTitle'), { id: 'scorecard' }, h('p', { class: 'hint' }, t('scoreIntro')),
    h('div', { class: 'inline threshold' }, h('label', { for: 'score-days' }, t('scorePeriod')), period), body));
  const rules = h('ul', { class: 'rules' });
  root.append(section(t('rulesTitle'), { id: 'rules' }, rules));

  async function loadScore(speak) {
    const days = +period.value;
    try {
      const data = await fetchReports({ days }, { signal: ctx.signal });
      if (ctx.signal.aborted) return;
      body.replaceChildren(...scorecard(data.reports, days));
      const r = data.rules;
      rules.replaceChildren(...[t('ruleNoData'), t('ruleDevice'), t('ruleConfirm', { n: r.confirmAt }), t('ruleMerge'),
        t('ruleExpire', { p: r.pendingHours, c: r.confirmedHours }), t('ruleDismiss', { n: r.dismissAt }),
        t('ruleHide', { n: r.hideAt }), t('ruleLimit', { n: r.perHour })].map(x => h('li', {}, x)));
      if (speak) announce(`${t('scoreDays', { n: days })}. ${t('tileTotal')}: ${data.reports.filter(x => x.status !== 'hidden').length}`);
    } catch (e) {
      if (e.kind !== 'aborted') body.replaceChildren(errorBox(e, () => loadScore(true)));
    }
  }
  period.addEventListener('change', () => loadScore(true));
  await Promise.all([list.refresh(), loadScore(false)]);
  const timer = setInterval(() => list.refresh(), 60e3);
  ctx.onCleanup(() => clearInterval(timer));
}
