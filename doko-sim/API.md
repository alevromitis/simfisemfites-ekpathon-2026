# Doko server API (v1)

Base URL `http://localhost:8080`. JSON everywhere. CORS is open so a web app or PWA can call it directly.
Run: `node server/server.js` (Node 18+, no dependencies). Env: `PORT` (8080), `INGEST_KEY` (`dev-key`), `DATA_FILE`.
Demo provider: `node server/providers/virtual-provider.js` (env: `DOKO_URL`, `INGEST_KEY`, `SPEED` (5), `CHAOS=0` to turn off random faults).
Delete `server/data.json` to reset metrics and state.

## Read API (for the rider app)
| Endpoint | Returns |
|---|---|
| `GET /api/v1` | Self-description and endpoint list |
| `GET /api/v1/health` | `{ok, provider_registered, provider_session, data_as_of, last_snapshot, events}` |
| `GET /api/v1/network` | `{network, equipment_sensors, event_types}`. `event_types` carries the vibration patterns and text templates the app should use. |
| `GET /api/v1/stations` | Short list: id, name, mode, lines, `open`, `closed_reason`, `step_free_ok`, `accessible` (open and lifts working), `equipment_out` |
| `GET /api/v1/stations/:id` | Station, `open` / `closed_since` / `closed_reason`, every lift/escalator with `ok`, `step_free_ok`, `accessible`, active `messages`, next `arrivals` (empty while closed), per-equipment `metrics` |
| `GET /api/v1/messages?station=&line=&vehicle=&topic=` | **Station display / announcement messages** that are active right now, with English and Greek text. See "Station messages" below. |
| `GET /api/v1/stations/:id/messages` | Same, for one station |
| `GET /api/v1/approaching?station=&line=&vehicle=&within_s=` | **Vehicles about to arrive, right now** (state, not an event). See "Approaching alerts" below. |
| `GET /api/v1/vehicles` | Latest position of each vehicle plus `doors_jammed`, `broken`, `breakdown_since`, `breakdown_reason` |
| `GET /api/v1/transfers` | Walking links with `usable_now` (both stations open) and `step_free_now` (also false if a required lift is out) |
| `GET /api/v1/status` | Everything broken right now: `stations_closed[]`, `vehicles_broken[]`, `equipment_out[]`, `doors_jammed[]` |
| `GET /api/v1/events?since=<id>&limit=&station=A,B&vehicle=X&line=M2&type=vehicle.approaching` | Recent events, oldest first. All filters are optional, comma lists allowed. |
| `GET /api/v1/stream?station=A,B&vehicle=X&line=M2&type=vehicle.approaching` | **Server-Sent Events**, event name `doko`. Supports `Last-Event-ID` or `?since=` to catch up. |
| `GET /api/v1/metrics` | All reliability data: `stations`, `vehicles`, `lines`, `equipment`, `doors` |
| `GET /api/v1/metrics/stations` | Per station: `closures`, `closed_ms`, `open_pct`, `closure_reasons`, `equipment_faults`, `incidents`. **Sorted worst first.** |
| `GET /api/v1/metrics/vehicles` | Per vehicle: `breakdowns`, `broken_ms`, `running_pct`, `mttr_ms`, `mtbf_ms`, `breakdown_reasons`, `door_faults`, `incidents`. **Sorted worst first.** |
| `GET /api/v1/metrics/lines` | Per line: `breakdowns`, `door_faults`, `broken_ms`, `incidents`. Sorted worst first. |
| `GET /api/v1/metrics/equipment`, `/doors` | Per lift/escalator and per door. Sorted worst first. |
| `GET /metrics` | **Prometheus text format** (counters and gauges) for standard collectors and Grafana. Times in seconds of provider time. |

Typical rider flows:
- **"Tell me when I reach a station":** open `stream?vehicle=M2-01`, handle `vehicle.arrived` and `vehicle.approaching`.
- **"Warn me about my stations":** open `stream?station=SYN,OMO`, handle `station.equipment_fault`.
- Each event already has `severity`, `push`, `vibrate` (ms pattern) and a rendered `msg`. The app only needs to display and vibrate.

