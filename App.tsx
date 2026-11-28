import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  clockTime, createProviderClock, disablePush, needsHomeScreen, notificationState, readSaved, requestNotifications,
  showSystemNotification, syncPush, useWakeLock, writeSaved, type ProviderClock, type PushState, type PushWatch,
} from './alerts'
import type { Place } from './geo'
import { normalDay, Planner, planTrip, withDemoFaults, type Issue, type LiveState, type Route, type Topology } from './planner'
import { LazyMap, mapLines, mapStations, NearbyStations, TripPlannerView } from './TripPlanner'
import { HelpView } from './Help'
import {
  alertText, type AlertFacts, equipmentLabel, L, language, locale, reasonText,
 setLanguage, stationName as localName, type Language,
} from './i18n'
import { RiderReports } from './Reports'

type View = 'home' | 'plan' | 'status' | 'alerts' | 'settings' | 'help'

// Functions, not constants: the texts follow the interface language at the time they are read.
const titles = (): Record<View, string> => ({
  home: L('Station board', 'Πίνακας σταθμού'),
  plan: L('Plan a trip', 'Σχεδίασε διαδρομή'),
  status: L('Station status', 'Κατάσταση σταθμών'),
  alerts: L('Alerts', 'Ειδοποιήσεις'),
  settings: L('Access settings', 'Ρυθμίσεις πρόσβασης'),
  help: L('Help and 112', 'Βοήθεια και 112'),
})

function Doko({ size = 72 }: { size?: number }) {
  return (
    <svg aria-hidden="true" className="doko" height={size} viewBox="0 0 96 96" width={size}>
      <path d="M27 39C19 27 19 10 27 8c7-2 12 17 13 27M56 35c2-17 8-29 15-27 8 3 5 23-4 34" />
      <path d="M48 34c-21 0-33 11-33 29 0 17 14 27 33 27s33-10 33-27c0-18-12-29-33-29Z" fill="var(--surface)" />
      <circle cx="35" cy="49" r="2" />
      <circle cx="59" cy="49" r="2" />
      <path d="M43 58c3 2.5 7 2.5 10 0" />
    </svg>
  )
}

// The app icon and favicon (public/icons/icon.svg), drawn in the current theme's colours.
function Logo() {
  return (
    <svg aria-hidden="true" className="logo" height="36" viewBox="0 0 96 96" width="36">
      <rect height="96" rx="21" width="96" />
      <g transform="translate(48 49.5) scale(0.82) translate(-48 -49)">
        <path className="logo-face" d="M27 39C19 27 19 10 27 8c7-2 12 17 13 27ZM56 35c2-17 8-29 15-27 8 3 5 23-4 34Z" />
        <path className="logo-face logo-head" d="M48 34c-21 0-33 11-33 29 0 17 14 27 33 27s33-10 33-27c0-18-12-29-33-29Z" />
        <circle cx="36" cy="55" r="3.6" />
        <circle cx="60" cy="55" r="3.6" />
        <path className="logo-smile" d="M42 66c3.5 3 8.5 3 12 0" />
      </g>
    </svg>
  )
}

function Icon({
  name,
  size = 24,
}: {
  name: 'bell' | 'help' | 'home' | 'map' | 'moon' | 'route' | 'settings' | 'sun'
  size?: number
}) {
  const paths: Record<string, ReactNode> = {
    bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14m0 3v.5" /></>,
    home: <path d="m3 11 9-8 9 8v10h-6v-6H9v6H3V11Z" />,
    map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />,
    route: <path d="M6 21v-9a5 5 0 0 1 5-5h8m-4-4 4 4-4 4M6 3v4" />,
    moon: <path d="M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11Z" />,
    settings: (
      <>
        <path d="M4 6h6m4 0h6M4 18h10m4 0h2M10 3v6m4 6v6" />
        <rect x="10" y="3" width="4" height="6" />
        <rect x="14" y="15" width="4" height="6" />
      </>
    ),
    sun: <path d="M12 3V1m0 22v-2M3 12H1m22 0h-2M4.2 4.2 2.8 2.8m18.4 18.4-1.4-1.4m0-15.6 1.4-1.4M2.8 21.2l1.4-1.4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z" />,
  }
  return (
    <svg aria-hidden="true" className="icon" height={size} viewBox="0 0 24 24" width={size}>
      {paths[name]}
    </svg>
  )
}

function Status({
  kind,
  children,
}: {
  kind: 'ok' | 'warning'
  children: ReactNode
}) {
  const mark = { ok: '✓', warning: '!' }[kind]
  return (
    <span className={`status status-${kind}`}>
      <b aria-hidden="true">{mark}</b> {children}
    </span>
  )
}

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean
  label: string
  onChange: () => void
}) {
  return (
    <button
      aria-pressed={checked}
      className="toggle-row"
      onClick={onChange}
      type="button"
    >
      <span>{label}</span>
      <span aria-hidden="true" className={`switch ${checked ? 'on' : ''}`}>
        <span />
      </span>
    </button>
  )
}

type Health = {
  provider_registered: boolean
  last_snapshot: number | null
  data_as_of: number | null
  events?: number
}
type Station = {
  id: string
  name: string
  name_el?: string
  lines: string[]
  open: boolean
  accessible: boolean
}
type Vehicle = { id: string; line: string; broken: boolean }
type Transfer = { from: string; to: string; walk_s: number; usable_now: boolean; step_free_now: boolean }
type Disruptions = {
  vehicles_broken: { vehicle: string; line: string; reason: string | null }[]
  doors_jammed: { vehicle: string; door: number }[]
  // Older saved boards may lack these two.
  stations_closed?: { id: string; reason: string | null }[]
  equipment_out?: { id: string }[]
}
type StationDetails = Station & {
  equipment: { id: string; label: string; ok: boolean }[]
  messages: { key: string; text: string; text_el?: string; severity: string; platform?: string }[]
  arrivals: { vehicle: string; line: string; destination: string | null; eta_s: number; here: boolean }[]
  arrivals_as_of?: number | null
}
type RiderEvent = {
  valid_until?: number
  msg: string
  push: boolean
  vibrate: number[]
  severity?: string
}
type StreamEvent = RiderEvent & AlertFacts & {
  id: number
  ts: number
  text?: string
  text_el?: string
}
// `events` is the server's latest event number, so a watch started offline knows where to catch up from.
type Snapshot = { timestamp: number; changedAt: number; clock: number; connected: boolean; events: number }
type Notice = { id: number; text: string; lang: Language; time: number }
type Preferences = {
  language: Language
  dark: boolean
  largeText: boolean
  vibration: boolean
  announcementLanguage: Language
  systemNotifications: boolean
  keepScreenOn: boolean
  stepFree: boolean
}
type Board = {
  stations: Station[]
  vehicles: Vehicle[]
  transfers: Transfer[]
  disruptions: Disruptions | null
  details: Record<string, StationDetails>
}
// The last live board, kept on the device so Doko opens with it offline.
type SavedBoard = Board & { savedAt: number; clock: number; rate: number; events: number }
// How an alert reaches the rider beyond the screen: vibration and a system notification.
type AlertDelivery = { tag: string; vibrate?: number[]; warn?: boolean }

function loadPreferences(): Preferences {
  const browser: Language = navigator.language.toLowerCase().startsWith('el') ? 'el' : 'en'
  const defaults: Preferences = {
    language: browser,
    dark: matchMedia('(prefers-color-scheme: dark)').matches,
    largeText: false,
    vibration: false,
    announcementLanguage: browser,
    systemNotifications: false,
    keepScreenOn: false,
    stepFree: false,
  }
  try {
    const saved: Partial<Preferences> | null = JSON.parse(localStorage.getItem('doko.preferences') ?? 'null')
    return {
      language: saved?.language === 'el' || saved?.language === 'en' ? saved.language : defaults.language,
      dark: typeof saved?.dark === 'boolean' ? saved.dark : defaults.dark,
      largeText: saved?.largeText === true,
      vibration: saved?.vibration === true,
      announcementLanguage: saved?.announcementLanguage === 'el' || saved?.announcementLanguage === 'en'
        ? saved.announcementLanguage : defaults.announcementLanguage,
      // Permission can be withdrawn in the browser settings between visits.
      systemNotifications: saved?.systemNotifications === true && notificationState() === 'granted',
      keepScreenOn: saved?.keepScreenOn === true,
      stepFree: saved?.stepFree === true,
    }
  } catch {
    return defaults
  }
}

function loadBoard(): SavedBoard | null {
  const saved = readSaved('doko.board') as Partial<SavedBoard> | null
  if (!saved || !Array.isArray(saved.stations) || !Array.isArray(saved.vehicles) || !Array.isArray(saved.transfers)
    || typeof saved.details !== 'object' || !saved.details || !Number.isFinite(saved.savedAt)) return null
  return {
    stations: saved.stations,
    vehicles: saved.vehicles,
    transfers: saved.transfers,
    disruptions: saved.disruptions ?? null,
    details: saved.details,
    savedAt: saved.savedAt as number,
    clock: Number(saved.clock) || 0,
    rate: Number(saved.rate) || 1,
    events: Number(saved.events) || 0,
  }
}

