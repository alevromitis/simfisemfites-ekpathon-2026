import { useEffect, useRef, useState, type ReactNode } from 'react'

type View = 'home' | 'status' | 'settings'

function Doko({ size = 72 }: { size?: number }) {
  return (
    <svg aria-hidden="true" className="doko" height={size} viewBox="0 0 96 96" width={size}>
      <path d="M27 39C19 27 19 10 27 8c7-2 12 17 13 27M56 35c2-17 8-29 15-27 8 3 5 23-4 34" />
      <path d="M48 34c-21 0-33 11-33 29 0 17 14 27 33 27s33-10 33-27c0-18-12-29-33-29Z" fill="var(--surface)" />
      <circle cx="35" cy="49" r="2" />
      <circle cx="59" cy="49" r="2" />
      <path d="M44 59c3-2 6-2 9 0" />
    </svg>
  )
}

function Icon({
  name,
  size = 24,
}: {
  name: 'bell' | 'home' | 'map' | 'moon' | 'settings' | 'sun'
  size?: number
}) {
  const paths: Record<string, ReactNode> = {
    bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" />,
    home: <path d="m3 11 9-8 9 8v10h-6v-6H9v6H3V11Z" />,
    map: <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />,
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
      <span className="sr-only">{checked ? 'On' : 'Off'}</span>
    </button>
  )
}

type Health = {
  provider_registered: boolean
  last_snapshot: number | null
  data_as_of: number | null
}
type Station = {
  id: string
  name: string
  lines: string[]
  open: boolean
  accessible: boolean
}
type Vehicle = { id: string; line: string; broken: boolean }
type Transfer = { from: string; to: string; walk_s: number; usable_now: boolean; step_free_now: boolean }
type Disruptions = {
  vehicles_broken: { vehicle: string; line: string; reason: string | null }[]
  doors_jammed: { vehicle: string; door: number }[]
}
type StationDetails = Station & {
  equipment: { id: string; label: string; ok: boolean }[]
  messages: { key: string; text: string; text_el?: string; severity: string; platform?: string }[]
  arrivals: { vehicle: string; line: string; destination: string | null; eta_s: number; here: boolean }[]
}
type RiderEvent = {
  valid_until?: number
  msg: string
  push: boolean
  vibrate: number[]
}
type StreamEvent = RiderEvent & { type: string }
type Snapshot = { timestamp: number; changedAt: number; clock: number; connected: boolean }

const api = (import.meta.env.VITE_DOKO_URL || 'http://localhost:8080').replace(/\/+$/, '') + '/api/v1'
// Providers can publish snapshots up to 20 seconds apart.
const staleAfter = 23000
const feedStatus = {
  connecting: 'Connecting to the simulator…',
  waiting: 'Waiting for a provider to register.',
  current: 'Simulator connected',
  stale: 'Waiting for fresh simulator data. Arrivals and alerts are paused.',
  unavailable: 'Simulator unavailable. Arrivals and alerts are paused.',
}

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(api + path, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error(`Doko API returned ${response.status}`)
  return response.json()
}

function isFresh(snapshot: Snapshot) {
  return snapshot.connected && performance.now() - snapshot.changedAt < staleAfter
}

function subscribe(params: URLSearchParams, receive: (event: StreamEvent) => void, onConnection?: (ready: boolean) => void) {
  let stream: EventSource
  let retry: number

  function connect() {
    // Start a fresh stream after a disconnect so missed alerts are not replayed.
    stream = new EventSource(api + '/stream?' + params)
    stream.onopen = () => onConnection?.(true)
    stream.onerror = () => {
      stream.close()
      onConnection?.(false)
      retry = window.setTimeout(connect, 2000)
    }
    stream.addEventListener('doko', (message: MessageEvent<string>) => receive(JSON.parse(message.data)))
  }

  connect()
  return () => {
    stream.close()
    window.clearTimeout(retry)
  }
}

