import { h, icon, sr, fmtClock, linesInText } from '../util.js';
import { t, lang } from '../i18n.js';
import { state, on, save, hasNeed } from '../store.js';
import { section, nameNode, lineBadge, etaText, nice, focusEl, announce } from '../ui.js';
import { demoData, simStationEnabled, getArrivals, getRoutesForStop, getNews, getLines } from '../api.js';
import { linesIndex, ALERT_ICONS, alertTitle } from '../alerts.js';

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('homeTitle'));
  root.append(h('p', { class: 'home-intro lead' }, t(demoData ? 'demoHome' : 'homeIntro')));
  // Personalise by need, not diagnosis (deck slide 6). Offered until done or put off; always in Settings and Help.
  if (!state.settings.setupSeen) root.append(setupCard());
  // Riders who said they need a step-free route see lifts and escalators first (deck slides 16–17: the chain).
  if (hasNeed('stepfree')) root.append(stepFreeCard());
  if (demoData) root.append(h('div', { class: 'actions' },
    h('a', { href: '#/stop/90101', class: 'btn btn-primary' }, t('demoStop')),
    h('a', { href: '#/route/9011', class: 'btn' }, t('demoRoute')),
    h('a', { href: '#/sensors', class: 'btn' }, t('demoSensors')),
    simStationEnabled ? h('a', { href: '#/sim-station', class: 'btn' }, t('simStationLink')) : null));

  const shortcuts = h('ul', { class: 'big-links' },
    [['nearby', 'quickNearby'], ['lines', 'quickLines'], ['plan', 'quickPlan']].map(([path, key]) =>
      h('li', {}, h('a', { href: '#/' + path, class: 'big-link' }, h('span', {}, t(key)), icon('→')))));
  root.append(h('div', { class: 'home-grid' },
    section(t('stopLookup'), { id: 'stop-lookup' }, stopCodeForm()),
    section(t('quick'), { id: 'quick' }, shortcuts)));

  const favStops = h('div', { id: 'fav-stops' }, h('h3', {}, t('favStops')));
  const favLines = h('div', { id: 'fav-lines' }, h('h3', {}, t('favLines')));
  const news = section(t('newsForYou'), { id: 'my-news' });
  const history = section(t('history'), { id: 'history' });
  root.append(h('div', { class: 'home-grid' },
    section(t('savedTravel'), { id: 'saved-travel' }, favStops, favLines), history));
  if (state.favLines.length) root.append(news);

  renderFavLines(favLines);
  renderHistory(history);
  ctx.onCleanup(on('log', () => renderHistory(history)));
  if (state.favLines.length) renderMyNews(news, ctx.signal);
  await favStopsLive(favStops, ctx);
}

function setupCard() {
  const later = h('button', { type: 'button', class: 'btn' }, t('setupCardLater'));
  const card = h('section', { class: 'card setup-card', id: 'setup-card', 'aria-labelledby': 'setup-card-h' },
    h('h2', { id: 'setup-card-h' }, icon('✓'), ' ', t('setupCardTitle')),
    h('p', {}, t('setupCardText')),
    h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: '#/setup' }, t('setupCardGo')), later));
  later.addEventListener('click', () => {
    state.settings.setupSeen = true;
    save();
    const next = card.nextElementSibling;
    card.remove();
    focusEl(next?.querySelector('h2') || next || document.getElementById('page-title'));
  });
  return card;
}

function stepFreeCard() {
  const n = state.watches.filter(w => w.kind === 'lift').length;
  return h('section', { class: 'card stepfree-card', id: 'stepfree', 'aria-labelledby': 'stepfree-h' },
    h('h2', { id: 'stepfree-h' }, icon('🛗'), ' ', t('stepFreeTitle')),
    h('p', {}, t('stepFreeText')),
    n ? h('p', { class: 'muted' }, t('stepFreeWatching', { n })) : null,
    h('p', {}, h('a', { class: 'btn btn-primary', href: '#/lifts' }, t('stepFreeGo'), ' ', icon('→'))));
}

function stopCodeForm() {
  const input = h('input', { id: 'stopcode', name: 'stopcode', type: 'text', inputmode: 'numeric', autocomplete: 'off',
    maxlength: '9', spellcheck: 'false', 'aria-describedby': 'stopcode-hint' });
  const err = h('p', { id: 'stopcode-err', class: 'field-error', hidden: true });
  const form = h('form', { class: 'stack', novalidate: true },
    h('label', { for: 'stopcode', class: 'label' }, t('stopCodeLabel')),
    h('p', { id: 'stopcode-hint', class: 'hint' }, t(demoData ? 'demoStop' : 'stopCodeHint')),
    h('div', { class: 'inline' }, input, h('button', { type: 'submit', class: 'btn btn-primary' }, t('stopCodeGo'))),
    err);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = input.value.replace(/\s+/g, '');
    if (!/^\d{1,9}$/.test(v)) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'stopcode-hint stopcode-err');
      err.hidden = false;
      err.textContent = t('stopCodeBad');
      input.focus();
      announce(t('stopCodeBad'));
      return;
    }
    location.hash = '#/stop/' + v;
  });
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') {
      input.removeAttribute('aria-invalid'); err.hidden = true; input.setAttribute('aria-describedby', 'stopcode-hint');
    }
  });
  return form;
}

