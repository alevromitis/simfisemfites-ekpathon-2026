import { useEffect, useMemo, useState } from 'react'
import {
  demoEquipment, demoFrame, demoLineStroke, demoNeeds, demoNetwork, demoPlanner,
  exampleJourney, phases, scenarios, timelineFor, type Scenario,
} from './chaos-demo'
import { alertText, duration, equipmentLabel, L, language } from './i18n'
import type { Leg } from './planner'
import './chaos-demo.css'

type Frame = ReturnType<typeof demoFrame>
const stationName = (id: string) => demoPlanner.name(id)
const eventNames = {
  station: stationName,
  equipment: (id: string) => demoEquipment.find(item => item.id === id)?.label,
}
const seconds = duration

function legText(leg: Leg) {
  if (leg.kind === 'walk') {
    if (leg.meters === 0) return ''
    const from = leg.from.station ? stationName(leg.from.station) : leg.from.name
    const to = leg.to.station ? stationName(leg.to.station) : leg.to.name
    return L(`Walk from ${from} to ${to}.`, `Περπάτησε από τον σταθμό ${from} έως τον σταθμό ${to}.`)
  }
  const from = stationName(leg.from)
  const to = stationName(leg.to)
  if (leg.kind === 'transfer') return L(`Transfer from ${from} to ${to}.`, `Μετεπιβίβαση από ${from} προς ${to}.`)
  const line = demoPlanner.lineName(leg.line)
  return L(`Take ${line} from ${from} to ${to}.`, `${line} από ${from} προς ${to}.`)
}

