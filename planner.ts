// Trip planning on the network the Doko server publishes (GET /api/v1/network), checked against its live status
// (GET /api/v1/status). Outside route planners such as Google Maps cannot know that a lift went out a minute ago
// or that a station closed with only a spoken announcement, so Doko plans on its own small network graph:
// a shortest-path search where closed stations, stopped lines and, for riders who need step-free access,
// broken lifts remove the parts of the network they affect.
import { distance, walkSeconds, type Place } from './geo'
import { equipmentLabel, L, lineName, reasonText, stationName } from './i18n'

export type NetStation = { id: string; name: string; name_el?: string; mode: string; lat: number; lon: number; lines: string[] }
export type NetLine = {
  id: string; mode: string; name: string; color: string; stations: string[]; travel_s: number; dwell_s: number
  vehicles: { id: string }[]
}
export type NetTransfer = { from: string; to: string; walk_s: number; step_free: boolean; requires_equipment?: string[] }
export type NetEquipment = { id: string; station: string; type: string; label: string }
export type Topology = { stations: NetStation[]; lines: NetLine[]; transfers: NetTransfer[]; equipment: NetEquipment[] }

// What is wrong on the network right now, from GET /api/v1/status.
export type LiveState = {
  closed: Record<string, string | null>
  equipmentOut: string[]
  brokenVehicles: { vehicle: string; line: string; reason: string | null }[]
  doorsJammed: { vehicle: string; door: number }[]
}
export const normalDay: LiveState = { closed: {}, equipmentOut: [], brokenVehicles: [], doorsJammed: [] }

export type Needs = { stepFree: boolean }

export type Leg =
  | { kind: 'walk'; from: Place; to: Place; seconds: number; meters: number }
  | { kind: 'ride'; line: string; from: string; to: string; wait: number; seconds: number }
  | { kind: 'transfer'; from: string; to: string; seconds: number }

export type Route = { legs: Leg[]; seconds: number; signature: string }

// `blocks`: this rider cannot make the trip this way now. `warn`: possible, but slower or harder.
export type Issue = { key: string; severity: 'blocks' | 'warn'; text: string; station?: string }

// Lifts and ramp lifts give step-free access between street and platform. A stop without any (a bus stop) is at
// street level.
const stepFreeTypes = new Set(['elevator', 'ramp_lift'])
// Walks longer than this are left out, except to reach the nearest stations.
const maxWalk = 3000

type Edge = { id: string; to: string; seconds: number; leg: Leg }

function stationPlace(station: NetStation): Place {
  return { lat: station.lat, lon: station.lon, name: stationName(station), station: station.id }
}

export class Planner {
  private stations = new Map<string, NetStation>()
  constructor(readonly topology: Topology) {
    topology.stations.forEach(station => this.stations.set(station.id, station))
  }

  station(id: string) {
    return this.stations.get(id)
  }

  name(id: string) {
    return stationName(this.stations.get(id), id)
  }

  lineName(id: string) {
    return lineName(this.line(id), id)
  }

  line(id: string) {
    return this.topology.lines.find(line => line.id === id)
  }

  lifts(station: string) {
    return this.topology.equipment.filter(item => item.station === station && stepFreeTypes.has(item.type))
  }

  // Step-free between street and platform right now.
  stepFreeAt(station: string, live: LiveState) {
    return this.lifts(station).every(item => !live.equipmentOut.includes(item.id))
  }

  nearest(place: { lat: number; lon: number }, count = 4) {
    return this.topology.stations
      .map(station => ({ station, meters: distance(place, station) }))
      .sort((a, b) => a.meters - b.meters)
      .slice(0, count)
  }

  private working(line: NetLine, live: LiveState) {
    return line.vehicles.filter(vehicle => !live.brokenVehicles.some(item => item.vehicle === vehicle.id)).length
  }

  // A station the rider passes through between street and platform: open and, if needed, step-free.
  private canUse(station: string, live: LiveState, needs: Needs) {
    return !(station in live.closed) && (!needs.stepFree || this.stepFreeAt(station, live))
  }

