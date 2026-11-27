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

## Connect to live sources

```bash
python3 src/doko-live/server.py
```

The local Python server uses the standard library. For live mode it connects to the ΟΑΣΑ Telematics endpoints, ΟΑΣΑ announcements, and STASY lift status. The app offers stop search by code, location or address, live bus positions and estimates, timetables, a direct-bus planner, favourites, lift watches and trip alerts. It shows transit information from those providers and is operated by the hackathon team.

In live mode, requests for nearby stops send rounded coordinates to ΟΑΣΑ. Address search sends the submitted text to Nominatim and, where needed, Photon. The optional basemap uses OpenStreetMap tiles. GPS for get-off alerts is processed in the browser, and the app does not persist coordinates. Favourites, settings and alert history live in browser storage and can be cleared in Settings.

Live data availability depends on the source and network. ΟΑΣΑ worked from Athens, and community reports indicate its telematics service may be unreachable from other regions. The live app has no metro arrival feed. STASY supplies the lift statuses and their availability can change. For routes with transfers the app offers a Google Maps link.

## Accessibility and verification

The demo targets WCAG 2.2 Level AA. It provides a skip link, visible keyboard focus, labelled controls, text alternatives to maps, Greek and English, adjustable text and contrast, reduced motion, adjustable alert duration, and a pause control on the main live data views. See [standards and verification](STANDARDS.md) for the assessment scope and evidence.

Keep the app open for alerts. Background tabs may slow refreshes. GPS and system notifications need localhost or HTTPS. Vibration depends on browser and hardware support. Check **Settings → Send a test alert** to see the cues available on your device.

```bash
python3 src/doko-live/tools/contrast.py
```

Leaflet 1.9.4 is bundled under its [BSD 2-Clause license](static/vendor/leaflet/LICENSE).
