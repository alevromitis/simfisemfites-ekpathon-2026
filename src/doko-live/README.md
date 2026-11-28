# Doko

Doko is an Athens transit prototype by team simfisemfites for ΕΚΠΑthon 2026. It gives deaf and hard-of-hearing riders visible, vibration and optional system alerts for bus arrivals and getting off at a chosen stop. Alert history keeps the messages available for later.

## Run the GitHub demo

From the repository root, run the following with Python 3.9 or newer and system time-zone data.

```bash
python3 src/doko-live/server.py --demo
```

Open [Doko on localhost](http://localhost:8787/). The demo uses sample data in Greek and English. Its pages, route diagrams and alerts work without external data requests or GPS. Use `--port 8788` for a separate browser origin if you already have a live Doko session running.

1. Choose **See arrivals at sample stop 90101** and set an alert for the bus toward Evangelismos. The sample estimate is one minute, so Doko shows the alert as soon as it checks the next arrival.
2. Return home and choose **Try a ride on sample line 901**. Choose **National Garden** and start the simulation to see the prepare and get-off alerts within a few seconds.
3. Explore **Announcements**, **Metro lifts**, and **Timetable** for a sample service change, sample lift outage and schedule. For **Plan a trip**, select the sample location and search for **Evangelismos** as the destination.
4. Back at stop 90101, find **Rider reports**. Bus 101's dark screen has 2 of 3 confirmations. Choose **Still true** to confirm it. Doko thanks you with its banner, flash and vibration, and the arriving bus is tagged as having a confirmed dark screen. Open **Report a problem** to send your own report. **Rider reports** in the menu shows open problems, a week of sample history for operators, and the rules that keep reports honest.

The demo seeds 38 sample reports in memory each time the server starts, so every presentation begins the same.

## Connect to live sources

```bash
python3 src/doko-live/server.py
```

The local Python server uses the standard library. For live mode it connects to the ΟΑΣΑ Telematics endpoints, ΟΑΣΑ announcements, and STASY lift status. The app offers stop search by code, location or address, live bus positions and estimates, timetables, a direct-bus planner, favourites, lift watches and trip alerts. It shows transit information from those providers and is operated by the hackathon team.

In live mode, requests for nearby stops send rounded coordinates to ΟΑΣΑ. Address search sends the submitted text to Nominatim and, where needed, Photon. The optional basemap uses OpenStreetMap tiles. GPS for get-off alerts is processed in the browser, and the app does not persist coordinates. Favourites, settings and alert history live in browser storage and can be cleared in Settings.

### Rider reports

Riders report one of 4 problems against a stop, a bus (number and line) or a metro station: a bus screen that is off or wrong, an announcement made only by sound, a stop sign or display problem, or a broken lift or escalator. Other riders choose **Still true** or **Fixed or not true**. The rules live in `reports.py`:

- A report counts as confirmed when 3 riders agree, the reporter included. Only confirmed reports send alerts, to riders who follow that stop, line or station, or who reported or confirmed it.
- Reporting something already open counts as a confirmation. Unconfirmed reports expire after 2 hours, and confirmed ones 24 hours after the last confirmation. Two "fixed" votes close a report if they match or outnumber confirmations, and 3 abuse flags hide it. A device can send up to 12 new reports an hour.
- No account, free text, photos or location. Stations must exist in STASY's list, and stop names come from ΟΑΣΑ. Each browser sends a random anonymous ID, and the server stores only a salted hash of it. Network addresses are used only for in-memory rate limits.

Live mode keeps reports in `data/reports.json` next to `server.py` (git-ignored); use `--reports-file` to choose another path. `GET /api/reports?days=7` returns the data for operators as open JSON. Run the rule tests with:

```bash
cd src/doko-live && python3 -m unittest discover tests
```

Live data availability depends on the source and network. ΟΑΣΑ worked from Athens, and community reports indicate its telematics service may be unreachable from other regions. The live app has no metro arrival feed. STASY supplies the lift statuses and their availability can change. For routes with transfers the app offers a Google Maps link.

## Accessibility and verification

The demo targets WCAG 2.2 Level AA. It provides a skip link, visible keyboard focus, labelled controls, text alternatives to maps, Greek and English, adjustable text and contrast, reduced motion, adjustable alert duration, and a pause control on the main live data views. See [standards and verification](STANDARDS.md) for the assessment scope and evidence.

Keep the app open for alerts. Background tabs may slow refreshes. GPS and system notifications need localhost or HTTPS. Vibration depends on browser and hardware support. Check **Settings → Send a test alert** to see the cues available on your device.

```bash
python3 src/doko-live/tools/contrast.py
```

Doko is licensed under the [AGPL-3.0](../../LICENSE) or any later version. Leaflet 1.9.4 is bundled under its [BSD 2-Clause license](static/vendor/leaflet/LICENSE).
