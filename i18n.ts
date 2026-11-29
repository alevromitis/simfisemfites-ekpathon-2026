// The interface language. Every text the rider reads is written next to its Greek version, `L('…', '…')`, so a
// translation can't go missing or drift from its English. The language is set once per render by App, before any
// component reads it. Server texts (station names, lines, equipment, alerts) are translated here too.
export type Language = 'en' | 'el'

let current: Language = 'en'

export function setLanguage(language: Language) {
  current = language
  if (typeof document !== 'undefined') document.documentElement.lang = language
}

export const language = () => current

// For dates and times: Greek format in Greek, the browser's own format otherwise.
export const locale = () => current === 'el' ? 'el-GR' : undefined


export function L(en: string, el: string) {
  return current === 'el' ? el : en
}

// A wait or walk as minutes and seconds ("5 min 13 s"), which is easier to take in than "313 s".
export function duration(total: number) {
  const seconds = Math.max(0, Math.ceil(total))
  const minutes = Math.floor(seconds / 60), rest = seconds % 60
  if (!minutes) return L(`${rest} s`, `${rest} δευτ.`)
  return rest ? L(`${minutes} min ${rest} s`, `${minutes} λεπ. ${rest} δευτ.`) : L(`${minutes} min`, `${minutes} λεπ.`)
}

// Greek plural: `count(3, 'route', 'routes', 'διαδρομή', 'διαδρομές')`.
export function count(n: number, enOne: string, enMany: string, elOne: string, elMany: string) {
  return `${n} ${n === 1 ? L(enOne, elOne) : L(enMany, elMany)}`
}

export function stationName(station: { name: string; name_el?: string } | undefined, fallback = '') {
  if (!station) return fallback
  return current === 'el' && station.name_el ? station.name_el : station.name
}

const modes: Record<string, string> = { metro: 'Μετρό', tram: 'Τραμ', suburban: 'Προαστιακός', bus: 'Λεωφορείο' }

export function lineName(line: { id: string; mode?: string; name: string; name_el?: string } | undefined, fallback = '') {
  if (!line) return fallback
  if (current === 'el' && line.name_el) return line.name_el
  return current === 'el' && line.mode && modes[line.mode] ? `${modes[line.mode]} ${line.id}` : line.name
}

// Equipment labels come from the provider in English, as "<kind>, <from> to <to>" (doko-sim/sensors.json).
const equipmentWords: Record<string, string> = {
  Elevator: 'Ανελκυστήρας', Escalator: 'Κυλιόμενη σκάλα', 'Platform lift': 'Ανυψωτική πλατφόρμα',
  street: 'δρόμος', platform: 'αποβάθρα', platforms: 'αποβάθρες', hall: 'αίθουσα',
}

export function equipmentLabel(label: string) {
  if (current !== 'el') return label
  const match = /^([^,]+), (.+) to (.+)$/.exec(label)
  if (!match) return equipmentWords[label] ?? label
  const [, kind, from, to] = match
  const word = (text: string) => equipmentWords[text] ?? equipmentWords[text.toLowerCase()] ?? text
  return `${word(kind)}, ${word(from)} – ${word(to)}`
}

// Reasons the simulator gives for closures and breakdowns (doko-sim/sim.js), in the Greek of its own message
// vocabulary (doko-sim/sensors.json, reasons_el). Unknown reasons stay as they are.
const reasons: Record<string, string> = {
  'power failure': 'διακοπή ρεύματος', flooding: 'πλημμύρα', 'security incident': 'περιστατικό ασφαλείας',
  'signal failure': 'βλάβη στη σηματοδότηση', 'engine fault': 'βλάβη κινητήρα', 'brake fault': 'βλάβη στα φρένα',
  'power loss': 'διακοπή ρεύματος', manual: 'χειροκίνητη διακοπή', unspecified: 'άγνωστη αιτία', demo: 'επίδειξη',
}

export function reasonText(reason: string | null | undefined) {
  if (!reason) return ''
  return current === 'el' ? reasons[reason.toLowerCase()] ?? reason : reason
}

// The server writes alert texts in English (doko-sim/sensors.json, event_types). In Greek, Doko rebuilds them
// from the event's own fields, with the same facts. Anything it can't rebuild keeps the server's text.
export type AlertFacts = {
  type: string; msg: string; vehicle?: string; station?: string; equipment?: string; door?: number
  reason?: string | null; eta_s?: number
}
export type Names = {
  station: (id: string) => string
  equipment: (id: string) => string | undefined
}

export function alertText(event: AlertFacts, names: Names) {
  if (current !== 'el') return event.msg
  const station = event.station ? names.station(event.station) : ''
  const label = event.equipment ? names.equipment(event.equipment) : undefined
  const why = event.reason ? `: ${reasonText(event.reason)}` : ''
  // "Station: what happened" avoids Greek articles, which differ by station (στην Ομόνοια, στο Σύνταγμα).
  switch (event.type) {
    case 'vehicle.approaching':
      return event.vehicle && station && event.eta_s !== undefined
        ? `${station}: το ${event.vehicle} φτάνει σε ${event.eta_s} δευτ.` : event.msg
    case 'vehicle.arrived': return event.vehicle && station ? `${station}: το ${event.vehicle} έφτασε` : event.msg
    case 'vehicle.departed': return event.vehicle && station ? `${station}: το ${event.vehicle} έφυγε` : event.msg
    case 'vehicle.door_fault': return event.vehicle ? `${event.vehicle}: η πόρτα ${event.door} έχει κολλήσει` : event.msg
    case 'vehicle.door_restored': return event.vehicle ? `${event.vehicle}: η πόρτα ${event.door} λειτουργεί ξανά` : event.msg
    case 'station.equipment_fault':
      return label && station ? `${station}: ${equipmentLabel(label)} εκτός λειτουργίας` : event.msg
    case 'station.equipment_restored':
      return label && station ? `${station}: ${equipmentLabel(label)} λειτουργεί ξανά` : event.msg
    case 'station.closed': return station ? `${station}: ο σταθμός έκλεισε${why}` : event.msg
    case 'station.reopened': return station ? `${station}: ο σταθμός άνοιξε ξανά` : event.msg
    case 'vehicle.breakdown': return !event.vehicle ? event.msg : event.reason
      ? `${event.vehicle}: ακινητοποιήθηκε (${reasonText(event.reason)})` : `${event.vehicle}: ακινητοποιήθηκε λόγω βλάβης`
    case 'vehicle.recovered': return event.vehicle ? `${event.vehicle}: κινείται ξανά` : event.msg
    default: return event.msg
  }
}
