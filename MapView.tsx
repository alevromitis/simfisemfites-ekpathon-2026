// An OpenStreetMap map, as a visual extra. Everything on it is also in the lists next to it, which is what
// screen readers use: the map is one labelled region that keyboard users can pan (arrow keys) and zoom (+ and −),
// and its drawn layers are hidden from assistive technology.
import { useEffect, useId, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { L as t, language } from './i18n'

export type MapStation = { id: string; name: string; lat: number; lon: number; warn: boolean; live: boolean }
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

const directions = [
  { arrow: '←', en: 'Move west', el: 'Μετακίνηση δυτικά', offset: [-80, 0] },
  { arrow: '↑', en: 'Move north', el: 'Μετακίνηση βόρεια', offset: [0, -80] },
  { arrow: '↓', en: 'Move south', el: 'Μετακίνηση νότια', offset: [0, 80] },
  { arrow: '→', en: 'Move east', el: 'Μετακίνηση ανατολικά', offset: [80, 0] },
] as const

export default function MapView({ label, stations, lines = [], paths = [], places = [], onStation }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const helpId = useId()
  const map = useRef<L.Map | null>(null)
  const layers = useRef<L.LayerGroup | null>(null)
  const station = useRef(onStation)
  station.current = onStation
  const lang = language()
  const [tilesUnavailable, setTilesUnavailable] = useState(false)
  // Fit the view only when what is shown changes, not on every status update, so the rider's panning stays.
  const framed = useRef('')

  useEffect(() => {
    if (!box.current) return
    const coarsePointer = matchMedia('(pointer: coarse)').matches
    const created = L.map(box.current, {
      dragging: !coarsePointer, touchZoom: !coarsePointer, tapHold: !coarsePointer,
      center: [37.98, 23.73], zoom: 13, zoomSnap: 0.5, scrollWheelZoom: false, zoomAnimation: false, zoomControl: false,
    })
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, minZoom: 9, referrerPolicy: 'strict-origin-when-cross-origin',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => setTilesUnavailable(true)).addTo(created)
    const refreshTiles = () => {
      setTilesUnavailable(false)
      tiles.redraw()
    }
    window.addEventListener('online', refreshTiles)
    created.attributionControl.setPrefix(false)
    created.getPane('mapPane')?.setAttribute('aria-hidden', 'true')
    layers.current = L.layerGroup().addTo(created)
    map.current = created
    return () => {
      window.removeEventListener('online', refreshTiles)
      created.remove()
      map.current = null
      layers.current = null
      framed.current = ''
    }
  }, [])

  useEffect(() => {
    if (!map.current) return
    const control = L.control.zoom({
      zoomInTitle: t('Zoom in', 'Μεγέθυνση'),
      zoomOutTitle: t('Zoom out', 'Σμίκρυνση'),
    }).addTo(map.current)
    return () => { control.remove() }
  }, [lang])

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
        interactive: !!onStation,
        icon: L.divIcon({
          className: 'map-pin-wrap',
          iconSize: undefined,
          html: `<span class="map-pin${item.warn ? ' warn' : ''}">${item.warn ? '<b>!</b> ' : ''}${escape(item.name)}</span>`,
        }),
      }).addTo(group)
      if (onStation) marker.on('click', () => station.current?.(item.id))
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
  }, [stations, lines, paths, places, !!onStation])

  return (
    <div className="map-wrap">
      {/* Before the map, so keyboard and screen-reader users get the instructions before the controls. */}
      <p className="map-note map-help" id={helpId}>{t('Use the direction buttons or arrow keys to move the map, and + and − to zoom. The lists show the same information.',
        'Χρησιμοποίησε τα κουμπιά κατεύθυνσης ή τα βελάκια για να μετακινήσεις τον χάρτη, και + και − για ζουμ. Οι λίστες δείχνουν τις ίδιες πληροφορίες.')}</p>
      <div aria-describedby={helpId} aria-label={label} className="map" ref={box} role="region" />
      <div aria-label={t('Move the map', 'Μετακίνηση χάρτη')} className="map-pan" role="group">
        {directions.map(({ arrow, en, el, offset: [x, y] }) => (
          <button aria-label={t(en, el)} key={arrow} onClick={() => map.current?.panBy([x, y], { animate: false })} type="button">
            <span aria-hidden="true">{arrow}</span>
          </button>
        ))}
      </div>
      {tilesUnavailable && <p className="map-note">{t('Some map tiles are unavailable. The text still gives you station and trip information.',
        'Τμήματα του χάρτη δεν είναι διαθέσιμα. Οι πληροφορίες σταθμών και διαδρομών εμφανίζονται στο κείμενο.')}</p>}
    </div>
  )
}
