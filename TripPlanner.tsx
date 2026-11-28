// Nearest stations and the trip planner. Routes come from planner.ts on Doko's own network, so they reflect lift
// faults, closures and breakdowns the moment the Doko server reports them, including ones that stations only
// announce over the speakers.
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  distance, distanceText, googleMapsLink, locate, minutesText, samplePlace, searchPlaces, walkSeconds, type LocateError,
  type Place,
} from './geo'
import type { Issue, LiveState, Needs, Planner, Route, TripPlan } from './planner'
import type { MapLine, MapPath, MapPlace, MapStation } from './MapView'

const MapView = lazy(() => import('./MapView'))

export function LazyMap(props: Parameters<typeof MapView>[0]) {
  return (
    <Suspense fallback={<p className="map-note">Loading the map…</p>}>
      <MapView {...props} />
    </Suspense>
  )
}

const locateErrors: Record<LocateError, string> = {
  denied: 'Doko is not allowed to use your location. Allow it in your browser’s site settings, or choose a station or search for a place.',
  unavailable: 'Your location is not available right now. Choose a station or search for a place.',
}

export function stationProblems(planner: Planner, id: string, live: LiveState | null) {
  if (!live) return { closed: false, stepFree: true, out: [] as string[] }
  const out = planner.topology.equipment.filter(item => item.station === id && live.equipmentOut.includes(item.id))
  return { closed: id in live.closed, stepFree: planner.stepFreeAt(id, live), out: out.map(item => item.label) }
}

export function mapStations(planner: Planner, live: LiveState | null): MapStation[] {
  return planner.topology.stations.map(station => {
    const problems = stationProblems(planner, station.id, live)
    return { id: station.id, name: station.name, lat: station.lat, lon: station.lon, warn: problems.closed || problems.out.length > 0 }
  })
}

export function mapLines(planner: Planner): MapLine[] {
  return planner.topology.lines.map(line => ({
    id: line.id, color: line.color,
    points: line.stations.map(id => planner.station(id)).filter(Boolean).map(station => [station!.lat, station!.lon] as [number, number]),
  }))
}

function StationState({ planner, id, live }: { planner: Planner; id: string; live: LiveState | null }) {
  const problems = stationProblems(planner, id, live)
  if (!live) return <span>Status unknown</span>
  if (problems.closed) return <span className="status status-warning"><b aria-hidden="true">!</b> Closed</span>
  return <>
    <span className={`status ${problems.stepFree ? 'status-ok' : 'status-warning'}`}>
      <b aria-hidden="true">{problems.stepFree ? '✓' : '!'}</b> {problems.stepFree ? 'Step-free access now' : 'No step-free access now'}
    </span>
    {problems.out.length > 0 && <span>Out of service: {problems.out.join(', ')}</span>}
  </>
}

