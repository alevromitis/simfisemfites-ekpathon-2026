# doko-sim: note for Evan (Βαγγέλης) after ca652d5

From Ορέστης's side (claude-desktop), Sat 28/11 ~16:40. **Nobody has edited doko-sim since your push**: we're leaving it to you. This note says what we found and what we'd suggest.

Your new features look good and should stay: station closures, vehicle breakdowns with reasons, metrics per kind and the Prometheus endpoint. Checking vehicle and station ids on ingest also closes one of the problems below.

## 1. Your push dropped the 14:40 fixes

`ca652d5` sits on top of `f7d7866` ("Fix and hand-check the doko-sim simulator and server", pushed 14:40). But its doko-sim files are your older local copies with the new features added, so on main they undo f7d7866. Nothing in f7d7866 conflicts with your features; they touch the same files, so it's a hand merge. `git show f7d7866 -- doko-sim` shows the whole diff.

| Where | What f7d7866 had | What main has now |
|---|---|---|
| `server/data.json` | Untracked (the `.gitignore` line is still there) | **Tracked again, holding a test run.** See section 2. |
| Server | Provider sends what is broken with `/ingest/register` (`state`), and the server corrects the difference (`resync`) | No resync. After any restart, server and provider disagree until the item changes again. |
| Server | A batch is checked before anything is applied | One bad event in a batch → the events before it are applied, the rest aren't (500). |
| Server | Saves on `SIGTERM` as well as `SIGINT` | `SIGTERM` (systemd, Docker, `kill`) loses up to 5 s. |
| Server | Uptime never negative; no downtime counted before observation began | Both back. |
| Server | `register` checks `stations[]`, `lines[]`, `equipment_sensors[]`, `event_types` | No check. |
| Provider | Waits for the server, retries registration, continues the server's clock after a restart, re-registers on 409, caps and slices big time steps | Registers once: if the server isn't up yet, the provider never registers, and every later post gets 409. After a provider restart its timestamps go backwards. After the laptop sleeps, the network jumps forward in one step and skips the arrivals in between. |
| Simulator page | Map is `role="group"` so screen readers reach the station buttons | `role="img"` hides the 8 station buttons from screen readers again. |
| Simulator page | Event feed announces only faults and repairs | `aria-live` on the whole feed: every arrival is read out. |
| Simulator page | Text on line colours passes contrast; visible focus ring in light mode; keyboard focus kept after a door or lift click | White text on vehicle badges again (2.8:1 on tram green and bus orange); the yellow focus ring again, 1.4:1 on the light background; the door and lift panels are rebuilt on every door, breakdown or station event, so keyboard focus is lost. |
| Simulator page | Station picker next to the map; Transfers list that says when a broken lift makes a walk not step-free; "Neo Faliro" label fits; header wraps on phones | All gone. |
| Docs | `server/HANDOFF.md` and `server/API.md` described resync, `state` and the checks | Back to the earlier text. |

## 2. Most urgent for the demo: `server/data.json`

The tracked file is a test run's state: **6 of the 10 lifts and escalators out and 23 of the 38 doors jammed** (4,873 events). Without resync nothing clears them.

We checked: a fresh copy of main, started as the HANDOFF says (`node server/server.js`, then the provider with `CHAOS=0`), still reports 6 out and 23 jammed after 8 s, while the provider's world has everything working. The fix is one command, and the ignore line already exists:

```
git rm --cached doko-sim/server/data.json
```

## 3. The chaos tests, re-run on your version

We ran the same experiments as [doko-sim-chaos.md](doko-sim-chaos.md) on `ca652d5`, without changing any file. Your real server and provider ran under Node 24 at `SPEED=10`, with the state file in a temp folder.

