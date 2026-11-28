// Bridge to the phone's own features when Doko runs inside the Capacitor app (see /mobile).
// In a normal browser every call here is a no-op, so the web version keeps working unchanged.
// Plugins are reached through window.Capacitor.Plugins, so this app needs no bundler.
const C = window.Capacitor;
const isNative = !!C?.isNativePlatform?.();
const platform = isNative ? C.getPlatform() : 'web'; // 'android' | 'ios' | 'web'
const plug = name => (isNative ? C.Plugins?.[name] : undefined);
const quiet = p => { try { p?.catch?.(() => {}); } catch { /* ignore */ } };

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Plays an on/off pattern like navigator.vibrate does: [on, off, on, ...] in milliseconds. */
function vibratePattern(pattern) {
  const H = plug('Haptics');
  if (!H) return false;
  let at = 0;
  pattern.forEach((ms, i) => {
    if (i % 2 === 0) {
      if (platform === 'android') {
        setTimeout(() => quiet(H.vibrate({ duration: ms })), at);
      } else {
        // iOS cannot buzz for a chosen length, so a long pulse is a quick run of taps.
        const style = ms < 200 ? 'LIGHT' : ms < 500 ? 'MEDIUM' : 'HEAVY';
        for (let t = 0; t < ms; t += 80) setTimeout(() => quiet(H.impact({ style })), at + t);
      }
    }
    at += ms;
  });
  return true;
}

const CHANNEL = 'doko-alerts';
let nextId = 1;
async function setupChannel() {
  const LN = plug('LocalNotifications');
  if (!LN || platform !== 'android') return;
  try { await LN.createChannel({ id: CHANNEL, name: 'Doko alerts', description: 'Bus arrivals, get-off and lift alerts', importance: 5, visibility: 1, vibration: true }); } catch { /* ignore */ }
}

const mapPerm = v => (v === 'granted' ? 'granted' : v === 'denied' ? 'denied' : 'default');
async function notifyPermission() {
  const LN = plug('LocalNotifications');
  if (!LN) return 'unsupported';
  try { return mapPerm((await LN.checkPermissions()).display); } catch { return 'unsupported'; }
}
async function requestNotifyPermission() {
  const LN = plug('LocalNotifications');
  if (!LN) return 'unsupported';
  try { const r = mapPerm((await LN.requestPermissions()).display); await setupChannel(); return r; } catch { return 'unsupported'; }
}
function notify(title, body, kind) {
  const LN = plug('LocalNotifications');
  if (!LN) return false;
  quiet(LN.schedule({ notifications: [{
    id: (nextId++ % 2147483000) + 1, title, body, channelId: CHANNEL,
    schedule: { at: new Date(Date.now() + 250) }, extra: { kind },
  }] }));
  return true;
}

/** Schedules a notification for a future time. The phone delivers it even if the app is asleep, with no internet. */
function notifyAt(id, title, body, at) {
  const LN = plug('LocalNotifications');
  if (!LN) return false;
  quiet(LN.schedule({ notifications: [{ id, title, body, channelId: CHANNEL, schedule: { at: new Date(at), allowWhileIdle: true } }] }));
  return true;
}
function cancel(ids) {
  const LN = plug('LocalNotifications');
  if (LN && ids.length) quiet(LN.cancel({ notifications: ids.map(id => ({ id })) }));
}

async function init() {
  if (!isNative) return;
  quiet(plug('ScreenOrientation')?.lock({ orientation: 'portrait' })); // phone only, upright
  await setupChannel();
}

export const native = { isNative, platform, vibratePattern, notify, notifyAt, cancel, notifyPermission, requestNotifyPermission, init, sleep };
