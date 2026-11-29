// Nearest stations and trip directions on the Athens network, with disruption data from the Doko simulator.
import { useEffect, useId, useRef, useState } from 'react'
import { euro, hoursText, networkSources, routeFare, towards } from './athens-network'
import {
  distance, distanceText, googleMapsLink, locate, minutesText, samplePlace, searchPlaces, walkSeconds, type LocateError,
  type Place,
} from './geo'
import { failover, routeSummary, type Issue, type LiveState, type Needs, type NetStation, type Planner, type Route, type TripPlan } from './planner'
import MapView, { type MapLine, type MapPath, type MapPlace, type MapStation } from './MapView'
import { count, equipmentLabel, L, language, locale, stationName } from './i18n'

export function TransitMap(props: Parameters<typeof MapView>[0]) {
  return (
    <>
      <MapView {...props} />
      <p className="map-note">{L(networkSources.en, networkSources.el)}{' '}
        <a href="https://www.openstreetmap.org/copyright">{L('Data license', 'Άδεια δεδομένων')}</a>
      </p>
    </>
  )
}

const locateErrors = (error: LocateError) => error === 'denied'
  ? L('Doko is not allowed to use your location. Allow it in your browser’s site settings, or choose a station or search for a place.',
    'Το Doko δεν έχει άδεια για την τοποθεσία σου. Δώσε άδεια στις ρυθμίσεις ιστότοπου του προγράμματος περιήγησης, ή διάλεξε σταθμό ή αναζήτησε μέρος.')
  : L('Your location is not available right now. Choose a station or search for a place.',
    'Η τοποθεσία σου δεν είναι διαθέσιμη αυτή τη στιγμή. Διάλεξε σταθμό ή αναζήτησε μέρος.')

function stationProblems(planner: Planner, id: string, live: LiveState | null) {
  if (!live || !planner.station(id)?.live) return { closed: false, out: [] as string[] }
  const out = planner.topology.equipment.filter(item => item.station === id && live.equipmentOut.includes(item.id))
  return { closed: id in live.closed, out: out.map(item => equipmentLabel(item.label)) }
}

export function mapStations(planner: Planner, live: LiveState | null): MapStation[] {
  return planner.topology.stations.map(station => {
    const problems = stationProblems(planner, station.id, live)
    return { id: station.id, name: stationName(station), lat: station.lat, lon: station.lon,
      live: station.live === true, warn: problems.closed || problems.out.length > 0 }
  })
}

export function mapLines(planner: Planner): MapLine[] {
  return planner.topology.lines.map(line => ({
    id: line.id, color: line.color,
    points: line.stations.map(id => planner.station(id)).filter(Boolean).map(station => [station!.lat, station!.lon] as [number, number]),
  }))
}

function StationState({ planner, id, live }: { planner: Planner; id: string; live: LiveState | null }) {
  if (!planner.station(id)?.live || !live) return <span>{L('No live lift data', 'Δεν υπάρχουν ζωντανά δεδομένα ανελκυστήρων')}</span>
  const problems = stationProblems(planner, id, live)
  if (problems.closed) return <span className="status status-warning"><b aria-hidden="true">!</b> {L('Closed', 'Κλειστός')}</span>
  const liftStatus = planner.liftStatus(id, live)
  return <>
    {liftStatus === 'unknown' ? <span>{L('Lift status unavailable', 'Η κατάσταση ανελκυστήρων δεν είναι διαθέσιμη')}</span>
      : <span className={`status ${liftStatus === 'working' ? 'status-ok' : 'status-warning'}`}>
        {liftStatus === 'working' ? L('Simulated lifts working', 'Οι ανελκυστήρες λειτουργούν στην προσομοίωση')
          : L('Simulated lift outage', 'Βλάβη ανελκυστήρα στην προσομοίωση')}
      </span>}
    {problems.out.length > 0 && <span>{L('Out of service', 'Εκτός λειτουργίας')}: {problems.out.join(', ')}</span>}
  </>
}