  private edges(node: string, from: Place, to: Place, live: LiveState, needs: Needs): Edge[] {
    const edges: Edge[] = []
    const walkTo = (start: Place, end: Place, id: string, target: string) => {
      const meters = start.station && start.station === end.station ? 0 : distance(start, end)
      const seconds = walkSeconds(meters)
      edges.push({ id, to: target, seconds, leg: { kind: 'walk', from: start, to: end, seconds, meters } })
    }
    if (node === 'origin') {
      const near = new Set(this.nearest(from, 2).map(item => item.station.id))
      for (const station of this.topology.stations) {
        if (from.station !== station.id && !near.has(station.id) && distance(from, station) > maxWalk) continue
        if (!this.canUse(station.id, live, needs)) continue
        walkTo(from, stationPlace(station), 'enter:' + station.id, station.id)
      }
      if (distance(from, to) <= maxWalk && !(from.station && from.station === to.station)) walkTo(from, to, 'walk', 'destination')
      return edges
    }
    const station = this.stations.get(node)
    if (!station || node in live.closed) return edges
    // Leave the network here and walk to the destination.
    const nearDestination = this.nearest(to, 2).some(item => item.station.id === node)
    if ((to.station === node || nearDestination || distance(station, to) <= maxWalk) && this.canUse(node, live, needs)) {
      walkTo(stationPlace(station), to, 'exit:' + node, 'destination')
    }
    for (const line of this.topology.lines) {
      const index = line.stations.indexOf(node)
      if (index < 0) continue
      const working = this.working(line, live)
      if (!working) continue
      // Vehicles shuttle between the two terminals: on average the rider waits half the time between them.
      const headway = 2 * (line.travel_s + line.dwell_s) / working
      for (const next of line.stations) {
        if (next === node || next in live.closed) continue
        const wait = headway / 2
        const ride = line.travel_s * Math.abs(line.stations.indexOf(next) - index)
        edges.push({
          id: `ride:${line.id}:${node}>${next}`, to: next, seconds: wait + ride,
          leg: { kind: 'ride', line: line.id, from: node, to: next, wait, seconds: ride },
        })
      }
    }
    for (const transfer of this.topology.transfers) {
      const other = transfer.from === node ? transfer.to : transfer.to === node ? transfer.from : null
      if (!other || other in live.closed) continue
      if (needs.stepFree && (!transfer.step_free
        || (transfer.requires_equipment ?? []).some(id => live.equipmentOut.includes(id)))) continue
      edges.push({
        id: `transfer:${node}>${other}`, to: other, seconds: transfer.walk_s,
        leg: { kind: 'transfer', from: node, to: other, seconds: transfer.walk_s },
      })
    }
    return edges
  }

  // Dijkstra over origin, stations and destination. `banned` edges are left out, to find other options.
  route(from: Place, to: Place, live: LiveState, needs: Needs, banned = new Set<string>()): Route | null {
    const best = new Map<string, number>([['origin', 0]])
    const previous = new Map<string, { node: string; edge: Edge }>()
    const done = new Set<string>()
    while (true) {
      let node: string | null = null
      for (const [candidate, seconds] of best) {
        if (!done.has(candidate) && (node === null || seconds < best.get(node)!)) node = candidate
      }
      if (node === null) return null
      if (node === 'destination') break
      done.add(node)
      for (const edge of this.edges(node, from, to, live, needs)) {
        if (banned.has(edge.id)) continue
        const seconds = best.get(node)! + edge.seconds
        if (seconds < (best.get(edge.to) ?? Infinity)) {
          best.set(edge.to, seconds)
          previous.set(edge.to, { node, edge })
        }
      }
    }
    const edges: Edge[] = []
    for (let node = 'destination'; node !== 'origin';) {
      const step = previous.get(node)!
      edges.unshift(step.edge)
      node = step.node
    }
    const legs = edges.map(edge => edge.leg)
    return { legs, seconds: best.get('destination')!, signature: edges.map(edge => edge.id).join(' ') }
  }

  // Up to `count` different routes, fastest first: the best route, then the best route without each of its parts.
  options(from: Place, to: Place, live: LiveState, needs: Needs, count = 3): Route[] {
    const first = this.route(from, to, live, needs)
    if (!first) return []
    const found = new Map([[first.signature, first]])
    for (const id of first.signature.split(' ')) {
      const other = this.route(from, to, live, needs, new Set([id]))
      if (other && !found.has(other.signature)) found.set(other.signature, other)
    }
    // Leave out detours that take far longer than the best route: they are not real choices.
    const limit = Math.max(first.seconds * 2, first.seconds + 20 * 60)
    return [...found.values()].filter(route => route.seconds <= limit).sort((a, b) => a.seconds - b.seconds).slice(0, count)
  }

  // Stations where the rider goes between street and platform, and transfers they walk.
  private touches(route: Route) {
    const entries: string[] = []
    const stops: string[] = []
    route.legs.forEach((leg, index) => {
      if (leg.kind === 'walk') {
        // A walk into the network ends on a platform, and one out of it starts on one. A walk from start to
        // finish never goes down to a platform.
        if (leg.to.station && index < route.legs.length - 1) entries.push(leg.to.station)
        if (leg.from.station && index > 0) entries.push(leg.from.station)
      } else {
        stops.push(leg.from, leg.to)
      }
    })
    return { entries: [...new Set(entries)], stops: [...new Set([...entries, ...stops])] }
  }

