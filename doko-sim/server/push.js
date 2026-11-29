'use strict';
/* Web Push for Doko, with no dependencies (Node 18+): RFC 8030 delivery, RFC 8291 message encryption and
   RFC 8292 VAPID. A rider's browser subscribes with the watches it cares about: one vehicle arriving at one
   station, or one station's closures and lift changes. Matching events are encrypted and posted to the
   browser's push service. The push service keeps them while the phone is offline (for example in a metro
   tunnel) and delivers them when it reconnects, until the TTL ends. A newer alert for the same vehicle and
   station (or the same lift) replaces an undelivered older one, so a phone coming back online gets the
   current state instead of a backlog.

   Keys: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (print a pair with `node server/push.js`) to keep
   subscriptions valid across deployments. Otherwise they are generated and saved with the watches.
   VAPID_SUBJECT is the contact the push services see (a mailto: or https: URL). */
const crypto = require('crypto');
const fs = require('node:fs');
const path = require('node:path');

/* Only well-known push services, so the server can't be used to post to arbitrary URLs. Chrome, including
   Chrome on Android, now also gives endpoints such as https://jmt17.google.com/fcm/send/..., so a single
   google.com subdomain is accepted for FCM send paths. */
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
const GOOGLE_FCM = /^[a-z0-9-]+\.google\.com$/;
const supportedEndpoint = url => url.protocol === 'https:' && url.port === '' && !url.username && !url.password
  && (PUSH_HOSTS.test(url.hostname) || (GOOGLE_FCM.test(url.hostname) && url.pathname.startsWith('/fcm/send/')));
const MAX_SUBSCRIPTIONS = 1000, MAX_WATCHES = 10, MAX_PER_MINUTE = 30;
const WATCH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const dataFile = process.env.PUSH_DATA_FILE || `${process.env.DATA_FILE || path.join(__dirname, 'data.json')}.push.json`;
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:doko@example.com';

function readState() {
  try { return JSON.parse(fs.readFileSync(dataFile, 'utf8')) || {}; }
  catch (err) {
    if (err.code !== 'ENOENT') console.error('Could not read saved push state:', err.code || err.name);
    return {};
  }
}
const saved = require.main === module ? {} : readState();

const b64u = buf => Buffer.from(buf).toString('base64url');
const unb64u = s => Buffer.from(String(s || ''), 'base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

function makeKeys() {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  /* VAPID sends the public key as a raw uncompressed point, built from the JWK coordinates. */
  return { publicKey: b64u(Buffer.concat([Buffer.from([4]), unb64u(jwk.x), unb64u(jwk.y)])), privateKey, d: jwk.d, stable: false };
}

function loadKeys() {
  const configured = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY;
  const pub = configured ? process.env.VAPID_PUBLIC_KEY : saved.publicKey;
  const priv = configured ? process.env.VAPID_PRIVATE_KEY : saved.privateKey;
  if (!pub || !priv) return makeKeys();
  try {
    const raw = unb64u(pub);
    if (raw.length !== 65 || raw[0] !== 4) throw new Error('VAPID_PUBLIC_KEY must be an uncompressed P-256 point in base64url');
    const privateKey = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: priv, x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33)) } });
    return { publicKey: pub, privateKey, d: priv, stable: true, configured: !!configured };
  } catch (err) {
    if (configured) throw err;
    console.error('Could not load saved VAPID keys');
    return makeKeys();
  }
}

const keys = loadKeys();

/* RFC 8292: a signed JWT per push service origin, reused for up to 11 hours. */
const tokens = new Map();
function authorization(endpoint) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000), cached = tokens.get(aud);
  if (cached && cached.exp - now > 3600) return cached.header;
  const exp = now + 12 * 3600;
  const unsigned = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64u(JSON.stringify({ aud, exp, sub: SUBJECT }));
  const signature = crypto.sign('sha256', Buffer.from(unsigned), { key: keys.privateKey, dsaEncoding: 'ieee-p1363' });
  const header = `vapid t=${unsigned}.${b64u(signature)}, k=${keys.publicKey}`;
  tokens.set(aud, { exp, header });
  return header;
}

/* RFC 8291 with the aes128gcm content coding of RFC 8188, as a single record. `asKeys` and `salt` are only
   passed by tests that check the RFC 8291 example. */
