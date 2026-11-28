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
import { count, equipmentLabel, L, stationName } from './i18n'

const MapView = lazy(() => import('./MapView'))

export function LazyMap(props: Parameters<typeof MapView>[0]) {
  return (
    <Suspense fallback={<p className="map-note">{L('Loading the map…', 'Φόρτωση του χάρτη…')}</p>}>
      <MapView {...props} />
    </Suspense>
  )
}

const locateErrors = (error: LocateError) => error === 'denied'
  ? L('Doko is not allowed to use your location. Allow it in your browser’s site settings, or choose a station or search for a place.',
    'Το Doko δεν έχει άδεια για την τοποθεσία σου. Δώσε άδεια στις ρυθμίσεις ιστότοπου του προγράμματος περιήγησης, ή διάλεξε σταθμό ή αναζήτησε μέρος.')
  : L('Your location is not available right now. Choose a station or search for a place.',
    'Η τοποθεσία σου δεν είναι διαθέσιμη αυτή τη στιγμή. Διάλεξε σταθμό ή αναζήτησε μέρος.')

export function stationProblems(planner: Planner, id: string, live: LiveState | null) {
  if (!live) return { closed: false, stepFree: true, out: [] as string[] }
  const out = planner.topology.equipment.filter(item => item.station === id && live.equipmentOut.includes(item.id))
  return { closed: id in live.closed, stepFree: planner.stepFreeAt(id, live), out: out.map(item => equipmentLabel(item.label)) }
}

