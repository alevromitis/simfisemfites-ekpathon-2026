// Rider reports on the station board: a broken lift or escalator, or a closed station, reported from a fixed list, and a
// "still broken?" answer for reports from others (server: doko-sim/server/reports.js). They sit next to the
// provider's data, never instead of it, for problems no sensor catches. Fixed choices only, no free text.
import { useEffect, useId, useRef, useState } from 'react'
import { clockTime } from './alerts'
import { equipmentLabel, L } from './i18n'

type RiderReport = {
  id: string; kind: 'equipment' | 'closed'; station: string; equipment: string | null; riders: number; confirmed: boolean
  created: number
}

// A random id for this device, so the server can merge repeat reports and limit new ones. It identifies nobody.
function deviceId() {
  try {
    const saved = localStorage.getItem('doko.device')
    if (saved && /^[A-Za-z0-9_-]{8,64}$/.test(saved)) return saved
    const made = Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('')
    localStorage.setItem('doko.device', made)
    return made
  } catch {
    return 'anon' + Math.random().toString(36).slice(2, 12)
  }
}
const device = deviceId()

export function RiderReports({ api, station, stationLabel, equipment }: {
  api: string
  station: string
  stationLabel: string
  equipment: { id: string; label: string; ok: boolean }[]
}) {
  const id = useId()
  const [reports, setReports] = useState<RiderReport[] | null>(null)
  const [choice, setChoice] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    function show(next: RiderReport[] | null) {
      const row = document.activeElement?.closest<HTMLLIElement>('[data-report]')
      if (row && list.current?.contains(row) && !next?.some(report => report.id === row.dataset.report)) {
        heading.current?.focus()
      }
      setReports(next)
    }
    async function load() {
      try {
        const response = await fetch(`${api}/reports?station=${encodeURIComponent(station)}`, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error(String(response.status))
        const body: { active: RiderReport[] } = await response.json()
        if (!controller.signal.aborted) show(body.active)
      } catch {
        if (!controller.signal.aborted) show(null)
      }
      if (!controller.signal.aborted) timer = window.setTimeout(load, 5000)
    }
    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [api, station, refresh])

  const what = (report: { kind: string; equipment: string | null }) => {
    if (report.kind === 'closed') return L('The station is closed', 'Ο σταθμός είναι κλειστός')
    const item = equipment.find(entry => entry.id === report.equipment)
    return L(`${item?.label ?? 'Equipment'} is not working`, `${item ? equipmentLabel(item.label) : 'Εξοπλισμός'}: δεν λειτουργεί`)
  }

  async function post(path: string, body: object) {
    setBusy(true)
    try {
      const response = await fetch(api + path, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, device }),
      })
      const result = await response.json().catch(() => ({}))
      setRefresh(value => value + 1)
      return { status: response.status, result }
    } catch {
      return { status: 0, result: {} }
    } finally {
      setBusy(false)
    }
  }

  async function send() {
    if (busy) return
    if (!choice) return setMessage(L('Choose what is wrong first.', 'Διάλεξε πρώτα τι δεν πάει καλά.'))
    const body = choice === 'closed' ? { kind: 'closed', station } : { kind: 'equipment', station, equipment: choice }
    const { status, result } = await post('/reports', body)
    if (status === 200) {
      setChoice('')
      setMessage(result.merged
        ? L('You updated an existing report. Each device counts once.',
          'Ενημέρωσες μια υπάρχουσα αναφορά. Κάθε συσκευή μετράει μία φορά.')
        : L('Thank you. Other riders at this station can see your report now.',
          'Ευχαριστούμε. Οι άλλοι επιβάτες αυτού του σταθμού βλέπουν τώρα την αναφορά σου.'))
    } else if (status === 429) {
      setMessage(L('Please wait a minute before sending another report.', 'Περίμενε ένα λεπτό πριν στείλεις άλλη αναφορά.'))
    } else {
      setMessage(L('Doko could not send the report. Try again when you have a connection.',
        'Το Doko δεν μπόρεσε να στείλει την αναφορά. Δοκίμασε ξανά όταν έχεις σύνδεση.'))
    }
  }

  async function vote(report: RiderReport, answer: 'yes' | 'no') {
    if (busy) return
    const { status, result } = await post('/reports/vote', { id: report.id, vote: answer })
    if (status !== 200) return setMessage(L('Doko could not send your answer. Try again.', 'Το Doko δεν μπόρεσε να στείλει την απάντησή σου. Δοκίμασε ξανά.'))
    setMessage(answer === 'yes'
      ? L('Thank you: the report stays up for other riders.', 'Ευχαριστούμε: η αναφορά μένει για τους άλλους επιβάτες.')
      : result.cleared
        ? L('Thank you: the report has been removed.', 'Ευχαριστούμε: η αναφορά αφαιρέθηκε.')
        : L('Thank you, noted. The report goes away once two riders say it is fixed.',
          'Ευχαριστούμε, καταγράφηκε. Η αναφορά φεύγει όταν δύο επιβάτες πουν ότι διορθώθηκε.'))
  }

  return (
    <div className="rider-reports">
      <h3 ref={heading} tabIndex={-1}>{L('Rider reports', 'Αναφορές επιβατών')}</h3>
      {reports === null ? <p>{L('Rider reports are not available right now.', 'Οι αναφορές επιβατών δεν είναι διαθέσιμες αυτή τη στιγμή.')}</p>
        : reports.length ? <ul className="data-list" role="list" ref={list}>{reports.map(report => (
          <li data-report={report.id} key={report.id}>
            <span className="status status-warning"><b aria-hidden="true">!</b> {report.confirmed
              ? L('Confirmed by riders', 'Επιβεβαιωμένη από επιβάτες') : L('Awaiting rider confirmation', 'Σε αναμονή επιβεβαίωσης από επιβάτες')}</span>
            <b>{what(report)}</b>
            <span>{L(`${report.riders === 1 ? '1 rider' : `${report.riders} riders`} · reported ${clockTime(report.created)}`,
              `${report.riders === 1 ? '1 επιβάτης' : `${report.riders} επιβάτες`} · αναφέρθηκε ${clockTime(report.created)}`)}</span>
            <span className="link-row">
              <button aria-disabled={busy} className="station-link" onClick={() => void vote(report, 'yes')} type="button">
                {L('Still true', 'Ισχύει ακόμα')}<span className="sr-only">: {what(report)}</span>
              </button>
              <button aria-disabled={busy} className="station-link" onClick={() => void vote(report, 'no')} type="button">
                {L('Fixed now', 'Διορθώθηκε')}<span className="sr-only">: {what(report)}</span>

              </button>
            </span>
          </li>
        ))}</ul> : <p>{L('No rider reports at this station.', 'Καμία αναφορά επιβατών σε αυτόν τον σταθμό.')}</p>}

      <label htmlFor={id + 'what'}>{L(`Report a problem at ${stationLabel}`, `Ανάφερε πρόβλημα: ${stationLabel}`)}</label>
      <select id={id + 'what'} value={choice} onChange={event => setChoice(event.target.value)}>
        <option value="">{L('What is wrong?', 'Τι δεν πάει καλά;')}</option>
        {equipment.map(item => (
          <option key={item.id} value={item.id}>{L(`${item.label} is not working`, `${equipmentLabel(item.label)}: δεν λειτουργεί`)}</option>
        ))}
        <option value="closed">{L('The station is closed', 'Ο σταθμός είναι κλειστός')}</option>
      </select>
      <button aria-disabled={busy} className="button full" onClick={() => void send()} type="button">{L('Send report', 'Στείλε αναφορά')}</button>
      <p role="status" className={message ? 'setting-note' : 'sr-only'}>{message}</p>
      <p className="setting-note">{L('Share station and equipment problems you notice. Reports appear alongside provider updates and are visible to other riders.',
        'Μοιράσου προβλήματα που παρατηρείς στον σταθμό ή στον εξοπλισμό. Οι άλλοι επιβάτες βλέπουν τις αναφορές δίπλα στις ενημερώσεις του φορέα.')}</p>
    </div>
  )
}
