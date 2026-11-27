// The map is a visual extra: everything on it is also in the lists, which is what screen readers use.
// The map box itself is one labelled region that keyboard users can pan (arrows) and zoom (+/−).
// Its inner layers are hidden from assistive tech, and the zoom buttons sit outside it.
import { h, icon, sr } from './util.js';
import { t } from './i18n.js';
import { demoData } from './api.js';

let loading = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      document.head.append(h('link', { rel: 'stylesheet', href: '/vendor/leaflet/leaflet.css' }));
      const s = h('script', { src: '/vendor/leaflet/leaflet.js' });
      s.onload = () => resolve(window.L);
      s.onerror = () => { loading = null; reject(new Error('Leaflet failed to load')); };
      document.head.append(s);
    });
  }
  return loading;
}

const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export async function createMap(host, { label }) {
  const L = await loadLeaflet();
  if (!host.isConnected) throw new DOMException('Map view closed', 'AbortError');
  const box = h('div', { class: 'map', role: 'region', 'aria-label': label });
  const zoomIn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('+'), ' ', t('zoomIn'));
  const zoomOut = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('−'), ' ', t('zoomOut'));
  const fitBtn = h('button', { type: 'button', class: 'btn btn-quiet' }, icon('⤢'), ' ', t('fitMap'));
  const [before, after = ''] = t('mapAttribution').split('OpenStreetMap');
  const attrib = h('p', { class: 'map-attrib' }, demoData ? t('demoMap') : [before,
    h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener noreferrer' }, 'OpenStreetMap', sr(' ' + t('newTab'))),
    after]);
  const wrap = h('div', { class: 'map-wrap' }, box, h('div', { class: 'map-tools' }, zoomIn, zoomOut, fitBtn), attrib);
  host.append(wrap);

  // A pending Leaflet zoom transition can access its panes after map.remove().
  const map = L.map(box, { zoomControl: false, zoomAnimation: false, attributionControl: false, keyboard: true, scrollWheelZoom: false,
    zoomSnap: 0.5, center: [37.98, 23.73], zoom: 12 });
  if (!demoData) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, minZoom: 9, referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(map);
  map.getPane('mapPane').setAttribute('aria-hidden', 'true');

  const ink = cssVar('--ink') || '#14213D', card = cssVar('--card') || '#fff', accent = cssVar('--route') || '#0B5FFF', sun = '#FFC93C';
  let routeLayer = null, stopLayer = L.layerGroup().addTo(map), busLayer = L.layerGroup().addTo(map), meLayer = L.layerGroup().addTo(map);
  let bounds = null;

  zoomIn.addEventListener('click', () => map.zoomIn());
  zoomOut.addEventListener('click', () => map.zoomOut());
  fitBtn.addEventListener('click', () => api.fit());

  const api = {
    map, wrap,
    setLabel(text) { box.setAttribute('aria-label', text); },
    setRoute(points) {
      routeLayer?.remove();
      if (!points?.length) return;
      routeLayer = L.polyline(points, { color: accent, weight: 6, opacity: 0.85, interactive: false }).addTo(map);
      bounds = routeLayer.getBounds();
    },
    setStops(stops, { onClick, highlight } = {}) {
      stopLayer.clearLayers();
      for (const s of stops) {
        const hi = highlight && String(s.code) === String(highlight);
        const m = L.circleMarker([s.lat, s.lng], { radius: hi ? 9 : 5, color: ink, weight: hi ? 4 : 2,
          fillColor: hi ? sun : card, fillOpacity: 1, bubblingMouseEvents: false });
        if (onClick) m.on('click', () => onClick(s));
        m.addTo(stopLayer);
      }
      if (!bounds && stops.length) bounds = L.latLngBounds(stops.map(s => [s.lat, s.lng]));
    },
    setBuses(buses) {
      busLayer.clearLayers();
      for (const b of buses) {
        const el = h('span', { class: 'bus-pin' + (b.old ? ' is-old' : '') }, '🚌', h('b', {}, b.veh));
        L.marker([b.lat, b.lng], { icon: L.divIcon({ html: el, className: 'bus-pin-wrap', iconSize: null }),
          keyboard: false, interactive: false }).addTo(busLayer);
      }
    },
    setMe(lat, lng, accuracy) {
      meLayer.clearLayers();
      if (accuracy && accuracy < 2000) L.circle([lat, lng], { radius: accuracy, color: accent, weight: 1, fillOpacity: 0.1, interactive: false }).addTo(meLayer);
      L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 3, fillColor: accent, fillOpacity: 1, interactive: false }).addTo(meLayer);
    },
    fitTo(points) {
      if (points?.length) bounds = L.latLngBounds(points);
      api.fit();
    },
    fit() {
      map.invalidateSize();
      if (bounds) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 17 });
    },
    destroy() { map.remove(); wrap.remove(); },
  };
  return api;
}
