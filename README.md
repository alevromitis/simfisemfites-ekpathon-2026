<img width="372" height="193" alt="image" src="https://github.com/user-attachments/assets/805244fb-245d-4e09-b574-bd30c04c1df0" /># simfisemfites · ΕΚΠΑthon 2026

Team **simfisemfites**'s entry for ΕΚΠΑthon 2026 (27–29 Nov 2026, Τμήμα Πληροφορικής & Τηλεπικοινωνιών ΕΚΠΑ).
The theme is *Innovation in Digital Accessibility Technologies for People with Disabilities (ΑμεΑ)*.

## Try Doko online

Doko shows simulated Athens transit arrivals, station announcements, accessible walking transfers, and vehicle and station disruptions. Riders can watch a vehicle for approach and arrival alerts, or watch a station for closures and changes to lifts and escalators. Alerts appear on screen and can also vibrate on supported devices.

Open **[Doko online](https://doko.taild4c763.ts.net)** in any current browser, on a phone or a computer. Nothing needs to be installed: it is a web page, so it uses your browser and the screen reader you already have. You can also add it to your home screen to use it as an app. Screen-reader speech has so far been tested with Orca on Linux; the [open platform checks](docs/doko-frontend-comparison.md#platform-coverage) list the rest.

The public demo’s arrival boards and disruptions come from a simulator. Choose **Syntagma**, select a vehicle listed for the station, and start arrival alerts. With the page open, alerts appear on screen. To get them as notifications while Doko is closed, turn on **Notifications when Doko is in the background** in Settings (on iPhone, add Doko to the Home Screen first). Without a connection, for example in the metro, Doko estimates the arrival on the phone and tells you what you missed when the connection returns. See [offline alerts](docs/doko-offline-alerts.md).

**Plan a trip** includes 136 Athens stations and stops on 13 metro, tram, suburban rail and airport express bus lines, plus the downtown 040 sample when the current simulator is connected. Station and route data come from [OpenStreetMap](https://www.openstreetmap.org/copyright) under ODbL. The planner shows platform directions, estimated journey times and full and reduced fares. Frequencies, travel times and service hours are approximate. Coverage includes the airport express buses and can involve long walks beyond the rail and tram network. The simulator reports closures across the downtown sample and lift status at its six metro stations and two tram stops. Step-free mode filters known barriers and labels unverified routes and steps, including walking paths and boarding.

Turn on **I need step-free routes** to avoid known lift faults and **Alert me if this route changes** to follow a route. After you search, Doko also watches option 1. If a lift, station or line on the route you are taking fails, Doko alerts you at once, names the route to take instead, and shows up to two other routes with a **Switch to this route** button. To try a disruption, open **Demo: pretend a lift is out or a station is closed**. The board’s **Nearest stations** section works with your location or a sample location. Address search uses OpenStreetMap’s Nominatim. **Compare with Google Maps** opens Google Maps with both endpoints.

The site is hosted on a Raspberry Pi for the event. If it doesn't respond, run Doko yourself with the quick setup below.

## Doko quick setup

Open **Disruption demo** in the web app header to step through a lift or escalator failure, a jammed door, a station closure, a train breakdown, or a provider outage and reconnect. Each scenario uses an isolated Doko-Sim instance in the browser. The demo shows the source events, rider-facing alerts and trip impacts, and recovery metrics. You can read vehicle locations and station status as text and play the map animation on demand. The demo also runs without the backend once the web app is loaded. The scenario map covers the Omonia–Monastiraki–Syntagma triangle, including Panepistimio on Line 2, and extends to the T6 and 040 connections at Syngrou-Fix. The vehicles run only on the modeled downtown sections. See the [simulator map sources and stop order](doko-sim/HANDOFF.md#the-network-networkjson).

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

Open [Doko](http://localhost:5173/). Choose the **Syntagma** metro station (listed with Metro Line 2), not the bus and tram stops of the same name. Select **M2-01** or **M2-02** and start arrival alerts. Keep Doko open to receive them. Press **Ctrl+C** in each terminal to stop the demo.

The frontend reads `/api/v1` from `http://localhost:8080` by default. Set `VITE_DOKO_URL` to the backend origin before starting Vite or running `npm run build` if you use a different address. See the [backend API guide](doko-sim/API.md) and the [simulator handoff](doko-sim/HANDOFF.md).

The [earlier Python demo](src/doko-live/README.md) and [mobile prototype](mobile/README.md) have their own setup instructions.

Run `npm test` to check trip planning and route failover, the downtown simulator network, push alerts across backend restarts, and the offline app. GitHub Actions runs these checks and the production build on pushes and pull requests.

See the [frontend comparison and accessibility checks](docs/doko-frontend-comparison.md) for differences between the demos, verified behavior, and open accessibility checks.

## Team

| Member | Role |
|---|---|
| Ορέστης Αλεύριτης | App developer, Backend developer |
| Βαγγέλης Συρσίρης | Team contact, App developer, Backend developer |
| Θεοφάνης Μοτσενίγος | UI/UX Research |
| Σωτήρης Μπογιατζής | UI/UX Research |
| Αικατερίνη Κολοκάθη | UI/UX Design |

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
doko-pitch.pptx, pitch/       submitted-format PowerPoint deck and pitch preparation notes
demo/                        demo video link and screenshots
```

Key documents:

- [Doko research](docs/doko-research.md): the problem, existing solutions, laws and the business case
- [Simulated sensors](docs/doko-sensors.md) and [rider reports](docs/doko-crowdsourcing.md): where Doko's data comes from
- [Frontend comparison and accessibility checks](docs/doko-frontend-comparison.md) and [frontend basis in the accessibility workshop](docs/frontend-deck-basis.md)
- [Accessibility review of the whole entry](docs/accessibility-review.md): app, deck, demo video, documents and the pitch, from the point of view of disabled riders, judges and teammates
- [Backend API](doko-sim/API.md) and [simulator handoff](doko-sim/HANDOFF.md)
- [Submission checklist](docs/submission-checklist.md), [contributions](docs/team.md) and [AI tools declaration](docs/ai-tools.md)

## Deliverables

Reply to the organizers' email before Sun 29/11 13:30. The checklist is in [docs/submission-checklist.md](docs/submission-checklist.md).

1. The [PowerPoint pitch deck](doko-pitch.pptx), with speaker notes in the slides
2. What each member did → [docs/team.md](docs/team.md)
3. The source code (this repo) and an executable → [Doko online](https://doko.taild4c763.ts.net), or run it with Doko quick setup above, plus a GitHub release
4. The [demo video and transcript](demo/)
5. The AI tools and libraries used → [docs/ai-tools.md](docs/ai-tools.md)
