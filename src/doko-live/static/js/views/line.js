import { h, icon, fmtNumber, linesInText, fmtDate, parseAthens } from '../util.js';
import { t, lang } from '../i18n.js';
import { toggleFavLine, isFavLine } from '../store.js';
import { section, nameNode, nameText, routeParts, lineBadge, loadingBox, errorBox, toggleButton, announce, nice } from '../ui.js';
import { getLines, getRoutes, getNews } from '../api.js';
import { linesIndex } from '../alerts.js';

export async function render(ctx) {
  const { root } = ctx;
  const code = ctx.params[0];
  const holder = h('div', {}, loadingBox());
  root.append(holder);
  let lines, routes;
  try { [lines, routes] = await Promise.all([getLines(), getRoutes(code)]); }
  catch (e) { ctx.heading(t('lineN', { id: code })); holder.replaceChildren(errorBox(e, ctx.rerender)); return; }
  if (ctx.signal.aborted) return;
  const line = lines.byCode.get(code);
  if (!line) { ctx.heading(t('notFound')); holder.replaceChildren(h('p', {}, h('a', { href: '#/lines' }, t('navLines')))); return; }
  const group = lines.groupById.get(line.id);

  ctx.heading(t('lineN', { id: line.id }));
  const title = nameText(line.descr, line.descrEng);
  holder.replaceChildren();
  root.append(h('div', { class: 'line-head' }, lineBadge(line.id, { big: true }), nameNode(line.descr, line.descrEng, { tag: 'p', cls: 'lead' })),
    h('div', { class: 'actions' },
      toggleButton({ pressed: isFavLine(code), text: t('favLine'), onToggle: () => {
        const on = toggleFavLine(code, line.id, line.descr);
        announce(on ? t('favAdded') : t('favRemoved'));
        return on;
      } }),
      h('a', { class: 'btn', href: '#/schedule/' + code }, icon('🕑'), ' ', t('timetable'))));

  // directions
  root.append(section(t('directions'), { id: 'dirs' },
    routes.length
      ? h('ul', { class: 'route-list' }, routes.map(r => {
          const p = routeParts(r.RouteDescr, r.RouteDescrEng);
          return h('li', {}, h('a', { href: `#/route/${r.RouteCode}`, class: 'route-link' },
            h('span', { class: 'route-from-to' }, p.from, h('span', { 'aria-hidden': 'true' }, ' → '), h('span', { class: 'sr-only' }, ` ${t('to')} `), p.to),
            h('span', { class: 'muted' }, [p.note, r.RouteDistance ? t('routeLen', { km: t('km', { n: fmtNumber(r.RouteDistance / 1000, lang(), 1) }) }) : ''].filter(Boolean).join(' · '))));
        }))
      : h('p', { class: 'muted' }, t('noRoutes'))));

  // variants (same number, other line codes)
  if (group && group.lines.length > 1) {
    root.append(section(t('lineVariants'), { id: 'variants' },
      h('ul', { class: 'plain-list' }, group.lines.filter(l => l.code !== code).map(l =>
        h('li', {}, h('a', { href: '#/line/' + l.code }, nameNode(l.descr, l.descrEng)))))));
  }

  // announcements that mention this line
  const newsBox = section(t('lineNews'), { id: 'line-news' }, loadingBox());
  root.append(newsBox);
  try {
    const news = await getNews(lang());
    if (ctx.signal.aborted) return;
    const byNorm = linesIndex(lines);
    const hits = news.data.filter(a => linesInText(a.title + ' ' + a.blocks.map(b => b.text).join(' '), byNorm).includes(line.id));
    newsBox.querySelector('.loading')?.remove();
    newsBox.append(hits.length
      ? h('ul', { class: 'plain-list' }, hits.slice(0, 6).map(a => h('li', {},
          h('a', { href: '#/news?id=' + a.id }, a.title), ' ', h('span', { class: 'muted' }, fmtDate(parseAthens(a.date), lang())))))
      : h('p', { class: 'muted' }, t('newsNone')));
  } catch {
    newsBox.querySelector('.loading')?.remove();
    newsBox.append(h('p', { class: 'muted' }, t('errUpstream')));
  }
}
