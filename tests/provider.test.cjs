const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const test = require('node:test');
const network = require('../doko-sim/network.json');
const sensors = require('../doko-sim/sensors.json');

function readNotification(body, device, auth, publicKey) {
  const hmac = (key, input) => crypto.createHmac('sha256', key).update(input).digest();
  const expand = (key, info, size) => hmac(key, Buffer.concat([Buffer.from(info), Buffer.from([1])])).subarray(0, size);
  const keyEnd = 21 + body[20];
  const serverKey = body.subarray(21, keyEnd);
  const shared = device.computeSecret(serverKey);
  const inputKey = expand(hmac(auth, shared), Buffer.concat([Buffer.from('WebPush: info\0'), publicKey, serverKey]), 32);
  const key = hmac(body.subarray(0, 16), inputKey);
  const decoder = crypto.createDecipheriv('aes-128-gcm', expand(key, 'Content-Encoding: aes128gcm\0', 16),
    expand(key, 'Content-Encoding: nonce\0', 12));
  decoder.setAuthTag(body.subarray(-16));
  const plaintext = Buffer.concat([decoder.update(body.subarray(keyEnd, -16)), decoder.final()]);
  assert.equal(plaintext.at(-1), 2);
  return JSON.parse(plaintext.subarray(0, -1));
}

test('provider sessions reset the clock and preserve push watches across backend restarts', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doko-provider-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const data = path.join(dir, 'data.json');
  for (const [key, value] of Object.entries({ DATA_FILE: data, PUSH_DATA_FILE: `${data}.push.json`, INGEST_KEY: 'test-key',
    VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '' })) {
    const old = process.env[key];
    process.env[key] = value;
    t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
  }
  let handler;
  t.mock.method(http, 'createServer', callback => { handler = callback; return { listen() {} }; });
  const intervals = [];
  t.mock.method(global, 'setInterval', (...args) => {
    const timer = require('node:timers').setInterval(...args);
    intervals.push(timer);
    return timer;
  });
  t.after(() => intervals.forEach(clearInterval));
  const signals = new Set(process.listeners('SIGINT'));
  t.after(() => process.listeners('SIGINT').filter(fn => !signals.has(fn)).forEach(fn => process.removeListener('SIGINT', fn)));
  const calls = [];
  t.mock.method(global, 'fetch', async (url, options) => { calls.push({ url, ...options }); return { ok: true, status: 201 }; });

  function start() {
    for (const name of ['server', 'push']) delete require.cache[require.resolve(`../doko-sim/server/${name}.js`)];
    require('../doko-sim/server/server.js');
  }
  async function request(url, body, status = 200) {
    const req = Readable.from(body ? [JSON.stringify(body)] : []);
    Object.assign(req, { method: body ? 'POST' : 'GET', url, headers: { 'x-ingest-key': 'test-key' } });
    let code, result;
    await handler(req, { writeHead: value => { code = value; }, end: value => { result = JSON.parse(value); } });
    assert.equal(code, status, JSON.stringify(result));
    return result;
  }
  const register = (session, ts) => request('/ingest/register', { network, sensors, session, ts });
  const clock = Date.now();
  const snap = (session, ts, code) => request('/ingest/snapshot', { session, ts,
    vehicles: [{ id: 'M2-01', line: 'M2', state: 'moving', from: 'PAN', to: 'SYN', destination: 'syngrou-fix', seconds_left: 20 }] }, code);

  start();
  await register('old', clock + 60000);
  await snap('old', clock + 60000);
  await request('/ingest/events', { session: 'old', events: [{ type: 'station.closed', station: 'OMO', ts: clock + 60000 }] });
  await register('new', clock);
  await snap('old', clock + 65000, 409);
  await snap('new', clock + 1000);
  await register('new', clock);
  assert.equal((await request('/api/v1/health')).data_as_of, clock + 1000);
  const [approach] = (await request('/api/v1/approaching?station=SYN')).approaching;
  assert.equal(approach.eta_s, 20);
  assert.equal(approach.destination, 'syngrou-fix');
  assert.equal(approach.destination_name, 'Syngrou-Fix');
  assert.equal((await request('/api/v1/status')).stations_closed.length, 0);
  assert.equal((await request('/api/v1/events')).length, 0);

  const config = await request('/api/v1/push');
  const browser = crypto.createECDH('prime256v1');
  const publicKey = browser.generateKeys();
  const auth = crypto.randomBytes(16);
  const subscription = { endpoint: 'https://push.services.mozilla.com/wpush/v2/test', keys: {
    p256dh: publicKey.toString('base64url'), auth: auth.toString('base64url'),
  } };
  const watches = [{ station: 'SYN', types: ['station.closed'] }];
  await request('/api/v1/push/subscribe', { subscription, watches, language: 'el' });
  start();
  assert.deepEqual(await request('/api/v1/push'), config);
  await request('/ingest/events', { session: 'new', events: [{ type: 'station.closed', station: 'SYN', ts: clock + 2000 }] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers['Content-Encoding'], 'aes128gcm');
  const notification = readNotification(calls[0].body, browser, auth, publicKey);
  assert.equal(notification.lang, 'el');
  assert.equal(notification.msg, 'Σύνταγμα: ο σταθμός έκλεισε');
  const stored = JSON.parse(fs.readFileSync(`${data}.push.json`, 'utf8'));
  assert.equal(stored.subscriptions[0].language, 'el');
  assert.ok(stored.subscriptions[0].expires > clock);

  await request('/api/v1/push/unsubscribe', { endpoint: subscription.endpoint });
  start();
  await request('/ingest/events', { session: 'new', events: [{ type: 'station.closed', station: 'SYN', ts: clock + 3000 }] });
  assert.equal(calls.length, 1, 'removal is saved across a restart');
});
