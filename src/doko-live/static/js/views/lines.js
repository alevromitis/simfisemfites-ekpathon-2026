import { h, debounce, searchKey, normLineId } from '../util.js';
import { t, lang } from '../i18n.js';
import { state } from '../store.js';
import { announce, lineBadge, nameNode, loadingBox, errorBox } from '../ui.js';
import { getLines } from '../api.js';

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('linesTitle'));
  const input = h('input', { id: 'line-q', type: 'search', autocomplete: 'off', spellcheck: 'false',
    'aria-describedby': 'line-q-hint', 'aria-controls': 'line-list', value: ctx.query.get('q') || '' });
  const count = h('p', { class: 'count', id: 'line-count' });
  const form = h('form', { role: 'search', class: 'stack', on: { submit: e => e.preventDefault() } },
    h('label', { for: 'line-q', class: 'label' }, t('linesSearch')),
    h('p', { id: 'line-q-hint', class: 'hint' }, t('linesSearchHint')),
    input);
  const holder = h('div', {}, loadingBox());
  root.append(h('div', { class: 'card' }, form, count), holder);

  let data;
  try { data = await getLines(); } catch (e) { holder.replaceChildren(errorBox(e, ctx.rerender)); return; }
  if (ctx.signal.aborted) return;

  const favCodes = new Set(state.favLines.map(l => l.code));
  const items = data.groups.map(g => {
    const m = g.main;
    const night = /ΝΥΧΤΕΡΙΝΗ|NIGHT/i.test(m.descr + m.descrEng);
    const li = h('li', { class: 'line-item' },
      h('a', { href: '#/line/' + m.code, class: 'line-row' },
        lineBadge(g.id),
        h('span', { class: 'line-names' }, nameNode(m.descr.replace(/\s*\((ΚΥΚΛΙΚΗ|ΝΥΧΤΕΡΙΝΗ)\)\s*$/i, ''), m.descrEng),
          h('span', { class: 'line-meta' },
            night ? h('span', { class: 'tag' }, t('night')) : null,
            g.lines.length > 1 ? h('span', { class: 'tag' }, t('variants', { n: g.lines.length - 1 })) : null)),
        favCodes.has(m.code) ? h('span', { class: 'fav-star', 'aria-label': t('favLine'), role: 'img' }, '★') : null));
    const key = searchKey(g.lines.map(l => l.descr + ' ' + l.descrEng).join(' '));
    return { li, g, key, fav: favCodes.has(m.code) };
  });
  // favourites first, then the natural number order
  items.sort((a, b) => (b.fav - a.fav));
  const list = h('ul', { class: 'line-list', id: 'line-list' }, items.map(i => i.li));
  const none = h('p', { class: 'muted', hidden: true }, t('linesNone'));
  holder.replaceChildren(list, none);

  const apply = (speak) => {
    const raw = input.value.trim();
    const qId = normLineId(raw), qKey = searchKey(raw);
    let n = 0;
    for (const it of items) {
      const show = !raw || it.g.norm.startsWith(qId) || (qKey.length >= 2 && it.key.includes(qKey));
      it.li.hidden = !show;
      if (show) n++;
    }
    none.hidden = n > 0;
    count.textContent = t('linesCount', { n, total: items.length });
    if (speak) announce(n ? count.textContent : t('linesNone'));
    const url = '#/lines' + (raw ? '?q=' + encodeURIComponent(raw) : '');
    if (location.hash !== url) history.replaceState(null, '', url);
  };
  input.addEventListener('input', debounce(() => apply(true), 350));
  apply(false);
}
