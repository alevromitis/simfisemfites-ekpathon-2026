// "How Doko works": the instructions are part of the accessible chain.
// Workshop deck (Βελισσαροπούλου, ΕΚΠΑthon 2026) slide 23: the rider must manage alone from start to end,
// «Μέχρι και στις ΟΔΗΓΙΕΣ ΧΡΗΣΗΣ»; slides 16–17: one inaccessible link breaks the whole chain;
// slide 22: riders who are not told how things work are a common failure. The page uses short plain
// sentences, a symbol next to every heading item, and a "try it" button for each alert (several means
// of representation and action, UDL 1.2, 2.5 and 4.1). Sources: docs/frontend-deck-basis.md.
import { h, icon, sr } from '../util.js';
import { t } from '../i18n.js';
import { section } from '../ui.js';
import { demoData } from '../api.js';
import { PATTERNS, ALERT_ICONS, alertTitle, alertUser } from '../alerts.js';

const ALERT_KINDS = [
  ['bus', 'patBus', 'alert'], ['prepare', 'patPrepare', 'alert'], ['getoff', 'patGetoff', 'alert'],
  ['lift', 'patLift', 'oops'], ['news', 'patNews', 'alert'], ['problem', 'patProblem', 'oops'],
];

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('helpTitle'));
  root.append(h('p', { class: 'lead' }, t('helpIntro')));

  // 1. the three steps
  root.append(section(t('helpStepsTitle'), { id: 'help-steps' },
    h('ol', { class: 'help-steps' },
      [['🔎', 'helpStep1'], ['🔔', 'helpStep2'], ['📳', 'helpStep3']].map(([ico, key]) =>
        h('li', {}, h('span', { class: 'help-ico', 'aria-hidden': 'true' }, ico), h('span', {}, t(key)))))));

  // 2. what each alert means: symbol, title, meaning, vibration pattern drawn and in words, a test button
  root.append(section(t('helpAlertsTitle'), { id: 'help-alerts' },
    h('p', { class: 'hint' }, t('helpAlertsHint')),
    h('ul', { class: 'help-alerts' }, ALERT_KINDS.map(([kind, patKey, mood]) => {
      const title = alertTitle(kind);
      const tryBtn = h('button', { type: 'button', class: 'btn btn-small' }, icon('⚡'), ' ', t('helpTry'),
        sr(' ' + t('helpTryFor', { what: title })));
      tryBtn.addEventListener('click', () => alertUser({ kind, mood, bad: kind === 'problem',
        text: t('helpSample', { what: t('helpWhat_' + kind) }) }));
      return h('li', { class: 'help-alert' },
        h('span', { class: 'help-ico help-ico-big', 'aria-hidden': 'true' }, ALERT_ICONS[kind]),
        h('div', { class: 'help-alert-body' },
          h('h3', {}, title),
          h('p', {}, t('helpWhat_' + kind)),
          h('p', { class: 'hint' },
            h('span', { class: 'pat-viz', 'aria-hidden': 'true' },
              PATTERNS[kind].filter((_, i) => i % 2 === 0).map(ms => h('span', { class: 'pat-bar', style: { width: Math.max(6, ms / 10) + 'px' } }))),
            ' ', t('helpVibration', { pattern: t(patKey).split(':').slice(1).join(':').trim() || t(patKey) }))),
        tryBtn);
    }))));

  // 3. missed it?
  root.append(section(t('helpMissedTitle'), { id: 'help-missed' },
    h('p', {}, t('helpMissed')),
    h('p', {}, h('a', { href: '#/' }, t('navHome')))));

  // 4. the chain of the trip, one link per step, each with the page that covers it
  const chain = [
    ['🔎', 'chain_find', 'chain_find_does', '#/nearby', 'navNearby'],
    ['🚏', 'chain_wait', 'chain_wait_does', demoData ? '#/stop/90101' : '#/lines', demoData ? 'demoStop' : 'navLines'],
    ['🚌', 'chain_ride', demoData ? 'chain_ride_does_s' : 'chain_ride_does', demoData ? '#/sensors' : '#/lines', demoData ? 'navSensors' : 'navLines'],
    ['🚪', 'chain_off', 'chain_off_does', demoData ? '#/route/9011' : '#/lines', demoData ? 'demoRoute' : 'navLines'],
    ['🛗', 'chain_exit', 'chain_exit_does', '#/lifts', 'navLifts'],
  ];
  root.append(section(t('helpChainTitle'), { id: 'help-chain' },
    h('p', {}, t('helpChainIntro')),
    h('ol', { class: 'chain' }, chain.map(([ico, title, does, href, page]) =>
      h('li', {},
        h('span', { class: 'help-ico', 'aria-hidden': 'true' }, ico),
        h('div', {}, h('h3', {}, t(title)), h('p', {}, t(does)),
          h('a', { href, class: 'chain-link' }, t(page), ' ', icon('→'))))))));

  // 5. limits, including what to do in an emergency (verified: civilprotection.gov.gr FAQ, Oct 2024)
  root.append(section(t('helpLimitsTitle'), { id: 'help-limits' },
    h('ul', { class: 'plain-list help-limits' },
      h('li', {}, icon('ℹ'), ' ', t(demoData ? 'helpLimitData_s' : 'helpLimitData')),
      h('li', {}, icon('📱'), ' ', t('helpLimitOpen')),
      h('li', { class: 'help-112' }, icon('🆘'), ' ', h('strong', {}, t('helpLimit112')),
        h('span', { class: 'hint help-src' }, ' ', t('helpLimit112Src'))))));

  // 6. make it yours
  root.append(section(t('helpYoursTitle'), { id: 'help-yours' },
    h('p', {}, t('helpYours')),
    h('div', { class: 'actions' },
      h('a', { class: 'btn btn-primary', href: '#/setup' }, icon('✓'), ' ', t('setupLink')),
      h('a', { class: 'btn', href: '#/settings' }, icon('⚙'), ' ', t('navSettings')))));
}