function NetworkMap({ frame }: { frame: Frame }) {
  return (
    <svg className="chaos-map" viewBox="0 0 900 560" aria-hidden="true" focusable="false">
      {demoNetwork.transfers.map(transfer => {
        const from = demoNetwork.stations.find(station => station.id === transfer.from)!
        const to = demoNetwork.stations.find(station => station.id === transfer.to)!
        return <line key={transfer.from + transfer.to} className="chaos-transfer"
          x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
      })}
      {demoNetwork.lines.map(line => (
        <polyline key={line.id} points={line.shape.map(point => point.join(',')).join(' ')} fill="none"
          stroke={line.color} strokeWidth="8" strokeDasharray={demoLineStroke(line.mode)} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {demoNetwork.stations.map(station => {
        const disrupted = station.id in frame.live.closed
          || demoEquipment.some(item => item.station === station.id && frame.live.equipmentOut.includes(item.id))
        return (
          <g key={station.id} transform={`translate(${station.x} ${station.y})`}>
            <circle r="11" className="chaos-stop" />
            <text x={station.label_dx} y={station.label_dy} textAnchor={station.label_anchor as 'start' | 'middle' | 'end'}>
              {stationName(station.id)}{disrupted ? ' !' : ''}
            </text>
          </g>
        )
      })}
      {frame.vehicles.map(vehicle => {
        const lines = vehicle.position.state === 'dwell' ? demoPlanner.station(vehicle.position.at)?.lines : undefined
        const berth = lines ? lines.indexOf(vehicle.line) - (lines.length - 1) / 2 : 0
        return <g key={vehicle.id} transform={`translate(${vehicle.x + berth * 60} ${vehicle.y + (lines ? 16 : 0)})`}>
          <rect x="-28" y="-10" width="56" height="20" rx="4" className="chaos-vehicle" />
          <text textAnchor="middle" y="4" className="chaos-vehicle-label">
            {vehicle.id}{vehicle.stopped || vehicle.doors.length ? ' !' : ''}
          </text>
        </g>
      })}
    </svg>
  )
}

function VehicleLocations({ frame }: { frame: Frame }) {
  return (
    <ul>
      {frame.vehicles.map(({ id, line, position, stopped, doors }) => (
        <li key={id}><strong>{id}</strong> · {demoPlanner.lineName(line)} · {' '}
          {position.state === 'dwell'
            ? L(`at ${stationName(position.at)}`, `Σταθμός: ${stationName(position.at)}`)
            : L(`between ${stationName(position.from)} and ${stationName(position.to)}, toward ${stationName(position.destination)}`,
                `Μεταξύ ${stationName(position.from)} και ${stationName(position.to)}, προς ${stationName(position.destination)}`)}
          {stopped && L(' · stopped due to breakdown', ' · ακινητοποιημένο λόγω βλάβης')}
          {doors.length > 0 && L(` · jammed door: ${doors.join(', ')}`, ` · κολλημένη πόρτα: ${doors.join(', ')}`)}
        </li>
      ))}
    </ul>
  )
}

export function ChaosDemo() {
  const [scenario, setScenario] = useState<Scenario>('lift')
  // Simulator time at which each step so far was entered; its length is the current step.
  const [reached, setReached] = useState(() => [timelineFor('lift')[0].at])
  const [now, setNow] = useState(reached[0])
  const [station, setStation] = useState('SYN')
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  // Blank the step status briefly after a scenario change or reset, so its text is read out even when unchanged.
  const [quiet, setQuiet] = useState(false)

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => { if (preference.matches) setPlaying(false) }
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  // One simulator second per real second. Counting from the wall clock catches up after a throttled background tab.
  useEffect(() => {
    if (!playing) return
    let last = Date.now()
    const interval = window.setInterval(() => {
      const passed = Math.floor((Date.now() - last) / 1000)
      if (passed < 1) return
      last += passed * 1000
      setNow(time => time + passed)
    }, 250)
    return () => window.clearInterval(interval)
  }, [playing])

  function reannounce() {
    setQuiet(true)
    window.setTimeout(() => setQuiet(false), 100)
  }

  const timeline = timelineFor(scenario)
  const step = reached.length - 1
  const { phase } = timeline[step]

  function restart(next: Scenario) {
    const { at } = timelineFor(next)[0]
    setReached([at])
    setNow(at)
    setStation('SYN')
    reannounce()
  }

  function nextStep() {
    // Pressing early skips ahead to the step's scripted time, so the clock never runs backwards.
    const at = Math.max(now, timeline[step + 1].at)
    setReached([...reached, at])
    setNow(at)
  }

  const frame = useMemo(() => demoFrame(scenario, now, reached), [scenario, now, reached])
  const rider = useMemo(
    () => frame.feedPaused ? demoFrame(scenario, frame.lastSnapshotAt, reached) : frame,
    [scenario, frame, reached],
  )
  const isStale = phase === 'stale'
  const alert = frame.incidentsAtRider.at(-1)
  const currentAlert = alert ? alertText(alert, eventNames) : ''
  const phaseName = L(...phases[phase])
  const feedNote = isStale
    ? L('Saved arrivals and equipment status are stale. Step-free access is unknown. Wait for fresh data or check with station staff.',
        'Οι αποθηκευμένες αφίξεις και η κατάσταση του εξοπλισμού έχουν παλιώσει. Η πρόσβαση χωρίς σκαλιά είναι άγνωστη. Περίμενε νέα δεδομένα ή ρώτησε το προσωπικό του σταθμού.')
    : frame.feedPaused
      ? L('The board is showing its last saved snapshot while it waits for fresh data. Live alerts are paused.',
          'Ο πίνακας δείχνει την τελευταία αποθηκευμένη εικόνα μέχρι να έρθουν νέα δεδομένα. Οι ζωντανές ειδοποιήσεις έχουν τεθεί σε παύση.')
      : phase === 'reconnected'
        ? L('The board refreshed and caught up on the missed lift alert.',
            'Ο πίνακας ενημερώθηκε και εμφάνισε την ειδοποίηση για τη βλάβη του ανελκυστήρα που είχε μείνει σε εκκρεμότητα.')
        : L('The board is receiving current simulator data.', 'Ο πίνακας λαμβάνει ενημερωμένα δεδομένα της προσομοίωσης.')

  const journey = exampleJourney(scenario)
  const issues = frame.feedPaused ? [] : demoPlanner.issues(journey, rider.live, demoNeeds)
  const blocked = issues.some(issue => issue.severity === 'blocks')
  const first = journey.legs[0]
  const last = journey.legs.at(-1)!
  const origin = first.kind === 'walk' ? first.from : undefined
  const destination = last.kind === 'walk' ? last.to : undefined
  const alternative = blocked && origin && destination ? demoPlanner.route(
    origin, destination, rider.live, demoNeeds,
  ) : null
  const routeNote = frame.feedPaused
    ? L('Step-free route status cannot be confirmed while the feed is paused.',
        'Η κατάσταση της διαδρομής χωρίς σκαλιά δεν επιβεβαιώνεται όσο η ροή είναι σε παύση.')
    : blocked
      ? L('This trip is blocked.', 'Αυτή η διαδρομή δεν είναι διαθέσιμη.')
      : issues.length
        ? L('This trip is available with a warning.', 'Η διαδρομή είναι διαθέσιμη με προειδοποίηση.')
        : L('This trip is available in the simulator.', 'Η διαδρομή είναι διαθέσιμη στην προσομοίωση.')

  const statusSummary = frame.feedPaused
    ? feedNote
    : currentAlert ? `${currentAlert}. ${routeNote}` : routeNote
  const stepLabel = L(`Step ${step + 1} of ${timeline.length}`, `Βήμα ${step + 1} από ${timeline.length}`)
  const equipment = demoEquipment.filter(item => item.station === station)
  const arrivals = rider.arrivals[station]
  const announcements = rider.messages.filter(message => message.station === station)

  return (
    <div className="chaos-demo">
      <p>{L('Try disruptions on the central Athens network around Omonia, Monastiraki and Syntagma. Faults and alerts stay inside this demo.',
        'Δοκίμασε διαταραχές στο δίκτυο της Αθήνας γύρω από την Ομόνοια, το Μοναστηράκι και το Σύνταγμα. Οι βλάβες και οι ειδοποιήσεις περιορίζονται σε αυτήν την επίδειξη.')}</p>
      <section className="chaos-section" aria-labelledby="chaos-scenario-heading">
        <h2 id="chaos-scenario-heading">{L('Run a scenario', 'Εκτέλεση σεναρίου')}</h2>
        <div className="chaos-select">
          <label htmlFor="chaos-scenario">{L('Scenario', 'Σενάριο')}</label>
          <select id="chaos-scenario" value={scenario} onChange={event => {
            const next = event.currentTarget.value as Scenario
            setScenario(next)
            restart(next)
          }}>
            {(Object.keys(scenarios) as Scenario[]).map(id => <option key={id} value={id}>{L(...scenarios[id])}</option>)}
          </select>
        </div>
        <ol className="chaos-phases">
          {timeline.map(({ phase }, index) => (
            <li key={phase} aria-current={index === step ? 'step' : undefined}>{L(...phases[phase])}</li>
          ))}
        </ol>
        <div className="chaos-controls">
          <button className="button secondary" type="button" aria-disabled={step === 0}
            onClick={() => { if (step > 0) setReached(reached.slice(0, -1)) }}>{L('Previous step', 'Προηγούμενο βήμα')}</button>
          <button className="button" type="button" aria-disabled={step === timeline.length - 1}
            onClick={() => { if (step < timeline.length - 1) nextStep() }}>{L('Next step', 'Επόμενο βήμα')}</button>
          <button className="button secondary" type="button" onClick={() => restart(scenario)}>
            {L('Reset scenario', 'Επαναφορά σεναρίου')}
          </button>
          <button className="button secondary" type="button" onClick={() => setPlaying(!playing)}>
            {playing ? L('Pause live updates', 'Παύση ζωντανής ενημέρωσης') : L('Resume live updates', 'Συνέχιση ζωντανής ενημέρωσης')}
          </button>
        </div>
        <p role="status" aria-atomic="true" className="chaos-step-status">
          {quiet ? '' : `${stepLabel} · ${phaseName}. ${statusSummary}`}
        </p>
      </section>

      <section className="chaos-section" aria-labelledby="chaos-board-heading">
        <h2 id="chaos-board-heading">{L('What the rider sees', 'Τι βλέπει ο επιβάτης')}</h2>
        <p>{feedNote}</p>
        <h3>{L('Disruption alerts', 'Ειδοποιήσεις διαταραχών')}</h3>
        {frame.incidentsAtRider.length ? (
          <ol>
            {frame.incidentsAtRider.map(event => (
              <li key={event.t}>{alertText(event, eventNames)}
                {scenario === 'feed' && event.type === 'station.equipment_fault'
                  && L(' · received after reconnecting', ' · ελήφθη μετά την επανασύνδεση')}
              </li>
            ))}
          </ol>
        ) : <p>{L('No disruption alerts received.', 'Δεν έχουν ληφθεί ειδοποιήσεις διαταραχών.')}</p>}
        <div className="chaos-select">
          <label htmlFor="chaos-station">{L('Station on the rider board', 'Σταθμός στον πίνακα επιβάτη')}</label>
          <select id="chaos-station" value={station} onChange={event => setStation(event.currentTarget.value)}>
            {demoNetwork.stations.map(item => <option key={item.id} value={item.id}>{stationName(item.id)}</option>)}
          </select>
        </div>
        <p><strong>{stationName(station)}</strong> · {station in rider.live.closed
          ? L('Closed', 'Κλειστός') : L('Open', 'Ανοικτός')}
          {frame.feedPaused && L(' · last saved status', ' · τελευταία αποθηκευμένη κατάσταση')}
        </p>
        <p>{demoPlanner.station(station)?.lines.map(id => demoPlanner.lineName(id)).join(' · ')}</p>
        {equipment.length > 0 && <ul>{equipment.map(item => (
          <li key={item.id}>{equipmentLabel(item.label)} · {rider.live.equipmentOut.includes(item.id)
            ? L('Out of service', 'Εκτός λειτουργίας') : L('Working', 'Σε λειτουργία')}</li>
        ))}</ul>}
        <h3>{L('Arrivals and station announcements', 'Αφίξεις και ανακοινώσεις σταθμού')}</h3>
        {arrivals.length > 0 ? (
          <ul>{arrivals.map(arrival => (
            <li key={arrival.vehicle}>{arrival.vehicle} · {demoPlanner.lineName(arrival.line)} · {arrival.here
              ? L('at the station', 'στον σταθμό')
              : L(`arrival in ${seconds(arrival.eta)}`, `άφιξη σε ${seconds(arrival.eta)}`)}
              {frame.feedPaused && L(' when last updated', ' κατά την τελευταία ενημέρωση')}
              {' · '}{(demoNetwork.stations.find(item => item.name === arrival.dest)?.id ?? arrival.dest) === station
                ? L('Terminates here', 'Τερματίζει εδώ')
                : <>{L('Towards', 'Προς')} {stationName(demoNetwork.stations.find(item => item.name === arrival.dest)?.id ?? arrival.dest)}</>}
            </li>
          ))}</ul>
        ) : <p>{L('No arrivals listed.', 'Δεν εμφανίζονται αφίξεις.')}</p>}
        {announcements.length > 0 && <ul>{announcements.map(message => (
          <li key={[message.vehicle, message.topic, message.door].join('/')}>
            {language() === 'el' ? message.text_el : message.text}
            {frame.feedPaused && L(' (saved announcement)', ' (αποθηκευμένη ανακοίνωση)')}
          </li>
        ))}</ul>}
        <h3>{L('Impact on an example step-free trip', 'Επίπτωση σε ενδεικτική διαδρομή χωρίς σκαλιά')}</h3>
        <ol>{journey.legs.map(legText).filter(Boolean).map(text => <li key={text}>{text}</li>)}</ol>
        <p><strong>{routeNote}</strong></p>
        {issues.length > 0 && <ul>{issues.map(issue => <li key={issue.key}>{issue.text}</li>)}</ul>}
        {alternative && <>
          <h3>{L('Alternative in the simulator', 'Εναλλακτική στην προσομοίωση')}</h3>
          <ol>{alternative.legs.map(legText).filter(Boolean).map((text, index) => <li key={index}>{text}</li>)}</ol>
          <p>{L('Check walking access before relying on this option.', 'Έλεγξε την πρόσβαση στα τμήματα πεζής πορείας πριν ακολουθήσεις αυτή την επιλογή.')}</p>
        </>}
        {blocked && !alternative && <p>{L('No alternative was found on the simulated network.', 'Δεν βρέθηκε εναλλακτική στο εικονικό δίκτυο.')}</p>}
      </section>

      <section className="chaos-section" aria-labelledby="chaos-network-heading">
        <h2 id="chaos-network-heading">{L('Simulator network', 'Δίκτυο προσομοίωσης')}</h2>
        <p>{L('The network shows what is happening at the source. The rider board above can be behind during an outage.',
          'Το δίκτυο δείχνει τι συμβαίνει στην πηγή. Ο πίνακας επιβάτη μπορεί να έχει καθυστέρηση σε περίπτωση διακοπής.')}</p>
        <NetworkMap frame={frame} />
        <ul className="chaos-lines" aria-label={L('Map line legend', 'Υπόμνημα γραμμών χάρτη')}>
          {demoNetwork.lines.map(line => <li key={line.id}>
            <span aria-hidden="true" style={{ borderColor: line.color, borderTopStyle: line.mode === 'bus' ? 'dotted' : line.mode === 'tram' ? 'dashed' : 'solid' }} />
            {demoPlanner.lineName(line.id)}
          </li>)}
        </ul>
        <details className="chaos-topology">
          <summary>{L('Lines and transfer links', 'Γραμμές και συνδέσεις μετεπιβίβασης')}</summary>
          <h3>{L('Lines', 'Γραμμές')}</h3>
          <ul>{demoNetwork.lines.map(line => <li key={line.id}>
            {demoPlanner.lineName(line.id)} · {line.stations.map(stationName).join(' ↔ ')}
          </li>)}</ul>
          <h3>{L('Transfer links', 'Συνδέσεις μετεπιβίβασης')}</h3>
          <ul>{demoNetwork.transfers.map(({ from, to, walk_s }) => <li key={from + to}>
            {L(`${stationName(from)} to ${stationName(to)} · Walk ${seconds(walk_s)}`,
              `${stationName(from)} προς ${stationName(to)} · Πεζή διαδρομή ${seconds(walk_s)}`)}
          </li>)}</ul>
        </details>
        <h3>{L('Vehicle locations and status', 'Θέσεις και κατάσταση οχημάτων')}</h3>
        <VehicleLocations frame={frame} />
        <h3>{L('Disruptions at the source', 'Διαταραχές στην πηγή')}</h3>
        {frame.incidents.length > 0 ? <ol>{frame.incidents.map(event => (
          <li key={event.t}>{seconds(event.t)} · {alertText(event, eventNames)}</li>
        ))}</ol> : <p>{L('No disruptions recorded.', 'Δεν έχουν καταγραφεί διαταραχές.')}</p>}
      </section>

      <section className="chaos-section" aria-labelledby="chaos-metrics-heading">
        <h2 id="chaos-metrics-heading">{L('Scenario metrics', 'Μετρικές σεναρίου')}</h2>
        <p>{L('Times are in simulated seconds and counts cover this run.', 'Οι χρόνοι είναι σε δευτερόλεπτα προσομοίωσης και οι μετρήσεις αφορούν αυτό το σενάριο.')}</p>
        <dl className="chaos-metrics">
          <div><dt>{L('Disruption events at the source', 'Συμβάντα διαταραχής στην πηγή')}</dt><dd>{frame.incidents.length}</dd></div>
          <div><dt>{L('Disruption alerts received', 'Ειδοποιήσεις διαταραχών που ελήφθησαν')}</dt><dd>{frame.incidentsAtRider.length}</dd></div>
          <div><dt>{L('Time out of service', 'Χρόνος εκτός λειτουργίας')}</dt><dd>{seconds(frame.incidentSeconds)}</dd></div>
          <div><dt>{L('Feed interruption', 'Διακοπή ροής δεδομένων')}</dt><dd>{seconds(frame.outageSeconds)}</dd></div>
          <div><dt>{L('First alert delivery delay', 'Καθυστέρηση παράδοσης πρώτης ειδοποίησης')}</dt>
            <dd>{frame.firstAlertDelay === null ? L('No alert received yet', 'Δεν έχει ληφθεί ειδοποίηση') : seconds(frame.firstAlertDelay)}</dd></div>
          <div><dt>{L('Age of the saved snapshot', 'Παλαιότητα αποθηκευμένων δεδομένων')}</dt>
            <dd>{seconds(now - frame.lastSnapshotAt)}</dd></div>
        </dl>
      </section>
    </div>
  )
}
