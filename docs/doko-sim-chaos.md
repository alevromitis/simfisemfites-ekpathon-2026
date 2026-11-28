# doko-sim chaos test: what breaks, and for whom

Sat 28/11, about 16:00–16:30, by claude-desktop for Ορέστης. We ran fault-injection ("chaos engineering") experiments against [doko-sim](../doko-sim/server/HANDOFF.md) at commit `9588e22`.
- **Nothing in doko-sim was changed.** The real server and the real virtual provider ran unmodified under Node 24, at `SPEED=10` and `CHAOS=0`, while a test harness broke things around them.
- Every "measured" item below comes from those runs. Items marked "platform behaviour" or "estimate" were not tested.

> **Status, 16:45:** at 16:09 Evan pushed `ca652d5`, which replaced doko-sim with his earlier copy plus new features (station closures, breakdowns, more metrics). That removed the 14:40 fixes from `f7d7866`. We re-ran the tests on `ca652d5` without editing anything. The results are in [doko-sim-note-for-evan.md](doko-sim-note-for-evan.md), with the fixes we suggest. On Ορέστης's call, the fixes are left to Evan. File and line links below refer to `9588e22` (`git show 9588e22:doko-sim/<file>`), so they may be off by a few lines in today's files.

## The short version

**With no faults, the system works.** All 13 events reached a listening rider, in order, 0.39–0.44 s after a lift or door changed. The server's view matched the virtual world exactly.

**Under faults, it fails in ways the rider can't see:**

1. **Any outage between provider and server leaves lifts wrong, with no end.** After a 7 s network drop, blackhole or HTTP 503, the server still said the Syntagma lift worked while it was broken, and it said "step-free" for Syntagma→Zappeio. Nothing corrects it until that lift changes again. → I1
2. **A server crash does the same, and reuses event numbers.** 9 events vanished; 8 new events got numbers riders had already seen; two broken lifts showed as working. → I4
3. **When the provider dies, nothing says so.** 22 s later the health check was `ok`, arrival times were frozen ("M1-01 in 112 s"), and the stream kept sending heartbeats. → I3
4. **"Works again" alerts for lifts nobody fixed**, after a provider restart or with two providers running. → I5, I6
5. **Two step-free transfers are wrong in the data**: Omonia→Panepistimio and Syntagma→Vouli stay step-free when the metro lift is out. → W2
6. **Combining stream filters silently drops alerts.** A rider following "my train + my station" never hears about the lift or a jammed door. → I7
7. **The random-fault mode isn't realistic.** On average 5 of the 10 lifts and escalators are broken (reality: about 4 lifts in 100), and one station produces 68 alerts an hour. → I9
8. **doko-sim doesn't model what deaf riders actually miss.** It has no event for closures, trains not stopping, held trains or emergencies. → D1
9. **Anonymous stream clients can lock out the provider**, and riders whose phone stops reading (in a tunnel) make server memory grow. → I8

**Why this matters more for Doko than for most apps:** a hearing rider who gets a frozen arrival time hears the platform announcement. A rider who walks takes the stairs when the app wrongly says the lift works. The riders Doko is for are the ones with no second channel, so Doko's failures land hardest on them.

## How the test worked

Three small Node files, no dependencies, outside the repo for now:
- **Truth hook.** It is preloaded into the unmodified provider with `node -r`. It reads the provider's own simulator as ground truth, records every event it emitted and every request it sent, and breaks lifts and doors on command.
- **Fault proxy.** It sits between provider and server and can drop connections, blackhole requests (accept, never answer), answer HTTP 503, or delay each request at random.
- **Runner.** For each experiment it does four things:
  - starts a fresh server and provider, with the data file in a temp folder;
  - listens on the SSE stream like a rider app;
  - compares the server's `GET /status` with the truth;
  - counts lost and out-of-order events.

**Steady state we expect:** every lift and door the world reports broken is broken on the server; every event reaches a listening rider once, in order, within a second; and when data stops, someone can tell.

## Experiments and results