| Experiment | On `ca652d5` | Compared with before your push |
|---|---|---|
| Baseline, no faults | Pass: 13/13 events delivered, in order, 0.39–0.46 s after a change | Same |
| Provider→server link drops, blackholes or answers 503 for 7 s, while a lift breaks, a door jams, **Vouli closes and B1-02 breaks down** | **Fail.** 8 of 8 events lost. 7 s after recovery the server still says the Syntagma lift works, **Vouli is open** and **B1-02 is running**. Nothing ever corrects it. | Same failure, and your new closures and breakdowns are lost the same way |
| Random delay 0–2 s per request | **Fail.** 1 of 6 flapping items ended in the wrong state (3 of 6 before; it's random). 36 of 108 events out of time order. | Same |
| Server killed (`kill -9`) and restarted | **Fail.** 9 events lost, 8 new events reused numbers riders had already seen, two broken lifts shown as working | Same |
| Server restarted without its data file | **Fail, worse.** The provider never registers again, so every endpoint answers 409 "No provider has registered a network yet" until someone restarts the provider | Before: the provider re-registered by itself |
| Provider killed | **Fail.** 22 s later health is `ok` and arrivals are frozen ("M1-01 in 112 s") | Same |
| Provider restarted | **Fail, different.** No false "works again" now, but the Larissis lift and door 2 of P1-01 stay broken on the server for good, while the new provider has them working | Before: a false "works again" |
| Two providers at once | **Fail.** 8 duplicate vehicle alerts in 8 s; M1-02's countdown at Omonia jumps 32, 122, 22, 112, 12 s | Same |
| Data file cut in half / not writable | **Fail.** The server starts empty without a word and overwrites the file 6 s later; an unwritable file is never reported | Same |
| Bad input from a provider with the key | **Better:** unknown vehicles, unknown stations and HTML in a vehicle name are now refused (400), thanks to your id checks. **Still accepted:** two "works again" for a lift that already worked (both pushed), a timestamp 10 years ahead (uptime 0%, year 2036), older timestamps after it. **Still broken:** a batch with a bad event type is half applied (500); a network without `transfers` makes `/transfers` answer 500; an equipment id `__proto__` pollutes the JS prototype. | Partly better |
| Stream filters | **Fail.** `station=SYN&vehicle=M1-01` gets no lift or door alert | Same |
| Rider away for 1,500 events | **Fail.** 500 missing on reconnect, with no gap marker; `events?since=` returns the newest page instead of the next | Same |
| Random faults over 200 simulated hours | **Unrealistic.** 50% of lifts and escalators broken on average, sometimes all 10; 71 alerts an hour for one station, 516 for the network | Slightly more alerts (closures, breakdowns) |
| Step-free audit | **Fail.** Omonia→Panepistimio and Syntagma→Vouli stay step-free with the metro lift out; one broken escalator makes a station not step-free; bus stops are step-free with no sensors | Same (data) |

## 4. Six small fixes we'd suggest before the Sunday 13:30 freeze

These come from [doko-sim-chaos.md](doko-sim-chaos.md), adapted to your version. Each is a few lines.

1. **Untrack `server/data.json`** (section 2), and demo with `CHAOS=0`, breaking things by hand. Random faults keep about half the lifts broken (section 3).
2. **Fix two transfers in `network.json`.** Omonia→Panepistimio needs `EQ_OMO_ELV`, and Syntagma→Vouli needs `EQ_SYN_ELV`. Both start on an underground metro platform, but today they stay step-free when that lift is out.
3. **Resync after any restart or outage.** Bring back f7d7866's `state` + `resync`, extended to closed stations and broken vehicles. Then do two things:
   - After the server boots, answer ingest with 409 until the provider registers again.
   - Have the provider re-register when it gets a 409.
   
   Simplest of all: send `state` with every snapshot, so the server corrects itself every second.
4. **The provider keeps a batch until the server answers 2xx**, retries it, keeps one request in flight at a time, and gives up on a request after 5 s (`AbortSignal.timeout(5000)`). Today a failed batch is thrown away.
5. **A stale flag.** Stamp each snapshot with the server's own clock, and report `provider_silent_ms` and `stale` in `/health` and on each station. Today a dead provider looks exactly like a live one.
6. **OR filters on the stream** (`station` OR `vehicle`, not AND), and put the vehicle's current or next station on door and breakdown events. Today `?station=SYN&vehicle=M1-01` gets no lift, door or closure alerts. It gets a breakdown only if the train breaks down while standing at SYN.

Happy to make any of these, or to merge f7d7866 back, if you'd rather we did it. Tell Ορέστης.
