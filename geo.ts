// Places, distances and links to outside maps. Searches go to OpenStreetMap's Nominatim only when the rider asks.
import { L } from './i18n'

export type Place = { lat: number; lon: number; name: string; station?: string }

// Central Athens (Syntagma Square), for trying Doko without sharing a location. The name follows the language.
export const samplePlace: Place = {
  lat: 37.9755, lon: 23.7348,
  get name() { return L('Syntagma Square (sample location)', 'Πλατεία Συντάγματος (δείγμα τοποθεσίας)') },
}

export function distance(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

// Streets are rarely straight: a walk is about 1.3 times the straight-line distance. 1.2 m/s is an unhurried pace.
export const walkFactor = 1.3
export const walkSpeed = 1.2
export const walkSeconds = (meters: number) => meters * walkFactor / walkSpeed

export function distanceText(meters: number) {
  const walked = meters * walkFactor
  return walked < 1000 ? `${Math.max(10, Math.round(walked / 10) * 10)} m` : `${(walked / 1000).toFixed(1)} km`
}

export function minutesText(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return `${minutes} ${L('min', 'λεπ.')}`
}

export type LocateError = 'denied' | 'unavailable'

export function locate(): Promise<Place & { accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject('unavailable' satisfies LocateError)
    navigator.geolocation.getCurrentPosition(
      position => resolve({
        lat: position.coords.latitude, lon: position.coords.longitude, accuracy: position.coords.accuracy,
        name: L('Your location', 'Η τοποθεσία σου'),
      }),
      error => reject((error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable') satisfies LocateError),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 },
    )
  })
}

// Greater Athens, so a search for "Syntagma" doesn't find a square in another city.
const athens = '23.45,38.20,24.10,37.80'

export async function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({
    q: query, format: 'jsonv2', limit: '5', viewbox: athens, bounded: '1', 'accept-language': L('en,el', 'el,en'),

  })
  // Nominatim's usage policy asks web apps to identify themselves with a Referer. The hosted site sends none by
  // default (Referrer-Policy: no-referrer), so send the site's origin only, never the page path.
  const response = await fetch('https://nominatim.openstreetmap.org/search?' + params, {
    signal, referrerPolicy: 'strict-origin-when-cross-origin',
  })
  if (!response.ok) throw new Error(`Place search returned ${response.status}`)
  const results: { lat: string; lon: string; display_name: string; name?: string }[] = await response.json()
  return results.map(result => ({
    lat: Number(result.lat),
    lon: Number(result.lon),
    // The full address is long: keep the name and the next two parts (street, area).
    name: result.display_name.split(', ').slice(0, 3).join(', '),
  })).filter(place => Number.isFinite(place.lat) && Number.isFinite(place.lon))
}

export function googleMapsLink(from: Place, to: Place, mode: 'walking' | 'transit') {
  const params = new URLSearchParams({
    api: '1', origin: `${from.lat},${from.lon}`, destination: `${to.lat},${to.lon}`, travelmode: mode,
  })
  return 'https://www.google.com/maps/dir/?' + params
}

export function openStreetMapLink(place: Place) {
  return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=17/${place.lat}/${place.lon}`
}
