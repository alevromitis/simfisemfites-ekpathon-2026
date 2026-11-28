# Doko virtual sensors

**Scope (Sat 28/11):** the team decided that Doko's demo works only with **virtual, hypothetical sensors**.
- Gamification (points, ranks, leaderboards, "you helped N riders") is **out of scope**.
- Rider reports stay as an extra, next to the sensors, for problems no sensor can catch.

The code is [src/doko-live/sensors.py](../src/doko-live/sensors.py), and the **Sensors** page is [static/js/views/sensors.js](../src/doko-live/static/js/views/sensors.js). Run it with `python3 src/doko-live/server.py --demo` (see the [demo guide](../src/doko-live/README.md)).

## Why sensors

What deaf and hard-of-hearing riders miss is information that is only spoken or only heard ([doko-research.md](doko-research.md)):
- the next-stop and "train held" announcements;
- the STOP bell;
- station announcements about broken lifts or closed exits.

Riders can't fill that gap reliably: the crowd is thin ([doko-crowdsourcing.md](doko-crowdsourcing.md)). The vehicles and stations already produce this information electronically. The sensors show what Doko does once the operators share it.

**Hypothetical means:** none of these feeds exist publicly in Athens today. On 27/11, ΟΑΣΑ had live bus positions, and STASY had a lift-only web page with no escalators and no metro arrivals.

## The four sensors

| Sensor | In reality it could be | What the rider gets in Doko | Demo |
|---|---|---|---|
| **Lift and escalator status** | The fault signal every lift and escalator controller already has, sent out instead of waiting for a web page to be updated | Status of every lift **and escalator**, a time "since" for each fault, alerts when a watched station changes, and a combined status next to rider reports | 5 sample stations of line 3, 2 lifts and 2 escalators each. A Syntagma lift is out from the start. |
| **Announcement capture** | The text sent out by the public address system itself: the driver's console, the train's automatic announcements, the station desk. **No microphone and no recording of passengers.** | Every spoken announcement as text. Routine ones ("Next stop: …", "doors open on the right") appear during a ride. Service ones (held train, temporary stop, broken escalator) alert anyone watching the line or station. | Buses, trains and 2 stations announce in Greek and English. |
| **Train position** | Beacons in the tunnel, or the signalling system that already knows which section each train occupies | Metro arrival times per station and direction (none exist today), "stopped in the tunnel between X and Y", and a ride that follows the train **with no GPS underground** | 6 trains on 5 stations. Signals hold a following train in the station while the section ahead is occupied. |
| **Bus screen, doors and STOP** | The bus's on-board computer, which already sends GPS to ΟΑΣΑ | Whether the next-stop screen works, whether the doors are open, whether someone pressed STOP (the bell is a sound). Arrivals and positions come from the buses too. | 4 buses on line 901. Bus 102's screen is dark. |

## What a rider can do in the demo

- **Ride with the vehicle's sensors** (Sensors page): pick the bus or train you're on and your stop.
  - **Get ready:** on a bus it says whether a stop was requested, for example "Nobody has requested a stop: press STOP". On a train it says which side the doors open on.
  - **Get off now:** when the doors open at your stop.
  - The tray shows stops left, the next stop, STOP, the screen and the last announcement as text. Service announcements on that vehicle alert you.
  - The ride ends when the vehicle leaves your stop.
- **Alert me about every event** on metro line 3 or bus 901.
- **Alert me** for the next train at a station in one direction. It works like the bus alert, using the settings' "how early".
- **Alert me about changes** for a station on Metro lifts: its lift and escalator changes and its station announcements.
- Several events at the same moment arrive as one alert, one line each. Each event alerts once, even if a ride and a watch both match it.

## The script, and the presenter controls

A 12-minute loop starts when the server starts:

| Minute | Event |
|---|---|
| 0:40 | Syntagma station announcement about its broken lift |
| 2:00 | Evangelismos escalator to the exit breaks, plus a station announcement |
| 4:00 | A train is held in the tunnel for about 100 s, with an on-board announcement, then released |
| 5:30 | Bus 901 driver: Vasilissis Sofias is served from a temporary stop |
| 7:00 | Evangelismos escalator is repaired |
| 9:00–11:00 | Megaro Moussikis lift breaks, then is repaired |

**Presenter controls** at the bottom of the Sensors page make the same events happen on cue:
- break or fix the Evangelismos escalator or lift;
- hold a train;
- play the driver announcement;
- turn bus 101's screen off or on.

**Pitch sequence (about 60 s):**
1. On the phone, open **Sensors** and turn on **Alert me about every event: metro line 3**.
2. Start a train ride to the next station.
3. On the laptop, press **Hold a train in the tunnel**. Within 20 s the phone flashes and vibrates: "Train … stopped in the tunnel between … and …" and the announcement as text.
4. Then come "Get ready… doors on the right" and "Get off now".

## Design decisions

- **Sensors first, riders second.** On the lifts page, rider reports sit next to the sensor reading and are labelled "Rider report, not confirmed". The seeded escalator report at Syntagma shows riders and sensors disagreeing.
- **Clearly hypothetical.** Every demo page carries a banner saying so. The Sensors page repeats it, and the footer says "the sensors are hypothetical".
- **The demo uses sensors only.** It makes no ΟΑΣΑ or STASY request. The ΟΑΣΑ announcements page is hidden in the demo, because speaker announcements replace it.
- **Live mode is unchanged:** live ΟΑΣΑ and STASY data, no Sensors page.
- **Privacy:** announcement capture takes the text from the announcement system itself, never from a phone's microphone. The demo stores no rider data on the server apart from the existing in-memory rider reports.
- **Running times are shortened** (70 s between bus stops, 90 s between stations), so things happen during a 3-minute pitch.

## API (demo only)

- `GET /api/sensors?since=<event id>` returns every reading:
  - `metro`: stations with the next 3 trains each way, and station status;
  - `trains`, `buses`: phase, position, doors, door side, STOP, screen, held time, coordinates;
  - `routes`, `equipment`;
  - `events` after `since`, or the 30 most recent service events without it.
- Event ids start again at 1 when the server restarts. The app then takes the current events as its baseline and doesn't alert about them.
- `POST /api/sensors/trigger {"action": "escalator" | "lift" | "hold" | "announce" | "screen"}` is for the presenter controls. Like rider reports, it accepts writes only from Doko's own page or the phone app.
- In the demo, the existing `/api/lifts` and the ΟΑΣΑ-shaped `getStopArrivals` and `getBusLocation` answers are built from the same sensors. Lift items gain `kind`, `nameEn` and `since`, and stations gain the status `escalator`.

## Not built

- Real feeds from ΟΑΣΑ or STASY. They are the ask for a pilot: lift and escalator status, the announcement text, train positions.
- Announcements in Greek Sign Language (video); only text and icons today.
- A metro ride in [mobile/](../mobile/README.md)'s offline metro finder; it still uses its timer and taps.
- Automated accessibility checks (axe-core) on the new Sensors page. Browser checks were done (see [STANDARDS.md](../src/doko-live/STANDARDS.md)).