function useNetwork(stationId: string) {
  const [stations, setStations] = useState<Station[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [details, setDetails] = useState<StationDetails | null>(null)
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [disruptions, setDisruptions] = useState<Disruptions | null>(null)
  const [status, setStatus] = useState<keyof typeof feedStatus>('connecting')
  const snapshot = useRef<Snapshot>({ timestamp: 0, changedAt: -Infinity, clock: 0, connected: false })

  useEffect(() => {
    let stopped = false
    let timer: number
    let controller: AbortController

    async function poll() {
      controller = new AbortController()
      const signal = controller.signal
      const timeout = window.setTimeout(() => controller.abort(), 3000)
      try {
        const health = await read<Health>('/health', signal)
        if (stopped) return
        const timestamp = health.last_snapshot ?? 0
        const previous = snapshot.current
        const changedAt = previous.timestamp && timestamp > previous.timestamp
          ? performance.now()
          : timestamp === previous.timestamp ? previous.changedAt : -Infinity
        snapshot.current = { timestamp, changedAt, clock: health.data_as_of ?? 0, connected: previous.connected && health.provider_registered }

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
        setStatus(isFresh(snapshot.current) ? 'current' : 'stale')
      } catch {
        if (stopped) return
        snapshot.current.connected = false
        setStatus('unavailable')
      } finally {
        window.clearTimeout(timeout)
        if (!stopped) timer = window.setTimeout(poll, 1000)
      }
    }

    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      controller?.abort()
    }
  }, [stationId])

  return { stations, vehicles, details, transfers, disruptions, status, snapshot }
}

