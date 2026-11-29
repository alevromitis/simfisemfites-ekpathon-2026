// Rider reports on the station board: a broken lift or escalator, or a closed station, reported from a fixed list, and a
// "still broken?" answer for reports from others (server: doko-sim/server/reports.js). They sit next to the
// provider's data, never instead of it, for problems no sensor catches. Fixed choices only, no free text.
import { useEffect, useId, useRef, useState } from 'react'
import { clockTime } from './alerts'
import { count, equipmentLabel, L } from './i18n'

export type RiderReport = {
  id: string; kind: 'equipment' | 'closed'; station: string; equipment: string | null; riders: number; confirmed: boolean
  created: number; last_confirmed: number; fixed_votes: number; expires: number
}
type Cleared = { id: string; kind: 'equipment' | 'closed'; station: string; equipment: string | null; at: number; by?: 'riders' | 'reporter' }
type Rules = { clear_votes: number; confirmed: number; ttl_minutes: { equipment: number; closed: number } }
type Answer = 'reported' | 'yes' | 'no'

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

// What this device said about each report, kept on the phone only, so the board can say "you reported this" and
// show which answer is pressed. The server never tells other riders who answered.
const ANSWERS = 'doko.reports.mine'
function loadAnswers(): Record<string, Answer> {
  try {
    const saved = JSON.parse(localStorage.getItem(ANSWERS) || '{}')
    return saved && typeof saved === 'object' ? saved : {}
  } catch {
    return {}
  }
}
function saveAnswers(answers: Record<string, Answer>) {
  try {
    localStorage.setItem(ANSWERS, JSON.stringify(answers))
  } catch {
    // Without storage the board just can't remember the answer after a reload.
  }
}

// "just now", "12 min ago", "1 h 5 min ago": how fresh a rider report is matters more than the clock time.
function ago(time: number, now: number) {
  const minutes = Math.max(0, Math.floor((now - time) / 60e3))
  if (minutes < 1) return L('just now', 'μόλις τώρα')
  if (minutes < 60) return L(`${minutes} min ago`, `πριν από ${minutes} λεπ.`)
  const hours = Math.floor(minutes / 60), rest = minutes % 60
  return rest ? L(`${hours} h ${rest} min ago`, `πριν από ${hours} ώρ. ${rest} λεπ.`) : L(`${hours} h ago`, `πριν από ${hours} ώρ.`)
}

// "3 hours", "90 minutes": a report's lifetime from the server's rules.
function lifetime(minutes: number) {
  return minutes % 60 ? count(minutes, 'minute', 'minutes', 'λεπτό', 'λεπτά') : count(minutes / 60, 'hour', 'hours', 'ώρα', 'ώρες')
}