  // What on this route is affected now, worded for a rider who will not hear the station's announcements.
  issues(route: Route, live: LiveState, needs: Needs): Issue[] {
    const issues: Issue[] = []
    const { entries, stops } = this.touches(route)
    for (const station of stops) {
      if (station in live.closed) {
        const reason = reasonText(live.closed[station])
        issues.push({
          key: 'closed:' + station, severity: 'blocks', station,
          text: L(`${this.name(station)} is closed${reason ? ` (${reason})` : ''}. Trains and buses do not stop there.`,
            `${this.name(station)}: ο σταθμός είναι κλειστός${reason ? ` (${reason})` : ''}. Τα τρένα και τα λεωφορεία δεν σταματούν εκεί.`),
        })
      }
    }
    for (const station of entries) {
      if (station in live.closed) continue
      for (const item of this.topology.equipment.filter(item => item.station === station && live.equipmentOut.includes(item.id))) {
        const lift = stepFreeTypes.has(item.type)
        issues.push({
          key: 'equipment:' + item.id, severity: lift && needs.stepFree ? 'blocks' : 'warn', station,
          text: L(`${item.label} at ${this.name(station)} is out of service.${lift
            ? needs.stepFree ? ' There is no step-free way between street and platform.' : ' Stairs or escalator only.'
            : ' Use the stairs or the lift.'}`,
          `${this.name(station)}: ${equipmentLabel(item.label)} εκτός λειτουργίας.${lift
            ? needs.stepFree ? ' Δεν υπάρχει πρόσβαση χωρίς σκαλιά από τον δρόμο στην αποβάθρα.' : ' Μόνο σκάλες ή κυλιόμενη σκάλα.'
            : ' Χρησιμοποίησε τις σκάλες ή τον ανελκυστήρα.'}`),
        })
      }
    }
    for (const leg of route.legs) {
      if (leg.kind === 'transfer') {
        const transfer = this.topology.transfers.find(item =>
          (item.from === leg.from && item.to === leg.to) || (item.from === leg.to && item.to === leg.from))
        const out = (transfer?.requires_equipment ?? []).filter(id => live.equipmentOut.includes(id))
          .map(id => this.topology.equipment.find(item => item.id === id))
          .filter(item => item && !entries.includes(item.station))
        for (const item of out) {
          if (!item) continue
          issues.push({
            key: 'equipment:' + item.id, severity: needs.stepFree ? 'blocks' : 'warn', station: item.station,
            text: L(`${item.label} at ${this.name(item.station)} is out of service, so the walk from ${this.name(leg.from)} to ${
              this.name(leg.to)} is not step-free.`,
            `${this.name(item.station)}: ${equipmentLabel(item.label)} εκτός λειτουργίας, οπότε η μετεπιβίβαση ${
              this.name(leg.from)} → ${this.name(leg.to)} δεν είναι χωρίς σκαλιά.`),
          })
        }
      }
      if (leg.kind === 'ride') {
        const line = this.line(leg.line)
        if (!line) continue
        const broken = live.brokenVehicles.filter(item => item.line === line.id)
        if (broken.length && broken.length >= line.vehicles.length) {
          issues.push({
            key: 'line:' + line.id, severity: 'blocks',
            text: L(`${line.name} is not running: every vehicle has stopped.`,
              `${lineName(line)}: δεν λειτουργεί, όλα τα οχήματα έχουν σταματήσει.`),
          })
        } else if (broken.length) {
          issues.push({
            key: 'line:' + line.id, severity: 'warn',
            text: L(`${line.name} is delayed: ${broken.map(item => `${item.vehicle} has stopped${item.reason ? ` (${item.reason})` : ''}`).join(', ')}.`,
              `${lineName(line)}: καθυστερήσεις, ${broken.map(item => `το ${item.vehicle} έχει σταματήσει${item.reason
                ? ` (${reasonText(item.reason)})` : ''}`).join(', ')}.`),
          })
        }
        const doors = live.doorsJammed.filter(item => line.vehicles.some(vehicle => vehicle.id === item.vehicle))
        if (doors.length) {
          issues.push({
            key: 'doors:' + line.id, severity: 'warn',
            text: L(`On ${line.name}: ${doors.map(item => `door ${item.door} of ${item.vehicle}`).join(', ')} ${doors.length > 1 ? 'are' : 'is'} jammed. Use another door.`,
              `${lineName(line)}: ${doors.length > 1 ? 'έχουν κολλήσει οι πόρτες' : 'έχει κολλήσει η πόρτα'} ${doors.map(item =>
                `${item.door} του ${item.vehicle}`).join(', ')}. Χρησιμοποίησε άλλη πόρτα.`),

          })
        }
      }
    }
    return [...new Map(issues.map(issue => [issue.key, issue])).values()]
  }
}

export type TripPlan = {
  from: Place
  to: Place
  needs: Needs
  options: { route: Route; issues: Issue[] }[]
  // The route on a normal day, and what stops or slows it now. Empty when nothing on it is affected.
  usual: Route | null
  usualIssues: Issue[]
}

export function planTrip(planner: Planner, from: Place, to: Place, live: LiveState, needs: Needs): TripPlan {
  const usual = planner.route(from, to, normalDay, needs)
  const options = planner.options(from, to, live, needs).map(route => ({ route, issues: planner.issues(route, live, needs) }))
  return { from, to, needs, options, usual, usualIssues: usual ? planner.issues(usual, live, needs) : [] }
}

// Combine the server's status with faults a presenter adds for a demonstration.
export function withDemoFaults(live: LiveState, demo: { equipment: string[]; closed: string[] }): LiveState {
  return {
    ...live,
    closed: { ...Object.fromEntries(demo.closed.map(id => [id, 'demo'])), ...live.closed },
    equipmentOut: [...new Set([...live.equipmentOut, ...demo.equipment])],
  }
}