export default function App() {
  const [view, setView] = useState<View>('home')
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [largeText, setLargeText] = useState(false)
  const [vibration, setVibration] = useState(false)
  const [stationId, setStationId] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [monitoring, setMonitoring] = useState(false)
  const [watchStation, setWatchStation] = useState(false)
  const [stationStreamReady, setStationStreamReady] = useState(false)
  const [streamReady, setStreamReady] = useState(false)
  const [notice, setNotice] = useState('')
  const main = useRef<HTMLElement>(null)
  const vibrationEnabled = useRef(false)
  const { stations, vehicles, details, transfers, disruptions, status, snapshot } = useNetwork(stationId)
  const station = details?.id === stationId ? details : null
  const fresh = status === 'current'
  const stationTransfers = transfers.filter(transfer => transfer.from === stationId || transfer.to === stationId)
  const stationName = (id: string) => stations.find(item => item.id === id)?.name ?? id
  const matchingVehicles = vehicles.filter(vehicle =>
    !vehicle.broken && station?.lines.includes(vehicle.line))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.classList.toggle('large-text', largeText)
  }, [dark, largeText])

  useEffect(() => {
    vibrationEnabled.current = vibration
  }, [vibration])

  useEffect(() => {
    if (!monitoring) return
    const target = new URLSearchParams({ station: stationId, vehicle: vehicleId })
    const controller = new AbortController()
    let warned = false
    let arrived = false

    function receive(event: RiderEvent, approach: boolean) {
      const latest = snapshot.current
      if (arrived || !isFresh(latest)) return
      if (event.valid_until !== undefined && event.valid_until <= latest.clock) return
      if (approach && warned) return
      warned = true
      setNotice(event.msg)
      if (vibrationEnabled.current && event.push) navigator.vibrate?.(event.vibrate)
      if (!approach) {
        arrived = true
        setMonitoring(false)
        setStreamReady(false)
      }
    }

    const params = new URLSearchParams(target)
    params.set('type', 'vehicle.approaching,vehicle.arrived')
    const close = subscribe(params, event => receive(event, event.type === 'vehicle.approaching'), ready => {
      setStreamReady(ready)
      if (ready && !warned) {
        void read<{ approaching: RiderEvent[] }>('/approaching?' + target, controller.signal)
          .then(({ approaching }) => {
            if (!controller.signal.aborted && approaching[0]) receive(approaching[0], true)
          })
          .catch(() => { /* live events can still deliver alerts */ })
      }
    })
    return () => {
      controller.abort()
      close()
    }
  }, [monitoring, stationId, vehicleId, snapshot])

  useEffect(() => {
    if (!watchStation) return
    return subscribe(new URLSearchParams({
      station: stationId,
      type: 'station.equipment_fault,station.equipment_restored,station.closed,station.reopened',
    }), event => {
      if (!isFresh(snapshot.current)) return
      setNotice(event.msg)
      if (vibrationEnabled.current && event.push) navigator.vibrate?.(event.vibrate)
    }, setStationStreamReady)
  }, [watchStation, stationId, snapshot])

  function go(next: View) {
    setView(next)
    main.current?.focus()
    window.scrollTo(0, 0)
  }

  function stopMonitoring() {
    setMonitoring(false)
    setStreamReady(false)
    setNotice('')
  }

  function selectStation(id: string) {
    stopMonitoring()
    setVehicleId('')
    setWatchStation(false)
    setStationStreamReady(false)
    setStationId(id)
    if (view !== 'home') go('home')
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <button className="wordmark" onClick={() => go('home')} type="button">
          DOKO<span aria-hidden="true">•</span>
        </button>
        <button className="mode-button" onClick={() => setDark(!dark)} type="button">
          <Icon name={dark ? 'sun' : 'moon'} size={20} />
          {dark ? 'Use light mode' : 'Use dark mode'}
        </button>
      </header>
      <main id="main-content" ref={main} tabIndex={-1}>
        <header className="welcome">
          <div>
            <h1>{view === 'home' ? 'Station board' : view === 'status' ? 'Station status' : 'Access settings'}</h1>
            <p className="lede">Simulated Athens transit</p>
            <p role="status">{feedStatus[status]}</p>
          </div>
          <Doko size={88} />
        </header>

        <div role="status" className={notice ? 'alert-card' : 'sr-only'}>{notice}</div>
        {notice && <button className="button dismiss" type="button" onClick={() => setNotice('')}>Dismiss alert</button>}

        {view === 'home' && <>
          <section className="trip-card" aria-labelledby="board-title">
            <h2 id="board-title">Choose a station</h2>
            <label htmlFor="station">Station</label>
            <select id="station" value={stationId} onChange={event => selectStation(event.target.value)}>
              <option value="">Select a station</option>
              {stations.map(item => <option key={item.id} value={item.id}>{item.name} · {item.lines.join(', ')}</option>)}
            </select>
            {stationId && !station && <p>{stations.some(item => item.id === stationId)
              ? 'Waiting for station details…' : 'This station is currently unavailable.'}</p>}
            {station && <>
              <h3>Arrivals at {station.name}</h3>
              {!fresh ? <p>Waiting for current arrivals.</p> : station.arrivals.length ? (
                <ul className="data-list">{station.arrivals.map(arrival => (
                  <li key={arrival.vehicle}>
                    <b>{arrival.line} · {arrival.vehicle}</b>
                    {arrival.destination && <span>Towards {stationName(arrival.destination)}</span>}
                    <span>{arrival.here ? 'At the station' : `${arrival.eta_s} s (simulator time)`}</span>
                  </li>
                ))}</ul>
              ) : <p>{station.open ? 'No upcoming arrivals.' : 'Station closed.'}</p>}
              <label htmlFor="vehicle">Vehicle to watch at this station</label>
              <select id="vehicle" value={vehicleId} onChange={event => {
                stopMonitoring()
                setVehicleId(event.target.value)
              }}>
                <option value="">Select a vehicle</option>
                {matchingVehicles.map(vehicle => <option key={vehicle.id}>{vehicle.id}</option>)}
              </select>
              <button className="button full" type="button"
                disabled={!monitoring && (!fresh || !station.open || !matchingVehicles.some(vehicle => vehicle.id === vehicleId))}
                onClick={() => monitoring ? stopMonitoring() : setMonitoring(true)}>
                <Icon name="bell" size={20} />{monitoring ? 'Stop arrival alerts' : 'Start arrival alerts'}
              </button>
              {monitoring && <p role="status">{fresh && streamReady ? 'Watching this vehicle. Keep Doko open for alerts.' : 'Waiting for the live alert connection.'}</p>}
            </>}
          </section>

          {station && <>
            <section className="section-block" aria-labelledby="announcements-title">
              <h2 id="announcements-title">Station announcements</h2>
              {!fresh ? <p>Waiting for current announcements.</p> : station.messages.length ? (
                <ul className="data-list">{station.messages.map(message => (
                  <li key={message.key}>
                    {message.severity === 'warn' && <Status kind="warning">Warning</Status>}
                    {message.platform && <b>{message.platform}</b>}
                    <span>{message.text}</span>
                    {message.text_el && <span lang="el">{message.text_el}</span>}
                  </li>
                ))}</ul>
              ) : <p>No active announcements.</p>}
            </section>
            <section className="section-block" aria-labelledby="equipment-title">
              <h2 id="equipment-title">Lifts and escalators</h2>
              {!fresh && <p>Last reported equipment status.</p>}
              {station.equipment.length ? <ul className="data-list">{station.equipment.map(item => (
                <li key={item.id}><b>{item.label}</b><Status kind={item.ok ? 'ok' : 'warning'}>{item.ok ? 'Working' : 'Out of service'}</Status></li>
              ))}</ul> : <p>The provider lists no equipment at this station.</p>}
              <button className="button full" type="button" disabled={!fresh && !watchStation}
                onClick={() => {
                  if (watchStation) setStationStreamReady(false)
                  setWatchStation(!watchStation)
                }}>
                <Icon name="bell" size={20} />{watchStation ? 'Stop station alerts' : 'Watch station disruptions'}
              </button>
              {watchStation && <p role="status">{fresh && stationStreamReady
                ? 'Watching for station closures and equipment changes.' : 'Waiting for the station alert connection.'}</p>}
            </section>
            <section className="section-block" aria-labelledby="transfers-title">
              <h2 id="transfers-title">Walking transfers</h2>
              {!fresh ? <p>Waiting for current transfer status.</p> : stationTransfers.length ? (
                <ul className="data-list">{stationTransfers.map(transfer => (
                  <li key={transfer.from + ':' + transfer.to}>
                    <b>{stationName(transfer.from === stationId ? transfer.to : transfer.from)}</b>
                    {transfer.usable_now && <span>{Math.ceil(transfer.walk_s / 60)} min walk</span>}
                    <Status kind={transfer.step_free_now ? 'ok' : 'warning'}>{!transfer.usable_now
                      ? 'Transfer unavailable' : transfer.step_free_now ? 'Step-free transfer' : 'Step-free transfer unavailable'}</Status>
                  </li>
                ))}</ul>
              ) : <p>No walking transfers listed.</p>}
            </section>
          </>}
        </>}

        {view === 'status' && <>
          {!fresh && stations.length > 0 && <p>Last reported station status.</p>}
          <ul className="data-list">{stations.map(item => (
            <li key={item.id}>
              <button className="station-link" type="button" onClick={() => selectStation(item.id)}>{item.name}</button>
              <span>{item.lines.join(', ')}</span>
              <Status kind={item.accessible ? 'ok' : 'warning'}>
                {!item.open ? 'Closed' : item.accessible ? 'Step-free access' : 'Step-free access unavailable'}
              </Status>
            </li>
          ))}</ul>
          <section className="section-block" aria-labelledby="disruptions-title">
            <h2 id="disruptions-title">Vehicle disruptions</h2>
            {!fresh || !disruptions ? <p>Waiting for current vehicle status.</p>
              : disruptions.vehicles_broken.length || disruptions.doors_jammed.length ? (
                <ul className="data-list">
                  {disruptions.vehicles_broken.map(item => (
                    <li key={item.vehicle}><b>{item.line} · {item.vehicle}</b>
                      <Status kind="warning">Out of service</Status>{item.reason && <span>{item.reason}</span>}</li>
                  ))}
                  {disruptions.doors_jammed.map(item => (
                    <li key={item.vehicle + ':' + item.door}><b>{item.vehicle}</b><Status kind="warning">Door {item.door} jammed</Status></li>
                  ))}
                </ul>
              ) : <p>No vehicle disruptions reported.</p>}
          </section>
        </>}

        {view === 'settings' && (
          <section className="settings-section">
            <h2>Alerts and display</h2>
            {'vibrate' in navigator ? (
              <Toggle checked={vibration} label="Vibration alerts" onChange={() => setVibration(!vibration)} />
            ) : <p>This browser does not support vibration.</p>}
            <Toggle checked={dark} label="Dark mode" onChange={() => setDark(!dark)} />
            <Toggle checked={largeText} label="Larger text" onChange={() => setLargeText(!largeText)} />
          </section>
        )}
      </main>
      <nav aria-label="Primary" className="bottom-nav">
        {([
          ['home', 'home', 'Station board'],
          ['status', 'map', 'Station status'],
          ['settings', 'settings', 'Settings'],
        ] as const).map(([id, icon, label]) => (
          <button aria-current={view === id ? 'page' : undefined} key={id} onClick={() => go(id)} type="button">
            <Icon name={icon} size={22} /><span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