### Approaching alerts (notify + vibrate)
Two complementary ways to learn that a vehicle is about to reach a station. Use both: the stream for instant alerts, the endpoint to recover state.

**1. Push event: `vehicle.approaching`** (sent once per vehicle and stop, `eta_s` = 20 s before arrival)
```
GET /api/v1/stream?station=SYN&type=vehicle.approaching,vehicle.arrived
```
```json
{ "id": 9, "ts": 1795876098560, "type": "vehicle.approaching", "severity": "info", "push": true,
  "vibrate": [100,80,100], "vehicle": "M2-01", "line": "M2", "station": "SYN", "eta_s": 20,
  "destination": "syngrou-fix", "destination_name": "Syngrou-Fix", "valid_until": 1795876118560,
  "msg": "M2-01 reaches Syntagma in 20 s" }
```
- `destination` / `destination_name`: the terminal in the direction of travel on the modeled route. A vehicle can visit intermediate stops in either direction.
- `valid_until` (provider epoch ms): after this time the warning is out of date. **Apps must not notify or vibrate for an event past `valid_until`.** This matters when `Last-Event-ID` / `?since=` replays old events after a reconnect.
- Nothing is sent for a broken vehicle or a closed station.

**2. State: `GET /api/v1/approaching`**: everything that will arrive within `within_s` seconds (default 20, max 600), soonest first. Same filters as the stream (`station`, `line`, `vehicle`). Use it when the app wakes up, reconnects, or wants a longer lead time than 20 s (for example `within_s=60`).
```json
{ "as_of": 1795876072139, "within_s": 60, "approaching": [
  { "vehicle": "M2-01", "line": "M2", "station": "SYN", "station_name": "Syntagma", "from": "PAN",
    "destination": "syngrou-fix", "destination_name": "Syngrou-Fix", "eta_s": 32, "valid_until": 1795876104139,
    "severity": "info", "push": true, "vibrate": [100,80,100], "msg": "M2-01 reaches Syntagma in 32 s" } ] }
```
Each item already carries `vibrate`, `push` and `msg`, so the app does not need a second lookup.
Times are provider time. With the virtual network at `SPEED=10`, `eta_s=20` is only 2 real seconds.

**App side (browser / PWA):**
```js
const es = new EventSource(`${BASE}/api/v1/stream?station=SYN&type=vehicle.approaching,vehicle.arrived`);
es.addEventListener('doko', async ev => {
  const e = JSON.parse(ev.data);
  if (e.valid_until && e.valid_until < providerNow) return;          // stale replay, stay silent
  if (e.vibrate.length) navigator.vibrate?.(e.vibrate);               // Android; iOS has no web vibration
  if (e.push && Notification.permission === 'granted') {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(e.msg, { vibrate: e.vibrate, tag: e.vehicle + '@' + e.station, requireInteraction: false, body: e.destination_name ? 'Towards ' + e.destination_name : undefined });
  }
  showVisualBanner(e);                                                // always add a visual channel too
});
```
`providerNow` is `data_as_of` from `GET /health`, advanced locally. The `tag` replaces the "approaching" notification with the "arrived" one for the same vehicle and stop, so the lock screen does not stack them.
The stream only reaches an app that is open. For alerts while the app is closed or offline, see Web Push below.

### Station messages (text for what stations announce)
Stations show and announce messages about their vehicles ("Metro Line 2 to Syngrou-Fix is approaching", "Doors are open. Mind the gap", "Service is disrupted"). Riders who cannot hear them get the same text here. Each message has English `text` and Greek `text_el`.