// "Where am I, and which station is closest?" Uses the device location only when the rider asks.
export function NearbyStations({ planner, live, onBoard, onPlanFrom }: {
  planner: Planner
  live: LiveState | null
  onBoard: (id: string) => void
  onPlanFrom: (place: Place) => void
}) {
  const [place, setPlace] = useState<(Place & { accuracy?: number }) | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const locationRequest = useRef<AbortController | null>(null)
  useEffect(() => () => locationRequest.current?.abort(), [])

  async function findMe() {
    const request = new AbortController()
    locationRequest.current = request
    setBusy(true)
    setMessage(L('Finding your location…', 'Εντοπισμός της τοποθεσίας σου…'))
    try {
      const found = await locate()
      if (request.signal.aborted) return
      setPlace(found)
      setMessage(L(`Found your location, accurate to about ${Math.round(found.accuracy)} m.`,
        `Βρέθηκε η τοποθεσία σου, με ακρίβεια περίπου ${Math.round(found.accuracy)} m.`))
    } catch (error) {
      if (!request.signal.aborted) setMessage(locateErrors(error as LocateError))
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }

  useEffect(() => {
    if (place) heading.current?.focus({ preventScroll: false })
  }, [place])

  const nearest = place ? planner.nearest(place, 4) : []
  const far = nearest.length > 0 && nearest[0].meters > 20000
  return (
    <section className="section-block nearby" aria-labelledby="nearby-title">
      <h2 id="nearby-title">{L('Nearest stations', 'Κοντινότεροι σταθμοί')}</h2>
      <p>{L('Doko uses your location only when you ask, and only on this device. The walking-direction links open Google Maps with your location and the station.',
        'Το Doko χρησιμοποιεί την τοποθεσία σου μόνο όταν το ζητήσεις, και μόνο σε αυτή τη συσκευή. Οι σύνδεσμοι για οδηγίες με τα πόδια ανοίγουν τους Χάρτες Google με την τοποθεσία σου και τον σταθμό.')}</p>
      <div className="button-row">
        <button className="button" disabled={busy} onClick={() => void findMe()} type="button">{L('Use my location', 'Χρήση της τοποθεσίας μου')}</button>
        <button className="button secondary" type="button" onClick={() => {
          locationRequest.current?.abort()
          setBusy(false)
          setPlace(samplePlace)
          setMessage(L('Showing stations near Syntagma Square, a sample location in central Athens.',
            'Σταθμοί κοντά στην Πλατεία Συντάγματος, ένα δείγμα τοποθεσίας στο κέντρο της Αθήνας.'))
        }}>{L('Try a sample location', 'Δοκίμασε ένα δείγμα τοποθεσίας')}</button>
      </div>
      <p role="status" className={message ? undefined : 'sr-only'}>{message}</p>
      {place && <>
        <h3 ref={heading} tabIndex={-1}>{'accuracy' in place && place.accuracy !== undefined
          ? L('Closest to you', 'Πιο κοντά σου') : L(`Closest to ${place.name}`, `Πιο κοντά: ${place.name}`)}</h3>
        {far && <p className="feed-alert">{L('The nearest station in the Athens trip planner is over 20 km away. Try the sample location.',
          'Ο κοντινότερος σταθμός στον σχεδιαστή διαδρομών της Αθήνας απέχει πάνω από 20 χλμ. Δοκίμασε το δείγμα τοποθεσίας.')}</p>}
        <ol className="data-list" role="list">{nearest.map(({ station, meters }) => (
          <li key={station.id}>
            <b>{stationName(station)}</b>
            <span>{distanceText(meters)}, {L('about', 'περίπου')} {minutesText(walkSeconds(meters))} {L('on foot', 'με τα πόδια')} · {station.lines.join(', ')}</span>
            <StationState id={station.id} live={live} planner={planner} />
            <span className="link-row">
              <button className="station-link" onClick={() => onBoard(station.id)} type="button">
                {L('Show the board', 'Δες τον πίνακα')}<span className="sr-only"> {L('for', 'για')} {stationName(station)}</span>
              </button>
              <a className="station-link" href={googleMapsLink(place, { lat: station.lat, lon: station.lon, name: station.name }, 'walking')}
                rel="noreferrer" target="_blank">{L('Walking directions', 'Οδηγίες με τα πόδια')}<span className="sr-only"> {L(`to ${stationName(station)} in Google Maps (opens in a new tab)`,
                  `προς ${stationName(station)} στους Χάρτες Google (ανοίγει σε νέα καρτέλα)`)}</span></a>
            </span>
          </li>
        ))}</ol>
        <button className="button full" onClick={() => onPlanFrom(place)} type="button">{L('Plan a trip from here', 'Σχεδίασε διαδρομή από εδώ')}</button>
        <TransitMap
          label={L(`Map of the stations nearest to ${place.name}`, `Χάρτης με τους σταθμούς πιο κοντά: ${place.name}`)}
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

function PlacePicker({ label, purpose, planner, stations, value, onChange }: {
  label: string
  purpose: string
  planner: Planner
  stations: NetStation[]
  value: Choice
  onChange: (choice: Choice) => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [message, setMessage] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function choose(key: string) {
    pending.current?.abort()
    setMessage('')
    if (key === 'me') {
      const request = new AbortController()
      pending.current = request
      onChange({ key, place: null })
      setMessage(L('Finding your location…', 'Εντοπισμός της τοποθεσίας σου…'))
      try {
        const found = await locate()
        if (request.signal.aborted) return
        onChange({ key, place: found })
        setMessage(L(`Using your location, accurate to about ${Math.round(found.accuracy)} m.`,
          `Χρησιμοποιείται η τοποθεσία σου, με ακρίβεια περίπου ${Math.round(found.accuracy)} m.`))
      } catch (error) {
        if (request.signal.aborted) return
        onChange({ key: '', place: null })
        setMessage(locateErrors(error as LocateError))
      }
      return
    }
    if (key === 'custom') return
    if (key === 'sample') return onChange({ key, place: samplePlace })
    if (key.startsWith('search:')) return onChange({ key, place: results[Number(key.slice(7))] ?? null })
    const station = planner.station(key.slice(8))
    onChange({ key, place: station ? { lat: station.lat, lon: station.lon, name: stationName(station), station: station.id } : null })
  }

  async function runSearch() {
    const text = query.trim()
    if (text.length < 3) return setMessage(L('Type at least 3 letters of a street, square or place.',
      'Γράψε τουλάχιστον 3 γράμματα από δρόμο, πλατεία ή μέρος.'))
    pending.current?.abort()
    if (value.key === 'me' && !value.place) onChange({ key: '', place: null })
    const controller = new AbortController()
    pending.current = controller
    setMessage(L('Searching OpenStreetMap…', 'Αναζήτηση στο OpenStreetMap…'))
    try {
      const found = await searchPlaces(text, controller.signal)
      if (controller.signal.aborted) return
      setResults(found)
      if (!found.length) return setMessage(L(`No places in Athens match “${text}”.`, `Κανένα μέρος στην Αθήνα δεν ταιριάζει με «${text}».`))
      onChange({ key: 'search:0', place: found[0] })
      setMessage(L(`Found ${count(found.length, 'place', 'places', '', '')}. Selected: ${found[0].name}. Change it in the ${label} list.`,
        `Βρέθηκαν: ${found.length}. Επιλέχθηκε: ${found[0].name}. Άλλαξέ το στη λίστα «${label}».`))
    } catch {
      if (!controller.signal.aborted) setMessage(L('Place search is not available right now. Choose a station instead.',
        'Η αναζήτηση μερών δεν είναι διαθέσιμη αυτή τη στιγμή. Διάλεξε σταθμό.'))
    }
  }

  return (
    <fieldset className="place-picker">
      <legend>{label}</legend>
      <label htmlFor={id + 'choice'}>{L('Station or place', 'Σταθμός ή μέρος')}<span className="sr-only"> ({label})</span></label>
      <select id={id + 'choice'} value={value.key} onChange={event => void choose(event.target.value)}>
        <option value="">{L('Choose…', 'Διάλεξε…')}</option>
        <option value="me">{L('My location', 'Η τοποθεσία μου')}</option>
        <option value="sample">{samplePlace.name}</option>
        {value.key === 'custom' && value.place && <option value="custom">{value.place.name}</option>}
        {results.length > 0 && <optgroup label={L('Search results', 'Αποτελέσματα αναζήτησης')}>
          {results.map((place, index) => <option key={index} value={'search:' + index}>{place.name}</option>)}
        </optgroup>}
        <optgroup label={L('Stations', 'Σταθμοί')}>
          {stations.map(station => (
            <option key={station.id} value={'station:' + station.id}>{stationName(station)} · {station.lines.join(', ')}</option>
          ))}
        </optgroup>
      </select>
      <label htmlFor={id + 'search'}>{L('Or search for an address in Athens', 'Ή αναζήτησε διεύθυνση στην Αθήνα')}<span className="sr-only"> ({label})</span></label>
      <div className="search-row">
        {/* address-line1, not street-address: street-address is only valid on a multi-line field (WCAG 1.3.5). */}
        <input autoComplete="address-line1" enterKeyHint="search" id={id + 'search'} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void runSearch() } }}
          type="text" value={query} />
        <button className="button" onClick={() => void runSearch()} type="button">{L('Search', 'Αναζήτηση')}<span className="sr-only"> {purpose}</span></button>
      </div>
      <p className="setting-note">{L('Doko sends what you type here to OpenStreetMap’s place search.',
        'Το Doko στέλνει ό,τι γράφεις εδώ στην αναζήτηση μερών του OpenStreetMap.')}</p>
      <p role="status" className={message ? 'setting-note' : 'sr-only'}>{message}</p>
    </fieldset>
  )
}

function IssueList({ issues }: { issues: Issue[] }) {
  return (
    <ul className="issue-list" role="list">{issues.map(issue => (
      <li key={issue.key}>
        <span className={`status ${issue.severity === 'blocks' ? 'status-warning' : 'status-caution'}`}>
          <b aria-hidden="true">!</b> {issue.severity === 'blocks'
            ? L('Blocks this route', 'Κλείνει αυτή τη διαδρομή') : L('Affects this route', 'Επηρεάζει αυτή τη διαδρομή')}
        </span>
        <span>{issue.text}</span>
      </li>
    ))}</ul>
  )
}

function stepAccess(planner: Planner, leg: Route['legs'][number], live: LiveState | null) {
  if (leg.kind === 'walk') return leg.meters >= 1
    ? L('Step-free walking path unverified.', 'Η πρόσβαση χωρίς σκαλιά στη διαδρομή πεζοπορίας δεν έχει επιβεβαιωθεί.') : ''
  const stations = [leg.from, leg.to].map(id => {
    const name = planner.name(id)
    const status = planner.liftStatus(id, live)
    if (status === 'working') return L(`${name} has no simulated lift outage.`, `${name}: καμία βλάβη ανελκυστήρα στην προσομοίωση.`)
    if (status === 'out') return L(`${name} has a simulated lift outage.`, `${name}: βλάβη ανελκυστήρα στην προσομοίωση.`)
    return L(`Lift status unavailable at ${name}.`, `${name}: η κατάσταση ανελκυστήρων δεν είναι διαθέσιμη.`)
  })
  const access = leg.kind === 'ride' ? L('Step-free boarding unverified.', 'Η επιβίβαση χωρίς σκαλιά δεν έχει επιβεβαιωθεί.')
    : L('Step-free transfer path unverified.', 'Η μετεπιβίβαση χωρίς σκαλιά δεν έχει επιβεβαιωθεί.')
  return [...stations, access].join(' ')
}

function Steps({ planner, route, access, live }: { planner: Planner; route: Route; access: boolean; live: LiveState | null }) {
  const steps = route.legs.map((leg, index) => {
    if (leg.kind === 'walk') {
      const first = index === 0
      const last = index === route.legs.length - 1
      if (leg.meters < 1) {
        return first ? L(`Go into ${leg.to.name} station.`, `Μπες στον σταθμό: ${leg.to.name}.`)
          : L(`Leave ${leg.from.name} station.`, `Βγες από τον σταθμό: ${leg.from.name}.`)
      }
      const walk = distanceText(leg.meters)
      const time = minutesText(leg.seconds)
      const text = first && last
        ? L(`Walk ${walk} to ${leg.to.name}, about ${time}.`, `Περπάτησε ${walk} ως: ${leg.to.name}, περίπου ${time}.`)
        : first ? L(`Walk ${walk} to ${leg.to.name} station, about ${time}.`, `Περπάτησε ${walk} ως τον σταθμό ${leg.to.name}, περίπου ${time}.`)
          : L(`Leave ${leg.from.name} and walk ${walk} to ${leg.to.name}, about ${time}.`,
            `Βγες από τον σταθμό ${leg.from.name} και περπάτησε ${walk} ως: ${leg.to.name}, περίπου ${time}.`)
      return <>{text}{leg.seconds > 20 * 60 && L(' This is a long walk: a taxi or another bus may be easier.',
        ' Είναι μεγάλη απόσταση: ίσως είναι πιο εύκολο ένα ταξί ή άλλο λεωφορείο.')} <a href={googleMapsLink(leg.from, leg.to, 'walking')} rel="noreferrer" target="_blank">
        {L('Walking directions', 'Οδηγίες με τα πόδια')}<span className="sr-only"> {L('for this step in Google Maps (opens in a new tab)',
          'για αυτό το βήμα στους Χάρτες Google (ανοίγει σε νέα καρτέλα)')}</span></a></>
    }
    if (leg.kind === 'ride') {
      const service = planner.line(leg.line)
      const line = planner.lineName(leg.line)
      const terminal = service && towards(service, leg.from, leg.to)
      const direction = service?.id === 'A4' && terminal === 'magoula' ? L('Kiato', 'Κιάτο')
        : terminal ? planner.name(terminal) : ''
      const platform = service?.mode === 'bus' ? L('bus stop', 'στάση λεωφορείου') : L('platform', 'αποβάθρα')
      const access = leg.access ? L(`Walk to the ${platform} at ${planner.name(leg.from)}, about ${minutesText(leg.access)}. `,
        `Περπάτησε προς ${platform} στον σταθμό ${planner.name(leg.from)}, περίπου ${minutesText(leg.access)}. `) : ''
      const bound = direction ? L(` towards ${direction}`, ` με κατεύθυνση ${direction}`) : ''
      return access + L(`Take ${line}${bound} from ${planner.name(leg.from)}. Wait about ${minutesText(leg.wait)}, then ride ${minutesText(leg.seconds)} to ${planner.name(leg.to)}.`,
        `Πάρε ${line}${bound} από ${planner.name(leg.from)}. Περίμενε περίπου ${minutesText(leg.wait)} και κατέβα στον σταθμό ${planner.name(leg.to)} μετά από ${minutesText(leg.seconds)}.`)
    }
    return L(`Walk the transfer from ${planner.name(leg.from)} to ${planner.name(leg.to)}, about ${minutesText(leg.seconds)}.`,
      `Μετεπιβίβαση με τα πόδια από ${planner.name(leg.from)} προς ${planner.name(leg.to)}, περίπου ${minutesText(leg.seconds)}.`)
  })
  return <ol className="steps">{steps.map((step, index) => {
    const evidence = access && stepAccess(planner, route.legs[index], live)
    return <li key={index}>{step}{evidence && <div className="setting-note">{evidence}</div>}</li>
  })}</ol>
}

function routePaths(planner: Planner, route: Route): MapPath[] {
  const at = (id: string) => planner.station(id)!
  return route.legs.map(leg => {
    if (leg.kind === 'walk') return { walk: true, color: '#000000', points: [[leg.from.lat, leg.from.lon], [leg.to.lat, leg.to.lon]] }
    const line = leg.kind === 'ride' ? planner.line(leg.line) : undefined
    const from = line?.stations.indexOf(leg.from) ?? -1
    const to = line?.stations.indexOf(leg.to) ?? -1
    const stops = line && from >= 0 && to >= 0
      ? line.stations.slice(Math.min(from, to), Math.max(from, to) + 1) : [leg.from, leg.to]
    return {
      walk: leg.kind === 'transfer',
      color: line?.color ?? '#000000',
      points: stops.map(id => [at(id).lat, at(id).lon]),
    }
  })
}

export function TripPlannerView(props: {
  planner: Planner
  plan: TripPlan | null
  live: LiveState
  current: boolean
  needs: Needs
  setStepFree: (stepFree: boolean) => void
  start: Place | null
  onPlan: (from: Place, to: Place) => void
  followed: string | null
  // The route Doko watches for failures: the followed one, or option 1 from when the trip was planned.
  watched: Route | null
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

  function submit() {
    if (!from.place || !to.place) return setError(L('Choose where you start and where you are going.', 'Διάλεξε από πού ξεκινάς και πού πας.'))
    if (distance(from.place, to.place) < 30) return setError(L('The start and the destination are the same place.',
      'Η αφετηρία και ο προορισμός είναι το ίδιο μέρος.'))
    setError('')
    focusResults.current = true
    props.onPlan(from.place, to.place)
  }

  const fastest = plan?.options[0]
  // Failover: the watched route is affected now. Offer the routes that avoid it, or say there is none if the rider
  // chose this route.
  const fail = plan && props.watched ? failover(planner, plan.from, plan.to, props.watched, live, needs) : null
  const failoverShown = fail && (fail.alternatives.length > 0 || followed === props.watched?.signature) ? fail : null
  const usualAffected = !failoverShown && plan && plan.usual && plan.usualIssues.length > 0
  function switchTo(route: Route) {
    props.onFollow(route)
    // The card and its buttons go away, so move focus to the routes.
    resultsHeading.current?.focus()
  }
  const rerouted = usualAffected && fastest && fastest.route.signature !== plan.usual!.signature
  const lifts = planner.topology.equipment.filter(item => item.type === 'elevator' || item.type === 'ramp_lift')
  const stations = [...planner.topology.stations].sort((a, b) => stationName(a).localeCompare(stationName(b), locale()))
  const stopped = planner.notRunning(live)
  const toggleDemo = (kind: 'equipment' | 'closed', id: string) => {
    const list = props.demo[kind]
    props.setDemo({ ...props.demo, [kind]: list.includes(id) ? list.filter(item => item !== id) : [...list, id] })
  }

  return <>
    <section className="trip-card" aria-labelledby="plan-title">
      <h2 id="plan-title">{L('Where are you going?', 'Πού πας;')}</h2>
      <p>{L('Routes include the Athens metro, tram, suburban rail and airport express buses. Waits, walking times and service hours are approximate.',
        'Οι διαδρομές περιλαμβάνουν μετρό, τραμ, Προαστιακό και λεωφορεία εξπρές αεροδρομίου. Οι χρόνοι αναμονής και πεζοπορίας και τα ωράρια είναι κατά προσέγγιση.')}</p>
      <p>{L('Step-free planning avoids reported barriers in the demo. Walking paths, boarding and stops without lift data have unverified access.',
        'Ο σχεδιασμός χωρίς σκαλιά αποφεύγει τα εμπόδια που αναφέρει η επίδειξη. Η πρόσβαση στις διαδρομές πεζοπορίας, στην επιβίβαση και στις στάσεις χωρίς δεδομένα ανελκυστήρων δεν έχει επιβεβαιωθεί.')}</p>
      <PlacePicker label={L('From', 'Από')} purpose={L('for the start', 'για την αφετηρία')} onChange={setFrom} planner={planner} stations={stations} value={from} />
      <PlacePicker label={L('To', 'Προς')} purpose={L('for the destination', 'για τον προορισμό')} onChange={setTo} planner={planner} stations={stations} value={to} />
      <button aria-pressed={needs.stepFree} className="toggle-row" onClick={() => props.setStepFree(!needs.stepFree)} type="button">
        <span>{L('I need step-free routes (lifts and ramps)', 'Χρειάζομαι διαδρομές χωρίς σκαλιά (ανελκυστήρες και ράμπες)')}</span>
        <span aria-hidden="true" className={`switch ${needs.stepFree ? 'on' : ''}`}><span /></span>
      </button>
      <button className="button full" onClick={submit} type="button">{L('Find routes', 'Βρες διαδρομές')}</button>
      <p role="status" className={error ? 'feed-alert' : 'sr-only'}>{error}</p>
      {stopped.length > 0 && <details>
        <summary>{L('Lines outside service hours (Athens time)', 'Γραμμές εκτός ωραρίου (ώρα Αθήνας)')}</summary>
        <ul>{stopped.map(line => <li key={line.id}>{planner.lineName(line.id)} · {hoursText(line, language())}</li>)}</ul>
      </details>}
    </section>

    {plan && <section className="section-block" aria-labelledby="routes-title">
      <h2 id="routes-title" ref={resultsHeading} tabIndex={-1}>{L(`Routes from ${plan.from.name} to ${plan.to.name}`,
        `Διαδρομές από ${plan.from.name} προς ${plan.to.name}`)}</h2>
      {!current && <p className="feed-alert">{L('Live lift and station status is unavailable. Access conditions may differ from these estimates.',
        'Η ζωντανή κατάσταση ανελκυστήρων και σταθμών δεν είναι διαθέσιμη. Οι συνθήκες πρόσβασης μπορεί να διαφέρουν από τις εκτιμήσεις.')}</p>}
      {(props.demo.equipment.length > 0 || props.demo.closed.length > 0) && (
        <p className="feed-alert">{L('Demo faults are on. They change only these routes, on this device.',
          'Οι βλάβες επίδειξης είναι ενεργές. Αλλάζουν μόνο αυτές τις διαδρομές, σε αυτή τη συσκευή.')}</p>
      )}
      {failoverShown && (
        <div className="trip-warning failover" role="group" aria-labelledby="failover-title">
          <h3 id="failover-title">{failoverShown.blocked
            ? L('Your route is blocked now', 'Η διαδρομή σου είναι κλειστή τώρα')
            : L('Your route is affected now', 'Η διαδρομή σου επηρεάζεται τώρα')}</h3>
          <p>{L('Your route:', 'Η διαδρομή σου:')} {routeSummary(planner, props.watched!)}</p>
          <IssueList issues={failoverShown.issues} />
          {failoverShown.alternatives.length ? <>
            <p>{L('Doko suggests instead:', 'Το Doko προτείνει αντί γι’ αυτήν:')}</p>
            <ol className="failover-list" role="list">{failoverShown.alternatives.map(({ route, issues }, index) => (
              <li key={route.signature}>
                <b>{routeSummary(planner, route)}</b>
                {issues.length > 0 && <IssueList issues={issues} />}
                <button className="button" onClick={() => switchTo(route)} type="button">
                  {L('Switch to this route', 'Άλλαξε σε αυτή τη διαδρομή')}
                  <span className="sr-only"> ({L('suggestion', 'πρόταση')} {index + 1})</span>
                </button>
              </li>
            ))}</ol>
          </> : <p>{failoverShown.blocked
            ? L('Doko found no other route. Try different stops, or check Google Maps.',
              'Το Doko δεν βρήκε άλλη διαδρομή. Δοκίμασε διαφορετικές στάσεις ή δες τους Χάρτες Google.')
            : L('There is no better route right now. Allow extra time.', 'Δεν υπάρχει καλύτερη διαδρομή αυτή τη στιγμή. Υπολόγισε επιπλέον χρόνο.')}</p>}
        </div>
      )}
      {usualAffected && (
        <div className="trip-warning">
          <h3>{L('Your usual route is affected', 'Η συνηθισμένη διαδρομή σου επηρεάζεται')}</h3>
          <IssueList issues={plan.usualIssues} />
          <p>{rerouted
            ? L('Doko suggests the alternate route shown as option 1 below.', 'Το Doko προτείνει την εναλλακτική διαδρομή στην επιλογή 1 παρακάτω.')
            : plan.options.length ? L('There is no better route right now. Allow extra time.', 'Δεν υπάρχει καλύτερη διαδρομή αυτή τη στιγμή. Υπολόγισε επιπλέον χρόνο.')
              : L('Doko found no other route.', 'Το Doko δεν βρήκε άλλη διαδρομή.')}
            {' '}{L('Stations often announce changes like these only over the speakers.', 'Οι σταθμοί συχνά ανακοινώνουν τέτοιες αλλαγές μόνο από τα μεγάφωνα.')}</p>
        </div>
      )}
      {!plan.options.length ? <div className="trip-warning">
        <h3>{needs.stepFree ? L('No route found with the step-free filter', 'Δεν βρέθηκε διαδρομή με το φίλτρο πρόσβασης χωρίς σκαλιά')
          : L('No route right now', 'Καμία διαδρομή αυτή τη στιγμή')}</h3>
        <p>{L('Try different stops, or check other transport options in Google Maps.',
          'Δοκίμασε διαφορετικές στάσεις ή δες άλλες επιλογές μετακίνησης στους Χάρτες Google.')}</p>
      </div> : <ol className="route-list" role="list">{plan.options.map(({ route, issues }, index) => {
        const following = followed === route.signature
        const fare = routeFare(route, id => planner.line(id))
        const accessBlocked = issues.some(issue => issue.severity === 'blocks')
        return (
          <li key={route.signature}>
            <h3>{L('Option', 'Επιλογή')} {index + 1} · {L('about', 'περίπου')} {minutesText(route.seconds)}</h3>
            {fare ? <>
              <p>{L(`Estimated fare: ${euro(fare.full)} full, ${euro(fare.reduced)} reduced`,
                `Εκτιμώμενο κόμιστρο: ${euro(fare.full)} κανονικό, ${euro(fare.reduced)} μειωμένο`)}
                {' '}({fare.parts.map(part => L(part.en, part.el)).join(' + ')})</p>
              {fare.note && <p>{L(fare.note.en, fare.note.el)}</p>}
            </> : <p>{L('Walking only · no fare', 'Μόνο με τα πόδια · χωρίς κόμιστρο')}</p>}
            {needs.stepFree && (accessBlocked
              ? <span className="status status-warning"><b aria-hidden="true">!</b> {L('Step-free access blocked', 'Η πρόσβαση χωρίς σκαλιά εμποδίζεται')}</span>
              : <p>{L('Step-free access is unverified. Check the access information for each step.',
                'Η πρόσβαση χωρίς σκαλιά δεν έχει επιβεβαιωθεί. Δες τις πληροφορίες πρόσβασης για κάθε βήμα.')}</p>)}
            {issues.length > 0 && <IssueList issues={issues} />}
            <Steps planner={planner} route={route} access={needs.stepFree} live={current ? live : null} />
            <button aria-pressed={following} className="toggle-row" onClick={() => props.onFollow(following ? null : route)} type="button">
              <span>{L('Alert me if this route changes', 'Ειδοποίησέ με αν αλλάξει αυτή η διαδρομή')}<span className="sr-only"> ({L('option', 'επιλογή')} {index + 1})</span></span>
              <span aria-hidden="true" className={`switch ${following ? 'on' : ''}`}><span /></span>
            </button>
          </li>
        )
      })}</ol>}
      {followed && <p role="status">{plan.options.some(option => option.route.signature === followed)
        ? L('Doko alerts you if a lift, station or line on this route changes. Keep Doko open, or turn on notifications in Settings.',
          'Το Doko σε ειδοποιεί αν αλλάξει κάτι σε ανελκυστήρα, σταθμό ή γραμμή αυτής της διαδρομής. Κράτα το Doko ανοιχτό, ή άνοιξε τις ειδοποιήσεις στις Ρυθμίσεις.')
        : L('The route you follow is not among the best options now. Doko keeps alerting you about it until you choose another.',
          'Η διαδρομή που ακολουθείς δεν είναι πια ανάμεσα στις καλύτερες. Το Doko συνεχίζει να σε ειδοποιεί γι’ αυτήν μέχρι να διαλέξεις άλλη.')}</p>}
      <p><a href={googleMapsLink(plan.from, plan.to, 'transit')} rel="noreferrer" target="_blank">
        {L('Compare with Google Maps', 'Σύγκρινε με τους Χάρτες Google')}<span className="sr-only"> ({L('opens in a new tab', 'ανοίγει σε νέα καρτέλα')})</span></a>. {L(
          'Google Maps does not know Doko’s live lift and station status. Google Maps links send both places to Google.',
          'Οι Χάρτες Google δεν ξέρουν τη ζωντανή κατάσταση ανελκυστήρων και σταθμών του Doko. Οι σύνδεσμοι στέλνουν και τα δύο μέρη στην Google.')}</p>
      <TransitMap
        label={fastest ? L(`Map of option 1 from ${plan.from.name} to ${plan.to.name}`, `Χάρτης της επιλογής 1 από ${plan.from.name} προς ${plan.to.name}`)
          : L('Map of the start and destination', 'Χάρτης της αφετηρίας και του προορισμού')}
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
      <summary>{L('Demo: pretend a lift is out or a station is closed', 'Επίδειξη: προσποιήσου ότι χάλασε ανελκυστήρας ή έκλεισε σταθμός')}</summary>
      <p>{L('For presentations. These faults change only the trip planner on this device, and the live network keeps running as before.',
        'Για παρουσιάσεις. Αυτές οι βλάβες αλλάζουν μόνο τον σχεδιασμό διαδρομής σε αυτή τη συσκευή, και το ζωντανό δίκτυο συνεχίζει κανονικά.')}</p>
      <fieldset>
        <legend>{L('Lifts out of service', 'Ανελκυστήρες εκτός λειτουργίας')}</legend>
        {lifts.map(item => (
          <label className="check" key={item.id}>
            <input checked={props.demo.equipment.includes(item.id)} onChange={() => toggleDemo('equipment', item.id)} type="checkbox" />
            {equipmentLabel(item.label)}, {planner.name(item.station)}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{L('Closed stations', 'Κλειστοί σταθμοί')}</legend>
        {stations.filter(station => station.live).map(station => (
          <label className="check" key={station.id}>
            <input checked={props.demo.closed.includes(station.id)} onChange={() => toggleDemo('closed', station.id)} type="checkbox" />
            {stationName(station)}

          </label>
        ))}
      </fieldset>
    </details>
  </>
}
