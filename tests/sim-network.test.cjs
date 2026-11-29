const assert = require('node:assert/strict');
const test = require('node:test');
const Sim = require('../doko-sim/sim.js');
const network = require('../doko-sim/network.json');
const sensors = require('../doko-sim/sensors.json');

test('downtown routes form the metro triangle with surface transfers and ordered stop points', () => {
  const stations = new Map(network.stations.map(station => [station.id, station]));
  const equipment = new Map(sensors.equipment_sensors.map(item => [item.id, item]));
  assert.deepEqual(stations.get('OMO').lines, ['M1', 'M2']);
  assert.deepEqual(stations.get('monastiraki').lines, ['M1', 'M3']);
  assert.deepEqual(stations.get('SYN').lines, ['M2', 'M3', 'T6']);
  assert(stations.get('PAN').lines.includes('M2'));
  for (const line of network.lines) {
    assert.equal(line.travel_between_s.length, line.stations.length - 1);
    let previous = -1;
    for (const id of line.stations) {
      const station = stations.get(id);
      const index = line.shape.findIndex(([x, y]) => x === station.x && y === station.y);
      assert(index > previous, id);
      assert(station.lines.includes(line.id));
      previous = index;
    }
  }
  for (const { from, to, requires_equipment } of network.transfers) {
    assert(stations.has(from) && stations.has(to));
    for (const id of requires_equipment) assert([from, to].includes(equipment.get(id)?.station));
  }
});

test('multi-stop trains announce intermediate stops in both directions and continue after a closure', () => {
  const sim = new Sim(structuredClone(network), sensors);
  const train = sim.veh.find(vehicle => vehicle.id === 'M2-01');
  const events = [];
  sim.on(event => {
    if (event.vehicle === train.id) events.push(event);
  });
  const to = seconds => {
    while (sim.t < seconds) {
      sim.step(1);
      assert(sim.xy(train, sim.where(train)).every(Number.isFinite));
    }
  };
  const waitAt = station => sim.eta(station).find(arrival => arrival.vehicle === train.id);
  to(95);
  assert.equal(waitAt('PAN').eta, 7);
  assert.equal(waitAt('PAN').dest, 'Syngrou-Fix');
  assert(events.some(event => event.type === 'vehicle.approaching' && event.station === 'PAN' && event.destination === 'syngrou-fix'));
  to(102);
  assert.equal(sim.where(train).at, 'PAN');
  assert.equal(sim.doors(train, 1), 'open');
  sim.setStation('SYN', false, 'manual');
  to(205);
  assert.deepEqual(sim.eta('SYN'), []);
  assert.equal(sim.doors(train, 1), 'closed');
  assert(!events.some(event => event.station === 'SYN' && ['vehicle.arrived', 'vehicle.approaching'].includes(event.type)));
  to(325);
  assert.equal(sim.where(train).at, 'akropoli');
  sim.setStation('SYN', true);
  to(626);
  assert.equal(waitAt('SYN').dest, 'Omonia');
  assert(events.some(event => event.type === 'vehicle.approaching' && event.station === 'SYN' && event.destination === 'OMO'));
  const position = sim.xy(train, sim.where(train));
  sim.setVehicle(train.id, false, 'manual');
  to(636);
  assert.deepEqual(sim.xy(train, sim.where(train)), position);
  assert.equal(waitAt('SYN'), undefined);
  sim.setVehicle(train.id, true);
  to(641);
  assert.notDeepEqual(sim.xy(train, sim.where(train)), position);
});

test('tram stops keep the two sample platform lifts', () => {
  const lifts = sensors.equipment_sensors.filter(item => item.type === 'ramp_lift');
  assert.deepEqual(lifts.map(item => [item.id, item.station]), [['EQ_ZAP_LIFT', 'ZAP'], ['EQ_FIXT_LIFT', 'fix']]);
  const sim = new Sim(structuredClone(network), sensors);
  const events = [];
  sim.on(event => events.push(event));
  sim.setEquip('EQ_ZAP_LIFT', false);
  assert.equal(events.at(-1).type, 'station.equipment_fault');
  assert.equal(events.at(-1).station, 'ZAP');
  sim.setEquip('EQ_ZAP_LIFT', true);
  assert.equal(events.at(-1).type, 'station.equipment_restored');
});
