const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const test = require('node:test');

// Two ways from A to B, too far apart to walk: line X direct, and the slower line Y through C.
const topology = {
  stations: [
    { id: 'A', name: 'Alpha', mode: 'metro', lat: 37.90, lon: 23.70, lines: ['X', 'Y'], live: true },
    { id: 'C', name: 'Gamma', mode: 'metro', lat: 37.95, lon: 23.80, lines: ['Y'], live: true },
    { id: 'B', name: 'Beta', mode: 'metro', lat: 38.00, lon: 23.70, lines: ['X', 'Y'], live: true },
  ],
  lines: [
    { id: 'X', mode: 'metro', name: 'Line X', color: '#000000', stations: ['A', 'B'], travel_s: 300, dwell_s: 20, vehicles: [{ id: 'X-1' }] },
    { id: 'Y', mode: 'metro', name: 'Line Y', color: '#000000', stations: ['A', 'C', 'B'], travel_s: 400, dwell_s: 20, vehicles: [{ id: 'Y-1' }] },
  ],
  transfers: [],
  equipment: [],
};

test('failover names the replacement route when the watched route breaks, and offers a switch', async () => {
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      name: 'stub-map-for-rendering',
      enforce: 'pre',
      resolveId(id) { if (id === './MapView') return '\0map-stub'; },
      load(id) { if (id === '\0map-stub') return 'export default () => null'; },
    }],
  });
  try {
    const { Planner, planTrip, normalDay, failover, routeSummary } = await vite.ssrLoadModule('/planner.ts');
    const { TripPlannerView } = await vite.ssrLoadModule('/TripPlanner.tsx');
    const planner = new Planner(topology);
    const place = id => { const s = topology.stations.find(item => item.id === id); return { name: s.name, lat: s.lat, lon: s.lon, station: id }; };
    const from = place('A'), to = place('B');
    const needs = { stepFree: false };

    const planned = planTrip(planner, from, to, normalDay, needs).options[0].route;
    assert.match(routeSummary(planner, planned), /^Line X Alpha → Beta, about \d+ min$/);
    assert.equal(failover(planner, from, to, planned, normalDay, needs), null, 'nothing to fail over from on a normal day');

    const broken = { ...normalDay, brokenVehicles: [{ vehicle: 'X-1', line: 'X', reason: 'brake fault' }] };
    const result = failover(planner, from, to, planned, broken, needs);
    assert.equal(result.blocked, true);
    assert.deepEqual(result.issues.map(issue => issue.key), ['line:X']);
    assert.equal(result.alternatives.length, 1);
    assert.match(routeSummary(planner, result.alternatives[0].route), /^Line Y Alpha → Beta/);

    const plan = planTrip(planner, from, to, broken, needs);
    const markup = renderToStaticMarkup(createElement(TripPlannerView, { planner, plan, needs, current: true, live: broken,
      watched: planned, followed: null, onFollow() {}, demo: { equipment: [], closed: [] } }));
    assert.match(markup, /Your route is blocked now/);
    assert.match(markup, /Line X is not running/);
    assert.match(markup, /Doko suggests instead:/);
    assert.match(markup, /Switch to this route/);
    assert.doesNotMatch(markup, /Your usual route is affected/, 'one warning, not two');

    // Once the rider switches, the new route is fine and the card goes away.
    const switched = renderToStaticMarkup(createElement(TripPlannerView, { planner, plan, needs, current: true, live: broken,
      watched: result.alternatives[0].route, followed: result.alternatives[0].route.signature, onFollow() {}, demo: { equipment: [], closed: [] } }));
    assert.doesNotMatch(switched, /Switch to this route/);
  } finally {
    await vite.close();
  }
});