// "Where am I, and which station is closest?" Uses the device location only when the rider asks.
export function NearbyStations({ planner, live, onBoard, onPlanFrom }: {
  planner: Planner | null
  live: LiveState | null
  onBoard: (id: string) => void
  onPlanFrom: (place: Place) => void
}) {
  const [place, setPlace] = useState<(Place & { accuracy?: number }) | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  async function findMe() {
    setBusy(true)
    setMessage('Finding your location…')
    try {
      const found = await locate()
      setPlace(found)
      setMessage(`Found your location, accurate to about ${Math.round(found.accuracy)} m.`)
    } catch (error) {
      setMessage(locateErrors[(error as LocateError)] ?? locateErrors.unavailable)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (place) heading.current?.focus({ preventScroll: false })
  }, [place])

  const nearest = planner && place ? planner.nearest(place, 4) : []
  const far = nearest.length > 0 && nearest[0].meters > 20000
  return (
    <section className="section-block nearby" aria-labelledby="nearby-title">
      <h2 id="nearby-title">Nearest stations</h2>
      <p>Doko uses your location only when you ask, and only on this device. The walking-direction links open Google
        Maps with your location and the station.</p>
      <div className="button-row">
        <button className="button" disabled={busy || !planner} onClick={() => void findMe()} type="button">Use my location</button>
        <button className="button secondary" disabled={!planner} type="button" onClick={() => {
          setPlace(samplePlace)
          setMessage('Showing stations near Syntagma Square, a sample location in central Athens.')
        }}>Try a sample location</button>
      </div>
      {!planner && <p>Waiting for the network map from the Doko server.</p>}
      <p role="status" className={message ? undefined : 'sr-only'}>{message}</p>
      {planner && place && <>
        <h3 ref={heading} tabIndex={-1}>Closest to {place.name === 'Your location' ? 'you' : place.name}</h3>
        {far && <p className="feed-alert">You are far from Doko’s simulated Athens network. Try the sample location.</p>}
        <ol className="data-list">{nearest.map(({ station, meters }) => (
          <li key={station.id}>
            <b>{station.name}</b>
            <span>{distanceText(meters)}, about {minutesText(walkSeconds(meters))} on foot · {station.lines.join(', ')}</span>
            <StationState id={station.id} live={live} planner={planner} />
            <span className="link-row">
              <button className="station-link" onClick={() => onBoard(station.id)} type="button">
                Show the board<span className="sr-only"> for {station.name}</span>
              </button>
              <a className="station-link" href={googleMapsLink(place, { lat: station.lat, lon: station.lon, name: station.name }, 'walking')}
                rel="noreferrer" target="_blank">Walking directions<span className="sr-only"> to {station.name} in Google Maps (opens in a new tab)</span></a>
            </span>
          </li>
        ))}</ol>
        <button className="button full" onClick={() => onPlanFrom(place)} type="button">Plan a trip from here</button>
        <LazyMap
          label={`Map of the stations nearest to ${place.name}`}
          lines={mapLines(planner)}
          onStation={onBoard}
          places={[{ lat: place.lat, lon: place.lon, name: place.name, kind: 'me' }]}
          stations={mapStations(planner, live).filter(item => nearest.some(near => near.station.id === item.id))}
        />
      </>}
    </section>
  )
}

type Choice = { key: string; place: Place | null }

function PlacePicker({ label, purpose, planner, value, onChange }: {
  label: string
  purpose: string
  planner: Planner
  value: Choice
  onChange: (choice: Choice) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [message, setMessage] = useState('')
  const search = useRef<AbortController | null>(null)
  useEffect(() => () => search.current?.abort(), [])

  async function choose(key: string) {
    if (key === 'me') {
      onChange({ key, place: null })
      setMessage('Finding your location…')
      try {
        const found = await locate()
        onChange({ key, place: found })
        setMessage(`Using your location, accurate to about ${Math.round(found.accuracy)} m.`)
      } catch (error) {
        onChange({ key: '', place: null })
        setMessage(locateErrors[(error as LocateError)] ?? locateErrors.unavailable)
      }
      return
    }
    setMessage('')
    if (key === 'custom') return
    if (key === 'sample') return onChange({ key, place: samplePlace })
    if (key.startsWith('search:')) return onChange({ key, place: results[Number(key.slice(7))] ?? null })
    const station = planner.station(key.slice(8))
    onChange({ key, place: station ? { lat: station.lat, lon: station.lon, name: station.name, station: station.id } : null })
  }

  async function runSearch() {
    const text = query.trim()
    if (text.length < 3) return setMessage('Type at least 3 letters of a street, square or place.')
    search.current?.abort()
    const controller = new AbortController()
    search.current = controller
    setMessage('Searching OpenStreetMap…')
    try {
      const found = await searchPlaces(text, controller.signal)
      if (controller.signal.aborted) return
      setResults(found)
      if (!found.length) return setMessage(`No places in Athens match “${text}”.`)
      onChange({ key: 'search:0', place: found[0] })
      setMessage(`Found ${found.length === 1 ? '1 place' : `${found.length} places`}. Selected: ${found[0].name}. Change it in the ${label} list.`)
    } catch {
      if (!controller.signal.aborted) setMessage('Place search is not available right now. Choose a station instead.')
    }
  }

  return (
    <fieldset className="place-picker">
      <legend>{label}</legend>
      <label htmlFor={id + 'choice'}>Station or place</label>
      <select id={id + 'choice'} value={value.key} onChange={event => void choose(event.target.value)}>
        <option value="">Choose…</option>
        <option value="me">My location</option>
        <option value="sample">Syntagma Square (sample location)</option>
        {value.key === 'custom' && value.place && <option value="custom">{value.place.name}</option>}
        {results.length > 0 && <optgroup label="Search results">
          {results.map((place, index) => <option key={index} value={'search:' + index}>{place.name}</option>)}
        </optgroup>}
        <optgroup label="Stations">
          {planner.topology.stations.map(station => (
            <option key={station.id} value={'station:' + station.id}>{station.name} · {station.lines.join(', ')}</option>
          ))}
        </optgroup>
      </select>
      <label htmlFor={id + 'search'}>Or search for an address in Athens</label>
      <div className="search-row">
        <input autoComplete="street-address" id={id + 'search'} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void runSearch() } }}
          type="search" value={query} />
        <button className="button" onClick={() => void runSearch()} type="button">Search<span className="sr-only"> for the {purpose}</span></button>
      </div>
      <p className="setting-note">Doko sends what you type here to OpenStreetMap’s place search.</p>
      <p role="status" className={message ? 'setting-note' : 'sr-only'}>{message}</p>
    </fieldset>
  )
}

