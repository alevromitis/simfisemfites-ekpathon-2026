# simfisemfites · ΕΚΠΑthon 2026

Team **simfisemfites**'s entry for ΕΚΠΑthon 2026 (27–29 Nov 2026, Τμήμα Πληροφορικής & Τηλεπικοινωνιών ΕΚΠΑ).
The theme is *Innovation in Digital Accessibility Technologies for People with Disabilities (ΑμεΑ)*.

## Try Doko online

Doko shows simulated Athens transit arrivals, station announcements, accessible walking transfers, and vehicle and station disruptions. Riders can watch a vehicle for approach and arrival alerts, or watch a station for closures and changes to lifts and escalators. Alerts appear on screen and can also vibrate on supported devices.

Open **[Doko online](https://doko.taild4c763.ts.net)** in any current browser, on a phone or a computer. Nothing needs to be installed: it is a web page, so it uses your browser and the screen reader you already have. You can also add it to your home screen to use it as an app. Screen-reader speech has so far been tested with Orca on Linux; the [open platform checks](docs/doko-frontend-comparison.md#platform-coverage) list the rest.

The site runs this repository's rider app and backend on the simulated network, so every station, train and disruption is made up. Choose **Syntagma**, select **M1-01** or **M1-02**, and start arrival alerts. With the page open, alerts appear on screen. To get them as notifications while Doko is closed, turn on **Notifications when Doko is in the background** in Settings (on iPhone, add Doko to the Home Screen first). Without a connection, for example in the metro, Doko estimates the arrival on the phone and tells you what you missed when the connection returns. See [offline alerts](docs/doko-offline-alerts.md).

**Plan a trip** finds the stations nearest to you (or to a sample location) and shows them on an OpenStreetMap map. It plans routes on Doko's own network using the live lift, station and vehicle status. Before you set off, it warns you if a lift fault, closure or breakdown affects your usual route, including changes that stations announce only over the speakers, and it suggests other routes. Turn on **I need step-free routes** to avoid stations whose lifts are out. Turn on **Alert me if this route changes** to get an alert if something on the route changes later. The public demo runs without random faults, so to try this, open **Demo: pretend a lift is out or a station is closed** in the planner. Address search uses OpenStreetMap's Nominatim. **Compare with Google Maps** opens Google Maps, which does not know Doko's live status.

The site is hosted on a Raspberry Pi for the event. If it doesn't respond, run Doko yourself with the quick setup below.

## Doko quick setup

Install Node.js 22.12 or newer and npm. Run `npm ci` once from the repository root. Then run these commands in three terminals from that same folder.

1. Start the backend with a fresh state file.

   ```bash
   DATA_FILE="$(mktemp -d)/data.json" node doko-sim/server/server.js
   ```

2. Start the virtual provider. `CHAOS=0` turns off random faults and `SPEED=5` speeds up the simulation.

   ```bash
   DOKO_URL=http://localhost:8080 CHAOS=0 SPEED=5 node doko-sim/server/providers/virtual-provider.js
   ```

3. Start the rider app.

   ```bash
   npm run dev
   ```

Open [Doko](http://localhost:5173/). Choose **Syntagma**, select **M1-01** or **M1-02**, and start arrival alerts. Keep Doko open to receive them. Press **Ctrl+C** in each terminal to stop the demo.

The frontend reads `/api/v1` from `http://localhost:8080` by default. Set `VITE_DOKO_URL` to the backend origin before starting Vite or running `npm run build` if you use a different address. See the [backend API guide](doko-sim/API.md) and the [simulator handoff](doko-sim/HANDOFF.md).

The [earlier Python demo](src/doko-live/README.md) and [mobile prototype](mobile/README.md) have their own setup instructions.

See the [frontend comparison and accessibility checks](docs/doko-frontend-comparison.md) for differences between the demos, verified behavior, and open accessibility checks.

## Team

| Member | Role |
|---|---|
| Ορέστης Αλεύριτης | |
| Βαγγέλης Συρσίρης | Team contact |
| Θεοφάνης Μοτσενίγος | |
| Σωτήρης Μπογιατζής |

## Key deadlines

| When | What |
|---|---|
| Sat 28/11 18:00 | Mandatory Pitching Workshop (at least 1 member must attend) |
| Sat 28/11 evening | Target: working demo, pitch deck started |
| **Sun 29/11 13:30** | **Submission. Nothing may change in the code or deck after this, or the team is disqualified.** |
| Sun 29/11 16:00–19:00 | Pitch: 3 min plus 2 min Q&A |

## Judging

| Criterion | Weight |
|---|---|
| Usefulness: on theme, accessible, solves a real problem | 35% |
| Originality: how it differs from what already exists | 30% |
| Implementation: it works and is sustainable | 25% |
| Collaboration: each member's contribution is visible | 10% |

## Repository layout

```
App.tsx, main.tsx, index.*   React rider app (Vite): the main demo, run with `npm run dev`
doko-sim/                    simulator engine, Node backend (REST + SSE) and virtual provider
src/doko-live/               earlier Python rider app, with a live ΟΑΣΑ proxy and a --demo mode
mobile/                      Capacitor wrapper that builds src/doko-live/static as a phone app
docs/                        research, accessibility checks, mentoring, contributions, AI-tools declaration
docs/archive/                idea selection, scrapped-idea research and the first prototype (doko.html)
pitch/                       pitch deck (organizers' template) and speaker notes
demo/                        demo video link and screenshots
```

Key documents:

- [Doko research](docs/doko-research.md): the problem, existing solutions, laws and the business case
- [Simulated sensors](docs/doko-sensors.md) and [rider reports](docs/doko-crowdsourcing.md): where Doko's data comes from
- [Frontend comparison and accessibility checks](docs/doko-frontend-comparison.md) and [frontend basis in the accessibility workshop](docs/frontend-deck-basis.md)
- [Backend API](doko-sim/API.md) and [simulator handoff](doko-sim/HANDOFF.md)
- [Submission checklist](docs/submission-checklist.md), [contributions](docs/team.md) and [AI tools declaration](docs/ai-tools.md)

## Deliverables

Reply to the organizers' email before Sun 29/11 13:30. The checklist is in [docs/submission-checklist.md](docs/submission-checklist.md).

1. The pitch deck, made accessible itself → `pitch/`
2. What each member did → [docs/team.md](docs/team.md)
3. The source code (this repo) and an executable → [Doko online](https://doko.taild4c763.ts.net), or run it with Doko quick setup above, plus a GitHub release
4. A demo video → `demo/`
5. The AI tools and libraries used → [docs/ai-tools.md](docs/ai-tools.md)
