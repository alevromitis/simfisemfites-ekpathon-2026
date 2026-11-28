// Rider reports: a rider reports a problem in one tap, other riders confirm it, and once enough
// of them agree Doko alerts the riders it affects. The rules are enforced by the server (reports.py).
import { h, icon, sr, stripAccents } from './util.js';
import { t } from './i18n.js';
import { state, save } from './store.js';
import { api } from './api.js';
import { nameText, errorText, focusEl } from './ui.js';
import { alertUser } from './alerts.js';

/** Problem types, and the kinds of place each one can be reported against (same table as reports.py). */
export const KINDS = {
  screen: { icon: '📺', key: 'Screen', targets: ['vehicle'] },
  announce: { icon: '🔇', key: 'Announce', targets: ['vehicle', 'stop', 'station'] },
  stopsign: { icon: '🚏', key: 'Stopsign', targets: ['stop'] },
  lift: { icon: '🛗', key: 'Lift', targets: ['station'] },
};
export const kindText = (kind, short = false) => t('rk' + (KINDS[kind]?.key || 'Screen') + (short ? 'Short' : ''));

// ------------------------------------------------------------ server calls
/** A random anonymous ID for this browser. The server stores only a salted hash of it. */
function deviceId() {
  if (!state.device) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    state.device = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    save();
  }
  return state.device;
}
const headers = () => ({ 'X-Doko-Device': deviceId() });

/** Open reports, or with {days} every report of that period. Returns {reports, rules}. */
export async function fetchReports(params = {}, opts = {}) {
  return (await api('/api/reports', params, { ...opts, headers: headers() })).data;
}
async function post(path, body, remember = true) {
  const r = await api(path, {}, { method: 'POST', body, headers: headers() });
  if (remember && !state.myReports.includes(r.data.id)) { state.myReports.push(r.data.id); save(); }
  return r;
}
export const sendReport = (kind, target) => post('/api/reports', { kind, target });
export const voteReport = (id, vote) => post(`/api/reports/${id}/vote`, { vote });
export const flagReport = id => post(`/api/reports/${id}/flag`, {}, false);

// ------------------------------------------------------------ text
const normStation = s => stripAccents(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** Does a STASY station name (Greek or English) refer to this report target? */
export const sameStation = (name, tg) => tg.type === 'station' &&
  [tg.code, tg.name, tg.nameEn].some(x => x && normStation(x) === normStation(name));

export function targetText(tg) {
  if (tg.type === 'vehicle') return t('tgVehicle', { veh: tg.code, line: tg.line });
  const name = nameText(tg.name || '', tg.nameEn || '');
  if (tg.type === 'station') return t('tgStation', { name: name || tg.code });
  return name ? t('tgStop', { name }) : t('tgStopCode', { code: tg.code });
}
export function statusText(r) {
  if (r.status === 'confirmed') return t('rsConfirmed', { n: r.confirms });
  if (r.status === 'pending') return t('rsPending', { n: r.confirms, need: r.need });
  return t({ dismissed: 'rsDismissed', hidden: 'rsHidden' }[r.status] || 'rsExpired');
}
export function relTime(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 90) return t('agoNow');
  if (s < 90 * 60) return t('agoMin', { n: Math.round(s / 60) });
  if (s < 36 * 3600) return t('agoHour', { n: Math.round(s / 3600) });
  return t('agoDay', { n: Math.round(s / 86400) });
}
const CHIP = { confirmed: ['⚠', 'st-error'], pending: ['⏳', 'st-warning'], dismissed: ['✓', 'st-ok'],
  expired: ['–', 'st-unknown'], hidden: ['⚑', 'st-unknown'] };
export function statusChip(r) {
  const [ico, cls] = CHIP[r.status] || CHIP.expired;
  return h('span', { class: 'chip ' + cls }, icon(ico), ' ', statusText(r));
}
function failText(e) {
  const why = { limited: 'reportLimited', closed: 'reportClosed', own: 'reportOwn' }[e?.kind];
  return t('reportFailed', { why: why ? t(why) : errorText(e) });
}

// ------------------------------------------------------------ alerts
/** The rider tipped a report over the line: thank them, and don't alert them about it again later. */
function confirmedByMe(r) {
  if (!state.seenReports.includes(r.id)) state.seenReports.push(r.id);
  save();
  alertUser({ kind: 'report', mood: 'happy',
    text: t('reportConfirmedByYou', { n: r.confirms, what: kindText(r.kind), where: targetText(r.target) }) });
}