export function RiderReports({ api, station, stationLabel, equipment, onReports }: {
  api: string
  station: string
  stationLabel: string
  equipment: { id: string; label: string; ok: boolean }[]
  /** The station's active reports after each poll, so the board can mark the equipment they are about. */
  onReports?: (reports: RiderReport[]) => void
}) {
  const id = useId()
  const [reports, setReports] = useState<RiderReport[] | null>(null)
  const [cleared, setCleared] = useState<Cleared[]>([])
  const [rules, setRules] = useState<Rules>({ clear_votes: 2, confirmed: 2, ttl_minutes: { equipment: 180, closed: 60 } })
  const [answers, setAnswers] = useState(loadAnswers)
  const [choice, setChoice] = useState('')
  // Kept as a function so the message follows a language switch.
  const [message, setMessage] = useState<(() => string) | null>(null)
  // Clear first, then set: a repeated answer (the same text twice) is still read out by screen readers.
  const sayTimer = useRef<number | undefined>(undefined)
  const say = (text: () => string) => {
    setMessage(null)
    window.clearTimeout(sayTimer.current)
    sayTimer.current = window.setTimeout(() => setMessage(() => text), 100)
  }
  useEffect(() => () => window.clearTimeout(sayTimer.current), [])
  const [busy, setBusy] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const reportsChanged = useRef(onReports)
  reportsChanged.current = onReports

  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    function show(next: RiderReport[] | null) {
      const row = document.activeElement?.closest<HTMLLIElement>('[data-report]')
      if (row && list.current?.contains(row) && !next?.some(report => report.id === row.dataset.report)) {
        heading.current?.focus()
      }
      setReports(next)
      reportsChanged.current?.(next ?? [])
    }
    async function load() {
      try {
        const response = await fetch(`${api}/reports?station=${encodeURIComponent(station)}`, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error(String(response.status))
        const body: { active: RiderReport[]; cleared?: Cleared[]; rules?: Rules } = await response.json()
        if (!controller.signal.aborted) {
          show(body.active)
          setCleared(body.cleared ?? [])
          if (body.rules) setRules(body.rules)
          // Forget answers about reports that are gone from the whole network, not only from this station.
          setAnswers(saved => {
            const kept = Object.fromEntries(Object.entries(saved).filter(([key]) =>
              body.active.some(report => station + ':' + report.id === key) || !key.startsWith(station + ':')))
            if (Object.keys(kept).length !== Object.keys(saved).length) saveAnswers(kept)
            return kept
          })
        }
      } catch {
        if (!controller.signal.aborted) show(null)
      }
      if (!controller.signal.aborted) timer = window.setTimeout(load, 5000)
    }
    void load()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      reportsChanged.current?.([])
    }
  }, [api, station, refresh])

  // Answers are stored as "<station>:<report id>" so each board can prune its own.
  const mine = (report: { id: string }) => answers[station + ':' + report.id]
  function remember(reportId: string, answer: Answer | null) {
    setAnswers(saved => {
      const next = { ...saved }
      if (answer) next[station + ':' + reportId] = answer
      else delete next[station + ':' + reportId]
      saveAnswers(next)
      return next
    })
  }

  const thing = (report: { kind: string; equipment: string | null }) => {
    const item = equipment.find(entry => entry.id === report.equipment)
    return item ? L(item.label, equipmentLabel(item.label)) : L('Equipment', 'Εξοπλισμός')
  }
  const what = (report: { kind: string; equipment: string | null }) => report.kind === 'closed'
    ? L('The station is closed', 'Ο σταθμός είναι κλειστός')
    : L(`${thing(report)} is not working`, `${thing(report)}: δεν λειτουργεί`)
  const fixedText = (entry: Cleared) => entry.kind === 'closed'
    ? L('The station is open again', 'Ο σταθμός άνοιξε ξανά')
    : L(`${thing(entry)} works again`, `${thing(entry)}: λειτουργεί ξανά`)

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
    if (!choice) return say(() => L('Choose what is wrong first.', 'Διάλεξε πρώτα τι δεν πάει καλά.'))
    const body = choice === 'closed' ? { kind: 'closed', station } : { kind: 'equipment', station, equipment: choice }
    const { status, result } = await post('/reports', body)
    if (status === 200) {
      setChoice('')
      if (result.report?.id) remember(result.report.id, result.merged ? (mine(result.report) === 'reported' ? 'reported' : 'yes') : 'reported')
      say(() => result.merged
        ? L('Another rider already reported this, so your report counts as a confirmation. Each device counts once.',
          'Κάποιος άλλος επιβάτης το έχει ήδη αναφέρει, οπότε η αναφορά σου μετράει ως επιβεβαίωση. Κάθε συσκευή μετράει μία φορά.')
        : L(`Thank you. Other riders at this station can see your report now. It shows as confirmed once ${count(rules.confirmed - 1, 'more rider', 'more riders', 'ακόμα επιβάτης', 'ακόμα επιβάτες')} ${rules.confirmed - 1 === 1 ? 'agrees' : 'agree'}.`,
          `Ευχαριστούμε. Οι άλλοι επιβάτες αυτού του σταθμού βλέπουν τώρα την αναφορά σου. Θα φαίνεται επιβεβαιωμένη όταν ${rules.confirmed - 1 === 1 ? 'συμφωνήσει' : 'συμφωνήσουν'} ${count(rules.confirmed - 1, 'more rider', 'more riders', 'ακόμα επιβάτης', 'ακόμα επιβάτες')}.`))
    } else if (status === 429) {
      say(() => L('Please wait a minute before sending another report.', 'Περίμενε ένα λεπτό πριν στείλεις άλλη αναφορά.'))
    } else {
      say(() => L('Doko could not send the report. Try again when you have a connection.',
        'Το Doko δεν μπόρεσε να στείλει την αναφορά. Δοκίμασε ξανά όταν έχεις σύνδεση.'))
    }
  }

  async function vote(report: RiderReport, answer: 'yes' | 'no') {
    if (busy) return
    const withdrawing = answer === 'no' && soleReporter(report)
    const { status, result } = await post('/reports/vote', { id: report.id, vote: answer })
    if (status !== 200) return say(() => L('Doko could not send your answer. Try again.', 'Το Doko δεν μπόρεσε να στείλει την απάντησή σου. Δοκίμασε ξανά.'))
    remember(report.id, result.cleared ? null : mine(report) === 'reported' && answer === 'yes' ? 'reported' : answer)
    const left = rules.clear_votes - (result.report?.fixed_votes ?? 0)
    say(() => answer === 'yes'
      ? L('Thank you: the report stays up for other riders.', 'Ευχαριστούμε: η αναφορά μένει για τους άλλους επιβάτες.')
      : withdrawing && result.cleared
        ? L('Your report has been taken back.', 'Η αναφορά σου αποσύρθηκε.')
        : result.cleared
          ? L('Thank you: riders agree it is fixed, so the report has been removed.', 'Ευχαριστούμε: οι επιβάτες συμφωνούν ότι διορθώθηκε, οπότε η αναφορά αφαιρέθηκε.')
          : L(`Thank you, noted. The report goes away once ${count(left, 'more rider says', 'more riders say', 'ακόμα επιβάτης πει', 'ακόμα επιβάτες πουν')} it is fixed.`,
            `Ευχαριστούμε, καταγράφηκε. Η αναφορά φεύγει όταν ${count(left, 'more rider says', 'more riders say', 'ακόμα επιβάτης πει', 'ακόμα επιβάτες πουν')} ότι διορθώθηκε.`))
  }

  // The reporter alone: "Fixed now" takes the report back instead of waiting for others.
  const soleReporter = (report: RiderReport) => mine(report) === 'reported' && report.riders === 1
  const now = Date.now()
  const reported = new Set(reports?.map(report => report.kind === 'closed' ? 'closed' : report.equipment))
  const recent = cleared.filter(entry => entry.by !== 'reporter').sort((a, b) => b.at - a.at).slice(0, 3)

  return (
    <div className="rider-reports">
      <h3 ref={heading} tabIndex={-1}>{L('Rider reports', 'Αναφορές επιβατών')}</h3>
      <p className="setting-note">{L('Problems other riders noticed. They are not official: check the age and how many riders agree.',
        'Προβλήματα που παρατήρησαν άλλοι επιβάτες. Δεν είναι επίσημα: δες πόσο πρόσφατα είναι και πόσοι επιβάτες συμφωνούν.')}</p>
      {reports === null ? <p>{L('Rider reports are not available right now.', 'Οι αναφορές επιβατών δεν είναι διαθέσιμες αυτή τη στιγμή.')}</p>
        : reports.length ? <ul className="data-list" role="list" ref={list}>{reports.map(report => {
          const answer = mine(report)
          const left = rules.clear_votes - report.fixed_votes
          return (
            <li data-report={report.id} key={report.id}>
              <span className={`status ${report.confirmed ? 'status-warning' : 'status-caution'}`}><b aria-hidden="true">!</b> {report.confirmed
                ? L('Confirmed by riders', 'Επιβεβαιωμένη από επιβάτες') : L('Not confirmed yet', 'Δεν έχει επιβεβαιωθεί ακόμα')}</span>
              <b>{what(report)}</b>
              <span>{L(`Reported ${ago(report.created, now)} · ${report.riders === 1 ? '1 rider says it is true' : `${report.riders} riders say it is true`}`,
                `Αναφέρθηκε ${ago(report.created, now)} · ${report.riders === 1 ? '1 επιβάτης λέει ότι ισχύει' : `${report.riders} επιβάτες λένε ότι ισχύει`}`)}</span>
              {report.last_confirmed > report.created + 60e3 && <span>{L(`Last confirmed ${ago(report.last_confirmed, now)}`, `Τελευταία επιβεβαίωση ${ago(report.last_confirmed, now)}`)}</span>}
              {report.fixed_votes > 0 && <span>{L(`${report.fixed_votes === 1 ? '1 rider says' : `${report.fixed_votes} riders say`} it is fixed. ${count(left, 'more answer clears', 'more answers clear', 'ακόμα απάντηση την αφαιρεί', 'ακόμα απαντήσεις την αφαιρούν')} it.`,
                `${report.fixed_votes === 1 ? '1 επιβάτης λέει' : `${report.fixed_votes} επιβάτες λένε`} ότι διορθώθηκε. ${count(left, 'more answer clears', 'more answers clear', 'ακόμα απάντηση την αφαιρεί', 'ακόμα απαντήσεις την αφαιρούν')}.`)}</span>}
              <span className="setting-note">{L(`Disappears at ${clockTime(report.expires)} unless a rider confirms it again.`,
                `Θα εξαφανιστεί στις ${clockTime(report.expires)}, εκτός αν την επιβεβαιώσει ξανά κάποιος επιβάτης.`)}</span>
              {answer && <span><b>{answer === 'reported' ? L('You reported this.', 'Το ανέφερες εσύ.')
                : answer === 'yes' ? L('You said it is still true.', 'Είπες ότι ισχύει ακόμα.') : L('You said it is fixed.', 'Είπες ότι διορθώθηκε.')}</b></span>}
              <span className="link-row">
                <button aria-disabled={busy} aria-pressed={answer === 'yes' || answer === 'reported'} className="station-link"
                  onClick={() => void vote(report, 'yes')} type="button">
                  {L('Still true', 'Ισχύει ακόμα')}<span className="sr-only">: {what(report)}</span>
                </button>
                <button aria-disabled={busy} aria-pressed={answer === 'no'} className="station-link" onClick={() => void vote(report, 'no')} type="button">
                  {soleReporter(report) ? L('Take back my report', 'Απόσυρε την αναφορά μου') : L('Fixed now', 'Διορθώθηκε')}
                  <span className="sr-only">: {what(report)}</span>
                </button>
              </span>
            </li>
          )
        })}</ul> : <p>{L('No rider reports at this station.', 'Καμία αναφορά επιβατών σε αυτόν τον σταθμό.')}</p>}

      {recent.length > 0 && <>
        <h4>{L('Recently fixed, say riders', 'Διορθώθηκαν πρόσφατα, λένε οι επιβάτες')}</h4>
        <ul className="data-list" role="list">{recent.map(entry => (
          <li key={entry.id}>
            <b>{fixedText(entry)}</b>
            <span>{L(`Cleared ${ago(entry.at, now)}`, `Αφαιρέθηκε ${ago(entry.at, now)}`)}</span>
          </li>
        ))}</ul>
      </>}

      <label htmlFor={id + 'what'}>{L(`Report a problem at ${stationLabel}`, `Ανάφερε πρόβλημα: ${stationLabel}`)}</label>
      <p className="setting-note" id={id + 'how'}>{L(`One tap, no account and no location: Doko sends only the station and what is wrong. A report fades ${lifetime(rules.ttl_minutes.equipment)} after the last confirmation for a lift or escalator, or ${lifetime(rules.ttl_minutes.closed)} for a closure. ${count(rules.clear_votes, 'rider', 'riders', 'επιβάτης', 'επιβάτες')} saying it is fixed remove it.`,
        `Ένα πάτημα, χωρίς λογαριασμό και χωρίς τοποθεσία: το Doko στέλνει μόνο τον σταθμό και το πρόβλημα. Η αναφορά σβήνει ${lifetime(rules.ttl_minutes.equipment)} μετά την τελευταία επιβεβαίωση για ανελκυστήρα ή κυλιόμενη σκάλα, ή ${lifetime(rules.ttl_minutes.closed)} για κλείσιμο. Την αφαιρούν ${count(rules.clear_votes, 'rider', 'riders', 'επιβάτης', 'επιβάτες')} που λένε ότι διορθώθηκε.`)}</p>
      <select aria-describedby={id + 'how'} id={id + 'what'} value={choice} onChange={event => setChoice(event.target.value)}>
        <option value="">{L('What is wrong?', 'Τι δεν πάει καλά;')}</option>
        {equipment.map(item => (
          <option key={item.id} value={item.id}>{L(`${item.label} is not working`, `${equipmentLabel(item.label)}: δεν λειτουργεί`)}{reported.has(item.id)
            ? L(' (already reported: confirms it)', ' (έχει ήδη αναφερθεί: το επιβεβαιώνει)')
            : !item.ok ? L(' (the provider already shows it out of service)', ' (ο φορέας το δείχνει ήδη εκτός λειτουργίας)') : ''}</option>
        ))}
        <option value="closed">{L('The station is closed', 'Ο σταθμός είναι κλειστός')}{reported.has('closed')
          ? L(' (already reported: confirms it)', ' (έχει ήδη αναφερθεί: το επιβεβαιώνει)') : ''}</option>
      </select>
      <button aria-disabled={busy} className="button full" onClick={() => void send()} type="button">{L('Send report', 'Στείλε αναφορά')}</button>
      <p role="status" className={message ? 'setting-note' : 'sr-only'}>{message?.()}</p>
    </div>
  )
}
