'use strict';
/* Web Push for Doko, with no dependencies (Node 18+): RFC 8030 delivery, RFC 8291 message encryption and
   RFC 8292 VAPID. A rider's browser subscribes with the watches it cares about: one vehicle arriving at one
   station, or one station's closures and lift changes. Matching events are encrypted and posted to the
   browser's push service. The push service keeps them while the phone is offline (for example in a metro
   tunnel) and delivers them when it reconnects, until the TTL ends. A newer alert for the same vehicle and
   station (or the same lift) replaces an undelivered older one, so a phone coming back online gets the
   current state instead of a backlog.

   Keys: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (print a pair with `node server/push.js`) to keep
   subscriptions valid across restarts. Without them the server makes new keys at each start, and riders'
   apps subscribe again the next time they connect. Subscriptions are kept in memory only.
   VAPID_SUBJECT is the contact the push services see (a mailto: or https: URL). */
const crypto = require('crypto');

/* Only well-known push services, so the server can't be used to post to arbitrary URLs. */
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
const MAX_SUBSCRIPTIONS = 1000, MAX_WATCHES = 10, MAX_PER_MINUTE = 30;
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:doko@example.com';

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
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return makeKeys();
  const raw = unb64u(pub);
  if (raw.length !== 65 || raw[0] !== 4) throw new Error('VAPID_PUBLIC_KEY must be an uncompressed P-256 point in base64url');
  const privateKey = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: priv, x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33)) } });
  return { publicKey: pub, privateKey, d: priv, stable: true };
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

const subscriptions = new Map();   /* endpoint -> {endpoint, p256dh, auth, vibrate, watches, sent} */

async function deliver(s, e, clock) {
  const now = Date.now();
  s.sent = s.sent.filter(t => now - t < 60000);
  if (s.sent.length >= MAX_PER_MINUTE) return;
  s.sent.push(now);
  const payload = { id: e.id, ts: e.ts, type: e.type, severity: e.severity, msg: e.msg, station: e.station || null, vehicle: e.vehicle || null,
    destination_name: e.destination_name || null, vibrate: s.vibrate && Array.isArray(e.vibrate) ? e.vibrate : [] };
  try {
    const res = await fetch(s.endpoint, {
      method: 'POST',
      headers: {
        TTL: String(ttlFor(e, clock)), Urgency: e.severity === 'warn' || e.type.startsWith('vehicle.') ? 'high' : 'normal', Topic: topicFor(e),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: authorization(s.endpoint),
      },
      body: encrypt(Buffer.from(JSON.stringify(payload)), s.p256dh, s.auth),
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 404 || res.status === 410) subscriptions.delete(s.endpoint);   /* the browser dropped this subscription */
    else if (!res.ok) console.error('push', new URL(s.endpoint).host, res.status, (await res.text()).slice(0, 200));
  } catch (err) { console.error('push', new URL(s.endpoint).host, err.message); }
}

/* Called for every ingested event, after the SSE broadcast. Never throws. */
function dispatch(e, clock) {
  try {
    sampleClock(clock);
    if (!e.push || !subscriptions.size) return;
    for (const s of [...subscriptions.values()]) {
      const hit = s.watches.find(w => w.station === e.station && (!w.vehicle || w.vehicle === e.vehicle) && w.types.has(e.type));
      if (!hit) continue;
      if (hit.vehicle && e.type === 'vehicle.arrived') {   /* an arrival completes that watch */
        s.watches = s.watches.filter(w => w !== hit);
        if (!s.watches.length) subscriptions.delete(s.endpoint);
      }
      deliver(s, e, clock);
    }
  } catch (err) { console.error('push', err.message); }
}

function attach({ route, API, need, fail, S }) {
  route('GET', API + '/push', () => ({ enabled: true, public_key: keys.publicKey, stable_key: keys.stable }));
  /* Body: {subscription: PushSubscription.toJSON(), watches: [{station, vehicle?, types: [event type]}], vibrate?}.
     The watches replace the subscription's earlier ones. An empty list removes the subscription. */
  route('POST', API + '/push/subscribe', ({ body }) => {
    need();
    const sub = body.subscription || {}, endpoint = String(sub.endpoint || '');
    let url;
    try { url = new URL(endpoint); } catch (_) { fail(400, 'subscription.endpoint must be a URL'); }
    if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname)) fail(400, 'unsupported push service ' + url.hostname);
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
    if (!watches.length) { subscriptions.delete(endpoint); return { ok: true, watches: 0 }; }
    if (!subscriptions.has(endpoint) && subscriptions.size >= MAX_SUBSCRIPTIONS) fail(503, 'too many push subscriptions');
    subscriptions.set(endpoint, { endpoint, p256dh, auth, vibrate: body.vibrate === true, watches, sent: (subscriptions.get(endpoint) || {}).sent || [] });
    return { ok: true, watches: watches.length };
  });
  route('POST', API + '/push/unsubscribe', ({ body }) => { subscriptions.delete(String(body.endpoint || '')); return { ok: true }; });
}

module.exports = { attach, dispatch, encrypt, authorization, publicKey: keys.publicKey };

if (require.main === module) {
  const k = makeKeys();
  console.log(`VAPID_PUBLIC_KEY=${k.publicKey}\nVAPID_PRIVATE_KEY=${k.d}`);
}