// The network's stations, lines, transfers and lifts change rarely, so the last copy is kept for offline planning.
function loadTopology(): Topology | null {
  const saved = readSaved('doko.network') as Partial<Topology> | null
  return saved && Array.isArray(saved.stations) && Array.isArray(saved.lines) && Array.isArray(saved.transfers)
    && Array.isArray(saved.equipment) ? saved as Topology : null
}

// A trip alert vibrates like a station equipment fault (doko-sim/sensors.json).
const tripPattern = [80, 60, 80, 60, 80]

// Same tags as the service worker (public/sw.js), so a page notification and a push notification for one
// event replace each other instead of stacking.
function deliveryFor(event: StreamEvent): AlertDelivery {
  const vehicleAlert = event.vehicle && (event.type === 'vehicle.approaching' || event.type === 'vehicle.arrived')
  return {
    tag: vehicleAlert ? `doko-${event.vehicle}@${event.station}-${event.type}` : `doko-${event.id}`,
    vibrate: event.push ? event.vibrate : undefined,
    warn: event.severity === 'warn',
  }
}

function loadHistory(): Notice[] {
  try {
    const records: unknown = JSON.parse(sessionStorage.getItem('doko.alerts') ?? '[]')
    if (!Array.isArray(records)) return []
    return records.filter((item): item is Notice => item && typeof item.text === 'string'
      && (item.lang === 'en' || item.lang === 'el') && Number.isSafeInteger(item.id)
      && Number.isFinite(new Date(item.time).getTime())).slice(0, 30)
  } catch {
    return []
  }
}

const api = (import.meta.env.VITE_DOKO_URL || 'http://localhost:8080').replace(/\/+$/, '') + '/api/v1'
// Providers can publish snapshots up to 20 seconds apart.
const staleAfter = 23000
type FeedStatus = 'connecting' | 'waiting' | 'current' | 'stale' | 'unavailable' | 'offline'
const feedStatus = (status: FeedStatus) => ({
  connecting: L('Connecting to the simulator…', 'Σύνδεση με την προσομοίωση…'),
  waiting: L('Waiting for a provider to register.', 'Αναμονή για πάροχο δεδομένων.'),
  current: L('Simulator connected', 'Η προσομοίωση είναι συνδεδεμένη'),
  stale: L('Waiting for fresh simulator data. Arrivals and alerts are paused.',
    'Αναμονή για νέα δεδομένα. Οι αφίξεις και οι ειδοποιήσεις έχουν σταματήσει προσωρινά.'),
  unavailable: L('Simulator unavailable. Live arrivals and alerts are paused.',
    'Η προσομοίωση δεν είναι διαθέσιμη. Οι ζωντανές αφίξεις και ειδοποιήσεις έχουν σταματήσει προσωρινά.'),
  offline: L('You are offline. Live arrivals and alerts are paused.',
    'Είσαι εκτός σύνδεσης. Οι ζωντανές αφίξεις και ειδοποιήσεις έχουν σταματήσει προσωρινά.'),
})[status]
// The server sends vehicle.approaching this many provider seconds before arrival (doko-sim/server/server.js).
const approachLead = 20
// Vibration patterns of vehicle.approaching and vehicle.arrived (doko-sim/sensors.json), for on-device estimates.
const approachPattern = [100, 80, 100]
const arrivalPattern = [200, 100, 200]
const stationAlertTypes = ['station.equipment_fault', 'station.equipment_restored', 'station.closed', 'station.reopened']
const pushNote = (state: PushState) => ({
  off: '',
  on: L('Alerts for your watches also reach you when Doko is closed. If your phone is offline, they arrive when it reconnects.',
    'Οι ειδοποιήσεις για όσα παρακολουθείς σε βρίσκουν και όταν το Doko είναι κλειστό. Αν το κινητό σου είναι εκτός σύνδεσης, φτάνουν όταν συνδεθεί ξανά.'),
  unsupported: L('This browser shows notifications only while Doko is open or in the background.',
    'Αυτός ο περιηγητής δείχνει ειδοποιήσεις μόνο όσο το Doko είναι ανοιχτό ή στο παρασκήνιο.'),
  unavailable: L('This Doko server does not send alerts to a closed Doko. Keep Doko open or in the background.',
    'Αυτός ο διακομιστής Doko δεν στέλνει ειδοποιήσεις όταν το Doko είναι κλειστό. Κράτα το Doko ανοιχτό ή στο παρασκήνιο.'),
  error: L('Doko could not set up alerts for when it is closed. It will try again when you start a watch.',
    'Το Doko δεν μπόρεσε να ρυθμίσει ειδοποιήσεις για όταν είναι κλειστό. Θα ξαναδοκιμάσει όταν ξεκινήσεις παρακολούθηση.'),
})[state]

// The text for a trip problem that has gone away, made from the text of the problem.
function fixedText(text: string) {
  return text
    .replace(/ is out of service.*$/, ' works again.').replace(/ is closed.*$/, ' is open again.')
    .replace(/ is (not running|delayed).*$/, ' is running normally again.')
    .replace(/^On (.*?): .* jammed\. Use another door\.$/, 'On $1: the doors work again.')
    .replace(/ εκτός λειτουργίας.*$/, ' λειτουργεί ξανά.').replace(/: ο σταθμός είναι κλειστός.*$/, ': ο σταθμός άνοιξε ξανά.')
    .replace(/: (δεν λειτουργεί|καθυστερήσεις).*$/, ': κινείται κανονικά ξανά.')
    .replace(/^(.*?): έχ.* Χρησιμοποίησε άλλη πόρτα\.$/, '$1: οι πόρτες λειτουργούν ξανά.')
}

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(api + path, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`Doko API returned ${response.status}`)
  return response.json()
}

function isFresh(snapshot: Snapshot) {
  return snapshot.connected && performance.now() - snapshot.changedAt < staleAfter
}

// A connection lost in a tunnel often ends without any error: the stream stays open but silent. When the board's
// polling recovers after failing, every stream restarts, so it catches up instead of waiting on a dead connection.
const streamRestarts = new EventTarget()

// Live alerts arrive as pushed stream events. After a disconnect (for example in a metro tunnel) the app first
// pulls what happened while it was away and hands those events to `onMissed`, so the caller can report them as
// missed instead of replaying them as live. The stream then continues from the last event the app has seen.
function subscribe(
  params: URLSearchParams,
  receive: (event: StreamEvent) => void,
  onConnection?: (ready: boolean) => void,
  onMissed?: (events: StreamEvent[]) => void,
  startAfter?: number,
) {
  let stream: EventSource | undefined
  let retry: number
  let stopped = false
  let lastId = startAfter ?? -1
  let attempt = 0
  const controller = new AbortController()

  function reconnect() {
    onConnection?.(false)
    retry = window.setTimeout(connect, 2000)
  }

  function restart() {
    if (stopped) return
    stream?.close()
    window.clearTimeout(retry)
    void connect()
  }

  async function connect() {
    const current = ++attempt
    try {
      const latest = (await read<Health>('/health', controller.signal)).events ?? 0
      if (stopped || current !== attempt) return
      if (lastId < 0 || latest < lastId) {
        // A new watch, or the server restarted: start after everything the server already has.
        lastId = latest
      } else if (latest > lastId) {
        const query = new URLSearchParams(params)
        query.set('since', String(lastId))
        query.set('limit', '200')
        const missed = (await read<StreamEvent[]>('/events?' + query, controller.signal)).filter(event => event.id > lastId)
        if (stopped || current !== attempt) return
        if (missed.length) {
          lastId = Math.max(lastId, ...missed.map(event => event.id))
          onMissed?.(missed)
        }
      }
    } catch {
      if (!stopped && current === attempt) reconnect()
      return
    }
    if (stopped || current !== attempt) return
    stream?.close()
    const query = new URLSearchParams(params)
    query.set('since', String(lastId))
    stream = new EventSource(api + '/stream?' + query)
    stream.onopen = () => onConnection?.(true)
    stream.onerror = () => {
      stream?.close()
      if (!stopped) reconnect()
    }
    stream.addEventListener('doko', (message: MessageEvent<string>) => {
      const event: StreamEvent = JSON.parse(message.data)
      if (event.id <= lastId) return
      lastId = event.id
      receive(event)
    })
  }

  void connect()
  streamRestarts.addEventListener('restart', restart)
  return () => {
    stopped = true
    streamRestarts.removeEventListener('restart', restart)
    controller.abort()
    stream?.close()
    window.clearTimeout(retry)
  }
}

