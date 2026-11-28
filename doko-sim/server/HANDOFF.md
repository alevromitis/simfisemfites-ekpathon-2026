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
- **The app talks only to the server** and never to a provider. Full endpoint reference: `server/API.md`.

## Status
- Working simulator, data files and Doko server. Nothing here is the rider-facing app yet.
- Tested end to end in Node: provider registers, events flow into the server, state and metrics update, REST and SSE endpoints answer, a bad ingest key is refused.
- Sat 28/11 afternoon (claude-desktop, for Ορέστης): checked by hand in a browser and in Node 24, then fixed:
  - **Server:** `server/data.json` held a test run's state, so a fresh checkout started with a broken Syntagma escalator and 3 jammed doors that never cleared. It is now untracked (`.gitignore`). The provider also sends what is broken with `/ingest/register`, and the server corrects whatever it remembers differently with ordinary events.
  - **Server:** door metrics could report negative uptime; a batch with one bad event was half applied; `SIGTERM` lost the last 5 s.
  - **Provider:** continues the server's clock after a restart, waits for the server, re-registers when the server restarted without its data file, and steps in 1 s slices.
  - **Simulator page:** station buttons were hidden from screen readers (inside `role="img"`); keyboard focus was lost after every door or lift click; white text on the tram green and bus orange failed contrast (2.8:1), as did the yellow focus ring in light mode (1.4:1); the event feed announced every arrival to screen readers; "Neo Faliro" was cut off; the header broke on phones.
  - **Simulator page, new:** a station picker next to the map, and a Transfers list that says when a broken lift makes a walk not step-free (the map line turns red too).
  - Verified: keyboard only, 375 px phone width, light and dark, 60× with random faults (UI state matched the engine), Node checks for resync, restarts and metrics. Not done: automated axe-core scan, screen reader run, real phones.

## Run the server and provider
From `doko-sim/`:
```
node server/server.js                          # terminal 1: http://localhost:8080/api/v1
node server/providers/virtual-provider.js      # terminal 2: feeds the server (SPEED=5, CHAOS=0 stops random faults)
curl localhost:8080/api/v1/status
curl -N "localhost:8080/api/v1/stream?station=SYN,OMO"
```
Either can start first: the provider waits for the server. State is kept in `server/data.json`, which git ignores. Delete it for a clean run.

## Run the visual simulator
From `doko-sim/`:
```
python3 -m http.server 8000
```
Open http://localhost:8000. It must be served over http, because the page loads the JSON with `fetch`. The Baloo 2 font loads from Google Fonts; without internet a rounded system font is used.

## Files
| File | Purpose |
|---|---|
| `network.json` | **Contract for the back end.** Stations, lines, vehicles, transfers. |
| `sensors.json` | **Contract for the back end.** Equipment sensors, door sensors, event types with push and vibration patterns. |
| `sim.js` | Pure simulation engine, no DOM. Runs in the browser (`window.DokoSim`) and in Node (`require('./sim.js')`). |
| `index.html` | Graphical simulator: map, moving vehicles, station inspector, door panel, event feed. |
| `server/server.js` | **Doko server.** Zero dependencies, Node 18+. Ingest API, state, metrics, REST and SSE API. |
| `server/providers/virtual-provider.js` | Adapter that runs `sim.js` and pushes into the server. Template for real providers. |
| `server/API.md` | Complete API reference for the app and for provider authors. |
| `HANDOFF.md` | This file. |

## The network (`network.json`)
8 stations, 4 lines, 8 vehicles. Every line has exactly 2 terminal stations and vehicles shuttle A→B→A.

| Line | Mode | Stations (in order) | Travel | Dwell | Doors | Vehicles |
|---|---|---|---|---|---|---|
| M1 | metro | OMO Omonia → SYN Syntagma | 120 s | 20 s | 6 | M1-01, M1-02 |
| T1 | tram | ZAP Zappeio → FAL Neo Faliro | 200 s | 25 s | 4 | T1-01, T1-02 |
| P1 | suburban (Προαστιακός) | ANL Ano Liosia → LAR Larissis | 260 s | 30 s | 6 | P1-01, P1-02 |
| B1 | bus | PAN Panepistimio → VOU Vouli | 150 s | 15 s | 3 | B1-01, B1-02 |

Shape of the data:
```js
station  = { id, name, name_el, mode, x, y, lat, lon, platforms[], lines[] }
line     = { id, mode, name, color, stations:[A,B], shape:[[x,y]...], travel_s, dwell_s, doors, vehicles:[{id, offset_s}] }
transfer = { from, to, walk_s, step_free, requires_equipment:[equipmentIds] }
```
- `x,y` are schematic map units on a 900×560 canvas. `lat,lon` are approximate and only for future geolocation.
- `shape` is the track polyline from `stations[0]` to `stations[1]`.
- A line's cycle is `2 × (travel_s + dwell_s)`. A vehicle's phase is `(t + offset_s) mod cycle`, so positions are deterministic and need no stored state.
- `requires_equipment` ties a step-free transfer to lifts. If any listed item is in fault, that transfer is not step-free. Routing code should check this. The server exposes it as `step_free_now`, and the simulator's station panel shows it.

