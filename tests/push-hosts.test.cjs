'use strict';
// Push endpoints the server accepts. Current Chrome (also on Android) subscribes on <n>.google.com/fcm/send/.
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doko-push-hosts-'));
process.env.PUSH_DATA_FILE = path.join(dir, 'push.json');
const { supportedEndpoint } = require('../doko-sim/server/push.js');
const ok = endpoint => supportedEndpoint(new URL(endpoint));

test('accepts the push services of current browsers', () => {
  assert.ok(ok('https://jmt17.google.com/fcm/send/d1id980CLC0:APA91bG0'), 'Chrome and Chrome on Android');
  assert.ok(ok('https://fcm.googleapis.com/fcm/send/abc'), 'older Chrome, Samsung Internet, Opera');
  assert.ok(ok('https://updates.push.services.mozilla.com/wpush/v2/abc'), 'Firefox');
  assert.ok(ok('https://wns2-db5p.notify.windows.com/w/?token=abc'), 'Edge');
  assert.ok(ok('https://web.push.apple.com/QGuQyavXutnMH'), 'Safari');
});

test('rejects other URLs', () => {
  for (const endpoint of [
    'http://jmt17.google.com/fcm/send/abc',
    'https://jmt17.google.com/search?q=abc',
    'https://evil.com/fcm/send/abc',
    'https://google.com.evil.com/fcm/send/abc',
    'https://a.b.google.com/fcm/send/abc',
    'https://jmt17.google.com:8443/fcm/send/abc',
    'https://user@jmt17.google.com/fcm/send/abc',
    'https://fcm.googleapis.com.evil.com/fcm/send/abc',
  ]) assert.equal(ok(endpoint), false, endpoint);
  fs.rmSync(dir, { recursive: true, force: true });
});
