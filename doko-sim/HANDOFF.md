# Doko – HANDOFF (v2: virtual network)

Doko is a friendly helper for people who use public transport and rely on **visual and haptic** information instead of sound. First audience: deaf and hard-of-hearing riders. Second: riders with movement difficulties who need to know whether lifts and escalators work. The design should generalize to other disabilities.

## What changed from v1
Live ΟΑΣΑ data is not obtainable, so we no longer use it. There is no proxy, no telematics API and no scraping. Instead we simulate a **perfect virtual network** with ideal sensors. The old demo (`doko.html`, bus countdown cards, mascot art) is superseded by this project. Its design decisions below still apply to the real app.

## Architecture
```
 Provider (virtual network now; ΟΑΣΑ, STASY, ... later)
      |  POST /ingest/register, /ingest/events, /ingest/snapshot   (x-ingest-key)
      v
 Doko server  -- keeps current state + reliability metrics (faults, uptime, MTTR, MTBF)
      |  REST + Server-Sent Events   /api/v1/...
      v
 Rider app  -->  push + vibration + visual alerts
```
- **Provider adapters are the only part that changes** per transport authority. An adapter registers the network, posts minimal events and posts snapshots. `server/providers/virtual-provider.js` is the reference adapter and wraps `sim.js`.
- **The server owns the meaning.** Providers send raw facts (`vehicle.arrived`, `station.equipment_fault`). The server adds severity, vibration pattern, push flag, text and metrics from `event_types`.
- **The app talks only to the server** and never to a provider. Full endpoint reference: `API.md`.

## Status
- Working simulator, data files and Doko server. Nothing here is the rider-facing app yet.
- Tested end to end in Node: provider registers, events flow into the server, state and metrics update, REST and SSE endpoints answer, a bad ingest key is refused. The browser simulator UI was written but not yet checked by hand in a browser: do that first.

## Run the server and provider
```
node server/server.js                          # terminal 1: http://localhost:8080/api/v1
node server/providers/virtual-provider.js      # terminal 2: feeds the server (SPEED=5, CHAOS=0 stops random faults)
curl localhost:8080/api/v1/status
curl -N "localhost:8080/api/v1/stream?station=SYN,OMO"
```

## Run the visual simulator
Put the folder's files together, then:
```
python3 -m http.server 8000
```
Open http://localhost:8000. It must be served over http, because the page loads the JSON with `fetch`. The Baloo 2 font loads from Google Fonts; without internet a rounded system font is used.

## Files
| File | Purpose |
|---|---|
| `network.json` | **Contract for the back end.** Stations, lines, vehicles, transfers. |
| `sensors.json` | **Contract for the back end.** Equipment sensors, door sensors, event types with push and vibration patterns, plus the sample station messages (`message_templates`, `message_vocab`). |
| `sim.js` | Pure simulation engine, no DOM. Runs in the browser (`window.DokoSim`) and in Node (`require('./sim.js')`). |
| `index.html` | Graphical simulator: map, moving vehicles, station inspector, door panel, event feed. |
| `server/server.js` | **Doko server.** Zero dependencies, Node 18+. Ingest API, state, metrics, REST and SSE API. |
| `server/providers/virtual-provider.js` | Adapter that runs `sim.js` and pushes into the server. Template for real providers. |
| `API.md` | Complete API reference for the app and for provider authors. |
| `HANDOFF.md` | This file. |

## The network (`network.json`)
The downtown sample has 12 stops or interchanges on five lines, with two vehicles on each line. Omonia connects Metro Lines 1 and 2, Monastiraki connects Lines 1 and 3, and Syntagma connects Lines 2 and 3 and Tram T6. Syntagma's tram stop is grouped with the square interchange. Separate surface stops are linked by short walks at Syntagma, Akropoli and Syngrou-Fix.

| Line | Downtown stop order |
|---|---|
| Metro 1 | Monastiraki → Omonia |
| Metro 2 | Omonia → Panepistimio → Syntagma → Akropoli → Syngrou-Fix |
| Metro 3 | Monastiraki → Syntagma |
| Tram T6 | Syntagma → Zappeion → Vouliagmenis → Fix |
| Bus 040 | Syntagma (040) → Makrygianni → Syngrou-Fix (040) |

The routes are cropped to central Athens. The 040 shuttle uses the common stops in both directions and omits the southbound-only Filellinon stop. Each vehicle shuttles along its section in both directions with simulated timings, platform assignments, lift states and service disruptions. Stop coordinates are approximate. Walking durations and access conditions are scenario inputs.

