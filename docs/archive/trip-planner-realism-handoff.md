# Handoff: a more realistic trip planner (real Athens network)

The original handoff below records a prototype built and tested on top of `3ed7517`.
The implementation now lives in `athens-network.ts`, `planner.ts`, and `TripPlanner.tsx` at the repository root.
See [application QA](../doko-application-qa.md) for verification of the implemented planner.

## Goal

The trip planner (`planner.ts`, `TripPlanner.tsx`) plans on the simulator's toy network: 8 stations, and 4 lines
with 2 stations each. The user wants it more realistic, with
[OASA's network page](https://www.oasa.gr/en/oasa-network/) as the reference.

## What the reference gives (OASA pages, read 2026-11-29)

The main network page has almost no facts: just links and a map at oasa.maps.arcgis.com. The useful facts came from
its subpages:

- **Operators:** OSY runs buses and trolleybuses. STASY runs Metro 1, 2 and 3 and the tram. TRAINOSE runs the
  Proastiakos (suburban rail); its Magoula – Piraeus – Koropi part takes urban tickets.
- **Airport:** Metro 3 trains to the airport every 30 minutes. Express buses run 24 hours:
  - X95 Syntagma – Airport, about 60 min
  - X96 Piraeus – Airport, about 90 min
  - X97 Elliniko – Airport, about 45 min
  - X93 Kifissos bus terminal – Airport, about 65 min
- **Saturdays:** service runs all night on Metro 2 and 3, tram T6 and T7, and 11 bus lines. Metro 2 and 3 also run
  late on Friday nights.
- **Fares:**

  | Ticket | Full | Reduced |
  |---|---|---|
  | 90-minute ticket (all modes in the urban zone) | €1.20 | €0.50 |
  | Airport metro/train ticket (also covers the rest of the 90 minutes) | €9.00 | €4.50 |
  | Airport metro ticket, from Pallini, Kantza or Koropi | €5.50 | €2.70 |
  | Airport express bus | €5.50 | €2.70 |

  Contactless bank cards pay the full fares.
- **Not given on these pages:** metro and tram headways, station counts, or lift data.

## Design (done and tested in the scratchpad)

### 1. NEW `athens-network.ts`: the real network as data, plus helpers

- **Sources:** station positions and stop order come from OpenStreetMap through Overpass (route relations M1 445858,
  M2 3095900, M3 445945, T6 3648688, T7 6792078, A1 8467445, A2 8467443, A4 8467515). Show the attribution: ODbL.
- **Size:** 136 stations, 13 lines, and 12 walking links between nearby stops.
  - Metro: M1 Piraeus – Kifissia; M2 Anthoupoli – Elliniko; M3 Dimotiko Theatro – Doukissis Plakentias.
    `M3A` is a separate line for the airport branch, with its 30-minute headway.
  - Tram: T6 Syntagma – Pikrodafni; T7 Akti Poseidonos – Asklipiio Voulas.
  - Suburban: A1 Piraeus – Airport; A2 Ano Liosia – Airport; A4 Piraeus – Magoula. A4 continues to Kiato but is cut
    at Magoula, the end of the urban-ticket zone.
  - Airport buses: X93, X95, X96, X97, with the OASA ride times.
- **Interchanges are one station:** stops with the same Greek name within 700 m merge into one station, for
  example Piraeus (M1/M3/A1/A4/X96), Syntagma (M2/M3/T6) and Larissa (M2/A1/A4). Stops 450 m apart or less get a
  walking transfer, for example Faliro M1 ↔ Neo Faliro T7.
- **Simulator stations keep their ids** (OMO, SYN, ZAP, FAL, ANL, LAR, PAN, VOU), so live lifts, closures and demo
  faults still apply. `athensTopology(server)` takes station names and equipment from the server.
- **Simulator lines stand in for real ones** (`sim_line`), so their breakdowns affect a real line:

  | Simulator line | Real line |
  |---|---|
  | M1 | Metro 2 |
  | T1 | Tram T6 |
  | P1 | Suburban A4 |

  Simulator bus B1 has no real counterpart. VOU becomes the X95 stop at Syntagma.
- **Per-line data:**
  - `headway_s`: typical daytime estimates. M1 8 min; M2 and M3 5 min; M3A 30 min (OASA); trams 10 min;
    Proastiakos 60 min; X95 15, X96 20, X97 and X93 30.
  - `segment_s`: ride time per pair of neighbouring stations. It is the distance × 1.15 at cruise speed, plus dwell
    time. Metro runs at 13–14 m/s with 30 s dwell, tram at 6.5 m/s with 20 s, and trains at 20 m/s with 45 s.
    Gaps over 3 km run 1.6× faster, which is the Attiki Odos airport branch.
  - `hours`, plus `sat_24h` and `late_fri_sat`.
- **Per-station data:** `access_s` is the time from the street or another platform to the platform. Interchanges
  150 s, metro and train 90, tram 30, bus 15, airport 240.
- **Helpers:**
  - `rideSeconds` gives the ride time between two stations.
  - `towards` gives the terminal a rider heads towards (for "towards Kifissia"). Not yet used in the UI.
  - `runsAt` and `hoursText` handle service hours.
  - `routeFare` applies the fare rules above and flags a second ticket when the last boarding is more than 90
    minutes after the first.
  - `networkSources` holds the attribution line in English and Greek.
- **Resulting times look realistic:**

  | Trip | Time | Fare |
  |---|---|---|
  | Syntagma → Airport | 57 min (40 min ride + 15 min average wait) | €9 |
  | Piraeus → Kifissia | 54 min | €1.20 |
  | Omonia → Elliniko | 26 min | €1.20 |
  | Pallini → Airport | 40 min | €5.50 |
  | Kifissia → Asklipiio Voulas | about 1 h 54 min | €1.20 |

### 2. `planner.ts` changes (patch: 223 lines)

- `NetStation` gains `access_s?` and `live?`, `LiveState` gains `at?` (the time of travel), and the ride leg
  gains `access?`.
- `service(line)` gives the headway and ride time. On a real line, each stopped stand-in vehicle stretches the
  headway. A line with no vehicles listed counts as running.
- `notRunning(live)`: lines outside their hours are left out of routing. The "usual route" is planned at the same
  time of day.
- **Step-free:** a rider who needs step-free access can't board at a station whose lifts are out, so changing lines
  there is blocked. `issues()` adds "changing lines at X is not step-free". `touches()` now returns `changes`.
- **Breakdowns:** on a real line, they're matched through `sim_line`. The text says "a train has stopped
  (reason)" instead of naming simulator vehicles like M1-01. All new text is `L('en','el')`.
- `options()` drops non-choices: getting off and back on the same line, and a transfer that isn't between two
  rides.

### 3. `i18n.ts` (patch: 13 lines)

`lineName()` returns `name_el` when a line has one, so Greek shows "Γραμμή 2" or "Λεωφορείο X95" instead of
"Μετρό M3A".

## Still to do

1. Land `athens-network.ts`, `planner.ts` and `i18n.ts` from the scratchpad. In `App.tsx`, change the planner
   line to `const planner = useMemo(() => new Planner(athensTopology(topology)), [topology])`. Planning then
   works before the server answers too.
2. **`TripPlanner.tsx` (not started):**
   - Show the fare per option from `routeFare`, in full and reduced, with the second-ticket note.
   - Say "towards <terminal>" in each ride step. Deaf riders read the destination on the platform signs.
   - Count `leg.access` in the step text ("walk to the platform").
   - List the lines not running now, with `hoursText`.
   - Show `networkSources` under the map.
   - Show "Show the board" and the live lift status only for stations the server reports (`live`). Other stations
     must say "no live lift data", not "step-free".
   - Sort the station list by name, and limit the demo "closed stations" list to live stations.
3. Check `NearbyStations`. The "far from Doko's simulated network" text no longer fits.
4. Run checks: `tsc`, `vite build`, the headless trips, the browser at 320 px, and axe. Then update the README
   planner paragraph and `docs/doko-source-review.md` if it mentions the planner.
5. The rpi stack's `sync-src.sh` and Dockerfile file list need `athens-network.ts` before the next
   `make deploy`. Then redeploy before the 13:30 freeze.

## Limits to say out loud

- Frequencies and ride times are estimates, not OASA timetables. OASA has no open GTFS feed that Doko uses.
- Live lift data exists only for the 8 simulator stations. Every other station is assumed step-free (Athens metro
  stations have lifts), but there's no live data for them.
- Only the airport express buses are modelled. City buses and trolleybuses are not, so trips the metro or tram
  doesn't reach end in long walks.

## Where the work is

The work files are in [`docs/archive/trip-planner-realism/`](trip-planner-realism/):

| File | What it is |
|---|---|
| `athens-network.ts` | The new file. It goes in the repo root, next to `planner.ts`. |
| `planner.patch`, `i18n.patch` | Diffs against `3ed7517`. From the repo root, run `git apply docs/archive/trip-planner-realism/planner.patch docs/archive/trip-planner-realism/i18n.patch` (checked: both apply cleanly). |
| `plan-test.ts` | Headless trip checks. With the other files applied, copy it to the repo root, run `npx esbuild plan-test.ts --bundle --platform=node --outfile=/tmp/plan-test.cjs && node /tmp/plan-test.cjs`, then delete the copy. |
| `gen.py`, `stops.json` | `python3 -I gen.py stops.json` regenerates the network data as `athens.json` from the OSM stop lists. The data arrays in `athens-network.ts` (`stations`, `lines`, `transfers`) are that JSON, one object per line. |

Copying `athens-network.ts` to the root is safe before the rest lands: `tsconfig.json` and Vite only include files
that `App.tsx` imports.
