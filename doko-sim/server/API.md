# Doko server API (v1)

Base URL `http://localhost:8080`. JSON everywhere. CORS is open so a web app or PWA can call it directly.
Run: `node server/server.js` (Node 18+, no dependencies). Env: `PORT` (8080), `INGEST_KEY` (`dev-key`), `DATA_FILE`.
Demo provider: `node server/providers/virtual-provider.js` (env: `DOKO_URL`, `INGEST_KEY`, `SPEED` (5), `CHAOS=0` to turn off random faults).
Delete `server/data.json` to reset metrics and state.

## Read API (for the rider app)
| Endpoint | Returns |
|---|---|
| `GET /api/v1` | Self-description and endpoint list |
| `GET /api/v1/health` | `{ok, provider_registered, data_as_of, last_snapshot, events}` |
| `GET /api/v1/network` | `{network, equipment_sensors, event_types}`. `event_types` carries the vibration patterns and text templates the app should use. |
| `GET /api/v1/stations` | Short list: id, name, mode, lines, `step_free_ok`, `equipment_out` |
| `GET /api/v1/stations/:id` | Station, every lift/escalator with `ok`, `step_free_ok`, next `arrivals`, per-equipment `metrics` |
| `GET /api/v1/vehicles` | Latest position of each vehicle plus `doors_jammed` |
| `GET /api/v1/transfers` | Walking links with `step_free_now` (false if a required lift is out) |
| `GET /api/v1/status` | Everything broken right now: `equipment_out[]`, `doors_jammed[]` |
| `GET /api/v1/events?since=<id>&limit=&station=A,B&vehicle=X` | Recent events, oldest first |
| `GET /api/v1/stream?station=A,B&vehicle=X` | **Server-Sent Events**, event name `doko`. Supports `Last-Event-ID` or `?since=` to catch up. |
| `GET /api/v1/metrics` | Reliability: per equipment, per door, per station |

Typical rider flows:
- **"Tell me when I reach a station":** open `stream?vehicle=M1-01`, handle `vehicle.arrived` and `vehicle.approaching`.
- **"Warn me about my stations":** open `stream?station=SYN,OMO`, handle `station.equipment_fault`.
- Each event already has `severity`, `push`, `vibrate` (ms pattern) and a rendered `msg`. The app only needs to display and vibrate.

### Event
```json
{ "id": 79, "ts": 1795867946854, "type": "vehicle.arrived", "severity": "ok", "push": true,
  "vibrate": [200,100,200], "vehicle": "B1-01", "line": "B1", "station": "VOU", "msg": "B1-01 arrived at Vouli" }
```
Equipment events also carry `equipment` and `label`. Door events carry `door` (1-based). Approaching events carry `eta_s`.

### Metrics record
`{id, faults, repairs, down_ms, observed_ms, uptime_pct, mttr_ms, mtbf_ms, down_now}`. All times are in milliseconds of provider time, so they stay consistent when the virtual network runs faster than real time.

## Ingest API (for providers)
Every call needs header `x-ingest-key`. A provider is any program that does these three things. Nothing else in the server is specific to the virtual network.

1. `POST /ingest/register` with `{network, sensors, ts?, state?}`, using the same shapes as `network.json` and `sensors.json`. `network` must include `stations[]` and `lines[]`; `sensors` must include `equipment_sensors[]` and `event_types`. Call it at startup and whenever the topology changes.
   - `state` is optional but recommended: `{equipment_out:[equipmentId], doors_jammed:[{vehicle, door}]}`, everything broken right now. The server compares it with what it remembers (for example from `data.json` after a restart) and corrects each difference with an ordinary `*_fault` or `*_restored` event, so metrics and listening riders stay in step.
   - Answer: `{ok, stations, equipment, resynced}`, where `resynced` counts the correcting events.
2. `POST /ingest/events` with `{events:[{type, ts, station?, vehicle?, line?, equipment?, door?, eta_s?}]}`. `type` must exist in `event_types`. The server adds severity, vibration, text and metrics, so providers stay minimal. `ts` is epoch milliseconds and must not go backwards: after a restart, continue from `data_as_of` in `GET /api/v1/health`. A batch is all or nothing: if one event is invalid, none is applied.
3. `POST /ingest/snapshot` with `{ts, vehicles:[{id, line, state:'at_station'|'moving', station?, from?, to?, progress?, seconds_left?}], arrivals:{stationId:[{vehicle, line, destination, eta_s, here}]}}`. Send it every 1 to 20 s. The server stores the latest one.

Errors: `{error: "..."}` with status 400 (bad data), 401 (key), 404, 409 (no provider registered yet; register again).