function renderFavLines(box) {
  const body = state.favLines.length
    ? h('ul', { class: 'chip-list' }, state.favLines.map(l => h('li', {},
        h('a', { href: '#/line/' + l.code, class: 'line-link' }, lineBadge(l.id), h('span', {}, nice(l.name))))))
    : h('p', { class: 'muted' }, t('noFavLines'));
  box.querySelector('.box-body')?.remove();
  box.append(h('div', { class: 'box-body' }, body));
}

function renderHistory(box) {
  box.querySelector('.box-body')?.remove();
  const items = state.log.slice(0, 6);
  const clear = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('🗑'), ' ', t('clearHistory'));
  clear.addEventListener('click', () => { state.log = []; save('log'); focusEl(box.querySelector('h2')); announce(t('noHistory')); });
  box.append(h('div', { class: 'box-body' },
    h('p', { class: 'hint' }, t('historyHint')),
    items.length
      ? h('ol', { class: 'history' }, items.map(e => h('li', { class: 'hist-' + e.kind },
          h('time', { datetime: new Date(e.at).toISOString() }, fmtClock(e.at)), ' ',
          icon(ALERT_ICONS[e.kind] || ALERT_ICONS.news), ' ',
          h('span', {}, t('historyKind', { title: alertTitle(e.kind), text: e.text })))))
      : h('p', { class: 'muted' }, t('noHistory')),
    items.length ? clear : null));
}

async function renderMyNews(box, signal) {
  const mine = new Set(state.favLines.map(l => l.id));
  const body = h('div', { class: 'box-body' });
  box.append(body);
  if (!mine.size) { body.append(h('p', { class: 'muted' }, t('noFavLines'))); return; }
  try {
    const [news, lines] = await Promise.all([getNews(lang()), getLines()]);
    if (signal.aborted) return;
    const byNorm = linesIndex(lines);
    const hits = news.data.filter(a => linesInText(a.title + ' ' + (a.blocks[0]?.text || ''), byNorm).some(id => mine.has(id))).slice(0, 3);
    body.append(hits.length
      ? h('ul', { class: 'plain-list' }, hits.map(a => h('li', {}, h('a', { href: '#/news?id=' + a.id }, a.title))))
      : h('p', { class: 'muted' }, t('noNewsForYou')),
      h('p', {}, h('a', { href: '#/news' }, t('allNews'))));
  } catch {
    body.append(h('p', { class: 'muted' }, t('errUpstream')));
  }
}

async function favStopsLive(box, ctx) {
  const body = h('div', { class: 'box-body' });
  box.append(body);
  if (!state.favStops.length) { body.append(h('p', { class: 'muted' }, t('noFavStops'))); return; }
  const list = h('ul', { class: 'fav-stops' });
  body.append(list);
  const rows = state.favStops.slice(0, 8).map(s => {
    const next = h('p', { class: 'fav-next' }, t('loading'));
    const li = h('li', {}, h('a', { href: '#/stop/' + s.code, class: 'fav-stop-link' }, icon('🚏'), nameNode(s.name, '')), next);
    list.append(li);
    return { s, next };
  });
  const refresh = async () => {
    await Promise.all(rows.map(async ({ s, next }) => {
      try {
        const [arr, routes] = await Promise.all([getArrivals(s.code, { signal: ctx.signal }), getRoutesForStop(s.code)]);
        const idOf = new Map(routes.map(r => [r.route, r.id]));
        const first = arr.data.slice(0, 3);
        const text = first.length
          ? `${t('nextAt')}: ` + first.map(a => `${idOf.get(a.route) || '?'} ${etaText(a.min)}`).join(' · ')
          : t('noneComing');
        if (next.textContent !== text) next.textContent = text;
      } catch (e) {
        if (e.kind !== 'aborted' && next.textContent === t('loading')) next.textContent = t('errUpstream');
      }
    }));
  };
  await refresh();
  const timer = setInterval(refresh, Math.max(15, state.settings.refresh) * 1000);
  ctx.onCleanup(() => clearInterval(timer));
}