/** Is a report about something this rider follows? */
function relevant(r) {
  if (state.myReports.includes(r.id)) return true;
  const tg = r.target;
  const arrival = state.watches.filter(w => w.kind === 'arrival');
  if (tg.type === 'stop') return state.favStops.some(s => String(s.code) === tg.code) || arrival.some(w => w.stop === tg.code);
  if (tg.type === 'vehicle') return state.favLines.some(l => l.id === tg.line) || arrival.some(w => w.lineId === tg.line);
  return state.watches.some(w => w.kind === 'lift' && sameStation(w.station, tg));
}

let lastCheck = 0;
/** Called by the alert engine: alerts once for each newly confirmed report the rider follows. */
export async function checkReports(force) {
  if (!state.settings.reportAlerts) return;
  const following = state.favStops.length || state.favLines.length || state.watches.length || state.myReports.length;
  if (!following || (!force && Date.now() - lastCheck < 55e3)) return;
  lastCheck = Date.now();
  try {
    const { reports } = await fetchReports();
    for (const r of reports) {
      // Only confirmations that happen while Doko is in use, so opening the app never sets off a burst of old alerts.
      if (r.status !== 'confirmed' || !(r.confirmedAt >= state.reportsSince) || state.seenReports.includes(r.id) || !relevant(r)) continue;
      state.seenReports.push(r.id);
      alertUser({ kind: 'report', mood: 'alert',
        text: t('reportAlert', { n: r.confirms, what: kindText(r.kind), where: targetText(r.target) }) });
    }
    save();
  } catch { /* try again next round */ }
}

// ------------------------------------------------------------ list of reports with vote buttons
/**
 * load: () => Promise<{reports, rules}>; onUpdate: called after the list changed.
 * Returns {el, refresh(), reports}. Re-renders only when something changed and keeps keyboard focus on the same button.
 */
export function reportList({ load, emptyText, onUpdate }) {
  const list = h('ul', { class: 'report-list' });
  const empty = h('p', { class: 'muted', hidden: true }, emptyText);
  const msg = h('p', { class: 'report-status', role: 'status', tabindex: '-1' });
  const el = h('div', { class: 'reports-box' }, list, empty, msg);
  let reports = [], rules = { hideAt: 3 }, sig = null, busy = false, loaded = false;

  async function refresh() {
    let data;
    try { data = await load(); } catch (e) {
      if (e?.kind !== 'aborted' && !loaded) { empty.hidden = false; empty.textContent = errorText(e); }
      return reports;
    }
    loaded = true;
    reports = data.reports;
    rules = data.rules || rules;
    empty.textContent = emptyText;
    const next = JSON.stringify(reports.map(r => [r.id, r.status, r.confirms, r.denies, r.mine, r.flaggedByMe]));
    if (next !== sig) { sig = next; render(); onUpdate?.(reports); }
    return reports;
  }

  function render() {
    const f = document.activeElement;
    const keep = list.contains(f) ? { id: f.closest('li')?.dataset.id, act: f.dataset.act } : null;
    list.replaceChildren(...reports.map(item));
    empty.hidden = reports.length > 0;
    if (keep) {
      const li = [...list.children].find(x => x.dataset.id === keep.id);
      focusEl(li?.querySelector(`[data-act="${keep.act}"]`) || li?.querySelector('button') || li?.querySelector('.report-what') || msg);
    }
  }

  function item(r) {
    const what = kindText(r.kind), where = targetText(r.target);
    const li = h('li', { class: 'report is-' + r.status, dataset: { id: r.id } },
      h('p', { class: 'report-what' }, icon(KINDS[r.kind]?.icon || '•'), ' ', h('strong', {}, what)),
      h('p', { class: 'report-where' }, where),
      h('p', { class: 'report-meta' }, statusChip(r),
        r.denies && r.status !== 'dismissed' ? h('span', { class: 'muted' }, t('rsDenies', { n: r.denies })) : null,
        h('span', { class: 'muted' }, t('reportedAgo', { ago: relTime(r.created) }))));
    if (!r.active) return li;
    if (r.mine === 'reporter') {
      li.append(h('p', { class: 'hint' }, t('youReported')));
      return li;
    }
    const btn = (act, ico, text, pressed) => {
      const b = h('button', { type: 'button', class: 'btn btn-small' + (pressed === undefined ? '' : ' toggle'), dataset: { act },
        'aria-pressed': pressed === undefined ? null : String(pressed) },
      icon(ico), ' ', text, sr(' – ' + t('voteFor', { what: `${what}, ${where}` })));
      b.addEventListener('click', () => act === 'flag' ? flag(r) : vote(r, act));
      return b;
    };
    li.append(h('div', { class: 'actions' },
      btn('yes', '✓', t('voteYes'), r.mine === 'yes'),
      btn('no', '✕', t('voteNo'), r.mine === 'no'),
      r.flaggedByMe ? null : btn('flag', '⚑', t('voteFlag'))));
    return li;
  }

  async function vote(r, value) {
    if (busy) return;
    busy = true;
    try {
      const res = await voteReport(r.id, value);
      msg.textContent = value === 'yes' ? t('votedYes') : t('votedNo');
      if (r.status !== 'confirmed' && res.data.status === 'confirmed') confirmedByMe(res.data);
    } catch (e) { msg.textContent = failText(e); }
    busy = false;
    await refresh();
  }
  async function flag(r) {
    if (busy || !confirm(t('flagConfirm', { n: rules.hideAt }))) return;
    busy = true;
    try { await flagReport(r.id); msg.textContent = t('flagged'); } catch (e) { msg.textContent = failText(e); }
    busy = false;
    await refresh();
  }

  return { el, refresh, get reports() { return reports; } };
}