function useNetwork(stationId: string) {
  const [stations, setStations] = useState<Station[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [details, setDetails] = useState<StationDetails | null>(null)
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [disruptions, setDisruptions] = useState<Disruptions | null>(null)
  const [status, setStatus] = useState<FeedStatus>('connecting')
  // When the board shows saved data because Doko can't reach the server: the device time of that data.
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const snapshot = useRef<Snapshot>({ timestamp: 0, changedAt: -Infinity, clock: 0, connected: false, events: 0 })
  const clock = useRef<ProviderClock | null>(null)
  if (!clock.current) {
    const saved = loadBoard()
    clock.current = createProviderClock(saved ? { rate: saved.rate, wall: saved.savedAt, clock: saved.clock } : undefined)
  }
  const lastLive = useRef(0)
  const savedDetails = useRef<Record<string, StationDetails>>({})

  useEffect(() => {
    let stopped = false
    let timer: number
    let controller: AbortController
    let polling = false
    let failed = false
    let lastSave = 0

    // Show what Doko saw last, from this visit or a previous one, while it can't reach the server.
    function restore() {
      const saved = loadBoard()
      if (!lastLive.current && saved) {
        lastLive.current = saved.savedAt
        snapshot.current.clock = saved.clock
        snapshot.current.events = saved.events
        savedDetails.current = { ...saved.details, ...savedDetails.current }
        setStations(current => current.length ? current : saved.stations)
        setVehicles(current => current.length ? current : saved.vehicles)
        setTransfers(current => current.length ? current : saved.transfers)
        setDisruptions(current => current ?? saved.disruptions)
      }
      setDetails(current => current?.id === stationId ? current : savedDetails.current[stationId] ?? null)
      setSavedAt(lastLive.current || null)
    }

    async function poll() {
      polling = true
      controller = new AbortController()
      const signal = controller.signal
      const timeout = window.setTimeout(() => controller.abort(), 3000)
      try {
        const health = await read<Health>('/health', signal)
        if (stopped) return
        clock.current?.sample(health.data_as_of)
        const timestamp = health.last_snapshot ?? 0
        const previous = snapshot.current
        const changedAt = previous.timestamp && timestamp > previous.timestamp
          ? performance.now()
          : timestamp === previous.timestamp ? previous.changedAt : -Infinity
        snapshot.current = {
          timestamp, changedAt, clock: health.data_as_of ?? 0, connected: previous.connected && health.provider_registered,
          events: health.events ?? previous.events,
        }

        if (!health.provider_registered) {
          setStations([])
          setVehicles([])
          setDetails(null)
          setTransfers([])
          setDisruptions(null)
          setStatus('waiting')
          return
        }

        const [stationList, vehicleList, transferList, currentDisruptions] = await Promise.all([
          read<Station[]>('/stations', signal),
          read<Vehicle[]>('/vehicles', signal),
          read<Transfer[]>('/transfers', signal),
          read<Disruptions>('/status', signal),
        ])
        const station = stationList.some(item => item.id === stationId)
          ? await read<StationDetails>('/stations/' + encodeURIComponent(stationId), signal) : null
        if (stopped) return
        snapshot.current.connected = true
        setStations(stationList)
        setVehicles(vehicleList)
        setDetails(station)
        setTransfers(transferList)
        setDisruptions(currentDisruptions)
        setSavedAt(null)
        if (failed) {
          failed = false
          streamRestarts.dispatchEvent(new Event('restart'))
        }
        const fresh = isFresh(snapshot.current)
        setStatus(fresh ? 'current' : 'stale')
        if (fresh) {
          lastLive.current = Date.now()
          if (station) {
            // Keep the stations the rider looked at most recently, for opening offline.
            const { [station.id]: _, ...others } = savedDetails.current
            savedDetails.current = Object.fromEntries(Object.entries({ [station.id]: station, ...others }).slice(0, 12))
          }
          if (lastLive.current - lastSave > 5000) {
            lastSave = lastLive.current
            writeSaved('doko.board', {
              stations: stationList, vehicles: vehicleList, transfers: transferList, disruptions: currentDisruptions,
              details: savedDetails.current, savedAt: lastLive.current, clock: health.data_as_of ?? 0,
              rate: clock.current?.rate() ?? 1, events: snapshot.current.events,
            } satisfies SavedBoard)
          }
        }
      } catch {
        if (stopped) return
        failed = true
        snapshot.current.connected = false
        restore()
        setStatus(navigator.onLine ? 'unavailable' : 'offline')
      } finally {
        polling = false
        window.clearTimeout(timeout)
        if (!stopped) timer = window.setTimeout(poll, 1000)
      }
    }

    // Check again at once when the device reports a change in connectivity.
    function connectivityChanged() {
      if (polling || stopped) return
      window.clearTimeout(timer)
      void poll()
    }

    void poll()
    window.addEventListener('online', connectivityChanged)
    window.addEventListener('offline', connectivityChanged)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      controller?.abort()
      window.removeEventListener('online', connectivityChanged)
      window.removeEventListener('offline', connectivityChanged)
    }
  }, [stationId])

  return { stations, vehicles, details, transfers, disruptions, status, snapshot, savedAt, clock: clock as { current: ProviderClock } }
}