export function mapStations(planner: Planner, live: LiveState | null): MapStation[] {
  return planner.topology.stations.map(station => {
    const problems = stationProblems(planner, station.id, live)
    return { id: station.id, name: stationName(station), lat: station.lat, lon: station.lon, warn: problems.closed || problems.out.length > 0 }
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
  if (!live) return <span>{L('Status unknown', 'Άγνωστη κατάσταση')}</span>
  if (problems.closed) return <span className="status status-warning"><b aria-hidden="true">!</b> {L('Closed', 'Κλειστός')}</span>
  return <>
    <span className={`status ${problems.stepFree ? 'status-ok' : 'status-warning'}`}>
      <b aria-hidden="true">{problems.stepFree ? '✓' : '!'}</b> {problems.stepFree
        ? L('Step-free access now', 'Πρόσβαση χωρίς σκαλιά τώρα') : L('No step-free access now', 'Χωρίς πρόσβαση χωρίς σκαλιά τώρα')}
    </span>
    {problems.out.length > 0 && <span>{L('Out of service', 'Εκτός λειτουργίας')}: {problems.out.join(', ')}</span>}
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
    setMessage(L('Finding your location…', 'Εντοπισμός της τοποθεσίας σου…'))
    try {
      const found = await locate()
      setPlace(found)
      setMessage(L(`Found your location, accurate to about ${Math.round(found.accuracy)} m.`,
        `Βρέθηκε η τοποθεσία σου, με ακρίβεια περίπου ${Math.round(found.accuracy)} m.`))
    } catch (error) {
      setMessage(locateErrors(error as LocateError))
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
      <h2 id="nearby-title">{L('Nearest stations', 'Κοντινότεροι σταθμοί')}</h2>
      <p>{L('Doko uses your location only when you ask, and only on this device. The walking-direction links open Google Maps with your location and the station.',
        'Το Doko χρησιμοποιεί την τοποθεσία σου μόνο όταν το ζητήσεις, και μόνο σε αυτή τη συσκευή. Οι σύνδεσμοι για οδηγίες με τα πόδια ανοίγουν τους Χάρτες Google με την τοποθεσία σου και τον σταθμό.')}</p>
      <div className="button-row">
        <button className="button" disabled={busy || !planner} onClick={() => void findMe()} type="button">{L('Use my location', 'Χρήση της τοποθεσίας μου')}</button>
        <button className="button secondary" disabled={!planner} type="button" onClick={() => {
          setPlace(samplePlace)
          setMessage(L('Showing stations near Syntagma Square, a sample location in central Athens.',
            'Σταθμοί κοντά στην Πλατεία Συντάγματος, ένα δείγμα τοποθεσίας στο κέντρο της Αθήνας.'))
        }}>{L('Try a sample location', 'Δοκίμασε ένα δείγμα τοποθεσίας')}</button>
      </div>
      {!planner && <p>{L('Waiting for the network map from the Doko server.', 'Αναμονή για τον χάρτη του δικτύου από τον server του Doko.')}</p>}
      <p role="status" className={message ? undefined : 'sr-only'}>{message}</p>
      {planner && place && <>
        <h3 ref={heading} tabIndex={-1}>{'accuracy' in place && place.accuracy !== undefined
          ? L('Closest to you', 'Πιο κοντά σου') : L(`Closest to ${place.name}`, `Πιο κοντά: ${place.name}`)}</h3>
        {far && <p className="feed-alert">{L('You are far from Doko’s simulated Athens network. Try the sample location.',
          'Είσαι μακριά από το προσομοιωμένο δίκτυο του Doko στην Αθήνα. Δοκίμασε το δείγμα τοποθεσίας.')}</p>}
        <ol className="data-list">{nearest.map(({ station, meters }) => (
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
        <LazyMap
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
      setMessage(L('Finding your location…', 'Εντοπισμός της τοποθεσίας σου…'))
      try {
        const found = await locate()
        onChange({ key, place: found })
        setMessage(L(`Using your location, accurate to about ${Math.round(found.accuracy)} m.`,
          `Χρησιμοποιείται η τοποθεσία σου, με ακρίβεια περίπου ${Math.round(found.accuracy)} m.`))
      } catch (error) {
        onChange({ key: '', place: null })
        setMessage(locateErrors(error as LocateError))
      }
      return
    }
    setMessage('')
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
    search.current?.abort()
    const controller = new AbortController()
    search.current = controller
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
      <label htmlFor={id + 'choice'}>{L('Station or place', 'Σταθμός ή μέρος')}</label>
      <select id={id + 'choice'} value={value.key} onChange={event => void choose(event.target.value)}>
        <option value="">{L('Choose…', 'Διάλεξε…')}</option>
        <option value="me">{L('My location', 'Η τοποθεσία μου')}</option>
        <option value="sample">{samplePlace.name}</option>
        {value.key === 'custom' && value.place && <option value="custom">{value.place.name}</option>}
        {results.length > 0 && <optgroup label={L('Search results', 'Αποτελέσματα αναζήτησης')}>
          {results.map((place, index) => <option key={index} value={'search:' + index}>{place.name}</option>)}
        </optgroup>}
        <optgroup label={L('Stations', 'Σταθμοί')}>
          {planner.topology.stations.map(station => (
            <option key={station.id} value={'station:' + station.id}>{stationName(station)} · {station.lines.join(', ')}</option>
          ))}
        </optgroup>
      </select>
      <label htmlFor={id + 'search'}>{L('Or search for an address in Athens', 'Ή αναζήτησε διεύθυνση στην Αθήνα')}</label>
      <div className="search-row">
        <input autoComplete="street-address" id={id + 'search'} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void runSearch() } }}
          type="search" value={query} />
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
    <ul className="issue-list">{issues.map(issue => (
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

function Steps({ planner, route }: { planner: Planner; route: Route }) {
  const steps: ReactNode[] = route.legs.map((leg, index) => {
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
      const line = planner.lineName(leg.line)
      return L(`Take ${line} from ${planner.name(leg.from)} to ${planner.name(leg.to)}: wait about ${
        minutesText(leg.wait)}, ride ${minutesText(leg.seconds)}.`,
      `Πάρε ${line} από ${planner.name(leg.from)} προς ${planner.name(leg.to)}: αναμονή περίπου ${
        minutesText(leg.wait)}, διαδρομή ${minutesText(leg.seconds)}.`)
    }
    return L(`Walk the transfer from ${planner.name(leg.from)} to ${planner.name(leg.to)}, about ${minutesText(leg.seconds)}.`,
      `Μετεπιβίβαση με τα πόδια από ${planner.name(leg.from)} προς ${planner.name(leg.to)}, περίπου ${minutesText(leg.seconds)}.`)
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
    return <section className="trip-card"><h2>{L('Plan a trip', 'Σχεδίασε διαδρομή')}</h2>
      <p>{L('Waiting for the network map from the Doko server.', 'Αναμονή για τον χάρτη του δικτύου από τον server του Doko.')}</p></section>
  }

  function submit() {
    if (!from.place || !to.place) return setError(L('Choose where you start and where you are going.', 'Διάλεξε από πού ξεκινάς και πού πας.'))
    if (distance(from.place, to.place) < 30) return setError(L('The start and the destination are the same place.',
      'Η αφετηρία και ο προορισμός είναι το ίδιο μέρος.'))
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
      <h2 id="plan-title">{L('Where are you going?', 'Πού πας;')}</h2>
      <p>{L('Doko checks lifts, closures and breakdowns on every route as they happen, including changes that stations only announce over the speakers.',
        'Το Doko ελέγχει ανελκυστήρες, κλεισίματα και βλάβες σε κάθε διαδρομή τη στιγμή που συμβαίνουν, ακόμα και όσα οι σταθμοί ανακοινώνουν μόνο από τα μεγάφωνα.')}</p>
      <PlacePicker label={L('From', 'Από')} purpose={L('for the start', 'για την αφετηρία')} onChange={setFrom} planner={planner} value={from} />
      <PlacePicker label={L('To', 'Προς')} purpose={L('for the destination', 'για τον προορισμό')} onChange={setTo} planner={planner} value={to} />
      <button aria-pressed={needs.stepFree} className="toggle-row" onClick={() => props.setStepFree(!needs.stepFree)} type="button">
        <span>{L('I need step-free routes (lifts and ramps)', 'Χρειάζομαι διαδρομές χωρίς σκαλιά (ανελκυστήρες και ράμπες)')}</span>
        <span aria-hidden="true" className={`switch ${needs.stepFree ? 'on' : ''}`}><span /></span>
      </button>
      <button className="button full" onClick={submit} type="button">{L('Find routes', 'Βρες διαδρομές')}</button>
      <p role="status" className={error ? 'feed-alert' : 'sr-only'}>{error}</p>
    </section>

    {plan && <section className="section-block" aria-labelledby="routes-title">
      <h2 id="routes-title" ref={resultsHeading} tabIndex={-1}>{L(`Routes from ${plan.from.name} to ${plan.to.name}`,
        `Διαδρομές από ${plan.from.name} προς ${plan.to.name}`)}</h2>
      {!current && <p className="feed-alert">{L('Doko cannot confirm the current status of lifts and stations. These routes use the last status it received.',
        'Το Doko δεν μπορεί να επιβεβαιώσει την τρέχουσα κατάσταση ανελκυστήρων και σταθμών. Οι διαδρομές βασίζονται στην τελευταία κατάσταση που έλαβε.')}</p>}
      {(props.demo.equipment.length > 0 || props.demo.closed.length > 0) && (
        <p className="feed-alert">{L('Demo faults are on. They change only these routes, on this device.',
          'Οι βλάβες επίδειξης είναι ενεργές. Αλλάζουν μόνο αυτές τις διαδρομές, σε αυτή τη συσκευή.')}</p>
      )}
      {usualAffected && (
        <div className="trip-warning">
          <h3>{L('Your usual route is affected', 'Η συνηθισμένη διαδρομή σου επηρεάζεται')}</h3>
          <IssueList issues={plan.usualIssues} />
          <p>{rerouted
            ? L(`Doko suggests another route${needs.stepFree ? ' that is step-free now' : ''}: option 1 below.`,
              `Το Doko προτείνει άλλη διαδρομή${needs.stepFree ? ' χωρίς σκαλιά τώρα' : ''}: την επιλογή 1 παρακάτω.`)
            : plan.options.length ? L('There is no better route right now. Allow extra time.', 'Δεν υπάρχει καλύτερη διαδρομή αυτή τη στιγμή. Υπολόγισε επιπλέον χρόνο.')
              : L('Doko found no other route.', 'Το Doko δεν βρήκε άλλη διαδρομή.')}
            {' '}{L('Stations often announce changes like these only over the speakers.', 'Οι σταθμοί συχνά ανακοινώνουν τέτοιες αλλαγές μόνο από τα μεγάφωνα.')}</p>
        </div>
      )}
      {!plan.options.length ? <div className="trip-warning">
        <h3>{needs.stepFree ? L('No step-free route right now', 'Καμία διαδρομή χωρίς σκαλιά αυτή τη στιγμή')
          : L('No route right now', 'Καμία διαδρομή αυτή τη στιγμή')}</h3>
        <p>{needs.stepFree
          ? L('Every route on Doko’s network passes a closed station or a lift that is out of service.',
            'Κάθε διαδρομή στο δίκτυο του Doko περνά από κλειστό σταθμό ή από ανελκυστήρα εκτός λειτουργίας.')
          : L('Every route on Doko’s network passes a closed station or a line that is not running.',
            'Κάθε διαδρομή στο δίκτυο του Doko περνά από κλειστό σταθμό ή από γραμμή που δεν λειτουργεί.')} {L(
            'Try again later, or check other ways to get there in Google Maps or with a taxi.',
            'Δοκίμασε ξανά αργότερα, ή δες άλλους τρόπους στους Χάρτες Google ή με ταξί.')}</p>
      </div> : <ol className="route-list">{plan.options.map(({ route, issues }, index) => {
        const following = followed === route.signature
        return (
          <li key={route.signature}>
            <h3>{L('Option', 'Επιλογή')} {index + 1} · {L('about', 'περίπου')} {minutesText(route.seconds)}</h3>
            {needs.stepFree && (stepFreeNow(issues, needs)
              ? <span className="status status-ok"><b aria-hidden="true">✓</b> {L('Step-free now', 'Χωρίς σκαλιά τώρα')}</span>
              : <span className="status status-warning"><b aria-hidden="true">!</b> {L('Not step-free now', 'Όχι χωρίς σκαλιά τώρα')}</span>)}
            {issues.length > 0 ? <IssueList issues={issues} /> : <p>{L('Nothing on this route is affected now.', 'Τίποτα σε αυτή τη διαδρομή δεν επηρεάζεται τώρα.')}</p>}
            <Steps planner={planner} route={route} />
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
      <LazyMap
        label={L(`Map of option 1 from ${plan.from.name} to ${plan.to.name}`, `Χάρτης της επιλογής 1 από ${plan.from.name} προς ${plan.to.name}`)}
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
        {planner.topology.stations.map(station => (
          <label className="check" key={station.id}>
            <input checked={props.demo.closed.includes(station.id)} onChange={() => toggleDemo('closed', station.id)} type="checkbox" />
            {stationName(station)}

          </label>
        ))}
      </fieldset>
    </details>
  </>
}
