import { h, icon, debounce, searchKey, linesInText, fmtDate, parseAthens } from '../util.js';
import { t, lang } from '../i18n.js';
import { state } from '../store.js';
import { lineBadge, loadingBox, errorBox, announce, focusEl, externalLink, staleNote } from '../ui.js';
import { demoData, getNews, getLines } from '../api.js';
import { linesIndex } from '../alerts.js';

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('newsTitle'));
  if (!demoData) root.append(h('p', { class: 'lead' }, t('newsIntro')));
  const mineBox = h('input', { type: 'checkbox', id: 'news-mine', checked: ctx.query.get('mine') === '1' });
  const q = h('input', { type: 'search', id: 'news-q', autocomplete: 'off' });
  const count = h('p', { class: 'count' });
  root.append(h('div', { class: 'card stack' },
    h('div', { class: 'check' }, mineBox, h('label', { for: 'news-mine' }, t('newsMine'))),
    h('label', { for: 'news-q', class: 'label' }, t('newsFilter')), q, count));
  const holder = h('div', {}, loadingBox());
  root.append(holder);

  let news, lines;
  try { [news, lines] = await Promise.all([getNews(lang()), getLines()]); }
  catch (e) { holder.replaceChildren(errorBox(e, ctx.rerender)); return; }
  if (ctx.signal.aborted) return;
  const byNorm = linesIndex(lines);
  const items = news.data.map(a => {
    const all = a.title + ' ' + a.blocks.map(b => b.text).join(' ');
    const ids = linesInText(all, byNorm);
    const hid = 'n-' + a.id;
    const when = parseAthens(a.date);
    const body = [];
    let ul = null;
    for (const b of a.blocks) {
      if (b.t === 'li') { if (!ul) body.push(ul = h('ul', {})); ul.append(h('li', {}, b.text)); continue; }
      ul = null;
      body.push(h(b.t === 'h' ? 'h3' : 'p', { class: 'pre' }, b.text));
    }
    const details = h('details', { id: 'd-' + a.id }, h('summary', {}, t('newsFull')), ...body,
      a.link ? h('p', {}, externalLink(a.link, t('newsSource'))) : null);
    const li = h('li', {}, h('article', { class: 'card news', 'aria-labelledby': hid, lang: a.lang },
      h('h2', { id: hid, tabindex: '-1' }, a.title),
      h('p', { class: 'muted' }, Number.isFinite(when) ? h('time', { datetime: a.date }, fmtDate(when, lang())) : null,
        ids.length ? [' · ', t('newsLines'), ': ', ...ids.flatMap(id => [lineBadge(id), ' '])] : null),
      details));
    return { li, a, ids, key: searchKey(all), details, head: li.querySelector('h2') };
  });
  const list = h('ul', { class: 'news-list' }, items.map(i => i.li));
  holder.replaceChildren(news.stale ? staleNote(news.fetchedAt) : '', list);

  const apply = speak => {
    const mine = new Set(state.favLines.map(l => l.id));
    const key = searchKey(q.value);
    let n = 0;
    for (const it of items) {
      const show = (!mineBox.checked || it.ids.some(id => mine.has(id))) && (key.length < 2 || it.key.includes(key));
      it.li.hidden = !show;
      if (show) n++;
    }
    count.textContent = n ? t('newsCount', { n }) : t('newsNone');
    if (speak) announce(count.textContent);
  };
  mineBox.addEventListener('change', () => apply(true));
  q.addEventListener('input', debounce(() => apply(true), 350));
  apply(false);

  const want = ctx.query.get('id');
  const target = want && items.find(i => String(i.a.id) === want);
  if (target) { target.li.hidden = false; target.details.open = true; focusEl(target.head); }
}