Sources: [OASA network map](https://www.oasa.gr/wp-content/uploads/2023/04/Transport-for-Athens_tousrist_pocket_map_%CE%95%CE%9D.pdf), [OASA central connections](https://www.oasa.gr/en/visit-athens/access-to-points-of-interest-in-athens/), [STASY tram stop order](https://www.stasy.gr/en/timetables/tram/), [040 stop list](https://moovitapp.com/index/el/%CE%B4%CE%B7%CE%BC%CF%8C%CF%83%CE%B9%CE%B5%CF%82_%CF%83%CF%85%CE%B3%CE%BA%CE%BF%CE%B9%CE%BD%CF%89%CE%BD%CE%AF%CE%B5%CF%82-line-040-Athens_%CE%91%CE%B8%CE%B7%CE%BD%CE%B1-1822-3764753-199148414-2), and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) for rail stop coordinates reused from the trip planner.

- `shape` is a schematic polyline that contains every stop's `[x,y]` in order. `lat,lon` locate the stops for geographic maps.
- `travel_between_s` gives run time on each consecutive segment. When omitted the simulator uses `travel_s` for each segment. Every stop has the line's `dwell_s`.
- A vehicle's timetable phase is `(t + offset_s) mod cycle`, where the cycle covers both directions and their stops. Position and arrival estimates follow that phase.
- A transfer's `requires_equipment` lists the lifts that must be working for the modeled walk to be step-free.

## Sensors and events (`sensors.json`)
- **Equipment sensors:** each of the six metro stations has a sample lift and escalator, and the Zappeion and Fix tram stops each have a sample platform lift (`ramp_lift`, from the original Doko-Sim sensors). These are fictional equipment states.
- **Station and vehicle state:** a station is `open` or `closed`, a vehicle is `running` or `broken`, each with a free-text reason.
- **Door sensors:** per door, states `closed`, `open`, `fault`. Doors are open only while the vehicle dwells at a station. A jammed door shows `fault`.
- **Events** (`event_types`), each with `severity`, `push`, `vibrate` (ms pattern) and a text template:

| Type | Severity | Vibrate (ms) |
|---|---|---|
| `vehicle.approaching` (20 s before arrival) | info | 100, 80, 100 |
| `vehicle.arrived` | ok | 200, 100, 200 |
| `vehicle.departed` | info | none, no push |
| `vehicle.door_fault` | warn | 60, 40, 60, 40, 60, 40, 200 |
| `vehicle.door_restored` | ok | 300 |
| `station.message` / `station.message_cleared` | info (message can override) | none, no push |
| `station.equipment_fault` | warn | 80, 60, 80, 60, 80 |
| `station.equipment_restored` | ok | 300 |
| `station.closed` (station out of use, with reason) | warn | 120, 60, 120, 60, 400 |
| `station.reopened` | ok | 300 |
| `vehicle.breakdown` (whole vehicle, with reason) | warn | 400, 100, 400 |
| `vehicle.recovered` | ok | 300 |

Event object: `{ t, type, severity, push, vibrate, msg, vehicle?, line?, station?, equipment?, door? }`. `t` is simulated seconds.

**Station messages:** every station also has display/announcement messages about its vehicles (approaching, doors open + "Mind the gap", left + next arrival, breakdown, jammed door), in English and Greek. They come from `message_templates` and `message_vocab` in `sensors.json`, are generated by `sim.js` (`S.say`) and posted by the provider as `station.message` / `station.message_cleared` events. The server keeps the active ones (replace by key, expire at `valid_until`) and serves them at `GET /api/v1/messages`, `GET /api/v1/stations/:id/messages` and inside `GET /api/v1/stations/:id`. They are `push: false`: the alert events keep their vibration and push. The simulator's station panel lists them. See `server/API.md`.

**Approaching alerts (server):** `vehicle.approaching` events reach the app over SSE with `destination`, `destination_name` and `valid_until` (the server adds them; apps must ignore an event past `valid_until`). `GET /api/v1/approaching?within_s=&station=&line=&vehicle=` returns the same information as current state, for apps that wake up or reconnect. Both skip broken vehicles and closed stations. The stream and `/events` also accept `line=` and `type=` filters. Details and an app snippet are in `API.md`.

## Simulation API (`sim.js`)
```js
const sim = new DokoSim(network, sensors);
sim.on(fn)                    // subscribe to events
sim.step(dtSeconds)           // advance simulated time
sim.where(vehicle)            // {state:'dwell'|'move', at|from|to, p, rem, ph}
sim.xy(vehicle, where)        // map position
sim.eta(stationId)            // sorted [{vehicle, line, dest, eta, here}]
sim.setEquip(id, ok)          // break or fix a lift or escalator (emits an event)
sim.setDoor(vehicleId, n, ok) // jam or fix door n (1-based, emits an event)
sim.setStation(id, open, reason) // close or reopen a station: no stops, no arrivals, doors stay shut
sim.setVehicle(id, ok, reason)   // break down or recover a vehicle: it stands still and drops out of ETAs
sim.chaos = true              // random faults and repairs (equipment, doors, stations, vehicles)
```
Node example:
```js
const DokoSim = require('./sim.js');
const sim = new DokoSim(require('./network.json'), require('./sensors.json'));
sim.on(e => console.log(e.msg));
setInterval(() => sim.step(1), 1000);
```
A back-end person can wrap this in a WebSocket or SSE endpoint to feed the real app.

## Reliability metrics (collected by the Doko server)
The server records every outage with provider timestamps, for four kinds of thing: **stations** (closures), **vehicles** (breakdowns), **equipment** (lift/escalator faults) and **doors**. For each it keeps the count, total down time, uptime %, mean time to repair (MTTR), mean time between failures (MTBF) and a tally of reasons.

- "Which train breaks down most?" → `GET /api/v1/metrics/vehicles`, first row. Rolled up per line at `/metrics/lines`.
- "Which station is least reliable?" → `GET /api/v1/metrics/stations`, first row (closures plus equipment faults, with closure reasons).
- Collection by other tools: `GET /metrics` is Prometheus text format, so Prometheus or Grafana can scrape it with no custom code.
- The data is saved to `server/data.json` every 5 seconds. Real use needs a proper database and a retention policy.

## Design decisions to keep (for the rider app)
- **Tone:** playful and encouraging, never pitying. Errors say what is wrong. Doko is never sad.
- **Palette:** navy ink `#14213D`, sun yellow `#FFC93C`, teal `#12A594` (good), coral `#D8344A` (problem). Dark mode uses lighter variants. The simulator uses green, red and blue for Metro Lines 1, 2 and 3, a dashed purple line for T6, and a dotted orange line for 040.
- **Type:** Baloo 2 with a rounded system fallback.
- **Every alert needs at least two channels** (visual and haptic, plus push when allowed). Color is never the only signal: the simulator uses ✓ / ✕ / ⚠ with text.
- **Mascot variants wanted:** in a bus, in a metro, at an elevator, waving, with a bell, celebrating. The simulator has no mascot yet.

## What the real app must do
- Push notification and vibration when the rider reaches a station (`vehicle.arrived`, `vehicle.approaching`).
- Tell the rider about station problems (`station.equipment_fault`) and door problems (`vehicle.door_fault`).
- The simulator only displays what the app would send. It does not vibrate or push.

## Known issues and limits
0a. `GET /api/v1/metrics` `stations` changed shape in this version (one rich row per station, not per-equipment sums). Reasons for virtual faults are random labels. Metrics are cumulative since the server first saw the provider; there is no time-window filter yet.
0. Server: state and metrics live in memory with a JSON snapshot every 5 s. Metrics use provider timestamps, so a restarted virtual provider can briefly send timestamps earlier than the stored clock (delete `server/data.json` for a clean run). No push to closed apps yet.
1. Browser UI not yet hand-tested. Check keyboard use, small screens and dark mode.
2. Exactly 2 terminals per line. Intermediate stops need changes in `sim.js` (`where`, `xy`, `eta`).
3. Transfers are data only. No journey planner or step-free routing yet.
4. Time is simulated, not real. Speeds up to 60×.
5. The station panel re-renders the arrivals list twice a second. It is separate from the buttons, so focus is not lost, but a stricter approach would update text nodes only.
6. English UI with Greek station names. No i18n layer yet.
7. No persistence and no user-watched rides.
8. A broken lift is not yet checked against open transfers in the UI.

## Suggested next steps
1. Open the simulator and check it by hand.
2. Build the rider app against `API.md`: SSE stream, PWA with service worker, `navigator.vibrate` on Android.
3. Add real Web Push (VAPID) to the server. Today it only streams events, so the app must be open to receive them. This is the one thing still missing for "phone buzzes while the app is closed". Reuse the `vehicle.approaching` event and its `vibrate` / `valid_until` fields as the push payload.
4. Add step-free routing that reads `requires_equipment` and live equipment state (the server already exposes `step_free_now` per transfer).
5. Server hardening: auth on the read API, a real database for metrics instead of `data.json`, rate limits, provider state resync after a restart.
6. Add a stop picker, favorites and watched rides.
7. Real Doko artwork. Keep a single `doko(mood)` function so swapping it stays a one-function change.
8. Greek and English, a calm mode (fewer items, larger text), and a haptic-pattern customizer for deaf-blind users.
9. Test with real deaf, hard-of-hearing and wheelchair-using riders before polishing.

## Constraints from the original brief
- Work through visual and movement/vibration cues, not sound.
- Feel fun and uplifting, with a mascot.
- Generalize beyond hearing disabilities.
- The "must use the open ΟΑΣΑ API" constraint is dropped by decision: data comes from the virtual network.
