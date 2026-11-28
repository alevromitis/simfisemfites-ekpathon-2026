// "What do you need here?" — personalisation by need, never by diagnosis.
// Workshop deck (Βελισσαροπούλου, ΕΚΠΑthon 2026) slide 6: ask «Τι χρειάζεσαι ΕΣΥ ΕΔΩ» instead of
// «Διάγνωση; Ποσοστό αναπηρίας;»; slide 2: needs can be permanent, temporary or situational;
// slide 21: adapt to the environment and to the person's abilities and preferences.
// Each need says exactly which settings it changes, and everything stays editable in Settings.
import { h, icon } from '../util.js';
import { t } from '../i18n.js';
import { state, setSetting, save, DEFAULT_SETTINGS } from '../store.js';
import { announce, focusEl } from '../ui.js';
import { alertUser } from '../alerts.js';
import { relang } from '../app.js';

const NEEDS = ['sound', 'text', 'contrast', 'calm', 'stepfree', 'sr'];

/** The settings a set of needs asks for. Needs that were un-ticked give their settings back to the defaults. */
function settingsFor(chosen, before) {
  const s = state.settings;
  const out = {};
  const had = new Set(String(before || '').split(',').filter(Boolean));
  // un-ticked needs: undo only what that need had changed
  if (had.has('text') && !chosen.has('text')) out.textSize = DEFAULT_SETTINGS.textSize;
  if (had.has('contrast') && !chosen.has('contrast')) out.theme = DEFAULT_SETTINGS.theme;
  if (had.has('calm') && !chosen.has('calm')) out.motion = DEFAULT_SETTINGS.motion;
  if (had.has('sr') && !chosen.has('sr')) out.srAnnounce = DEFAULT_SETTINGS.srAnnounce;
  let flash = s.flash;
  if (chosen.has('sound')) { out.vibrate = true; out.bannerSeconds = 0; if (flash === 'off') flash = 'soft'; }
  if (chosen.has('text')) out.textSize = Math.max(150, +s.textSize || 100);
  if (chosen.has('contrast')) out.theme = 'contrast';
  if (chosen.has('calm')) { out.motion = 'reduce'; out.bannerSeconds = 0; if (flash === 'strong') flash = 'soft'; }
  if (chosen.has('sr')) out.srAnnounce = true;
  if (flash !== s.flash) out.flash = flash;
  return out;
}

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('setupTitle'));
  root.append(h('p', { class: 'lead' }, t('setupIntro')));

  const lang = h('fieldset', { class: 'radios' }, h('legend', {}, t('setLang')),
    [['el', 'Ελληνικά'], ['en', 'English']].map(([value, label]) => {
      const id = 'setup-lang-' + value;
      const input = h('input', { type: 'radio', name: 'setup-lang', id, value, checked: state.settings.lang === value });
      input.addEventListener('change', () => {
        if (!input.checked) return;
        setSetting('lang', value);
        relang().then(() => document.getElementById(id)?.focus());
      });
      return h('div', { class: 'radio' }, input, h('label', { for: id, lang: value }, label));
    }));

  const mine = new Set(String(state.settings.needs || '').split(',').filter(Boolean));
  const boxes = NEEDS.map(need => {
    const id = 'need-' + need;
    const input = h('input', { type: 'checkbox', id, value: need, checked: mine.has(need), 'aria-describedby': id + '-does' });
    return { need, input, el: h('div', { class: 'check need' }, input, h('label', { for: id }, t('need_' + need)),
      h('p', { class: 'hint', id: id + '-does' }, t('need_' + need + '_does'))) };
  });
  const result = h('div', { class: 'setup-result', id: 'setup-result', tabindex: '-1', hidden: true });
  const form = h('form', { class: 'stack setup-form', novalidate: true },
    h('fieldset', { class: 'needs' }, h('legend', {}, t('setupNeeds')), boxes.map(b => b.el)),
    h('p', {}, h('button', { type: 'submit', class: 'btn btn-primary' }, icon('✓'), ' ', t('setupApply'))));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const chosen = new Set(boxes.filter(b => b.input.checked).map(b => b.need));
    const before = state.settings.needs;
    const changes = settingsFor(chosen, before);
    Object.assign(state.settings, changes, { needs: [...chosen].join(','), setupSeen: true });
    save('settings');
    await relang(); // re-applies text size, theme and motion, and redraws this page in place
    showResult(chosen.size ? t('setupApplied') : t('setupNone'));
  });

  root.append(h('div', { class: 'card setup-box' }, lang, form), result);

  function showResult(text) {
    // relang() rebuilt the page, so write into the fresh copy of the result box and move focus there
    const box = document.getElementById('setup-result') || result;
    fillInto(box, text);
    focusEl(box);
    announce(text);
  }
}

function fillInto(box, text) {
  const tryBtn = h('button', { type: 'button', class: 'btn btn-primary' }, icon('⚡'), ' ', t('setupTry'));
  tryBtn.addEventListener('click', () => alertUser({ kind: 'test', mood: 'alert', text: t('testAlertText') }));
  box.hidden = false;
  box.replaceChildren(
    h('p', { class: 'notice notice-ok' }, icon('✓'), ' ', text),
    h('h2', {}, t('setupNext')),
    h('div', { class: 'actions' }, tryBtn,
      h('a', { class: 'btn', href: '#/help' }, icon('❓'), ' ', t('setupHelp')),
      h('a', { class: 'btn', href: '#/settings' }, icon('⚙'), ' ', t('setupMore'))));
}