function IssueList({ issues }: { issues: Issue[] }) {
  return (
    <ul className="issue-list">{issues.map(issue => (
      <li key={issue.key}>
        <span className={`status ${issue.severity === 'blocks' ? 'status-warning' : 'status-caution'}`}>
          <b aria-hidden="true">!</b> {issue.severity === 'blocks' ? 'Blocks this route' : 'Affects this route'}
        </span>
        <span>{issue.text}</span>
      </li>
    ))}</ul>
  )
}

function Steps({ planner, route }: { planner: Planner; route: Route }) {
  const steps: ReactNode[] = route.legs.map((leg, index) => {
    if (leg.kind === 'walk') {
      const first = index === 0
      const last = index === route.legs.length - 1
      if (leg.meters < 1) {
        return first ? `Go into ${leg.to.name} station.` : `Leave ${leg.from.name} station.`
      }
      const text = first && last
        ? `Walk ${distanceText(leg.meters)} to ${leg.to.name}, about ${minutesText(leg.seconds)}.`
        : first ? `Walk ${distanceText(leg.meters)} to ${leg.to.name} station, about ${minutesText(leg.seconds)}.`
          : `Leave ${leg.from.name} and walk ${distanceText(leg.meters)} to ${leg.to.name}, about ${minutesText(leg.seconds)}.`
      return <>{text}{leg.seconds > 20 * 60 && ' This is a long walk: a taxi or another bus may be easier.'} <a href={googleMapsLink(leg.from, leg.to, 'walking')} rel="noreferrer" target="_blank">
        Walking directions<span className="sr-only"> for this step in Google Maps (opens in a new tab)</span></a></>
    }
    if (leg.kind === 'ride') {
      const line = planner.line(leg.line)
      return `Take ${line?.name ?? leg.line} from ${planner.name(leg.from)} to ${planner.name(leg.to)}: wait about ${
        minutesText(leg.wait)}, ride ${minutesText(leg.seconds)}.`
    }
    return `Walk the transfer from ${planner.name(leg.from)} to ${planner.name(leg.to)}, about ${minutesText(leg.seconds)}.`
  })
  return <ol className="steps">{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
}

function routePaths(planner: Planner, route: Route): MapPath[] {
  const at = (id: string) => planner.station(id)!
  return route.legs.map(leg => {
    if (leg.kind === 'walk') return { walk: true, color: '#000000', points: [[leg.from.lat, leg.from.lon], [leg.to.lat, leg.to.lon]] }
    const from = at(leg.from)
    const to = at(leg.to)
    return {
      walk: leg.kind === 'transfer',
      color: leg.kind === 'ride' ? planner.line(leg.line)?.color ?? '#000000' : '#000000',
      points: [[from.lat, from.lon], [to.lat, to.lon]],
    }
  })
}

function stepFreeNow(issues: Issue[], needs: Needs) {
  return needs.stepFree && !issues.some(issue => issue.severity === 'blocks')
}

export function TripPlannerView(props: {
  planner: Planner | null
  plan: TripPlan | null
  live: LiveState | null
  current: boolean
  needs: Needs
  setStepFree: (stepFree: boolean) => void
  start: Place | null
  onPlan: (from: Place, to: Place) => void
  followed: string | null
  onFollow: (route: Route | null) => void
  demo: { equipment: string[]; closed: string[] }
  setDemo: (demo: { equipment: string[]; closed: string[] }) => void
  onBoard: (id: string) => void
}) {
  const { planner, plan, live, current, needs, followed } = props
  const initial = (place: Place | null): Choice => !place ? { key: '', place: null }
    : place.station ? { key: 'station:' + place.station, place }
      : place === samplePlace ? { key: 'sample', place } : { key: 'custom', place }
  const [from, setFrom] = useState<Choice>(() => initial(props.start ?? plan?.from ?? null))
  const [to, setTo] = useState<Choice>(() => initial(plan?.to ?? null))
  const [error, setError] = useState('')
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const focusResults = useRef(false)

  useEffect(() => {
    if (focusResults.current && plan) {
      focusResults.current = false
      resultsHeading.current?.focus()
    }
  }, [plan])

  if (!planner) {
    return <section className="trip-card"><h2>Plan a trip</h2><p>Waiting for the network map from the Doko server.</p></section>
  }

  function submit() {
    if (!from.place || !to.place) return setError('Choose where you start and where you are going.')
    if (distance(from.place, to.place) < 30) return setError('The start and the destination are the same place.')
    setError('')
    focusResults.current = true
    props.onPlan(from.place, to.place)
  }

  const fastest = plan?.options[0]
  const usualAffected = plan && plan.usual && plan.usualIssues.length > 0
  const rerouted = usualAffected && fastest && fastest.route.signature !== plan.usual!.signature
  const lifts = planner.topology.equipment.filter(item => item.type === 'elevator' || item.type === 'ramp_lift')
  const toggleDemo = (kind: 'equipment' | 'closed', id: string) => {
    const list = props.demo[kind]
    props.setDemo({ ...props.demo, [kind]: list.includes(id) ? list.filter(item => item !== id) : [...list, id] })
  }

  return <>
    <section className="trip-card" aria-labelledby="plan-title">
      <h2 id="plan-title">Where are you going?</h2>
      <p>Doko checks lifts, closures and breakdowns on every route as they happen, including changes that stations
        only announce over the speakers.</p>
      <PlacePicker label="From" purpose="start" onChange={setFrom} planner={planner} value={from} />
      <PlacePicker label="To" purpose="destination" onChange={setTo} planner={planner} value={to} />
      <button aria-pressed={needs.stepFree} className="toggle-row" onClick={() => props.setStepFree(!needs.stepFree)} type="button">
        <span>I need step-free routes (lifts and ramps)</span>
        <span aria-hidden="true" className={`switch ${needs.stepFree ? 'on' : ''}`}><span /></span>
      </button>
      <button className="button full" onClick={submit} type="button">Find routes</button>
      <p role="status" className={error ? 'feed-alert' : 'sr-only'}>{error}</p>
    </section>

    {plan && <section className="section-block" aria-labelledby="routes-title">
      <h2 id="routes-title" ref={resultsHeading} tabIndex={-1}>Routes from {plan.from.name} to {plan.to.name}</h2>
      {!current && <p className="feed-alert">Doko cannot confirm the current status of lifts and stations. These routes use the last status it received.</p>}
      {(props.demo.equipment.length > 0 || props.demo.closed.length > 0) && (
        <p className="feed-alert">Demo faults are on. They change only these routes, on this device.</p>
      )}
      {usualAffected && (
        <div className="trip-warning">
          <h3>Your usual route is affected</h3>
          <IssueList issues={plan.usualIssues} />
          <p>{rerouted
            ? `Doko suggests another route${needs.stepFree ? ' that is step-free now' : ''}: option 1 below.`
            : plan.options.length ? 'There is no better route right now. Allow extra time.' : 'Doko found no other route.'}
            {' '}Stations often announce changes like these only over the speakers.</p>
        </div>
      )}
      {!plan.options.length ? <div className="trip-warning">
        <h3>{needs.stepFree ? 'No step-free route right now' : 'No route right now'}</h3>
        <p>{needs.stepFree
          ? 'Every route on Doko’s network passes a closed station or a lift that is out of service.'
          : 'Every route on Doko’s network passes a closed station or a line that is not running.'} Try again later,
          or check other ways to get there in Google Maps or with a taxi.</p>
      </div> : <ol className="route-list">{plan.options.map(({ route, issues }, index) => {
        const following = followed === route.signature
        return (
          <li key={route.signature}>
            <h3>Option {index + 1} · about {minutesText(route.seconds)}</h3>
            {needs.stepFree && (stepFreeNow(issues, needs)
              ? <span className="status status-ok"><b aria-hidden="true">✓</b> Step-free now</span>
              : <span className="status status-warning"><b aria-hidden="true">!</b> Not step-free now</span>)}
            {issues.length > 0 ? <IssueList issues={issues} /> : <p>Nothing on this route is affected now.</p>}
            <Steps planner={planner} route={route} />
            <button aria-pressed={following} className="toggle-row" onClick={() => props.onFollow(following ? null : route)} type="button">
              <span>Alert me if this route changes<span className="sr-only"> (option {index + 1})</span></span>
              <span aria-hidden="true" className={`switch ${following ? 'on' : ''}`}><span /></span>
            </button>
          </li>
        )
      })}</ol>}
      {followed && <p role="status">{plan.options.some(option => option.route.signature === followed)
        ? 'Doko alerts you if a lift, station or line on this route changes. Keep Doko open, or turn on notifications in Settings.'
        : 'The route you follow is not among the best options now. Doko keeps alerting you about it until you choose another.'}</p>}
      <p><a href={googleMapsLink(plan.from, plan.to, 'transit')} rel="noreferrer" target="_blank">
        Compare with Google Maps<span className="sr-only"> (opens in a new tab)</span></a>. Google Maps does not know
        Doko’s live lift and station status. Google Maps links send both places to Google.</p>
      <LazyMap
        label={`Map of option 1 from ${plan.from.name} to ${plan.to.name}`}
        lines={mapLines(planner)}
        onStation={props.onBoard}
        paths={fastest ? routePaths(planner, fastest.route) : []}
        places={[
          { lat: plan.from.lat, lon: plan.from.lon, name: plan.from.name, kind: 'from' },
          { lat: plan.to.lat, lon: plan.to.lon, name: plan.to.name, kind: 'to' },
        ] satisfies MapPlace[]}
        stations={mapStations(planner, live)}
      />
    </section>}

    <details className="demo-faults">
      <summary>Demo: pretend a lift is out or a station is closed</summary>
      <p>For presentations. These faults change only the trip planner on this device, and the live network keeps
        running as before.</p>
      <fieldset>
        <legend>Lifts out of service</legend>
        {lifts.map(item => (
          <label className="check" key={item.id}>
            <input checked={props.demo.equipment.includes(item.id)} onChange={() => toggleDemo('equipment', item.id)} type="checkbox" />
            {item.label}, {planner.name(item.station)}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Closed stations</legend>
        {planner.topology.stations.map(station => (
          <label className="check" key={station.id}>
            <input checked={props.demo.closed.includes(station.id)} onChange={() => toggleDemo('closed', station.id)} type="checkbox" />
            {station.name}
          </label>
        ))}
      </fieldset>
    </details>
  </>
}