## Sensors and events (`sensors.json`)
- **Equipment sensors:** 10 items (elevator, escalator, ramp_lift) with state `ok` or `fault`. Metro and suburban stations have an elevator and an escalator, tram stops a platform lift, bus stops nothing.
- **Door sensors:** per door, states `closed`, `open`, `fault`. Doors are open only while the vehicle dwells at a station. A jammed door shows `fault`.
- **Events** (`event_types`), each with `severity`, `push`, `vibrate` (ms pattern) and a text template:

| Type | Severity | Vibrate (ms) |
|---|---|---|
| `vehicle.approaching` (20 s before arrival) | info | 100, 80, 100 |
| `vehicle.arrived` | ok | 200, 100, 200 |
| `vehicle.departed` | info | none, no push |
| `vehicle.door_fault` | warn | 60, 40, 60, 40, 60, 40, 200 |
| `vehicle.door_restored` | ok | 300 |
| `station.equipment_fault` | warn | 80, 60, 80, 60, 80 |
| `station.equipment_restored` | ok | 300 |

Event object: `{ t, type, severity, push, vibrate, msg, vehicle?, line?, station?, equipment?, door? }`. `t` is simulated seconds.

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
sim.chaos = true              // random faults and repairs
```
Node example:
```js
const DokoSim = require('./sim.js');
const sim = new DokoSim(require('./network.json'), require('./sensors.json'));
sim.on(e => console.log(e.msg));
setInterval(() => sim.step(1), 1000);
```
A back-end person can wrap this in a WebSocket or SSE endpoint to feed the real app.

## Design decisions to keep (for the rider app)
- **Tone:** playful and encouraging, never pitying. Errors say what is wrong. Doko is never sad.
- **Palette:** navy ink `#14213D`, sun yellow `#FFC93C`, teal `#12A594` (good), coral `#D8344A` (problem). Dark mode uses lighter variants. Line colors in the simulator: M1 blue, T1 green, P1 purple, B1 orange.
- **Type:** Baloo 2 with a rounded system fallback.
- **Every alert needs at least two channels** (visual and haptic, plus push when allowed). Color is never the only signal: the simulator uses ✓ / ✕ / ⚠ with text.
- **Mascot variants wanted:** in a bus, in a metro, at an elevator, waving, with a bell, celebrating. The simulator has no mascot yet.

## What the real app must do
- Push notification and vibration when the rider reaches a station (`vehicle.arrived`, `vehicle.approaching`).
- Tell the rider about station problems (`station.equipment_fault`) and door problems (`vehicle.door_fault`).
- The simulator only displays what the app would send. It does not vibrate or push.

## Known issues and limits
0. Server: state and metrics live in memory with a JSON snapshot every 5 s. Metrics and event `ts` use provider time, which runs SPEED times faster than the wall clock, so the app must not compare `ts` with `Date.now()`. No push to closed apps yet.
1. The simulator map is a fixed 900×560 drawing. On phones it scrolls sideways inside its box; the station picker is the easier way in.
2. Exactly 2 terminals per line. Intermediate stops need changes in `sim.js` (`where`, `xy`, `eta`).
3. Transfers are data only. No journey planner or step-free routing yet.
4. Time is simulated, not real. Speeds up to 60×.
5. The station panel re-renders the arrivals list twice a second. It is separate from the buttons, so focus is not lost, but a stricter approach would update text nodes only.
6. English UI with Greek station names. No i18n layer yet.
7. No persistence and no user-watched rides.

## Suggested next steps
1. Build the rider app against `server/API.md`: SSE stream, PWA with service worker, `navigator.vibrate` on Android. Note: the repo already has a rider app in `src/doko-live/` (Python server, Greek and English, its own simulated sensors in `sensors.py`). It does not talk to this server yet, so decide as a team whether to point it here or build a new one.
2. Add real Web Push (VAPID) to the server. Today it only streams events, so the app must be open to receive them.
3. Add step-free routing that reads `requires_equipment` and live equipment state (the server already exposes `step_free_now` per transfer).
4. Server hardening: auth on the read API, a real database for metrics instead of `data.json`, rate limits.
5. Add a stop picker, favorites and watched rides to the rider app.
6. Real Doko artwork. Keep a single `doko(mood)` function so swapping it stays a one-function change.
7. Greek and English, a calm mode (fewer items, larger text), and a haptic-pattern customizer for deaf-blind users.
8. Test with real deaf, hard-of-hearing and wheelchair-using riders before polishing.

## Constraints from the original brief
- Work through visual and movement/vibration cues, not sound.
- Feel fun and uplifting, with a mascot.
- Generalize beyond hearing disabilities.
- The "must use the open ΟΑΣΑ API" constraint is dropped by decision: data comes from the virtual network.
