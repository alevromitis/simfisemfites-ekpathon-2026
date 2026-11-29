import './doko-sim/sim.js'
import network from './doko-sim/network.json'
import sensors from './doko-sim/sensors.json'
import { Planner, type LiveState, type Route } from './planner'
import type { AlertFacts } from './i18n'

type SimNetwork = typeof network
type Vehicle = { id: string; line: SimNetwork['lines'][number]; broken: boolean; doorFault: Set<number> }
type Position = ({ state: 'dwell'; at: string } | { state: 'move'; from: string; to: string }) & { destination: string }
type Arrival = { vehicle: string; line: string; dest: string; eta: number; here: boolean }
type SimEvent = AlertFacts & { t: number; line?: string; topic?: string; text?: string; text_el?: string; ttl_s?: number }
interface Simulation {
  t: number
  veh: Vehicle[]
  eq: Record<string, { ok: boolean }>
  closed: Record<string, string>
  on: (listener: (event: SimEvent) => void) => void
  step: (seconds: number) => void
  setEquip: (id: string, ok: boolean) => void
  setDoor: (vehicle: string, door: number, ok: boolean) => void
  setVehicle: (vehicle: string, ok: boolean, reason: string) => void
  setStation: (station: string, open: boolean, reason: string) => void
  where: (vehicle: Vehicle) => Position
  xy: (vehicle: Vehicle, position: Position) => [number, number]
  eta: (station: string) => Arrival[]
}

const { DokoSim } = globalThis as typeof globalThis & {
  DokoSim: new (network: SimNetwork, sensors: typeof import('./doko-sim/sensors.json')) => Simulation
}

export const demoNetwork = network
export const demoEquipment = sensors.equipment_sensors
export function demoLineStroke(mode: string) {
  return mode === 'bus' ? '3 10' : mode === 'tram' ? '13 6' : undefined
}
export const demoPlanner = new Planner({
  ...network,
  stations: network.stations.map(station => ({ ...station, live: true })),
  equipment: demoEquipment,
})
export const demoNeeds = { stepFree: true }

export type Scenario = 'lift' | 'escalator' | 'door' | 'closure' | 'breakdown' | 'feed'
export type Phase = 'baseline' | 'fault' | 'repaired' | 'interrupted' | 'hiddenFault' | 'stale' | 'reconnected'
type Bilingual = [english: string, greek: string]

export const scenarios: Record<Scenario, Bilingual> = {
  lift: ['Syntagma lift failure', 'Βλάβη ανελκυστήρα στο Σύνταγμα'],
  escalator: ['Syntagma escalator failure', 'Βλάβη κυλιόμενης σκάλας στο Σύνταγμα'],
  door: ['Jammed door on M2-01', 'Κολλημένη πόρτα στον συρμό M2-01'],
  closure: ['Syntagma station closure', 'Κλείσιμο σταθμού Συντάγματος'],
  breakdown: ['M2-01 train breakdown', 'Βλάβη συρμού M2-01'],
  feed: ['Provider outage and reconnect', 'Διακοπή και επανασύνδεση πηγής δεδομένων'],
}

export const phases: Record<Phase, Bilingual> = {
  baseline: ['Normal service', 'Κανονική λειτουργία'],
  fault: ['Disruption reported', 'Καταγράφηκε διαταραχή'],
  repaired: ['Service restored', 'Αποκατάσταση λειτουργίας'],
  interrupted: ['Feed interrupted', 'Διακοπή ροής δεδομένων'],
  hiddenFault: ['A lift fails during the outage', 'Βλάβη ανελκυστήρα κατά τη διακοπή'],
  stale: ['Saved data is stale', 'Τα αποθηκευμένα δεδομένα έχουν παλιώσει'],
  reconnected: ['Reconnected and resynced', 'Επανασύνδεση και συγχρονισμός'],
}

const start = 120
const standardTimeline = [
  { phase: 'baseline', at: start }, { phase: 'fault', at: 140 }, { phase: 'repaired', at: 180 },
] as const
const feedTimeline = [
  { phase: 'baseline', at: start }, { phase: 'interrupted', at: 140 },
  { phase: 'hiddenFault', at: 152 }, { phase: 'stale', at: 166 },
  { phase: 'reconnected', at: 182 }, { phase: 'repaired', at: 202 },
] as const

export function timelineFor(scenario: Scenario): readonly { phase: Phase; at: number }[] {
  return scenario === 'feed' ? feedTimeline : standardTimeline
}

