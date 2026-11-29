const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const test = require('node:test');

test('a walking-only option does not claim step-free access', async () => {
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
    const { Planner, planTrip, normalDay } = await vite.ssrLoadModule('/planner.ts');
    const { TripPlannerView } = await vite.ssrLoadModule('/TripPlanner.tsx');
    const planner = new Planner({ stations: [], lines: [], transfers: [], equipment: [] });
    const from = { name: 'Start', lat: 37.97, lon: 23.73 };
    const to = { name: 'Destination', lat: 37.98, lon: 23.73 };
    const needs = { stepFree: true };
    const plan = planTrip(planner, from, to, normalDay, needs);
    const markup = renderToStaticMarkup(createElement(TripPlannerView, { planner, plan, needs, current: true, live: normalDay,
      demo: { equipment: [], closed: [] } }));
    assert.match(markup, /Step-free access is unverified/);
    assert.match(markup, /Step-free walking path unverified/);
    assert.doesNotMatch(markup, /Planned for step-free access/);
  } finally {
    await vite.close();
  }
});