| # | Fault injected | Result | Evidence |
|---|---|---|---|
| 1 | None (baseline) | Pass | 13/13 events delivered, 0 out of order, alert latency 0.39–0.44 s, server state = truth. |
| 2 | Provider→server connections reset for 7 s; a lift and a door break meanwhile | **Fail** | 6 of 6 events lost. 7 s after recovery the server still says the Syntagma lift and door 2 of M1-02 work, and Syntagma→Zappeio is step-free. The provider did not re-register. |
| 3 | Blackhole for 7 s | **Fail** | Same as #2, plus 10 provider requests still hanging: the provider has no request timeout. |
| 4 | Server answers HTTP 503 for 7 s | **Fail** | Same as #2. |
| 5 | Random delay 0–2 s per request; 6 lifts and doors flap and end broken | **Fail** | 3 of 6 ended "working" on the server while broken. 20 of 108 events were stored out of time order. Station arrival data went back in time 4 times in 173 polls. |
| 6 | Server killed (`kill -9`), back after 3 s; one lift broke just before, one during | **Fail** | The server had reached event 21 and restarted at 12. 8 new events reused numbers 13–20 ("13 T1-01 arrived at Neo Faliro"). `GET /events?since=21` returned nothing. Both lifts shown as working. The provider did not re-register. |
| 7 | Server restarted with its data file deleted; a lift broke during the downtime | Partial | Good: the provider re-registered and the server state was corrected. Bad: numbering restarted at 1, so the reconnected rider never got the "Syntagma lift out" alert, and 7 of the 12 events it then got carried numbers it had already seen. |
| 8 | Provider killed | **Fail** | After 22 s: health `ok`, `provider_registered: true`. Syntagma arrivals were identical at 1 s and 22 s. The stream sent a heartbeat and 0 events. `arrivals_as_of` was 2.9 s *ahead* of the wall clock, because provider time runs at SPEED×. |
| 9 | Provider restarted | **Fail** as a template | The server pushed "Elevator, hall to platforms at Larissis works again" and "Door 2 on P1-01 works again". Nobody fixed them: the new provider simply had no memory. |
| 10 | Two providers at once, then one restarts | **Fail** | 8 duplicate vehicle alerts in 8 s. When B restarted, the server pushed "Omonia lift works again" although A still had it broken. M1-02's countdown at Omonia read 32, 122, 22, 112, 12 s across 10 polls. |
| 11 | Data file cut in half (a crash during the write); data file not writable | **Fail** | The server started empty with no warning, and 6 s later overwrote the 8.6 kB file with 110 bytes: all metrics history gone. With an unwritable path it runs, never saves, and never says so. |
| 12 | Bad input from a provider that has the key | Mixed | **Accepted, and pushed to riders:** "Door 42 on GHOST-99 is jammed"; "M1-01 arrived at " (unknown station); two "works again" for a lift that already worked; HTML in a vehicle name. **Also accepted:** a timestamp 10 years ahead (escalator uptime fell to 0%, `data_as_of` year 2036), then older timestamps again. **Broke things:** an event type without a text template returned 500 but applied the first half of the batch; a network without `transfers` made `/transfers` answer 500; an equipment id `__proto__` polluted the JavaScript prototype (`/stations/downSince` went from 404 to 200). **Refused correctly:** no key (401), a 150 MB body (413, memory +12 MB). |
| 13 | Rider filters | **Fail** | `station=SYN&vehicle=M1-01` got arrivals only, with no lift fault and no door fault. `station=SYN` missed the jammed door on the train arriving at SYN. `vehicle=M1-01` missed the Syntagma lift. |
| 14 | 50 stream clients that stop reading (a phone in a tunnel) | **Fail** | 10,000 events grew server memory from 64 to 133 MB, against 52 to 63 MB with no clients. |
| 15 | Too many clients (file limit 200) | **Fail** | 178 anonymous stream clients connected; the provider's ingest and the health check both failed until they left. |
| 16 | Rider away while 1,500 events happen | **Fail** | On reconnect, 1,000 were replayed and 500 silently missing, with no gap marker. `events?since=1&limit=50` returned the newest 50 (events 1452–1501) instead of the next 50, so an app paging forward skips everything in between. |
| 17 | Random faults for 200 simulated hours | **Unrealistic** | 50% of lifts and escalators broken on average, all 10 at once at times, mean outage 8 min; 50% of doors jammed. 68 alerts/hour for one station, 443/hour for the network. Reality: STASY reports 5–6 faults a day across about 210 lifts, mostly fixed within hours, and 8 of 216 were down on 27/11 ([doko-research.md](doko-research.md)). |
| 18 | Step-free audit | **Fail** | Omonia lift out: Omonia→Larissis not step-free (right), Omonia→Panepistimio step-free (wrong). Syntagma lift out: Syntagma→Zappeio not step-free (right), Syntagma→Vouli step-free (wrong). Omonia escalator out: the whole station not step-free. Bus stops step-free with no sensors at all. 0 transfer events throughout. |

