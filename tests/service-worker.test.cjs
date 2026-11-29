const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
const root = 'https://doko.test/demo/';
const page = name => new Response(`<script src="./assets/${name}.js"></script>`);

function worker(pages = []) {
  const entries = new Map();
  const failures = new Set();
  const listeners = new Map();
  const notifications = [];
  const cache = {
    async match(url) { return entries.get(url)?.clone(); },
    async put(url, response) { entries.set(url, response.clone()); },
    async add(url) {
      if (failures.has(url)) throw new Error('Connection interrupted');
      entries.set(url, new Response('asset'));
    },
    async keys() { return Array.from(entries.keys(), url => ({ url })); },
    async delete(request) { entries.delete(request.url); },
  };
  const scope = vm.createContext({ URL, caches: { open: async () => cache }, self: {
    registration: { scope: root, showNotification: async (title, options) => notifications.push({ title, ...options }) },
    clients: { matchAll: async () => pages },
    addEventListener: (name, listener) => listeners.set(name, listener),
  } });
  vm.runInContext(script, scope);
  return { cache, failures, listeners, notifications, update: vm.runInContext('cacheShell', scope) };
}

test('a failed asset download leaves the complete previous offline shell in place', async () => {
  const { cache, failures, update } = worker();
  const old = `${root}assets/old.js`;
  const next = `${root}assets/new.js`;
  await update(page('old'));
  failures.add(next);
  await update(page('new'));
  assert.match(await (await cache.match(root)).text(), /old\.js/);
  assert.ok(await cache.match(old));
  assert.equal(await cache.match(next), undefined);

  failures.clear();
  await update(page('new'));
  await update(page('new'));
  assert.match(await (await cache.match(root)).text(), /new\.js/);
  assert.ok(await cache.match(next));
  assert.ok(await cache.match(old), 'an open tab can still request its previous bundle');
});

test('Web Push displays the localized notification even with a visible app window', async () => {
  const { listeners, notifications } = worker([{ visibilityState: 'visible', url: root }]);
  let done;
  listeners.get('push')({
    data: { json: () => ({ lang: 'el', type: 'vehicle.arrived', msg: 'Ομόνοια: το M1-01 έφτασε', destination_name: 'Σύνταγμα' }) },
    waitUntil(task) { done = task; },
  });
  await done;
  assert.equal(notifications[0].lang, 'el');
  assert.equal(notifications[0].body, 'Ειδοποίηση άφιξης · Προς Σύνταγμα');
});