function encrypt(plaintext, p256dh, authSecret, asKeys, salt = crypto.randomBytes(16)) {
  const ecdh = crypto.createECDH('prime256v1');
  if (asKeys) ecdh.setPrivateKey(asKeys); else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(), shared = ecdh.computeSecret(p256dh);
  const ikm = hmac(hmac(authSecret, shared), Buffer.concat([Buffer.from('WebPush: info\0'), p256dh, asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(21);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header[20] = asPublic.length;
  return Buffer.concat([header, asPublic, body]);
}

/* Provider time can run faster than real time (the virtual network's SPEED). TTLs are real seconds, so the
   rate is measured from the clock of incoming events. */
const samples = [];
function sampleClock(clock) {
  const wall = Date.now(), last = samples[samples.length - 1];
  if (last && clock < last.clock) samples.length = 0;
  if (!last || clock !== last.clock) samples.push({ wall, clock });
  while (samples.length > 2 && wall - samples[0].wall > 60000) samples.shift();
}
const resetClock = () => { samples.length = 0; };
function rate() {
  const first = samples[0], last = samples[samples.length - 1];
  return first && last.wall - first.wall >= 3000 ? Math.min(100, Math.max(0.05, (last.clock - first.clock) / (last.wall - first.wall))) : 1;
}

/* How long the push service may hold an alert for an offline phone, in real seconds. */
function ttlFor(e, clock) {
  if (e.type === 'vehicle.approaching') return Math.max(1, Math.ceil(((e.valid_until || clock) - clock) / rate() / 1000));
  if (e.type === 'vehicle.arrived') return 600;
  return 3600;
}

/* RFC 8030 Topic: up to 32 base64url characters. A newer message with the same topic replaces an older one
   that the push service has not delivered yet. */
const topicFor = e => b64u(crypto.createHash('sha256').update(e.equipment || (e.vehicle ? e.vehicle + '@' + e.station : e.station || String(e.id))).digest()).slice(0, 32);

const subscriptions = new Map();
if (saved.publicKey === keys.publicKey && Array.isArray(saved.subscriptions)) {
  for (const item of saved.subscriptions) {
    if (!item || !Number.isFinite(item.expires) || item.expires <= Date.now() || !Array.isArray(item.watches)) continue;
    subscriptions.set(item.endpoint, { ...item, p256dh: unb64u(item.p256dh), auth: unb64u(item.auth),
      watches: item.watches.map(w => ({ ...w, types: new Set(w.types) })), sent: [] });
  }
}

function saveSubscriptions(next) {
  const records = [...next.values()].map(({ sent, p256dh, auth, watches, ...item }) => ({ ...item, p256dh: b64u(p256dh),
    auth: b64u(auth), watches: watches.map(w => ({ ...w, types: [...w.types] })) }));
  const state = { publicKey: keys.publicKey, ...(!keys.configured && { privateKey: keys.d }), subscriptions: records };
  const tmp = `${dataFile}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(state), { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, dataFile);
    keys.stable = true;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function updateSubscription(endpoint, subscription) {
  const next = new Map(subscriptions);
  if (subscription) next.set(endpoint, subscription);
  else next.delete(endpoint);
  try { saveSubscriptions(next); }
  catch (err) {
    console.error('Could not save push state:', err.code || err.name);
    throw Object.assign(new Error('Could not save background watches'), { code: 503 });
  }
  if (subscription) subscriptions.set(endpoint, subscription);
  else subscriptions.delete(endpoint);
}

const greekText = {
  'vehicle.approaching': '{station}: το {vehicle} φτάνει σε {eta_s} δευτ.',
  'vehicle.arrived': '{station}: το {vehicle} έφτασε',
  'vehicle.door_fault': '{vehicle}: η πόρτα {door} έχει κολλήσει',
  'vehicle.door_restored': '{vehicle}: η πόρτα {door} λειτουργεί ξανά',
  'station.equipment_fault': '{station}: {equipment} εκτός λειτουργίας',
  'station.equipment_restored': '{station}: {equipment} λειτουργεί ξανά',
  'station.closed': '{station}: ο σταθμός έκλεισε',
  'station.reopened': '{station}: ο σταθμός άνοιξε ξανά',
  'vehicle.breakdown': '{vehicle}: βλάβη',
  'vehicle.recovered': '{vehicle}: κινείται ξανά',
};
const greekEquipment = { elevator: 'Ανελκυστήρας', ramp_lift: 'Αναβατόριο', escalator: 'Κυλιόμενη σκάλα' };

function localizedAlert(e, S, language) {
  if (language !== 'el') return { msg: e.msg, destination_name: e.destination_name || null, lang: 'en' };
  const equipment = S.eqInfo[e.equipment];
  const localized = S.sens?.event_types[e.type]?.text_el || greekText[e.type];
  const station = S.st[e.station]?.name_el || S.st[e.station]?.name || e.station;
  const label = equipment?.label_el || (equipment && `${greekEquipment[equipment.type] || 'Εξοπλισμός'} (${e.equipment})`);
  const values = { ...e, station, station_name: station, equipment: label, label };
  return {
    msg: localized ? localized.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '') : e.msg,
    destination_name: S.st[e.destination]?.name_el || e.destination_name || null,
    lang: 'el',
  };
}

async function deliver(s, e, clock, S, completed) {
  const now = Date.now();
  s.sent = s.sent.filter(t => now - t < 60000);
  if (s.sent.length >= MAX_PER_MINUTE) return;
  s.sent.push(now);
  try {
    const payload = { id: e.id, ts: e.ts, type: e.type, severity: e.severity, station: e.station || null, vehicle: e.vehicle || null,
      ...localizedAlert(e, S, s.language), vibrate: s.vibrate && Array.isArray(e.vibrate) ? e.vibrate : [] };
    const res = await fetch(s.endpoint, {
      method: 'POST',
      headers: {
        TTL: String(ttlFor(e, clock)), Urgency: e.severity === 'warn' || e.type.startsWith('vehicle.') ? 'high' : 'normal', Topic: topicFor(e),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: authorization(s.endpoint),
      },
      body: encrypt(Buffer.from(JSON.stringify(payload)), s.p256dh, s.auth),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      console.error('push', new URL(s.endpoint).host, res.status);
    } else if (subscriptions.get(s.endpoint) === s) {
      if (!res.ok) updateSubscription(s.endpoint, null);
      else if (completed) {
        const watches = s.watches.filter(w => w !== completed);
        updateSubscription(s.endpoint, watches.length ? { ...s, watches } : null);
      }
    }
  } catch (err) { console.error('push', new URL(s.endpoint).host, err.message); }
}

/* Called for every ingested event, after the SSE broadcast. Never throws. */
function dispatch(e, clock, S) {
  try {
    sampleClock(clock);
    if (!e.push || (e.valid_until !== undefined && e.valid_until <= clock) || !subscriptions.size) return;
    for (const s of subscriptions.values()) {
      if (s.expires <= Date.now()) { subscriptions.delete(s.endpoint); continue; }
      const hit = s.watches.find(w => w.station === e.station && (!w.vehicle || w.vehicle === e.vehicle) && w.types.has(e.type));
      if (!hit) continue;
      void deliver(s, e, clock, S, hit.vehicle && e.type === 'vehicle.arrived' ? hit : null);
    }
  } catch (err) { console.error('push', err.message); }
}

function attach({ route, API, need, fail, S }) {
  if (!keys.stable || saved.publicKey !== keys.publicKey) {
    try { saveSubscriptions(subscriptions); }
    catch (err) { console.error('Could not initialize push storage:', err.code || err.name); }
  }
  route('GET', API + '/push', () => ({ enabled: true, public_key: keys.publicKey, stable_key: keys.stable }));
  /* Body: {subscription: PushSubscription.toJSON(), watches: [{station, vehicle?, types: [event type]}], vibrate?}.
     The watches replace the subscription's earlier ones. An empty list removes the subscription. */
  route('POST', API + '/push/subscribe', ({ body }) => {
    need();
    const sub = body.subscription || {}, endpoint = String(sub.endpoint || '');
    let url;
    try { url = new URL(endpoint); } catch (_) { fail(400, 'subscription.endpoint must be a URL'); }
    if (!supportedEndpoint(url)) fail(400, 'unsupported push service ' + url.hostname);
    const p256dh = unb64u((sub.keys || {}).p256dh), auth = unb64u((sub.keys || {}).auth);
    if (p256dh.length !== 65 || p256dh[0] !== 4 || auth.length !== 16) fail(400, 'subscription.keys are invalid');
    if (!Array.isArray(body.watches)) fail(400, 'watches must be a list');
    const watches = body.watches.slice(0, MAX_WATCHES).map(item => {
      const w = item || {}, station = String(w.station || ''), vehicle = w.vehicle ? String(w.vehicle) : null;
      if (!S.st[station]) fail(400, 'unknown station ' + station);
      if (vehicle && !S.vline[vehicle]) fail(400, 'unknown vehicle ' + vehicle);
      const types = new Set((Array.isArray(w.types) ? w.types : []).map(String).filter(t => S.sens.event_types[t] && S.sens.event_types[t].push));
      if (!types.size) fail(400, 'each watch needs event types that push');
      return { station, vehicle, types };
    });
    for (const s of subscriptions.values()) if (s.expires <= Date.now()) subscriptions.delete(s.endpoint);
    if (!watches.length) {
      if (subscriptions.has(endpoint)) updateSubscription(endpoint, null);
      return { ok: true, watches: 0 };
    }
    if (!subscriptions.has(endpoint) && subscriptions.size >= MAX_SUBSCRIPTIONS) fail(503, 'too many push subscriptions');
    updateSubscription(endpoint, { endpoint, p256dh, auth, vibrate: body.vibrate === true, watches,
      language: body.language === 'el' ? 'el' : 'en', expires: Date.now() + WATCH_TTL_MS, sent: subscriptions.get(endpoint)?.sent || [] });
    return { ok: true, watches: watches.length };
  });
  route('POST', API + '/push/unsubscribe', ({ body }) => {
    const endpoint = String(body.endpoint || '');
    if (subscriptions.has(endpoint)) updateSubscription(endpoint, null);
    return { ok: true };
  });
}

module.exports = { attach, dispatch, resetClock, encrypt, authorization, supportedEndpoint, publicKey: keys.publicKey };

if (require.main === module) {
  const k = makeKeys();
  console.log(`VAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.d}`);
}