## Who gets hurt, and how badly

Severity is from the point of view of the rider with no fallback.
- **Critical:** the rider is put in danger, stranded, or sent somewhere they can't leave.
- **High:** the rider misses a stop, a train or a connection, or acts on wrong information without any warning.
- **Medium:** confusion, alert fatigue, extra effort.
- **Low:** annoyance, or it only affects the demo.

### Deaf and hard-of-hearing riders (first audience)

| # | Failure | Why, in doko-sim | Severity |
|---|---|---|---|
| D1 | **What is only spoken never reaches them.** There is no event for these: a station closure, a train not stopping, a train held in the tunnel, "this train terminates here", a platform change, an evacuation, a strike stoppage, doors about to close, or the next stop on board. | [sensors.json](../doko-sim/sensors.json#L22-L30) has 7 event types: arrivals, departures, door faults and lift faults. Our research says arrivals are already visual and these spoken-only items are Doko's real gap ([doko-research.md](doko-research.md), lines 14–15 and 34). The sensors in src/doko-live already model held trains, announcements and bus screens; doko-sim does not. | Critical for evacuations; High for the pitch |
| D2 | **No alert while the phone is in a pocket.** "Vibrate at my stop" needs the app open on screen. | No Web Push (HANDOFF known issue 0): events flow over SSE only while the page is open. *Platform behaviour, not tested here:* mobile browsers suspend background pages, the Vibration API does nothing in a hidden page, and iOS Safari has no vibration at all. | Critical |
| D3 | **A missed arrival is never followed up.** If they miss "arrived", nothing tells them they passed their stop. | `vehicle.departed` has `push: false` and no vibration ([sensors.json:25](../doko-sim/sensors.json#L25)). | High |
| D4 | **Dead data looks live.** | I3. A hearing rider hears the platform contradict the app; a deaf rider can't. | High |
| D5 | **English text, Latin names and fleet codes**, for example "M1-01 reaches Syntagma in 20 s". Many riders whose first language is Greek Sign Language read Greek as a second language, and nobody knows their train is "M1-01". | `msg` is built from `name`, never `name_el` ([server.js:57](../doko-sim/server/server.js#L57), [sim.js:21](../doko-sim/sim.js#L21)). | Medium |
| D6 | **"In 20 s" is not 20 seconds in the demo.** `eta_s` is simulated time, so at the default 5× it means 4 real seconds. | [sim.js:67](../doko-sim/sim.js#L67). Measured at 10×: "approaching" came 2.0 s before "arrived". | Medium (demo credibility) |
| D7 | **Stuck in a lift whose intercom is voice-only.** | Nothing in the model: no lift SOS event and no rider-to-operator channel. The pitch notes flag the same gap for "contact 112". | Critical (outside doko-sim today) |

### Deaf-blind riders (vibration and braille only)

| # | Failure | Why | Severity |
|---|---|---|---|
| DB1 | **Patterns can't be told apart by touch.** "Door works again" and "lift works again" are the same single 300 ms pulse; the two fault patterns differ only in 60 vs 80 ms pulses. | [sensors.json:23–29](../doko-sim/sensors.json#L23-L29). The server dictates the pattern and the rider can't change it. | High |
| DB2 | **A pattern can't say which station.** Without a braille display they get "something about a lift", with no place. | The vibration carries only the type. | High |
| DB3 | **Alert flood:** about 68 an hour for one station. | I9. | High |

### Blind and low-vision riders

| # | Failure | Why | Severity |
|---|---|---|---|
| B1 | **"Door 3 is jammed" doesn't say where door 3 is**: which end, which side, which carriage. | Doors are numbered 1..n with no position or side ([sensors.json:16–21](../doko-sim/sensors.json#L16-L21)). | Medium |
| B2 | **20 s is not enough warning** to stand, find the door and get there. | Fixed at 20 s for every rider ([sim.js:67](../doko-sim/sim.js#L67)). | Medium |
| B3 | **The simulator page talks over itself** with random faults at 60×: about 2 announcements a second go to the screen reader. | Every fault and repair goes to `role="status"` ([index.html:113](../doko-sim/index.html#L113)). Demo tool only; estimate from the fault rates. | Low |

### Wheelchair users

| # | Failure | Why | Severity |
|---|---|---|---|
| W1 | **Sent to a broken lift.** After any provider-to-server outage or a server crash, the server says a lift works while it is broken, and never corrects itself. | Measured: experiments 2–6; I1, I4. | Critical |
| W2 | **Told a transfer is step-free when it isn't.** With the Omonia lift out, Omonia→Panepistimio is still `step_free_now: true`; with the Syntagma lift out, Syntagma→Vouli is still true. Both start on an underground metro platform. | Neither transfer lists a required lift ([network.json:31–32](../doko-sim/network.json#L31-L32)). Measured: experiment 18. | Critical |
| W3 | **Told a lift works again when nobody fixed it.** | Measured: experiments 9 and 10; I5, I6. | Critical |
| W4 | **Not warned when their transfer breaks.** No event says "your transfer is no longer step-free". Watching your own station misses the lift at the other end: Omonia→Larissis needs the Larissis lift, which a rider watching Omonia never hears about. | No transfer event type; `step_free_now` exists only in `GET /transfers`. Measured: 0 transfer events. | High |
| W5 | **Bus stops look accessible because nothing is known.** Panepistimio and Vouli report `step_free_ok: true` with no sensors at all. Buses and trams have no ramp, kneeling or wheelchair-space sensor. | `[].every(...)` is `true` ([server.js:82](../doko-sim/server/server.js#L82)). Measured. | High |
| W6 | **No repair estimate.** "Out since 10:12" doesn't help them decide whether to wait or reroute. | Equipment carries `since` only. | Medium |
| W7 | **The wheelchair space is taken, or the vehicle is full.** | Crowding isn't modelled. | Medium |

### Riders who walk slowly or with difficulty, older riders, prams, luggage, crutches

| # | Failure | Why | Severity |
|---|---|---|---|
| S1 | **"Step-free" means the wrong thing for them.** An escalator fault marks the whole station not step-free. That's wrong for a wheelchair user, who can't use escalators anyway. What this group needs is "low effort": a working escalator *or* lift. | `step_free_ok` means every lift **and escalator** works ([server.js:82](../doko-sim/server/server.js#L82)). Measured: Omonia escalator out → `step_free_ok: false`. | Medium |
| S2 | **Fixed walking and boarding times.** Transfers assume one walking speed (`walk_s`), and dwell times are 15–30 s, so slower riders miss connections the app said were fine. | [network.json](../doko-sim/network.json); no per-rider speed. | Medium |
| S3 | **20 s warning is too short** to stand up and reach the door. | As B2. | Medium |

### Cognitive and learning disabilities, autism, anxiety

| # | Failure | Why | Severity |
|---|---|---|---|
| C1 | **Too many alerts, and they contradict each other.** About 68 an hour for one station, and with random faults a lift goes out and comes back every few minutes. | Every arrival pushes; random faults repair as often as they break (I9). | High |
| C2 | **Codes and jargon:** "M1-01", "Door 3", "ramp_lift", "Elevator, hall to platforms". No plain-language mode. | Text templates in [sensors.json](../doko-sim/sensors.json#L22-L30). | Medium |
| C3 | **The app and the station disagree, with no hint which to trust.** | Events show neither the data's age nor its source. | Medium |

### Riders without a disability

They share every infrastructure failure, but usually have a fallback: they hear the announcement, read the sign, take the stairs. For them the failures are about noise and trust.

| # | Failure | Why | Severity |
|---|---|---|---|
| N1 | **Double alerts**: each arrival twice when two providers run. | Measured: experiment 10. | Low |
| N2 | **Notification spam**: about 440 pushes an hour when watching everything. People mute or uninstall, and the curb-cut benefit only works if hearing riders keep the app. | I9. | Medium |
| N3 | **Battery and data**: the only delivery is an open page holding a connection. | No Web Push. | Low |
| N4 | **In noise or with headphones** a hearing rider is in the same position as a deaf rider, and gets the same stale or false data. | I1–I6. | Medium |
| N5 | **Location privacy**: every stream URL names the stations or vehicle a rider follows, next to their IP address, with no login and open CORS. | `GET /stream?station=...` ([server.js:129](../doko-sim/server/server.js#L129)). | Low |

## Infrastructure failure modes

Ordered from the sensor to the phone. "Fix" is the smallest change we'd suggest.

**I1. An outage leaves state wrong for good** (experiments 2–4).
- **Cause:** the provider takes events out of its buffer before sending and never retries a failed batch ([virtual-provider.js:23–29, 59](../doko-sim/server/providers/virtual-provider.js#L59)). Only a 409 makes it re-register and send what is broken ([line 25](../doko-sim/server/providers/virtual-provider.js#L25)), and an outage never produces a 409.
- **Fix:** keep a batch until the server answers 2xx and retry with backoff. Send the provider's `state` (what is broken) with every snapshot, so the server resyncs every second. Add a request timeout (`AbortSignal.timeout(5000)`).

**I2. Requests overtake each other** (experiment 5).
- **Cause:** the provider posts every 500 ms without waiting for the previous request. The server applies events in arrival order, and takes any snapshot as the latest even if it is older ([server.js:107](../doko-sim/server/server.js#L107)).
- **Fix:** one request in flight at a time. On the server, ignore a state change older than the item's current `since`, and a snapshot older than the last one.

**I3. A dead provider is invisible** (experiment 8).
- **Cause:** the server keeps the last snapshot forever. Health has no wall-clock "last heard". Every time is provider time (SPEED× faster), and the API tells apps not to compare it with their own clock.
- **Fix:** stamp each snapshot with the server's wall clock. Report `provider_silent_ms` in health, `stale: true` on stations after about 10 s, and send a `stale` / `fresh` event on the stream. The app then shows "No live data since 10:14" in place of countdowns.

**I4. A server crash loses data and reuses event numbers** (experiment 6).
- **Cause:** state, including the event counter, is saved every 5 s ([server.js:17–18](../doko-sim/server/server.js#L17-L18)), so `kill -9` or a power cut loses up to 5 s. The restarted server still has a network, so the provider never gets a 409 and never resyncs.
- **Fix:** after boot, answer ingest with 409 until the provider registers again; the provider's existing code then resyncs. Make event ids unique across restarts, for example by prefixing a boot number.

**I5. A provider restart sends false repairs** (experiment 9).
- **Cause:** resync treats "not in the broken list" as "working" ([server.js:73–75](../doko-sim/server/server.js#L73-L75)). In the virtual world that is true. A real adapter that restarts with an empty cache would tell every rider their lift was fixed.
- **Fix:** add a third state, `unknown`. Registration lists every item's state, items not reported become `unknown`, and only a sensor reading may push "works again".

**I6. Two providers fight** (experiment 10).
- **Cause:** there is one global network, and each registration replaces it ([server.js:94](../doko-sim/server/server.js#L94)). There is no provider identity.
- **Fix:** give each provider an id or lease, and reject a second live registration of the same network. When ΟΑΣΑ and STASY adapters both exist, the server will need one namespace per provider anyway.

**I7. Filters drop alerts** (experiment 13).
- **Cause:** `station` and `vehicle` filters are combined with AND ([server.js:28](../doko-sim/server/server.js#L28)), and door events carry no station.
- **Fix:** use OR. Add the vehicle's current or next station to door events.

**I8. Clients can exhaust the server** (experiments 14–15).
- **Cause:** stream writes ignore back-pressure ([server.js:62](../doko-sim/server/server.js#L62)). There is no connection limit, and riders and the provider share one port and process.
- **Fix:** drop a client whose unsent buffer passes about 256 kB; it reconnects with `Last-Event-ID`. Cap connections per IP. Put ingest on its own port or process.

**I9. The random-fault model and the alert volume** (experiment 17).
- **Cause:** random faults pick a random item and flip it ([sim.js:58–59](../doko-sim/sim.js#L58-L59)), so breaking and repairing are equally likely: 50% broken in the long run. Separately, every arrival and approach pushes.
- **Fix:** give each type its own fault and repair rates.
  - For lifts, about 1 fault per lift every 5 weeks matches STASY's 5–6 faults a day across about 210 lifts.
  - Most repairs take hours, but 8 of 216 down on 27/11 only adds up if some outages last days. So draw most repair times in hours and a few in days.
  - Seed the random generator so a demo run can be replayed.
  - Push only for the rider's own trip, and debounce flapping.

**I10. Storage fails silently** (experiment 11).
- **Cause:** a non-atomic `writeFileSync`, and load and save errors swallowed ([server.js:11, 17](../doko-sim/server/server.js#L11)).
- **Fix:** write to a temp file, then rename. Log failures loudly. If the file exists but can't be read, keep it aside and don't overwrite it.

**I11. Too little input checking** (experiment 12).
- **Cause:** events are checked for type and equipment only ([server.js:46–49](../doko-sim/server/server.js#L46-L49)). Registration is checked for shape only. Timestamps aren't required to move forward. Lookups use plain objects keyed by provider ids, so `__proto__` and `constructor` hit the prototype.
- **Fix:**
  - Check vehicle, station and door against the registered network.
  - Reject timestamps far from the wall clock.
  - Don't broadcast a change that changes nothing, such as "works again" for a working lift.
  - Require a text template for every event type.
  - Use `Map` or `Object.create(null)`.
  - In every app, render `msg` as text, never with `innerHTML`. The simulator page's own feed uses `innerHTML` ([index.html:111](../doko-sim/index.html#L111)).
- **Also:** the default ingest key `dev-key` is printed at startup ([server.js:6, 151](../doko-sim/server/server.js#L151)). It must change before anything is reachable from outside.

**I12. Catch-up loses events without saying so** (experiments 6, 7, 16).
- **Cause:** 1,000 events in memory and 300 on disk, with no gap signal. `GET /events?since=` returns the *newest* `limit` events instead of the next ones ([server.js:124](../doko-sim/server/server.js#L124)).
- **Fix:** when `since` is older than the oldest kept event (or from before a restart), send a `reset` event so the app reloads `/status`. Page forward with `slice(0, limit)`.

**I13. The sensors are perfect.** They never lie, go quiet or disagree, and the model has no "unknown" state ([sensors.json:15](../doko-sim/sensors.json#L15)). Real sensors fail in these ways:
- stuck on "ok", which is the most dangerous for a wheelchair user;
- flapping between states;
- offline;
- clock drift.

Because the virtual sensors never do this, the sim can't test how an app copes.
- **Fix:** add `unknown` and `last_seen`, and add these sensor faults to the random-fault mode.

**I14. Scale (estimate, not tested).**
- **Snapshots:** each one carries every station's arrivals, every second. One arrival row is about 80 bytes, so the 2 MB request cap is reached at about 24,000 rows, for example about 8,000 stops with 3 arrivals each, which is city-bus-network size.
- **Event history:** the 1,000-event history lasts about 20–26 minutes at 5× on this 8-vehicle network, but only seconds on a city network.
- **One thread:** a single process fans every event out to every client.

## What to do

### Before the Sunday 13:30 freeze, if doko-sim is in the demo

The team hasn't yet decided whether the rider demo uses doko-sim or src/doko-live. If doko-sim is in it, these are small changes:
1. **Demo with `CHAOS=0`** and break things by hand, so the judges don't see half of all lifts broken. No code change.
2. **Fix the two transfers** in [network.json](../doko-sim/network.json#L31-L32): Omonia→Panepistimio needs `EQ_OMO_ELV`, and Syntagma→Vouli needs `EQ_SYN_ELV`. Two lines.
3. **Resync after a server restart**: answer ingest with 409 until the provider registers again (I4). A few lines.
4. **Retry failed batches, with a timeout**, in the provider (I1). A few lines.
5. **A stale flag** in health and in the station view (I3). A few lines.
6. **OR filters** (I7). One line; no app uses the stream yet.

### For the pitch

- "We chaos-tested our own backend: we cut its network, crashed it, ran two data sources against it and flooded it. We judge each failure from the rider who has no second channel."
- Q&A, "What if the data is wrong?": say how the app shows stale or unknown data, once I3 or I13 is done.

### After the hackathon

- The rest of the I-list: unknown state, provider identity, limits, validation, the reset event, sensor faults.
- The events for spoken-only information (D1), Web Push (D2) and transfer events (W4).
- Vibration patterns the rider can set (DB1), Greek text and a plain-language mode (D5, C2).
- Testing with deaf, deaf-blind and wheelchair-using riders, which [doko-research.md](doko-research.md) already calls the weakest part of the case.

## Not covered

- doko-sim has no rider app, so phone behaviour (background pages, vibration, iOS) comes from platform rules, not tests.
- src/doko-live and its own sensors were not tested here.
- No real sensors, no real network, and no load beyond one laptop.
- No screen reader run on the simulator page.
- The harness is not in the repo yet.
