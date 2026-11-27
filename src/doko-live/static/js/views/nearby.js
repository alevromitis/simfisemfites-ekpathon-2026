import { h, icon, distance, bearing, lineSort } from '../util.js';
import { t, lang } from '../i18n.js';
import { state } from '../store.js';
import { nameNode, lineBadge, loadingBox, errorBox, announce, focusEl, distText, walkMinutes, compassText } from '../ui.js';
import { demoData, getClosest, getRoutesForStop, geocode } from '../api.js';
import { createMap } from '../map.js';

// Kept only in memory for this tab (never stored), so "Back" returns to the same list.
let lastPlace = null;
export const samplePlace = () => ({ lat: 37.9755, lng: 23.7348, name: t('demoPlace') });

export async function render(ctx) {
  const { root } = ctx;
  ctx.heading(t('nearbyTitle'));

  const locStatus = h('p', { class: 'hint', id: 'loc-status' });
  const locBtn = h('button', { type: 'button', class: 'btn btn-primary btn-big' }, icon('📍'), ' ', t(demoData ? 'demoLocation' : 'useLocation'));
  locBtn.addEventListener('click', locate);

  const results = h('section', { class: 'card', 'aria-labelledby': 'near-h', hidden: true },
    h('h2', { id: 'near-h', tabindex: '-1' }));
  const addr = addressForm(place => showStops(place.lat, place.lng, place.name, null, true));

  root.append(h('div', { class: 'card stack' }, locBtn, locStatus), addr, results);

  function locate() {
    if (demoData) {
      const { lat, lng, name } = samplePlace();
      showStops(lat, lng, name, null, true);
      return;
    }
    if (!navigator.geolocation) { locStatus.textContent = t('locUnavailable'); announce(locStatus.textContent); return; }
    locStatus.textContent = t('locating');
    announce(t('locating'));
    locBtn.disabled = true;
    navigator.geolocation.getCurrentPosition(pos => {
      locBtn.disabled = false;
      if (ctx.signal.aborted) return;
      const { latitude, longitude, accuracy } = pos.coords;
      locStatus.textContent = t('locAccuracy', { m: Math.round(accuracy) });
      showStops(latitude, longitude, t('myLocation'), accuracy, true);
    }, err => {
      locBtn.disabled = false;
      locStatus.textContent = err.code === 1 ? t('locDenied') : t('locUnavailable');
      announce(locStatus.textContent);
    }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
  }

  let mapApi = null;
  let search = 0;
  ctx.onCleanup(() => mapApi?.destroy());

  async function showStops(lat, lng, placeName, accuracy, moveFocus) {
    const request = ++search;
    mapApi?.destroy();
    mapApi = null;
    lastPlace = { lat, lng, name: placeName, accuracy };
    results.hidden = false;
    const head = results.querySelector('h2');
    head.textContent = t('stopsNear', { place: placeName });
    for (const el of [...results.children]) if (el !== head) el.remove();
    results.append(loadingBox());
    if (moveFocus) focusEl(head);
    let stops;
    try { stops = await getClosest(lat, lng, { signal: ctx.signal }); }
    catch (e) {
      if (ctx.signal.aborted || request !== search) return;
      results.querySelector('.loading')?.remove();
      results.append(errorBox(e, () => showStops(lat, lng, placeName, accuracy, false)));
      return;
    }
    if (ctx.signal.aborted || request !== search) return;
    results.querySelector('.loading')?.remove();
    for (const s of stops) { s.dist = distance(lat, lng, s.lat, s.lng); s.dir = bearing(lat, lng, s.lat, s.lng); }
    stops.sort((a, b) => a.dist - b.dist);
    const count = h('p', { class: 'count' }, t('stopsFound', { n: stops.length }));
    const ol = h('ol', { class: 'near-list' }, stops.map((s, i) => {
      const badges = h('span', { class: 'badges' });
      if (i < 10) getRoutesForStop(s.code).then(rs => {
        const ids = [...new Set(rs.map(r => r.id))].sort(lineSort);
        badges.replaceChildren(...ids.map(id => lineBadge(id)));
      }).catch(() => {});
      return h('li', {},
        h('a', { href: '#/stop/' + s.code, class: 'near-link' }, nameNode(s.descr, s.descrEng)),
        h('p', { class: 'muted' }, t('away', { dist: distText(s.dist), dir: compassText(s.dir) }), ' · ', t('walkMin', { n: walkMinutes(s.dist) }),
          s.street ? [' · ', nameNode(s.street, s.streetEng)] : null),
        badges);
    }));
    results.append(count, ol);
    announce(count.textContent);
    if (state.settings.showMap) {
      const host = h('div');
      results.append(host);
      try {
        mapApi = await createMap(host, { label: t('stopsNear', { place: placeName }) });
        mapApi.setMe(lat, lng, accuracy);
        mapApi.setStops(stops, { onClick: s => { location.hash = '#/stop/' + s.code; } });
        mapApi.fitTo([[lat, lng], ...stops.slice(0, 8).map(s => [s.lat, s.lng])]);
      } catch { host.remove(); }
    }
  }

  if (lastPlace) showStops(lastPlace.lat, lastPlace.lng, lastPlace.name, lastPlace.accuracy, false);
}

/** Address search used here and in the trip planner. Calls onPick({lat, lng, name}). */
export function addressForm(onPick, { idPrefix = 'addr', label = t('addrLabel'), searchName = label } = {}) {
  const input = h('input', { id: idPrefix + '-q', type: 'search', autocomplete: 'street-address', 'aria-describedby': idPrefix + '-hint' });
  const error = h('p', { id: idPrefix + '-error', class: 'field-error', hidden: true });
  const out = h('div', { class: 'addr-results' });
  const form = h('form', { class: 'card stack', role: 'search', 'aria-label': searchName },
    h('label', { for: idPrefix + '-q', class: 'label' }, label),
    h('p', { id: idPrefix + '-hint', class: 'hint' }, t(demoData ? 'demoAddrHint' : 'addrHint')),
    h('div', { class: 'inline' }, input, h('button', { type: 'submit', class: 'btn' }, icon('🔎'), ' ', t('addrSearch'))),
    error, out);
  let search = 0;
  function clearError() {
    input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', idPrefix + '-hint');
    error.hidden = true;
  }
  input.addEventListener('input', clearError);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const request = ++search;
    const q = input.value.trim();
    if (q.length < 2 || q.length > 120) {
      out.replaceChildren();
      error.textContent = t('addrBad');
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', idPrefix + '-hint ' + error.id);
      input.focus();
      announce(error.textContent);
      return;
    }
    clearError();
    out.replaceChildren(loadingBox());
    try {
      const res = await geocode(q, lang());
      if (!out.isConnected || request !== search) return;
      if (!res.length) { out.replaceChildren(h('p', { role: 'status' }, t('addrNone'))); return; }
      const head = h('h3', { tabindex: '-1' }, t('addrResults'));
      out.replaceChildren(head, h('ul', { class: 'plain-list addr-list' }, res.map(r => {
        const short = r.display.split(',').slice(0, 3).join(',');
        const b = h('button', { type: 'button', class: 'btn btn-list' }, icon('📌'), ' ', short);
        b.addEventListener('click', () => onPick({ lat: r.lat, lng: r.lng, name: r.name || short }));
        return h('li', {}, b);
      })));
      announce(`${t('addrResults')}: ${res.length}`);
    } catch (err) {
      if (out.isConnected && request === search) out.replaceChildren(errorBox(err));
    }
  });
  return form;
}
