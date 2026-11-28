import { h, icon, sr } from '../util.js';
import { t, lang } from '../i18n.js';
import { state, setSetting, resetAll } from '../store.js';
import { section, announce } from '../ui.js';
import { PATTERNS, canVibrate, vibrate, alertUser, requestNotifications, notificationStatus, startEngine } from '../alerts.js';
import { relang } from '../app.js';
import { demoData } from '../api.js';

let uidN = 0;
function radios(key, legend, options, { onChange } = {}) {
  const name = 'set-' + key;
  return h('fieldset', { class: 'radios' }, h('legend', {}, legend),
    options.map(([value, label]) => {
      const id = `${name}-${value}`;
      const input = h('input', { type: 'radio', name, id, value: String(value), checked: String(state.settings[key]) === String(value) });
      input.addEventListener('change', () => {
        if (!input.checked) return;
        setSetting(key, typeof state.settings[key] === 'number' ? +value : value);
        announce(t('setSaved'));
        onChange?.(id);
      });
      return h('div', { class: 'radio' }, input, h('label', { for: id, lang: key === 'lang' ? value : null }, label));
    }));
}
function check(key, label, hint, onChange) {
  const id = 'set-' + key + '-' + (++uidN);
  const input = h('input', { type: 'checkbox', id, checked: !!state.settings[key], 'aria-describedby': hint ? id + '-hint' : null });
  input.addEventListener('change', () => { setSetting(key, input.checked); announce(t('setSaved')); onChange?.(input.checked); });
  return h('div', { class: 'check' }, input, h('label', { for: id }, label), hint ? h('p', { class: 'hint', id: id + '-hint' }, hint) : null);
}
function select(key, label, values, fmt, onChange) {
  const id = 'set-' + key;
  const sel = h('select', { id }, values.map(v => h('option', { value: v, selected: +state.settings[key] === v }, fmt(v))));
  sel.addEventListener('change', () => { setSetting(key, +sel.value); announce(t('setSaved')); onChange?.(); });
  return h('div', { class: 'field' }, h('label', { for: id, class: 'label' }, label), sel);
}

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('settingsTitle'));
  // The quick, needs-based way in first; every setting below stays individually adjustable.
  root.append(h('p', { class: 'actions' },
    h('a', { class: 'btn btn-primary', href: '#/setup' }, icon('✓'), ' ', t('setupLink')),
    h('a', { class: 'btn', href: '#/help' }, icon('❓'), ' ', t('setupHelp'))));
  const refocus = id => relang().then(() => document.getElementById(id)?.focus());

  root.append(section(t('setLook'), { id: 'look' },
    radios('lang', t('setLang'), [['el', 'Ελληνικά'], ['en', 'English']], { onChange: refocus }),
    radios('theme', t('setTheme'), [['auto', t('themeAuto')], ['light', t('themeLight')], ['dark', t('themeDark')], ['contrast', t('themeContrast')]]),
    radios('textSize', t('setSize'), [100, 125, 150, 175, 200].map(n => [n, t('sizeN', { n })])),
    radios('nameCase', t('setNames'), [['auto', t('namesAuto')], ['normal', t('namesNormal')], ['caps', t('namesCaps')]]),
    radios('motion', t('setMotion'), [['auto', t('motionAuto')], ['reduce', t('motionReduce')], ['full', t('motionFull')]]),
    check('showMap', t('setMap'))));

  // alerts
  const vib = canVibrate();
  const patterns = [['bus', 'patBus'], ['prepare', 'patPrepare'], ['getoff', 'patGetoff'], ['lift', 'patLift'], ['news', 'patNews'], ['problem', 'patProblem']];
  const notifStatus = h('p', { class: 'hint', role: 'status' });
  const notifBtn = h('button', { type: 'button', class: 'btn' }, icon('🔔'), ' ', t('notifyEnable'));
  const showNotif = async () => {
    const p = await notificationStatus();
    if (p === 'unsupported') { notifStatus.textContent = t('notifyUnsupported'); notifBtn.hidden = true; return; }
    notifStatus.textContent = p === 'granted' ? t('notifyGranted') : p === 'denied' ? t('notifyDenied') : '';
    notifBtn.hidden = p !== 'default';
  };
  notifBtn.addEventListener('click', async () => {
    await requestNotifications();
    const hadFocus = document.activeElement === notifBtn;
    await showNotif();
    if (hadFocus && notifBtn.hidden) notifStatus.focus();
  });
  notifStatus.tabIndex = -1;
  showNotif();
  const testBtn = h('button', { type: 'button', class: 'btn btn-primary' }, icon('⚡'), ' ', t('setTest'));
  testBtn.addEventListener('click', () => alertUser({ text: t('testAlertText'), kind: 'test', mood: 'alert' }));

  root.append(section(t('setAlerts'), { id: 'alerts' },
    h('p', {}, testBtn),
    radios('flash', t('setFlash'), [['off', t('flashOff')], ['soft', t('flashSoft')], ['strong', t('flashStrong')]]),
    check('vibrate', t('setVibrate'), vib ? null : t('vibrateUnsupported')),
    h('fieldset', { class: 'patterns' }, h('legend', {}, t('setPatterns')),
      h('ul', { class: 'plain-list' }, patterns.map(([kind, key]) => {
        const b = h('button', { type: 'button', class: 'btn btn-small', disabled: !vib }, icon('📳'), ' ', t('testPattern'), sr(': ' + t(key)));
        b.addEventListener('click', () => vibrate(kind, true));
        return h('li', { class: 'pattern' }, h('span', {}, t(key)), ' ', h('span', { class: 'pat-viz', 'aria-hidden': 'true' },
          PATTERNS[kind].filter((_, i) => i % 2 === 0).map(ms => h('span', { class: 'pat-bar', style: { width: Math.max(6, ms / 10) + 'px' } }))), ' ', b);
      }))),
    radios('bannerSeconds', t('setBanner'), [[0, t('bannerSticky')], [10, t('bannerN', { n: 10 })], [30, t('bannerN', { n: 30 })], [60, t('bannerN', { n: 60 })]]),
    select('threshold', t('setThreshold'), [1, 2, 3, 4, 5, 7, 10, 15], n => t('minutes', { n })),
    check('newsAlerts', t('setNewsAlerts')),
    h('div', { class: 'field' }, h('p', { class: 'label' }, t('setNotify')), notifStatus, notifBtn)));

  root.append(section(t('setLive'), { id: 'live' },
    select('refresh', t('setRefresh'), [10, 15, 20, 30, 60], n => t('refreshN', { n }), () => startEngine()),
    check('srAnnounce', t('setSr'), t('setSrHint')),
    demoData ? null : check('demo', t('setDemo'), t('setDemoHint'))));

  const reset = h('button', { type: 'button', class: 'btn btn-danger' }, icon('🗑'), ' ', t('resetAll'));
  reset.addEventListener('click', () => {
    if (!confirm(t('resetConfirm'))) return;
    resetAll();
    relang().then(() => announce(t('resetDone')));
  });
  root.append(section(t('setData'), { id: 'data' }, h('p', {}, t('setDataHint')), reset),
    section(t('setAbout'), { id: 'about' }, h('p', {}, t(demoData ? 'demoAbout' : 'about'))));
}