```
GET /api/v1/stations/SYN/messages
GET /api/v1/messages?line=M2&topic=breakdown,door
```
```json
{ "station": "SYN", "as_of": 1795876098560, "messages": [
  { "id": 18, "key": "SYN|M2-01|arrival|", "station": "SYN", "station_name": "Syntagma", "vehicle": "M2-01", "line": "M2",
    "topic": "arrival", "severity": "info", "platform": "Platform 1", "destination": "syngrou-fix", "destination_name": "Syngrou-Fix",
    "text": "Metro Line 2 to Syngrou-Fix is approaching (Platform 1). Arrives in about 20 s.",
    "text_el": "Γραμμή 2 προς Συγγρού-Φιξ πλησιάζει (Αποβάθρα 1). Άφιξη σε περίπου 20 δευτ.",
    "eta_s": 20, "ts": 1795876098560, "ttl_s": 25, "valid_until": 1795876123560 } ] }
```
- **Topics** (sample network): `arrival` (approaching → doors open → left, next one in N min), `breakdown` (service disrupted / moving again), `door` (door jammed / works again). A provider may use any topic string.
- **Lifecycle:** a newer message with the same `key` (station + vehicle + topic, plus door) replaces the older one, so the board shows one line per vehicle and topic. A message disappears at `valid_until` (provider epoch ms) or when it is cleared. Warnings (`severity: "warn"`) are listed first, then newest first.
- **Live:** `GET /api/v1/stream?station=SYN&type=station.message,station.message_cleared`. `station.message` events carry the same fields. On a cleared event, remove the message with that `key` (`station`, `vehicle`, `topic`, `door`). Ignore replayed events past `valid_until`.
- **Notifications:** messages are `push: false` and have no vibration pattern. Every important message already has its own alert event (`vehicle.approaching`, `vehicle.arrived`, `vehicle.breakdown`, `vehicle.door_fault`), so the message is the text to show in the station view or alert, not a second buzz.
- Greek text uses no inflected station names ("προς Ομόνοια"), so it reads correctly for every station.

### Event
```json
{ "id": 79, "ts": 1795867946854, "type": "vehicle.arrived", "severity": "ok", "push": true,
  "vibrate": [200,100,200], "vehicle": "040-01", "line": "040", "station": "makrygianni-040", "msg": "040-01 arrived at Makrygianni" }
```
Closures and breakdowns carry a `reason` (for example `flooding`, `brake fault`). Breakdowns carry `station` if the vehicle stopped at one. Equipment events also carry `equipment` and `label`. Door events carry `door` (1-based). Approaching events carry `eta_s`, `destination`, `destination_name` and `valid_until`. Arrived events carry `destination` and `destination_name`.

### Metrics record
`{id, faults, repairs, down_ms, observed_ms, uptime_pct, mttr_ms, mtbf_ms, down_now, reasons}`. The per-station and per-vehicle views rename these (`closures`, `breakdowns`, `open_pct`, ...) and add `incidents` (outages plus equipment or door faults), which is the sort key. All times are in milliseconds of provider time, so they stay consistent when the virtual network runs faster than real time.

### Web Push (alerts while the app is closed or offline)

The server can send alerts through the browser's push service (RFC 8030, encrypted per RFC 8291, signed with VAPID per RFC 8292), so a rider gets them when Doko is closed or the phone was offline, for example in a metro tunnel. The push service holds a message until the phone reconnects or its TTL ends. Code: `server/push.js` (no dependencies).

- `GET /api/v1/push` returns `{enabled, public_key, stable_key}`. `public_key` is the VAPID key for `pushManager.subscribe({applicationServerKey})`. A generated key is stable once the server has saved it.
- `POST /api/v1/push/subscribe` with `{subscription: PushSubscription.toJSON(), watches: [{station, vehicle?, types: [...]}], vibrate?, language?: "en" | "el"}`. The watches replace earlier ones for that subscription, up to 10, and expire 30 days after the last registration. An empty list removes them. Only event types with `push: true` in `sensors.json` are accepted. Endpoints must be HTTPS on a known push service (Google, Mozilla, Microsoft, Apple).
- `POST /api/v1/push/unsubscribe` with `{endpoint}`.

Each message contains `{id, ts, type, severity, msg, station, vehicle, destination_name, lang, vibrate}`. The TTL is in real seconds: an approach alert lasts until its `valid_until` (converted from provider time with the measured clock rate), an arrival 10 minutes, station and lift changes 1 hour. The RFC 8030 `Topic` is the vehicle at the station, the lift, or the station, so a newer undelivered alert replaces an older one. A successfully queued arrival ends that vehicle watch. Limits: 1000 subscriptions, 30 messages per subscription per minute.

