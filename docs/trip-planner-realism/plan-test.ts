import { athensTopology, routeFare, euro, hoursText, isAthensLine } from './athens-network'
import { Planner, planTrip, normalDay, type Route, type LiveState } from './planner'
import { readFileSync } from 'node:fs'
const net = JSON.parse(readFileSync('doko-sim/network.json', 'utf8'))
const sensors = JSON.parse(readFileSync('doko-sim/sensors.json', 'utf8'))
const equipment = (sensors.equipment ?? sensors.equipment_sensors ?? []).map((e: any) => ({ id: e.id, station: e.station, type: e.type, label: e.label }))
const p = new Planner(athensTopology({ ...net, equipment }))
const at = (s: string) => { const x = p.station(s)!; return { lat: x.lat, lon: x.lon, name: x.name, station: x.id } }
const monday1pm = new Date('2026-11-30T13:00:00').getTime()
function show(title: string, from: any, to: any, live: LiveState = { ...normalDay, at: monday1pm }, stepFree = false) {
  const plan = planTrip(p, from, to, live, { stepFree })
  console.log('\n##', title)
  for (const { route, issues } of plan.options) {
    const f = routeFare(route, id => p.line(id))
    console.log(` ${Math.round(route.seconds / 60)} min, ${f ? euro(f.full) + ' (' + f.parts.map(x => x.en).join(' + ') + ')' + (f.note ? ' NOTE' : '') : 'free'}`)
    for (const l of route.legs) console.log('   ', l.kind === 'ride' ? `${l.line} ${p.name(l.from)} -> ${p.name(l.to)} access ${l.access ?? 0}s wait ${Math.round(l.wait / 60)}m ride ${Math.round(l.seconds / 60)}m`
      : l.kind === 'walk' ? `walk ${l.from.name} -> ${l.to.name} ${Math.round(l.seconds / 60)}m` : `transfer ${p.name(l.from)} -> ${p.name(l.to)} ${Math.round(l.seconds / 60)}m`)
    for (const i of issues) console.log('    !', i.severity, i.text)
  }
  if (!plan.options.length) console.log('  no route; not running:', p.notRunning(live).map(l => l.id).join(','))
}
console.log('equipment', equipment.length, equipment.slice(0, 3))
show('Syntagma -> Airport', at('SYN'), at('airport'))
show('Piraeus -> Kifissia', at('piraeus'), at('kifissia'))
show('Omonia -> Elliniko', at('OMO'), at('elliniko'))
show('Monastiraki -> Glyfada beach', at('monastiraki'), at('paralia-glyfadas'))
show('Pallini -> Airport', at('pallini'), at('airport'))
show('Larissa -> Airport', at('LAR'), at('airport'))
show('Kifissia -> Elliniko tram stop', at('kifissia'), at('asklipiio-voulas'))
const syn = equipment.filter((e: any) => e.station === 'SYN').map((e: any) => e.id)
show('Omonia -> Evangelismos, step-free, Syntagma lifts out ' + syn, at('OMO'), at('evangelismos'), { ...normalDay, at: monday1pm, equipmentOut: syn }, true)
show('Omonia -> Syntagma, sim M1 train broken', at('OMO'), at('SYN'), { ...normalDay, at: monday1pm, brokenVehicles: [{ vehicle: 'M1-01', line: 'M1', reason: 'brake fault' }] })
show('Piraeus -> Kifissia, Tuesday 02:00', at('piraeus'), at('kifissia'), { ...normalDay, at: new Date('2026-12-01T02:00:00').getTime() })
show('Syntagma -> Airport, Sunday 01:30 (after Saturday all night)', at('SYN'), at('airport'), { ...normalDay, at: new Date('2026-11-29T01:30:00').getTime() })
for (const l of p.topology.lines) if (isAthensLine(l)) console.log(l.id, hoursText(l))
