// An OpenStreetMap map, as a visual extra. Everything on it is also in the lists next to it, which is what
// screen readers use: the map is one labelled region that keyboard users can pan (arrow keys) and zoom (+ and −),
// and its drawn layers are hidden from assistive technology.
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { L as t } from './i18n'

export type MapStation = { id: string; name: string; lat: number; lon: number; warn: boolean }
export type MapLine = { id: string; color: string; points: [number, number][] }
export type MapPath = { points: [number, number][]; color: string; walk: boolean }
export type MapPlace = { lat: number; lon: number; name: string; kind: 'me' | 'from' | 'to' }

type Props = {
  label: string
  stations: MapStation[]
  lines?: MapLine[]
  paths?: MapPath[]
  places?: MapPlace[]
  onStation?: (id: string) => void
}

const escape = (text: string) => text.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)

export default function MapView({ label, stations, lines = [], paths = [], places = [], onStation }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layers = useRef<L.LayerGroup | null>(null)
  const station = useRef(onStation)
  station.current = onStation
  // Fit the view only when what is shown changes, not on every status update, so the rider's panning stays.
  const framed = useRef('')

  useEffect(() => {
    if (!box.current) return
    const created = L.map(box.current, {
      center: [37.98, 23.73], zoom: 13, zoomSnap: 0.5, scrollWheelZoom: false, zoomAnimation: false,
    })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, minZoom: 9, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(created)
    created.attributionControl.setPrefix(false)
    created.getPane('mapPane')?.setAttribute('aria-hidden', 'true')
    layers.current = L.layerGroup().addTo(created)
    map.current = created
    return () => {
      created.remove()
      map.current = null
      layers.current = null
      framed.current = ''
    }
  }, [])

  useEffect(() => {
    const current = map.current
    const group = layers.current
    if (!current || !group) return
    group.clearLayers()
    for (const line of lines) {
      L.polyline(line.points, { color: line.color, weight: 4, opacity: 0.55, interactive: false }).addTo(group)
    }
    for (const path of paths) {
      L.polyline(path.points, {
        color: path.color, weight: path.walk ? 4 : 7, opacity: 0.95, dashArray: path.walk ? '2 9' : undefined,
        lineCap: 'round', interactive: false,
      }).addTo(group)
    }
    for (const item of stations) {
      const marker = L.marker([item.lat, item.lon], {
        keyboard: false,
        icon: L.divIcon({
          className: 'map-pin-wrap',
          iconSize: undefined,
          html: `<span class="map-pin${item.warn ? ' warn' : ''}">${item.warn ? '<b>!</b> ' : ''}${escape(item.name)}</span>`,
        }),
      }).addTo(group)
      marker.on('click', () => station.current?.(item.id))
    }
    for (const place of places) {
      L.marker([place.lat, place.lon], {
        keyboard: false, interactive: false,
        icon: L.divIcon({
          className: 'map-pin-wrap', iconSize: undefined,
          html: `<span class="map-place map-${place.kind}">${place.kind === 'me' ? escape(t('You', 'Εσύ')) : place.kind === 'from' ? 'A' : 'B'}</span>`,
        }),
      }).addTo(group)
    }
    const points: [number, number][] = paths.length
      ? paths.flatMap(path => path.points)
      : [...stations.map(item => [item.lat, item.lon] as [number, number]), ...places.map(place => [place.lat, place.lon] as [number, number])]
    const key = JSON.stringify(points.map(([lat, lon]) => [lat.toFixed(4), lon.toFixed(4)]))
    if (points.length && key !== framed.current) {
      framed.current = key
      current.invalidateSize()
      current.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 })
    }
  }, [stations, lines, paths, places])

  return (
    <div className="map-wrap">
      <div aria-label={label} className="map" ref={box} role="region" />
      <p className="map-note">{t('Drag or use the arrow keys to move the map, and + and − to zoom. The lists show the same information.',
        'Σύρε ή χρησιμοποίησε τα βελάκια για να μετακινήσεις τον χάρτη, και + και − για ζουμ. Οι λίστες δείχνουν τις ίδιες πληροφορίες.')}</p>

    </div>
  )
}