export default function App() {
  const [view, setView] = useState<View>('home')
  const [preferences, setPreferences] = useState(loadPreferences)
  // Before anything below reads a text: every component in this render uses the rider's language.
  setLanguage(preferences.language)
  // The last chosen station comes back on the next visit, so Doko can open on it offline.
  const [stationId, setStationId] = useState(() => {
    const saved = readSaved('doko.station')
    return typeof saved === 'string' ? saved : ''
  })
  const [vehicleId, setVehicleId] = useState('')
  const [monitoring, setMonitoring] = useState(false)
  const [watchStation, setWatchStation] = useState(false)
  const [stationStreamReady, setStationStreamReady] = useState(false)
  const [streamReady, setStreamReady] = useState(false)
  const [history, setHistory] = useState(loadHistory)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [spokenNotice, setSpokenNotice] = useState<Notice | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [watchFeedback, setWatchFeedback] = useState('')
  const [pausedBoard, setPausedBoard] = useState<Omit<ReturnType<typeof useNetwork>, 'snapshot' | 'vehicles' | 'savedAt' | 'clock'> | null>(null)
  const [pushState, setPushState] = useState<PushState>('off')
  // The planned arrival in device time, for the watch status text (the plan itself lives in arrivalPlan).
  const [plannedArrival, setPlannedArrival] = useState<number | null>(null)
  const [notificationFeedback, setNotificationFeedback] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const alertsButton = useRef<HTMLButtonElement>(null)
  const focusView = useRef(false)
  const nextNoticeId = useRef(history[0]?.id ?? 0)
  const options = useRef({ preferences, paused: false, watchStation: false })
  // When the watched vehicle should arrive, in device time, from the last live board. Used for estimates.
  const arrivalPlan = useRef<{ approachAt: number; arriveAt: number } | null>(null)
  // Names for alert texts, kept in refs because alerts arrive outside rendering.
  const stationNames = useRef(new Map<string, Station>())
  const equipmentLabels = useRef(new Map<string, string>())
  const network = useNetwork(stationId)
  const { snapshot, status, savedAt } = network
  const { stations, details, transfers, disruptions } = pausedBoard ?? network
  const station = details?.id === stationId ? details : null
  const liveStation = network.details?.id === stationId ? network.details : null
  const fresh = status === 'current'
  const boardFresh = (pausedBoard?.status ?? status) === 'current'
  const stationTransfers = transfers.filter(transfer => transfer.from === stationId || transfer.to === stationId)
  // Arrivals name their destination in English rather than by id, so either one finds the station.
  const stationName = (id: string) => localName(stations.find(item => item.id === id || item.name === id), id)
  const matchingVehicles = network.vehicles.filter(vehicle =>
    !vehicle.broken && liveStation?.lines.includes(vehicle.line))
  const offlineBoard = !pausedBoard && savedAt !== null
  const savedNote = offlineBoard ? L(` Showing what Doko saw at ${clockTime(savedAt)}.`, ` Βλέπεις ό,τι είδε το Doko στις ${clockTime(savedAt)}.`) : ''
  // Offline, saved arrivals become estimated clock times: the time of the saved data plus the ETA it gave.
  const providerClock = network.clock.current
  const arrivalsSavedAt = offlineBoard && station?.arrivals_as_of ? providerClock.wallTime(station.arrivals_as_of) : null
  const estimatedArrivals = arrivalsSavedAt === null || !station ? [] : station.arrivals
    .map(arrival => ({ ...arrival, expected: arrivalsSavedAt + arrival.eta_s * 1000 / providerClock.rate() }))
    .filter(arrival => !arrival.here && arrival.expected > Date.now() - 60000)
  const plan = plannedArrival === null ? null : { arriveAt: plannedArrival }
  const watchStatus = fresh && streamReady
    ? preferences.systemNotifications && pushState === 'on'
      ? L('Watching this vehicle. Alerts reach you even if you leave or close Doko.',
        'Παρακολουθείς αυτό το όχημα. Οι ειδοποιήσεις σε βρίσκουν ακόμα κι αν βγεις από το Doko ή το κλείσεις.')
      : L('Watching this vehicle. Keep Doko open for alerts.', 'Παρακολουθείς αυτό το όχημα. Κράτα το Doko ανοιχτό για τις ειδοποιήσεις.')
    : plan && plan.arriveAt > Date.now()
      ? L(`No live connection. Doko estimates ${vehicleId} at ${stationName(stationId)} around ${clockTime(plan.arriveAt, true)} and will alert you then.`,
        `Χωρίς ζωντανή σύνδεση. Το Doko υπολογίζει ότι το ${vehicleId} θα είναι στον σταθμό ${stationName(stationId)} γύρω στις ${clockTime(plan.arriveAt, true)} και θα σε ειδοποιήσει τότε.`)
      : plan
        ? L('No live connection. The estimated arrival time has passed. Doko confirms the arrival when it reconnects.',
          'Χωρίς ζωντανή σύνδεση. Η εκτιμώμενη ώρα άφιξης πέρασε. Το Doko επιβεβαιώνει την άφιξη όταν συνδεθεί ξανά.')
        : L('Waiting for the live alert connection.', 'Αναμονή για τη ζωντανή σύνδεση ειδοποιήσεων.')
  const wakeLock = useWakeLock(preferences.keepScreenOn && (monitoring || watchStation))

  // Trip planning: the network map, what is wrong on it now (plus any demo faults), and the rider's trip.
  const [topology, setTopology] = useState(loadTopology)
  const [topologyAttempt, setTopologyAttempt] = useState(0)
  const topologyLoaded = useRef(false)
  const [demoFaults, setDemoFaults] = useState<{ equipment: string[]; closed: string[] }>({ equipment: [], closed: [] })
  const [trip, setTrip] = useState<{ from: Place; to: Place } | null>(null)
  const [planStart, setPlanStart] = useState<Place | null>(null)
  const [followed, setFollowed] = useState<Route | null>(null)
  const followedIssues = useRef<Map<string, Issue> | null>(null)
  const planner = useMemo(() => topology ? new Planner(topology) : null, [topology])
  // The status is polled every second; only a real change should re-plan.
  const serverStatus = network.disruptions
  const liveKey = serverStatus ? JSON.stringify([
    serverStatus.stations_closed ?? [], serverStatus.equipment_out ?? [], serverStatus.vehicles_broken, serverStatus.doors_jammed,
  ]) : ''
  const serverLive = useMemo<LiveState | null>(() => {
    if (!liveKey) return null
    const [closed, equipment, broken, doors] = JSON.parse(liveKey) as [
      NonNullable<Disruptions['stations_closed']>, NonNullable<Disruptions['equipment_out']>, Disruptions['vehicles_broken'],
      Disruptions['doors_jammed'],
    ]
    return {
      closed: Object.fromEntries(closed.map(item => [item.id, item.reason])),
      equipmentOut: equipment.map(item => item.id),
      brokenVehicles: broken,
      doorsJammed: doors,
    }
  }, [liveKey])
  const live = useMemo(() => serverLive ? withDemoFaults(serverLive, demoFaults) : null, [serverLive, demoFaults])
  const planLive = useMemo(() => live ?? withDemoFaults(normalDay, demoFaults), [live, demoFaults])
  const needs = useMemo(() => ({ stepFree: preferences.stepFree }), [preferences.stepFree])
  // The route texts are written in the rider's language, so a new language plans again.
  const tripPlan = useMemo(() => trip && planner ? planTrip(planner, trip.from, trip.to, planLive, needs) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trip, planner, planLive, needs, preferences.language])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.dark)
    document.documentElement.classList.toggle('large-text', preferences.largeText)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', preferences.dark ? '#000000' : '#ffffff')
    try { localStorage.setItem('doko.preferences', JSON.stringify(preferences)) } catch { /* storage may be disabled */ }
  }, [preferences])

  useEffect(() => {
    stations.forEach(item => stationNames.current.set(item.id, item))
  }, [stations])

  useEffect(() => {
    topology?.equipment.forEach(item => equipmentLabels.current.set(item.id, item.label))
    details?.equipment.forEach(item => equipmentLabels.current.set(item.id, item.label))
  }, [topology, details])

  // An alert's text in the rider's language, from the event's own fields.
  const describe = useCallback((event: RiderEvent & Partial<AlertFacts>) => alertText({ type: '', ...event }, {
    station: id => localName(stationNames.current.get(id), id),
    equipment: id => equipmentLabels.current.get(id),
  }), [])

  useEffect(() => writeSaved('doko.station', stationId), [stationId])

  useEffect(() => {
    options.current = { preferences, paused: pausedBoard !== null, watchStation }
  }, [preferences, pausedBoard, watchStation])

  useEffect(() => {
    try { sessionStorage.setItem('doko.alerts', JSON.stringify(history)) } catch { /* storage may be disabled */ }
  }, [history])

  useEffect(() => {
    if (!notice) return
    // Give the preview and board time to render before emitting the live-region update.
    const timer = window.setTimeout(() => setSpokenNotice(notice), 300)
    return () => window.clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    document.title = `Doko · ${titles()[view]}`
    if (focusView.current) {
      focusView.current = false
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [view, preferences.language])

  // Alerts with a delivery also vibrate (if the rider turned vibration on) and, while Doko is in the background,
  // show a system notification (if the rider turned notifications on). Both work without a connection.
  const notify = useCallback((value: string, lang: Language = language(), delivery?: AlertDelivery) => {
    const entry = { id: ++nextNoticeId.current, text: value, lang, time: Date.now() }
    setHistory(previous => [entry, ...previous].slice(0, 30))
    setNotice(entry)
    setShowPreview(true)
    if (!delivery) return
    const { preferences } = options.current
    const vibrate = preferences.vibration ? delivery.vibrate : undefined
    if (vibrate?.length) navigator.vibrate?.(vibrate)
    if (preferences.systemNotifications && document.visibilityState === 'hidden') {
      void showSystemNotification(value, { tag: delivery.tag, vibrate, warn: delivery.warn, lang })
    }
  }, [])

  // Plan on-device estimates from the live board: when the watched vehicle should approach and arrive.
  useEffect(() => {
    const plan = (arriveAt: number | null) => {
      const rate = network.clock.current.rate()
      arrivalPlan.current = arriveAt === null ? null : { arriveAt, approachAt: arriveAt - approachLead * 1000 / rate }
      // Whole seconds are enough for the status text, and avoid a new render for every poll.
      setPlannedArrival(arriveAt === null ? null : Math.round(arriveAt / 1000) * 1000)
    }
    if (!monitoring) return plan(null)
    if (!liveStation) return
    const clock = network.clock.current
    const arrival = liveStation.arrivals.find(item => item.vehicle === vehicleId)
    if (!fresh) {
      // A watch started without a connection plans once from the saved board. A live plan stays as it was.
      if (arrivalPlan.current || savedAt === null || !arrival || arrival.here || !liveStation.arrivals_as_of) return
      const arriveAt = clock.wallTime(liveStation.arrivals_as_of) + arrival.eta_s * 1000 / clock.rate()
      if (arriveAt > Date.now() - 60000) plan(arriveAt)
      return
    }
    if (!arrival || arrival.here) return plan(null)
    const age = liveStation.arrivals_as_of ? Math.max(0, clock.now() - liveStation.arrivals_as_of) : 0
    plan(Date.now() + Math.max(0, arrival.eta_s * 1000 - age) / clock.rate())
  }, [monitoring, fresh, liveStation, vehicleId, network.clock, savedAt])

  useEffect(() => {
    if (!monitoring) return
    const target = new URLSearchParams({ station: stationId, vehicle: vehicleId })
    const controller = new AbortController()
    const watched = `${vehicleId}@${stationId}`
    // A watch started offline catches up from the last event Doko saw, so an arrival in the meantime is reported.
    const startAfter = isFresh(snapshot.current) || !snapshot.current.events ? undefined : snapshot.current.events
    let warned = false
    let arrived = false
    let estimatedArrival = false
    let liveSince: number | null = null
    let downSince: number | null = Date.now()

    function finish() {
      arrived = true
      setMonitoring(false)
      setStreamReady(false)
    }

    function receive(event: RiderEvent & Partial<AlertFacts>, approach: boolean, delivery: AlertDelivery) {
      const latest = snapshot.current
      // An arrival is a fact and always counts. An approach warning is only useful while the data is current.
      if (arrived || (approach && !isFresh(latest))) return
      if (event.valid_until !== undefined && event.valid_until <= latest.clock) return
      if (approach && warned) return
      warned = true
      notify(describe(event), language(), delivery)
      if (!approach) finish()
    }

    // The vehicle arrived while Doko had no connection: say so, with the time, and end the watch.
    function missed(events: StreamEvent[]) {
      const arrival = events.find(event => event.type === 'vehicle.arrived')
      if (!arrival || arrived) return
      const time = clockTime(network.clock.current.wallTime(arrival.ts))
      notify(L(`${describe(arrival)} at ${time}, while Doko was offline.`,
        `${describe(arrival)} στις ${time}, όσο το Doko ήταν εκτός σύνδεσης.`), language(), deliveryFor(arrival))
      finish()
    }

    // Without a live connection, alert from the plan. Estimates say so, and a live alert still follows
    // (or arrives as missed) when Doko reconnects.
    const estimates = window.setInterval(() => {
      const plan = arrivalPlan.current
      const now = Date.now()
      const live = liveSince !== null && isFresh(snapshot.current)
      const lost = !isFresh(snapshot.current) || (downSince !== null && now - downSince > 3000)
      if (arrived || !plan || live || !lost || estimatedArrival) return
      // A page the browser froze for a long time would otherwise wake up with an estimate that is long out of date.
      if (now - plan.arriveAt > 120000) return
      const name = localName(stationNames.current.get(stationId), stationId)
      if (now >= plan.arriveAt) {
        warned = true
        estimatedArrival = true
        notify(L(`${vehicleId} should be at ${name} now. Offline estimate: check the station sign.`,
          `${name}: το ${vehicleId} πρέπει να είναι τώρα στον σταθμό. Εκτίμηση χωρίς σύνδεση: έλεγξε την πινακίδα του σταθμού.`), language(),
        { tag: `doko-${watched}-estimate-arrival`, vibrate: arrivalPattern })
      } else if (!warned && now >= plan.approachAt) {
        warned = true
        notify(L(`${vehicleId} should reach ${name} in about ${approachLead} s. Offline estimate.`,
          `${name}: το ${vehicleId} πρέπει να φτάσει σε περίπου ${approachLead} δευτ. Εκτίμηση χωρίς σύνδεση.`), language(),
        { tag: `doko-${watched}-estimate-approach`, vibrate: approachPattern })
      }
    }, 1000)

    const params = new URLSearchParams(target)
    params.set('type', 'vehicle.approaching,vehicle.arrived')
    const close = subscribe(params, event => receive(event, event.type === 'vehicle.approaching', deliveryFor(event)), ready => {
      liveSince = ready ? Date.now() : null
      downSince = ready ? null : downSince ?? Date.now()
      setStreamReady(ready)
      if (ready && !warned) {
        void read<{ approaching: RiderEvent[] }>('/approaching?' + target, controller.signal)
          .then(({ approaching }) => {
            if (!controller.signal.aborted && approaching[0]) {
              receive(approaching[0], true, { tag: `doko-${watched}-vehicle.approaching`, vibrate: approaching[0].vibrate })
            }
          })
          .catch(() => { /* live events can still deliver alerts */ })
      }
    }, missed, startAfter)
    return () => {
      controller.abort()
      window.clearInterval(estimates)
      close()
    }
  }, [monitoring, stationId, vehicleId, snapshot, notify, describe, network.clock])

  useEffect(() => {
    if (!stationId) return
    return subscribe(new URLSearchParams({
      station: stationId,
      type: 'station.message,station.equipment_fault,station.equipment_restored,station.closed,station.reopened',
    }), event => {
      const { paused, preferences, watchStation: watching } = options.current
      const latest = snapshot.current
      if (event.valid_until !== undefined && event.valid_until <= latest.clock) return
      if (event.type === 'station.message') {
        // Announcements are timely only while the data is current. Station changes are facts and always count.
        if (paused || !isFresh(latest)) return
        if (preferences.announcementLanguage === 'el' && event.text_el) notify(event.text_el, 'el')
        else if (event.text) notify(event.text, 'en')
      } else if (watching) {
        notify(describe(event), language(), deliveryFor(event))
      }
    }, setStationStreamReady, events => {
      // Station changes from while Doko had no connection, in one alert with their times. Old announcements
      // are skipped: the board already shows the ones that still apply.
      if (!options.current.watchStation) return
      const changes = events.filter(event => event.type !== 'station.message')
      if (!changes.length) return
      const clock = network.clock.current
      const listed = changes.slice(-5).map(event => `${describe(event)} (${clockTime(clock.wallTime(event.ts))})`)
      const more = changes.length > 5
        ? L(` And ${changes.length - 5} earlier changes.`, ` Και ${changes.length - 5} ακόμα παλαιότερες αλλαγές.`) : ''
      const latest = changes[changes.length - 1]
      notify(L(`While Doko was offline: ${listed.join('. ')}.${more}`, `Όσο το Doko ήταν εκτός σύνδεσης: ${listed.join('. ')}.${more}`), language(), {
        tag: `doko-${stationId}-missed`,
        vibrate: latest.vibrate,
        warn: changes.some(event => event.severity === 'warn'),
      })
    })
  }, [stationId, snapshot, notify, describe, network.clock])

  // Keep the server's push watches in step with the rider's watches, so alerts also reach a closed Doko.
  // Runs again when the streams reconnect, because the server may have restarted and forgotten them.
  const streamsReady = streamReady || stationStreamReady
  const followedStations = useMemo(() => followed ? [...new Set(followed.legs.flatMap(leg => leg.kind === 'walk'
    ? [leg.from.station, leg.to.station].filter((id): id is string => !!id) : [leg.from, leg.to]))] : [], [followed])
  useEffect(() => {
    if (!preferences.systemNotifications || !navigator.onLine) return
    const watches: PushWatch[] = []
    if (monitoring && vehicleId) watches.push({ station: stationId, vehicle: vehicleId, types: ['vehicle.approaching', 'vehicle.arrived'] })
    if (watchStation && stationId) watches.push({ station: stationId, types: stationAlertTypes })
    // A followed trip: its stations' closures and lift changes also reach a closed Doko.
    for (const station of followedStations) {
      if (!(watchStation && station === stationId)) watches.push({ station, types: stationAlertTypes })
    }
    const controller = new AbortController()
    void syncPush(api, watches, preferences.vibration, controller.signal).then(state => {
      if (state && !controller.signal.aborted) setPushState(state)
    })
    return () => controller.abort()
  }, [preferences.systemNotifications, preferences.vibration, monitoring, watchStation, stationId, vehicleId, streamsReady, followedStations])

  // Load the network map once the server has a provider. Static, so once per visit is enough.
  useEffect(() => {
    if (topologyLoaded.current || (status !== 'current' && status !== 'stale')) return
    const controller = new AbortController()
    let retry: number
    read<{ network: Omit<Topology, 'equipment'>; equipment_sensors: Topology['equipment'] }>('/network', controller.signal)
      .then(({ network: map, equipment_sensors: equipment }) => {
        const next: Topology = { stations: map.stations, lines: map.lines, transfers: map.transfers, equipment }
        topologyLoaded.current = true
        setTopology(next)
        writeSaved('doko.network', next)
      })
      .catch(() => {
        if (!controller.signal.aborted) retry = window.setTimeout(() => setTopologyAttempt(attempt => attempt + 1), 5000)
      })
    return () => {
      controller.abort()
      window.clearTimeout(retry)
    }
  }, [status, topologyAttempt])

  // A followed route: alert when a lift, station or line on it changes, and say whether a better route exists.
  useEffect(() => {
    if (!followed || !planner || !trip) {
      followedIssues.current = null
      return
    }
    const issues = planner.issues(followed, planLive, needs)
    const previous = followedIssues.current
    const now = new Map(issues.map(issue => [issue.key, issue]))
    followedIssues.current = now
    if (!previous) return
    const added = issues.filter(issue => !previous.has(issue.key))
    const cleared = [...previous.values()].filter(issue => !now.has(issue.key))
    if (added.length) {
      const best = planner.options(trip.from, trip.to, planLive, needs, 1)[0]
      const advice = best && best.signature !== followed.signature
        ? L('Doko found another route: open Plan a trip.', 'Το Doko βρήκε άλλη διαδρομή: άνοιξε το «Σχεδίασε διαδρομή».')
        : best ? L('There is no better route now. Allow extra time.', 'Δεν υπάρχει καλύτερη διαδρομή τώρα. Υπολόγισε επιπλέον χρόνο.')
          : needs.stepFree ? L('There is no step-free route now.', 'Δεν υπάρχει διαδρομή χωρίς σκαλιά τώρα.')
            : L('There is no route now.', 'Δεν υπάρχει διαδρομή τώρα.')
      notify(L(`Your trip to ${trip.to.name} has changed. `, `Η διαδρομή σου προς ${trip.to.name} άλλαξε. `)
        + `${added.map(issue => issue.text).join(' ')} ${advice}`, language(), { tag: 'doko-trip', vibrate: tripPattern, warn: true })
    } else if (cleared.length) {
      notify(L(`Your trip to ${trip.to.name}: fixed now. `, `Η διαδρομή σου προς ${trip.to.name}: διορθώθηκε. `)
        + cleared.map(issue => fixedText(issue.text)).join(' '), language(), { tag: 'doko-trip', vibrate: [300] })
    }
  }, [followed, planner, trip, planLive, needs, notify])

  // Planning: if something on the usual route is affected now, say so at once, with what to do instead.
  function planNow(from: Place, to: Place) {
    setTrip({ from, to })
    setPlanStart(null)
    setFollowed(null)
    if (!planner) return
    const result = planTrip(planner, from, to, planLive, needs)
    const rerouted = result.usual && result.options[0] && result.options[0].route.signature !== result.usual.signature
    const issues = result.usualIssues.map(issue => issue.text).join(' ')
    if (!result.options.length) {
      notify((needs.stepFree
        ? L(`No step-free route to ${to.name} right now. `, `Καμία διαδρομή χωρίς σκαλιά προς ${to.name} αυτή τη στιγμή. `)
        : L(`No route to ${to.name} right now. `, `Καμία διαδρομή προς ${to.name} αυτή τη στιγμή. `)) + issues,
      language(), { tag: 'doko-trip-plan', vibrate: tripPattern, warn: true })
    } else if (result.usualIssues.length) {
      notify(L(`Before you go to ${to.name}: `, `Πριν πας προς ${to.name}: `) + issues + ' ' + (rerouted
        ? L('Doko suggests another route.', 'Το Doko προτείνει άλλη διαδρομή.') : L('Allow extra time.', 'Υπολόγισε επιπλέον χρόνο.')),
      language(), { tag: 'doko-trip-plan', vibrate: tripPattern, warn: true })
    }
  }

  // The help page's test alert: the same strip, live-region text and vibration as a real arrival alert.
  function testAlert() {
    notify(L('Test alert: this is how Doko shows an alert. Real alerts also stay in the Alerts tab.',
      'Δοκιμαστική ειδοποίηση: έτσι δείχνει το Doko μια ειδοποίηση. Οι πραγματικές μένουν και στην καρτέλα «Ειδοποιήσεις».'),
    language(), { tag: 'doko-test', vibrate: arrivalPattern })
  }

  // Interface and announcements switch together; the announcement language can still be changed on its own.
  function changeLanguage(next: Language) {
    setLanguage(next)
    updatePreferences({ language: next, announcementLanguage: next })

  }

  function follow(route: Route | null) {
    followedIssues.current = null
    setFollowed(route)
  }

  function go(next: View) {
    if (next === 'alerts') setShowPreview(false)
    if (next === view) {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else {
      focusView.current = true
      setView(next)
    }
  }

  function updatePreferences(changes: Partial<Preferences>) {
    setPreferences(previous => ({ ...previous, ...changes }))
  }

  async function toggleSystemNotifications() {
    if (preferences.systemNotifications) {
      updatePreferences({ systemNotifications: false })
      setPushState('off')
      setNotificationFeedback(L('Notifications are off.', 'Οι ειδοποιήσεις είναι κλειστές.'))
      void disablePush(api)
      return
    }
    const permission = await requestNotifications()
    if (permission === 'granted') {
      updatePreferences({ systemNotifications: true })
      setNotificationFeedback(L('Notifications are on.', 'Οι ειδοποιήσεις είναι ανοιχτές.'))
    } else if (permission === 'denied') {
      setNotificationFeedback(L('Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.',
        'Οι ειδοποιήσεις είναι μπλοκαρισμένες για αυτόν τον ιστότοπο. Επίτρεψέ τες στις ρυθμίσεις ιστοτόπου του περιηγητή σου και δοκίμασε ξανά.'))
    } else if (permission === 'unsupported') {
      setNotificationFeedback(needsHomeScreen()
        ? L('On iPhone and iPad, add Doko to your Home Screen with Share, then Add to Home Screen. Open Doko from there to turn on notifications.',
          'Σε iPhone και iPad, πρόσθεσε το Doko στην οθόνη Αφετηρίας με Κοινοποίηση και μετά Προσθήκη στην οθόνη Αφετηρίας. Άνοιξε το Doko από εκεί για να ενεργοποιήσεις τις ειδοποιήσεις.')
        : L('This browser cannot show notifications.', 'Αυτός ο περιηγητής δεν μπορεί να δείξει ειδοποιήσεις.'))
    } else {
      setNotificationFeedback(L('Notifications were not allowed. Doko will ask again when you turn them on.',
        'Οι ειδοποιήσεις δεν επιτράπηκαν. Το Doko θα ρωτήσει ξανά όταν τις ενεργοποιήσεις.'))
    }
  }

  function toggleBoardUpdates() {
    if (pausedBoard) {
      setPausedBoard(null)
      setWatchFeedback(L('Board updates resumed.', 'Η ενημέρωση του πίνακα συνεχίζεται.'))
    } else {
      setPausedBoard({ stations, details, transfers, disruptions, status })
      setWatchFeedback(L('Board updates paused. Alert watches remain active.',
        'Η ενημέρωση του πίνακα σταμάτησε. Οι ειδοποιήσεις που παρακολουθείς συνεχίζουν.'))
    }
  }

  function stopMonitoring() {
    setMonitoring(false)
    setStreamReady(false)
  }

  function selectStation(id: string) {
    if (id !== stationId) {
      const stopped = monitoring || watchStation
      const resumed = pausedBoard !== null
      setWatchFeedback([
        stopped ? L(`Alert watches for ${stationName(stationId)} stopped.`, `${stationName(stationId)}: η παρακολούθηση σταμάτησε.`) : '',
        resumed ? L('Board updates resumed.', 'Η ενημέρωση του πίνακα συνεχίζεται.') : '',
      ].filter(Boolean).join(' '))
      stopMonitoring()
      setVehicleId('')
      setWatchStation(false)
      setStationStreamReady(false)
      setPausedBoard(null)
      setStationId(id)
    }
    if (view !== 'home') go('home')
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{L('Skip to main content', 'Μετάβαση στο κύριο περιεχόμενο')}</a>
      <header className="topbar">
        <button aria-label={L('Doko, station board', 'Doko, πίνακας σταθμού')} className="wordmark" onClick={() => go('home')} type="button">
          <Logo /><span>Doko</span>
        </button>
        <div className="topbar-actions">
          {/* Named in the language it switches to, so a rider who can't read the current one still finds it. */}
          <button className="mode-button" lang={preferences.language === 'el' ? 'en' : 'el'} type="button"
            onClick={() => changeLanguage(preferences.language === 'el' ? 'en' : 'el')}>
            {preferences.language === 'el' ? 'English' : 'Ελληνικά'}
          </button>
          <button aria-current={view === 'help' ? 'page' : undefined} className="mode-button" onClick={() => go('help')} type="button">
            <Icon name="help" size={20} />{L('Help', 'Βοήθεια')}
          </button>
          <button className="mode-button" onClick={() => updatePreferences({ dark: !preferences.dark })} type="button">
            <Icon name={preferences.dark ? 'sun' : 'moon'} size={20} />
            {preferences.dark ? L('Light mode', 'Φωτεινό θέμα') : L('Dark mode', 'Σκούρο θέμα')}
          </button>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <header className="welcome">
          <div>
            <h1 ref={heading} tabIndex={-1}>{titles()[view]}</h1>
            <p className="lede">{L('Simulated Athens transit', 'Προσομοίωση συγκοινωνιών της Αθήνας')}</p>
            <p role="status" className={status === 'current' || status === 'connecting' ? undefined : 'feed-alert'}>
              {feedStatus(status)}{savedNote}
            </p>
          </div>
          <Doko size={88} />
        </header>

        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {spokenNotice && <span key={spokenNotice.id} lang={spokenNotice.lang}>{spokenNotice.text}</span>}
        </div>
        {(view === 'home' || view === 'status') && <>
          {(station || view === 'status') && (
            <button className="board-control" type="button"
              disabled={!fresh && !pausedBoard} onClick={toggleBoardUpdates}>
              {pausedBoard ? L('Resume board updates', 'Συνέχισε την ενημέρωση του πίνακα') : L('Pause board updates', 'Πάγωσε την ενημέρωση του πίνακα')}
            </button>
          )}
          <p role="status" className={watchFeedback ? 'board-feedback' : 'sr-only'}>{watchFeedback}</p>
        </>}

        {view === 'home' && <>
          <section className="trip-card" aria-labelledby="board-title">
            <h2 id="board-title">{L('Choose a station', 'Διάλεξε σταθμό')}</h2>
            <label htmlFor="station">{L('Station', 'Σταθμός')}</label>
            <select id="station" value={stationId} onChange={event => selectStation(event.target.value)}>
              <option value="">{L('Select a station', 'Επίλεξε σταθμό')}</option>
              {stations.map(item => <option key={item.id} value={item.id}>{localName(item)} · {item.lines.join(', ')}</option>)}
            </select>
            {stationId && !station && <p>{!stations.some(item => item.id === stationId)
              ? L('This station is currently unavailable.', 'Αυτός ο σταθμός δεν είναι διαθέσιμος αυτή τη στιγμή.')
              : offlineBoard ? L('Doko has no saved details for this station.', 'Το Doko δεν έχει αποθηκευμένα στοιχεία για αυτόν τον σταθμό.')
                : L('Waiting for station details…', 'Αναμονή για τα στοιχεία του σταθμού…')}</p>}
            {station && <>
              <h3>{L(`Arrivals at ${localName(station)}`, `Αφίξεις: ${localName(station)}`)}</h3>
              {!boardFresh ? estimatedArrivals.length && arrivalsSavedAt !== null ? <>
                <p>{L(`Estimated from the update at ${clockTime(arrivalsSavedAt)}. Check the station screens.`,
                  `Εκτίμηση από την ενημέρωση των ${clockTime(arrivalsSavedAt)}. Έλεγξε τις οθόνες του σταθμού.`)}</p>
                <ul className="data-list">{estimatedArrivals.map(arrival => (
                  <li key={arrival.vehicle}>
                    <b>{arrival.line} · {arrival.vehicle}</b>
                    {arrival.destination && <span>{L('Towards', 'Προς')} {stationName(arrival.destination)}</span>}
                    <span>{L(`About ${clockTime(arrival.expected, true)} (estimate)`, `Περίπου ${clockTime(arrival.expected, true)} (εκτίμηση)`)}</span>
                  </li>
                ))}</ul>
              </> : <p>{L('Waiting for current arrivals.', 'Αναμονή για τις τρέχουσες αφίξεις.')}</p> : station.arrivals.length ? (
                <ul className="data-list">{station.arrivals.map(arrival => (
                  <li key={arrival.vehicle}>
                    <b>{arrival.line} · {arrival.vehicle}</b>
                    {arrival.destination && <span>{L('Towards', 'Προς')} {stationName(arrival.destination)}</span>}
                    <span>{arrival.here ? L('At the station', 'Στον σταθμό')
                      : L(`${arrival.eta_s} s (simulator time)`, `${arrival.eta_s} δευτ. (χρόνος προσομοίωσης)`)}</span>
                  </li>
                ))}</ul>
              ) : <p>{station.open ? L('No upcoming arrivals.', 'Καμία άφιξη σύντομα.') : L('Station closed.', 'Ο σταθμός είναι κλειστός.')}</p>}
              <label htmlFor="vehicle">{L('Vehicle to watch at this station', 'Όχημα που περιμένεις σε αυτόν τον σταθμό')}</label>
              <select id="vehicle" value={vehicleId} onChange={event => {
                stopMonitoring()
                setVehicleId(event.target.value)
              }}>
                <option value="">{L('Select a vehicle', 'Επίλεξε όχημα')}</option>
                {matchingVehicles.map(vehicle => <option key={vehicle.id}>{vehicle.id}</option>)}
              </select>
              <button className="button full" type="button"
                disabled={!monitoring && !estimatedArrivals.some(arrival => arrival.vehicle === vehicleId)
                  && (!fresh || !liveStation?.open || !matchingVehicles.some(vehicle => vehicle.id === vehicleId))}
                onClick={() => monitoring ? stopMonitoring() : setMonitoring(true)}>
                <Icon name="bell" size={20} />{monitoring ? L('Stop arrival alerts', 'Σταμάτησε τις ειδοποιήσεις άφιξης')
                  : L('Start arrival alerts', 'Ξεκίνα τις ειδοποιήσεις άφιξης')}
              </button>
              {monitoring && <p role="status">{watchStatus}</p>}
            </>}
          </section>

          {station && <>
            <section className="section-block" aria-labelledby="announcements-title">
              <h2 id="announcements-title">{L('Station announcements', 'Ανακοινώσεις σταθμού')}</h2>
              {!boardFresh ? <p>{L('Waiting for current announcements.', 'Αναμονή για τις τρέχουσες ανακοινώσεις.')}</p> : station.messages.length ? (
                <ul className="data-list">{station.messages.map(message => {
                  // Both languages, the rider's first.
                  const texts = [<span key="en" lang="en">{message.text}</span>,
                    message.text_el && <span key="el" lang="el">{message.text_el}</span>]
                  return (
                    <li key={message.key}>
                      {message.severity === 'warn' && <Status kind="warning">{L('Warning', 'Προειδοποίηση')}</Status>}
                      {message.platform && <b>{message.platform}</b>}
                      {preferences.language === 'el' ? texts.reverse() : texts}
                    </li>
                  )
                })}</ul>
              ) : <p>{L('No active announcements.', 'Καμία ενεργή ανακοίνωση.')}</p>}
            </section>
            <section className="section-block" aria-labelledby="equipment-title">
              <h2 id="equipment-title">{L('Lifts and escalators', 'Ανελκυστήρες και κυλιόμενες σκάλες')}</h2>
              {!boardFresh && <p>{L('Last reported equipment status.', 'Η τελευταία γνωστή κατάσταση του εξοπλισμού.')}</p>}
              {station.equipment.length ? <ul className="data-list">{station.equipment.map(item => (
                <li key={item.id}><b>{equipmentLabel(item.label)}</b><Status kind={item.ok ? 'ok' : 'warning'}>{item.ok
                  ? L('Working', 'Λειτουργεί') : L('Out of service', 'Εκτός λειτουργίας')}</Status></li>
              ))}</ul> : <p>{L('The provider lists no equipment at this station.', 'Ο πάροχος δεν καταγράφει εξοπλισμό σε αυτόν τον σταθμό.')}</p>}
              <button className="button full" type="button" disabled={!fresh && !watchStation}
                onClick={() => setWatchStation(!watchStation)}>
                <Icon name="bell" size={20} />{watchStation ? L('Stop station alerts', 'Σταμάτησε τις ειδοποιήσεις σταθμού')
                  : L('Watch station disruptions', 'Παρακολούθησε αλλαγές στον σταθμό')}
              </button>
              {watchStation && <p role="status">{fresh && stationStreamReady
                ? L('Watching for station closures and equipment changes.', 'Παρακολουθείς κλεισίματα του σταθμού και αλλαγές στον εξοπλισμό.')
                : L('Waiting for the station alert connection.', 'Αναμονή για τη σύνδεση ειδοποιήσεων του σταθμού.')}</p>}
              <RiderReports api={api} equipment={station.equipment} onHelp={() => go('help')} station={station.id}
                stationLabel={localName(station)} />
            </section>
            <section className="section-block" aria-labelledby="transfers-title">
              <h2 id="transfers-title">{L('Walking transfers', 'Μετεπιβιβάσεις με τα πόδια')}</h2>
              {!boardFresh ? <p>{L('Waiting for current transfer status.', 'Αναμονή για την τρέχουσα κατάσταση των μετεπιβιβάσεων.')}</p> : stationTransfers.length ? (
                <ul className="data-list">{stationTransfers.map(transfer => (
                  <li key={transfer.from + ':' + transfer.to}>
                    <b>{stationName(transfer.from === stationId ? transfer.to : transfer.from)}</b>
                    {transfer.usable_now && <span>{L(`${Math.ceil(transfer.walk_s / 60)} min walk`, `${Math.ceil(transfer.walk_s / 60)} λεπ. με τα πόδια`)}</span>}
                    <Status kind={transfer.step_free_now ? 'ok' : 'warning'}>{!transfer.usable_now
                      ? L('Transfer unavailable', 'Η μετεπιβίβαση δεν είναι διαθέσιμη')
                      : transfer.step_free_now ? L('Step-free transfer', 'Μετεπιβίβαση χωρίς σκαλιά')
                        : L('Step-free transfer unavailable', 'Δεν υπάρχει μετεπιβίβαση χωρίς σκαλιά')}</Status>
                  </li>
                ))}</ul>
              ) : <p>{L('No walking transfers listed.', 'Δεν υπάρχουν μετεπιβιβάσεις με τα πόδια.')}</p>}
            </section>
          </>}
          <NearbyStations live={live} onBoard={selectStation} planner={planner} onPlanFrom={place => {
            setPlanStart(place)
            go('plan')
          }} />
        </>}

        {view === 'plan' && <TripPlannerView
          current={fresh}
          demo={demoFaults}
          followed={followed?.signature ?? null}
          live={planLive}
          needs={needs}
          onBoard={selectStation}
          onFollow={follow}
          onPlan={planNow}
          plan={tripPlan}
          planner={planner}
          setDemo={setDemoFaults}
          setStepFree={stepFree => updatePreferences({ stepFree })}
          start={planStart}
        />}

        {view === 'status' && <>
          {!boardFresh && stations.length > 0 && <p>{L('Last reported station status.', 'Η τελευταία γνωστή κατάσταση των σταθμών.')}</p>}
          <ul className="data-list">{stations.map(item => (
            <li key={item.id}>
              <button className="station-link" type="button" onClick={() => selectStation(item.id)}>{localName(item)}</button>
              <span>{item.lines.join(', ')}</span>
              <Status kind={item.accessible ? 'ok' : 'warning'}>
                {!item.open ? L('Closed', 'Κλειστός') : item.accessible ? L('Step-free access', 'Πρόσβαση χωρίς σκαλιά')
                  : L('Step-free access unavailable', 'Χωρίς πρόσβαση χωρίς σκαλιά')}
              </Status>
            </li>
          ))}</ul>
          {planner && <LazyMap label={L('Map of the stations and lines', 'Χάρτης των σταθμών και των γραμμών')} lines={mapLines(planner)}
            onStation={selectStation} stations={mapStations(planner, live)} />}
          <section className="section-block" aria-labelledby="disruptions-title">
            <h2 id="disruptions-title">{L('Vehicle disruptions', 'Προβλήματα οχημάτων')}</h2>
            {!boardFresh || !disruptions ? <p>{L('Waiting for current vehicle status.', 'Αναμονή για την τρέχουσα κατάσταση των οχημάτων.')}</p>
              : disruptions.vehicles_broken.length || disruptions.doors_jammed.length ? (
                <ul className="data-list">
                  {disruptions.vehicles_broken.map(item => (
                    <li key={item.vehicle}><b>{item.line} · {item.vehicle}</b>
                      <Status kind="warning">{L('Out of service', 'Εκτός λειτουργίας')}</Status>{item.reason && <span>{reasonText(item.reason)}</span>}</li>
                  ))}
                  {disruptions.doors_jammed.map(item => (
                    <li key={item.vehicle + ':' + item.door}><b>{item.vehicle}</b><Status kind="warning">{L(`Door ${item.door} jammed`,
                      `Η πόρτα ${item.door} έχει κολλήσει`)}</Status></li>
                  ))}
                </ul>
              ) : <p>{L('No vehicle disruptions reported.', 'Κανένα πρόβλημα οχημάτων.')}</p>}
          </section>
        </>}

        {view === 'alerts' && (
          <section aria-labelledby="history-heading">
            <h2 id="history-heading">{L('Recent alerts', 'Πρόσφατες ειδοποιήσεις')}</h2>
            {history.length ? (
              <ol className="data-list">
                {history.map(entry => (
                  <li key={entry.id}>
                    <time dateTime={new Date(entry.time).toISOString()}>
                      {new Date(entry.time).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })}
                    </time>
                    <span lang={entry.lang}>{entry.text}</span>
                  </li>
                ))}
              </ol>
            ) : <p>{L('No alerts in this tab yet.', 'Καμία ειδοποίηση σε αυτή την καρτέλα ακόμα.')}</p>}
          </section>
        )}

        {view === 'settings' && (
          <section className="settings-section">
            <h2>{L('Alerts and display', 'Ειδοποιήσεις και εμφάνιση')}</h2>
            {/* Labelled in both languages, so a rider who can't read the current one still finds it. */}
            <label htmlFor="interface-language"><span lang="en">Language</span> · <span lang="el">Γλώσσα</span></label>
            <select id="interface-language" value={preferences.language}
              onChange={event => changeLanguage(event.target.value === 'el' ? 'el' : 'en')}>
              <option value="en" lang="en">English</option>
              <option value="el" lang="el">Ελληνικά</option>
            </select>
            {'vibrate' in navigator ? (
              <Toggle checked={preferences.vibration} label={L('Vibration alerts', 'Ειδοποιήσεις με δόνηση')}
                onChange={() => updatePreferences({ vibration: !preferences.vibration })} />
            ) : <p>{L('This browser does not support vibration.', 'Αυτός ο περιηγητής δεν υποστηρίζει δόνηση.')}</p>}
            <Toggle checked={preferences.systemNotifications}
              label={L('Notifications when Doko is in the background', 'Ειδοποιήσεις όταν το Doko είναι στο παρασκήνιο')}
              onChange={() => void toggleSystemNotifications()} />
            <p role="status" className={notificationFeedback ? 'setting-note' : 'sr-only'}>{notificationFeedback}</p>
            {preferences.systemNotifications && pushNote(pushState) && <p className="setting-note">{pushNote(pushState)}</p>}
            {wakeLock.supported && (
              <Toggle checked={preferences.keepScreenOn} label={L('Keep the screen on while watching', 'Η οθόνη μένει ανοιχτή όσο παρακολουθείς')}
                onChange={() => updatePreferences({ keepScreenOn: !preferences.keepScreenOn })} />
            )}
            <Toggle checked={preferences.stepFree}
              label={L('I need step-free routes (lifts and ramps)', 'Χρειάζομαι διαδρομές χωρίς σκαλιά (ανελκυστήρες και ράμπες)')}
              onChange={() => updatePreferences({ stepFree: !preferences.stepFree })} />
            <Toggle checked={preferences.dark} label={L('Dark mode', 'Σκούρο θέμα')}
              onChange={() => updatePreferences({ dark: !preferences.dark })} />
            <Toggle checked={preferences.largeText} label={L('Larger text', 'Μεγαλύτερα γράμματα')}
              onChange={() => updatePreferences({ largeText: !preferences.largeText })} />
            <label htmlFor="announcement-language">{L('Live station announcement language', 'Γλώσσα των ζωντανών ανακοινώσεων σταθμού')}</label>
            <select id="announcement-language" value={preferences.announcementLanguage}
              onChange={event => updatePreferences({ announcementLanguage: event.target.value === 'el' ? 'el' : 'en' })}>
              <option value="en" lang="en">English</option>
              <option value="el" lang="el">Ελληνικά</option>
            </select>
          </section>
        )}
        {view === 'settings' && (
          <section className="settings-section" aria-labelledby="offline-heading">
            <h2 id="offline-heading">{L('Without a connection', 'Χωρίς σύνδεση')}</h2>
            <p>{L('In the metro, or anywhere without signal, Doko keeps the last board it saw and shows when it saw it. If you watch a vehicle, Doko estimates when it arrives and alerts you then, marked as an estimate. When the connection returns, Doko tells you what you missed.',
              'Στο μετρό, ή όπου δεν έχει σήμα, το Doko κρατά τον τελευταίο πίνακα που είδε και δείχνει πότε τον είδε. Αν παρακολουθείς όχημα, το Doko υπολογίζει πότε φτάνει και σε ειδοποιεί τότε, με την ένδειξη «εκτίμηση». Όταν επανέλθει η σύνδεση, σου λέει τι έχασες.')}</p>
            <button className="button full secondary" onClick={() => go('help')} type="button">
              <Icon name="help" size={20} />{L('Help, test alert and 112', 'Βοήθεια, δοκιμαστική ειδοποίηση και 112')}
            </button>
          </section>
        )}
        {view === 'help' && <HelpView onSettings={() => go('settings')} onTestAlert={testAlert} vibration={preferences.vibration} />}
      </main>
      <div className="bottom-bar">
        {showPreview && notice && (
          <div className="alert-strip">
            <button className="alert-preview" type="button" onClick={() => go('alerts')}>
              <b>{L('New alert', 'Νέα ειδοποίηση')}</b>
              <span lang={notice.lang}>{notice.text}</span>
            </button>
            <button className="dismiss-alert" type="button" onClick={() => {
              alertsButton.current?.focus({ preventScroll: true })
              setShowPreview(false)
            }} aria-label={L('Dismiss alert', 'Κλείσε την ειδοποίηση')}>{L('Dismiss', 'Κλείσε')}</button>
          </div>
        )}
        <nav aria-label={L('Primary', 'Κύριο μενού')} className="bottom-nav">
          {([
            ['home', 'home', L('Station board', 'Πίνακας')],
            ['plan', 'route', L('Plan a trip', 'Διαδρομή')],
            ['status', 'map', L('Station status', 'Σταθμοί')],
            // A soft hyphen: on a 320 px screen the Greek word breaks as Ειδοποι-ήσεις instead of overflowing.
            ['alerts', 'bell', L('Alerts', 'Ειδοποι­ήσεις')],

            ['settings', 'settings', L('Settings', 'Ρυθμίσεις')],
          ] as const).map(([id, icon, label]) => (

            <button aria-current={view === id ? 'page' : undefined} key={id} ref={id === 'alerts' ? alertsButton : undefined}
              onClick={() => go(id)} type="button">
              <Icon name={icon} size={22} /><span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}