const reason = 'signal failure'
type SetFault = (sim: Simulation, working: boolean) => void
const faults: Record<Scenario, SetFault> = {
  lift: (sim, working) => sim.setEquip('EQ_SYN_ELV', working),
  escalator: (sim, working) => sim.setEquip('EQ_SYN_ESC', working),
  door: (sim, working) => sim.setDoor('M2-01', 2, working),
  closure: (sim, working) => sim.setStation('SYN', working, reason),
  breakdown: (sim, working) => sim.setVehicle('M2-01', working, reason),
  feed: (sim, working) => sim.setEquip('EQ_SYN_ELV', working),
}

// Run a fresh simulator for each sample. `reached` holds the simulator time at which each step so far was entered,
// so the clock can keep running while a later step's fault waits for the presenter.
// The engine annotates its input lines, so every instance gets its own network copy.
export function demoFrame(scenario: Scenario, at: number, reached: readonly number[]) {
  const sim = new DokoSim(structuredClone(network), sensors)
  const timeOf = (phase: Phase) => reached[timelineFor(scenario).findIndex(item => item.phase === phase)] ?? Infinity
  const faultAt = timeOf(scenario === 'feed' ? 'hiddenFault' : 'fault')
  const repairAt = timeOf('repaired')
  const disconnect = timeOf('interrupted')
  const reconnect = timeOf('reconnected')
  const messages = new Map<string, SimEvent>()
  const incidents: SimEvent[] = []
  sim.on(event => {
    const key = [event.station, event.vehicle, event.topic, event.door].join('/')
    if (event.type === 'station.message') messages.set(key, event)
    else if (event.type === 'station.message_cleared') messages.delete(key)
    else if (!['vehicle.arrived', 'vehicle.departed', 'vehicle.approaching'].includes(event.type)) incidents.push(event)
  })

  for (const time of [faultAt, repairAt]) {
    if (time > at) break
    while (sim.t < time) sim.step(Math.min(1, time - sim.t))
    faults[scenario](sim, time === repairAt)
  }
  while (sim.t < at) sim.step(Math.min(1, at - sim.t))

  const live: LiveState = {
    closed: sim.closed,
    equipmentOut: demoEquipment.filter(item => !sim.eq[item.id].ok).map(item => item.id),
    brokenVehicles: sim.veh.filter(vehicle => vehicle.broken).map(vehicle => ({
      vehicle: vehicle.id, line: vehicle.line.id, reason,
    })),
    doorsJammed: sim.veh.flatMap(vehicle => Array.from(vehicle.doorFault, door => ({ vehicle: vehicle.id, door }))),
  }
  const feedPaused = at >= disconnect && at < reconnect
  const incidentsAtRider = feedPaused ? incidents.filter(event => event.t < disconnect) : incidents

  return {
    live, incidents, incidentsAtRider, feedPaused,
    lastSnapshotAt: feedPaused ? disconnect : at,
    outageSeconds: Math.max(0, Math.min(at, reconnect) - disconnect),
    firstAlertDelay: incidentsAtRider.length === 0 ? null : scenario === 'feed' ? reconnect - faultAt : 0,
    vehicles: sim.veh.map(vehicle => {
      const position = sim.where(vehicle)
      const [x, y] = sim.xy(vehicle, position)
      return { id: vehicle.id, line: vehicle.line.id, position, x, y, stopped: vehicle.broken, doors: [...vehicle.doorFault] }
    }),
    arrivals: Object.fromEntries(network.stations.map(station => [station.id, sim.eta(station.id)])),
    messages: [...messages.values()].filter(event => event.t + (event.ttl_s ?? 0) > at && (!event.station || !live.closed[event.station])),
    incidentSeconds: at < faultAt ? 0 : Math.min(at, repairAt) - faultAt,
  }
}

const metro: Route['legs'][number] = { kind: 'ride', line: 'M2', from: 'OMO', to: 'SYN', seconds: 180, wait: 0 }
const tram: Route['legs'][number] = { kind: 'ride', line: 'T6', from: 'SYN', to: 'fix', seconds: 385, wait: 0 }

function streetAccess(id: string): Route['legs'][number] {
  const station = network.stations.find(station => station.id === id)!
  const place = { ...station, station: id }
  return { kind: 'walk', from: place, to: place, seconds: 0, meters: 0 }
}

export function exampleJourney(scenario: Scenario): Route {
  return scenario === 'lift' || scenario === 'feed'
    ? { signature: 'demo-metro-tram', seconds: metro.seconds + tram.seconds, legs: [streetAccess('OMO'), metro, tram, streetAccess('fix')] }
    : { signature: 'demo-metro', seconds: metro.seconds, legs: [streetAccess('OMO'), metro, streetAccess('SYN')] }
}
