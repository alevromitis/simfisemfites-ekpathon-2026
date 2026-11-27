import { h, icon, sr, athensMinutes, hhmm } from '../util.js';
import { t, lang } from '../i18n.js';
import { section, nameNode, routeParts, lineBadge, loadingBox, errorBox, announce, focusEl, etaText, nice } from '../ui.js';
import { getLines, getRoutes, getDayTypes, getDailySchedule, getSchedule } from '../api.js';

/** "1900-01-01 04:30:00" → minutes after the service day's midnight (the next calendar day counts as +24 h). */
function toMin(s) {
  const m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(String(s ?? ''));
  if (!m) return null;
  return (+m[3] > 1 ? 1440 : 0) + +m[4] * 60 + +m[5];
}
function times(rows, field) {
  return [...new Set((rows || []).map(r => toMin(r[field])).filter(v => v !== null))].sort((a, b) => a - b);
}

export async function render(ctx) {
  const { root } = ctx;
  const code = ctx.params[0];
  const holder = h('div', {}, loadingBox());
  root.append(holder);
  let lines, routes, days;
  try { [lines, routes, days] = await Promise.all([getLines(), getRoutes(code), getDayTypes(code).catch(() => [])]); }
  catch (e) {
    if (ctx.signal.aborted) return;
    ctx.heading(t('timetable'));
    holder.replaceChildren(errorBox(e, ctx.rerender));
    return;
  }
  if (ctx.signal.aborted) return;
  const line = lines.byCode.get(code);
  if (!line) { ctx.heading(t('notFound')); holder.replaceChildren(); return; }
  holder.remove();
  ctx.heading(t('scheduleTitle', { id: line.id }));
  root.append(h('div', { class: 'line-head' }, lineBadge(line.id, { big: true }), nameNode(line.descr, line.descrEng, { tag: 'p', cls: 'lead' })),
    h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/line/' + code }, icon('🚌'), ' ', t('lineN', { id: line.id }))));

  const go = routes.find(r => +r.RouteType === 1) || routes[0];
  const come = routes.find(r => +r.RouteType === 2);
  const goP = go ? routeParts(go.RouteDescr, go.RouteDescrEng) : { from: nice(line.descr), to: '' };
  const comeP = come ? routeParts(come.RouteDescr, come.RouteDescrEng) : { from: goP.to, to: goP.from };

  const sel = h('select', { id: 'daytype' },
    h('option', { value: 'today' }, t('today')),
    days.map(d => h('option', { value: d.sdc_code }, nice(lang() === 'en' && d.sdc_descr_eng ? d.sdc_descr_eng : d.sdc_descr))));
  const out = h('div');
  let requestId = 0;
  root.append(h('div', { class: 'card stack' }, h('label', { for: 'daytype', class: 'label' }, t('dayType')), sel,
    h('p', { class: 'hint' }, t('scheduleNote'))), out);
  sel.addEventListener('change', () => load(true));

  async function load(speak) {
    const id = ++requestId;
    const day = sel.value;
    const isToday = day === 'today';
    out.replaceChildren(loadingBox());
    let data;
    try {
      data = isToday ? await getDailySchedule(code) : await getSchedule(line.ml, day, code);
    } catch (e) {
      if (id === requestId && !ctx.signal.aborted) out.replaceChildren(errorBox(e, () => load(true)));
      return;
    }
    if (id !== requestId || ctx.signal.aborted) return;
    const parts = [
      { id: 'go', p: goP, list: times(data?.go, 'sde_start1') },
      { id: 'come', p: comeP, list: times(data?.come, 'sde_start2') },
    ].filter((x, i) => i === 0 || x.list.length);
    out.replaceChildren(...parts.map(x => table(x, isToday)));
    if (speak) announce(parts.map(x => `${t('departuresFrom', { from: x.p.from })}: ${x.list.length}`).join('. '));
  }

  function table({ id, p, list }, isToday) {
    const title = p.to ? t('departuresFromTo', { from: p.from, to: p.to }) : t('departuresFrom', { from: p.from });
    if (!list.length) return section(title, { id: 'sch-' + id }, h('p', { class: 'muted' }, t('noSchedule')));
    let now = athensMinutes();
    if (now < 180 && list.at(-1) >= 1440) now += 1440; // after midnight, still yesterday's service day
    const next = isToday ? list.find(m => m >= now) : undefined;
    const byHour = new Map();
    for (const m of list) {
      const hr = Math.floor(m / 60);
      if (!byHour.has(hr)) byHour.set(hr, []);
      byHour.get(hr).push(m);
    }
    let nextRow = null;
    const tbody = h('tbody', {}, [...byHour].map(([hr, ms]) => {
      const row = h('tr', { class: ms.includes(next) ? 'has-next' : '' },
        h('th', { scope: 'row' }, String(hr % 24).padStart(2, '0')),
        h('td', {}, ms.map((m, i) => [i ? ', ' : '', m === next
          ? h('mark', { class: 'next-dep' }, hhmm(m), sr(` (${t('next')})`))
          : h('span', {}, hhmm(m))])));
      if (ms.includes(next)) nextRow = row;
      return row;
    }));
    const tbl = h('table', { class: 'timetable' },
      h('caption', { class: 'sr-only' }, title),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('hour')), h('th', { scope: 'col' }, t('departures')))),
      tbody);
    const info = !isToday ? null : next !== undefined
      ? h('p', { class: 'next-line' }, icon('⏱'), ' ', t('nextDeparture', { time: hhmm(next), inMin: etaText(next - now) }), ' ',
          (() => { const b = h('button', { type: 'button', class: 'btn btn-small btn-quiet' }, t('jumpNext')); b.addEventListener('click', () => focusEl(nextRow)); return b; })())
      : h('p', { class: 'muted' }, t('noMoreToday'));
    return section(title, { id: 'sch-' + id }, info, h('div', { class: 'table-wrap' }, tbl));
  }

  await load(false);
}
