# Doko

Doko is an Athens transit prototype by team simfisemfites for ΕΚΠΑthon 2026. It gives deaf and hard-of-hearing riders visible, vibration and optional system alerts for bus arrivals and getting off at a chosen stop. Alert history keeps the messages available for later.

## Quick setup

You need Python 3.9 or newer with time-zone data for `Europe/Athens`. The offline demo uses Python’s standard library and bundled web assets.

1. Open a terminal in the repository root (the folder containing `src/`).
2. Start the demo and leave the terminal open.

   ```bash
   python3 src/doko-live/server.py --demo
   ```

3. Open [Doko on localhost](http://localhost:8787/) and select the sample stop **90101** to see simulated bus arrivals.

Press **Ctrl+C** in the terminal to stop the server. If port 8787 is in use, add `--port 9000` to the command and open [Doko on port 9000](http://localhost:9000/).

## Run the GitHub demo

The demo runs on **virtual sensors**, in Greek and English. They are hypothetical: Athens buses, trains and stations don't have them today, so `sensors.py` simulates them. The network (stops, routes, timetables) is sample data, and the demo makes no request to ΟΑΣΑ, STASY or any other outside service, and needs no GPS. See [docs/doko-sensors.md](../../docs/doko-sensors.md) for what each sensor is and why.

| Sensor | What Doko shows | Where |
|---|---|---|
| Lift and escalator status | Each lift and escalator at 5 sample line 3 stations, and alerts when one breaks or is fixed | **Metro lifts**, **Sensors** |
| Announcement capture | What the bus, train and station speakers say, as text. Routine ones ("Next stop…") appear only during a ride. | **Sensors**, during a ride |
| Train position (tunnel beacons) | Metro arrival times, trains stopped between stations, and the side the doors open on | **Sensors** |
| Bus screen, doors and STOP | Whether the next-stop screen works, whether the doors are open, whether someone requested a stop. Bus arrivals and positions come from the buses too. | **Sensors**, stop and route pages |

A 12-minute script repeats while the server runs: an announcement at Syntagma, an escalator failing and being repaired at Evangelismos, a train held in the tunnel, a driver's announcement on bus 901, and a lift at Megaro Moussikis. Bus 102's screen is dark and a Syntagma lift is out from the start. Restart the server to start the script again.

1. Choose **See arrivals at sample stop 90101** and set an alert. The buses move, so the alert fires within about 3 minutes.
2. Open **Sensors** and, under **Ride with the vehicle's sensors**, pick a bus or train and the stop where you get off. Doko follows the vehicle's own position, not GPS, so this works underground. You get "get ready" (for a bus, it also says whether STOP was pressed; for a train, which side the doors open on) and then "get off now" when the doors open there.
3. On **Sensors**, turn on **Alert me about every event** for metro line 3 or bus 901, or **Alert me** for a train at a station. Then use **Presenter controls** to make an event happen on cue: break or fix an escalator or lift, hold a train in the tunnel, play a driver announcement, or turn bus 101's screen off. Watchers get the alert within one refresh (20 s by default). Several events at once arrive as one alert, one line each.
4. **Metro lifts** shows the sensor readings, labelled "Sensors:", with escalators too. Choose **Alert me about changes** for a station to get its sensor events and its station announcements.
5. **Rider reports** still work alongside the sensors, for problems a sensor can't catch. Use two tabs; each tab counts as a separate rider. Open the second tab yourself rather than duplicating one, because duplicating copies the tab's rider ID.
   1. In tab B, choose **Alert me about changes** for **ΕΥΑΓΓΕΛΙΣΜΟΣ**.
   2. In tab A, open **Report a problem here** for the same station and choose **Station closed or trains not stopping**.
   3. Within one refresh, tab B shows the alert, labelled as a rider report that is not confirmed.
   4. In tab A, answer **No, works now**. The report clears, and tab B shows that riders say it is fixed.
   5. The sample escalator report at ΣΥΝΤΑΓΜΑ, which 2 riders confirmed, shows riders and sensors disagreeing: the sensors read the escalator as running.
6. **Plan a trip** and **Timetable** use the sample network. For **Plan a trip**, select the sample location and search for **Evangelismos**. The demo has no ΟΑΣΑ announcements page; announcements come from the speakers instead.

## Try the Syntagma announcements from doko-sim

Run these commands in three terminals from the repository root. The Node simulator requires Node 18 or newer. The first command gives it a fresh, separate state file.

```bash
DATA_FILE="$(mktemp -d)/data.json" node doko-sim/server/server.js
```

```bash
DOKO_URL=http://127.0.0.1:8080 CHAOS=0 SPEED=5 node doko-sim/server/providers/virtual-provider.js
```

```bash
python3 src/doko-live/server.py --demo --sim-port 8080
```

Open [Doko on localhost](http://localhost:8787/) and choose **See station announcements at Syntagma**. The station board follows the simulator in Greek or English. Turn on **Alert me about arrivals** to receive alerts for subsequent approaches while the page stays open. The board shows the arrival and departure messages as the vehicles move. Refresh and pause controls are available on the station page.

Stop the provider to see the stale notice after about five seconds without a new snapshot. Arrival alerts resume for new approaches after updates return. The station bridge uses read-only requests to the local Node server. Launching with `--demo` alone uses the existing Python demo.

## Connect to live sources

```bash
python3 src/doko-live/server.py
```

The local Python server uses the standard library. For live mode it connects to the ΟΑΣΑ Telematics endpoints, ΟΑΣΑ announcements, and STASY lift status. The app offers stop search by code, location or address, live bus positions and estimates, timetables, a direct-bus planner, favourites, lift watches and trip alerts. It shows transit information from those providers and is operated by the hackathon team.

In live mode, requests for nearby stops send rounded coordinates to ΟΑΣΑ. Address search sends the submitted text to Nominatim and, where needed, Photon. The optional basemap uses OpenStreetMap tiles. GPS for get-off alerts is processed in the browser, and the app does not persist coordinates. Favourites, settings and alert history live in browser storage and can be cleared in Settings.

**Virtual sensors** exist only in the demo. Live mode is unchanged: it has no Sensors page and keeps the ΟΑΣΑ announcements page.

**Rider reports** work in both modes and follow the Waze-style model in [docs/doko-crowdsourcing.md](../../docs/doko-crowdsourcing.md). There are no points, ranks or other game features.
- **What riders report:** a broken lift or escalator, or a closed station, with one tap on **Metro lifts**.
- **How they're shown:** next to STASY's status (in the demo, the sensors' status), never instead of it. They're labelled as unconfirmed until 2 riders agree.
- **How long they last:** a report clears when 2 riders answer that it works, or when its reporter is the only one still saying it's broken and answers that it works. Otherwise it expires 3 hours after the last "still broken" (1 hour for a closed station).
- **Limits:** each device can make one new report a minute.
- **Storage and privacy:** the server keeps reports in memory only, so a restart clears them. Each report stores the station, the problem, the times, and a random device ID made by the app. It stores no account, location or profile, and the server never sends device IDs back out.
- **Not built yet:** proof that the reporter is at the station. The device ID is made by the app, so it doesn't stop determined abuse.

Live data availability depends on the source and network. ΟΑΣΑ worked from Athens, and community reports indicate its telematics service may be unreachable from other regions. The live app has no metro arrival feed. STASY supplies the lift statuses and their availability can change. For routes with transfers the app offers a Google Maps link.

## Accessibility and verification

The demo targets WCAG 2.2 Level AA. Its design follows the ΕΚΠΑthon accessibility workshop: personalisation by need rather than diagnosis (**Τι χρειάζεσαι εδώ;**), instructions that are themselves accessible (**Πώς δουλεύει**), and alerts that are recognisable by symbol and title. See [docs/frontend-deck-basis.md](../../docs/frontend-deck-basis.md). It provides a skip link, visible keyboard focus, labelled controls, text alternatives to maps, Greek and English, adjustable text and contrast, reduced motion, adjustable alert duration, and a pause control on the main live data views. See [standards and verification](STANDARDS.md) for the assessment scope and evidence.

Keep the app open for alerts. Background tabs may slow refreshes. GPS and system notifications need localhost or HTTPS. Vibration depends on browser and hardware support. Check **Settings → Send a test alert** to see the cues available on your device.

```bash
python3 src/doko-live/tools/contrast.py
```

Leaflet 1.9.4 is bundled under its [BSD 2-Clause license](static/vendor/leaflet/LICENSE).