// ------------------------------------------------------------ the report form
let formCount = 0;
/**
 * targets: () => [{value, label, target}] — the places the rider can report on this page.
 * Returns {el, refresh()}; call refresh() when the places change (it waits while the list is in use).
 */
export function reportForm({ targets, emptyText, onSent }) {
  const id = 'rf' + (++formCount);
  const where = h('select', { id: id + '-where' });
  const kinds = h('fieldset', { class: 'radios report-kinds' });
  const err = h('p', { class: 'field-error', id: id + '-err', hidden: true });
  const status = h('p', { class: 'report-status', role: 'status', tabindex: '-1' });
  const send = h('button', { type: 'submit', class: 'btn btn-primary' }, icon('📣'), ' ', t('reportSend'));
  const none = h('p', { class: 'muted', hidden: true }, emptyText);
  const form = h('form', { class: 'report-form', novalidate: true },
    h('p', { class: 'hint' }, t('reportPrivacy')),
    h('div', { class: 'field' }, h('label', { for: where.id, class: 'label' }, t('reportWhere')), where),
    kinds, err, send);
  const el = h('div', { class: 'report-form-box' }, none, form, status);
  let current = [], shownSig = null, busy = false;

  function refresh() {
    const list = targets();
    none.hidden = list.length > 0;
    form.hidden = list.length === 0;
    const sig = list.map(x => `${x.value}|${x.label}`).join('\n');
    if (sig === shownSig || document.activeElement === where) return; // don't change a list the rider is using
    shownSig = sig;
    current = list;
    const keep = where.value;
    where.replaceChildren(...list.map(x => h('option', { value: x.value }, x.label)));
    if (list.some(x => x.value === keep)) where.value = keep;
    fillKinds();
  }
  function fillKinds() {
    const type = (current.find(x => x.value === where.value) || current[0])?.target.type;
    const checked = kinds.querySelector('input:checked')?.value;
    const allowed = Object.keys(KINDS).filter(k => KINDS[k].targets.includes(type));
    if (kinds.dataset.type === type) return;
    kinds.dataset.type = type || '';
    kinds.replaceChildren(h('legend', {}, t('reportWhat')), ...allowed.map(k => {
      const rid = `${id}-${k}`;
      return h('div', { class: 'radio' },
        h('input', { type: 'radio', name: id + '-kind', id: rid, value: k, checked: k === checked, 'aria-describedby': rid + '-hint' }),
        h('label', { for: rid }, icon(KINDS[k].icon), ' ', kindText(k)),
        h('p', { class: 'hint', id: rid + '-hint' }, t(`rk${KINDS[k].key}Hint`)));
    }));
  }
  where.addEventListener('change', fillKinds);
  where.addEventListener('blur', refresh); // apply changes that arrived while the list was open
  kinds.addEventListener('change', () => { err.hidden = true; });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const kind = kinds.querySelector('input:checked')?.value;
    const place = current.find(x => x.value === where.value);
    if (!kind) {
      err.textContent = t('reportPickKind');
      err.hidden = false;
      kinds.querySelector('input')?.focus();
      return;
    }
    if (!place) return;
    busy = true;
    status.textContent = '';
    try {
      const r = await sendReport(kind, place.target);
      const d = r.data;
      status.textContent = !r.merged ? t('reportSent', { need: d.need }) : d.mine === 'reporter' ? t('reportAlready') : t('reportMerged');
      // A duplicate report counts as a confirmation and can be the one that confirms it.
      if (r.merged && d.status === 'confirmed' && d.confirmedAt && r.fetchedAt - d.confirmedAt < 3000) confirmedByMe(d);
      for (const input of kinds.querySelectorAll('input')) input.checked = false;
      onSent?.(d);
    } catch (e2) {
      status.textContent = failText(e2);
    }
    busy = false;
  });

  refresh();
  return { el, refresh };
}