Watches and generated VAPID keys are saved to `${DATA_FILE}.push.json`, or the path set by `PUSH_DATA_FILE`. Keep that file on persistent storage and restrict access to the server user. To supply keys yourself, print a pair with `node server/push.js` and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. A configured key change requires browser resubscription. `VAPID_SUBJECT` (default `mailto:doko@example.com`) is the contact the push services see.

### Rider reports (problems no sensor catches)

Riders report a broken lift or escalator, or a closed station, and riders who pass answer "still true?". Reports sit next to the provider's data, never instead of it. Code: `server/reports.js` (no dependencies; same rules as the Python app's reports).

- `GET /api/v1/reports?station=SYN` returns `{active: [report], cleared: [{id, kind, station, equipment, at, by}], rules}`. `by` is `riders` when riders voted it fixed and `reporter` when the reporter took it back. A report is `{id, kind, station, equipment, created, last_confirmed, riders, fixed_votes, confirmed, expires}`. `confirmed` is true once 2 riders, the reporter included, say it is true.
- `POST /api/v1/reports` with `{kind: "equipment" | "closed", station, equipment?, device}`. `equipment` must be an id the provider lists at that station. A report of something already reported counts as a "still true" answer and returns `merged: true`. One new report a minute per device, else `429`.
- `POST /api/v1/reports/vote` with `{id, vote: "yes" | "no", device}`. `yes` means still broken or closed. Two `no` answers clear a report, and so does the reporter answering `no` when nobody else said `yes`. It returns `{report | null, cleared}`.
- `device` is a random id of 8 to 64 letters, digits, `-` or `_` that the app makes and keeps on the phone. It identifies nobody and never leaves the server.
- No free text is accepted, so nobody can post words for others to read. Reports live in memory only. An equipment report expires 3 hours after the last "still true", a closed station after 1 hour.

## Ingest API (for providers)

Every call needs header `x-ingest-key`. A provider is any program that does these three things. Nothing else in the server is specific to the virtual network.

Send the same optional `session` string in the registration, event and snapshot bodies for one provider run. Use a new value when restarting the provider. The server resets the provider clock, live state, metrics and replay buffer for a new session while keeping event IDs increasing. Repeat registration with the same session to retry safely. Requests tagged with a superseded session receive `409`. Older callers can omit `session`. Re-registering without a session and an earlier clock value also resets that legacy provider’s state.

1. `POST /ingest/register` with `{network, sensors, ts?}`, using the same shapes as `network.json` and `sensors.json`. `sensors` must include `equipment_sensors` and `event_types`. Call it at startup and whenever the topology changes.
2. `POST /ingest/events` with `{events:[{type, ts, station?, vehicle?, line?, equipment?, door?, eta_s?, reason?}]}`. `type` must exist in `event_types`. State-changing types are `station.closed` / `station.reopened` (need `station`), `vehicle.breakdown` / `vehicle.recovered` (need `vehicle`), `station.equipment_fault` / `_restored` (need `equipment`) and `vehicle.door_fault` / `_restored` (need `vehicle` and `door`). Unknown stations, vehicles or equipment are rejected with 400. The server adds severity, vibration, text and metrics, so providers stay minimal. `ts` is epoch milliseconds.
3. `POST /ingest/snapshot` with `{ts, vehicles:[{id, line, state:'at_station'|'moving'|'broken', station?, from?, to?, destination?, progress?, seconds_left?}], arrivals:{stationId:[{vehicle, line, destination, eta_s, here}]}}`. Send it every 1 to 20 s. The server stores the latest one. Include the destination station ID for moving vehicles so `/approaching` can show their direction on multi-stop lines.

**Station messages (provider side).** Post them as events, with the text from the station or authority:
`{type:'station.message', ts, station, topic, text, text_el?, vehicle?, line?, platform?, destination?, door?, severity?:'info'|'ok'|'warn', ttl_s?}`.
`station`, `topic` and `text` are required (max 500 characters). `ttl_s` defaults to 300 (max 3600), so a provider that goes silent cannot leave a stale warning on the board. `severity` overrides the default `info`. To remove a message early post `{type:'station.message_cleared', ts, station, topic, vehicle?, door?}`. The virtual provider builds its messages from `message_templates` in `sensors.json`.

Errors: `{error: "..."}` with status 400 (bad data), 401 (key), 404, 409 (no provider registered yet).
