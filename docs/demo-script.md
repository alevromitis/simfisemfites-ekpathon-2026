# Demo script: the Doko simulator on stage

This is the presenter's step-by-step for slide 4 («Υλοποίηση & Demo», about 50 s of the 3-minute pitch). The demo is the **Disruption demo** («Επίδειξη διαταραχών») inside the rider app. It runs Evan's simulator engine (`doko-sim/sim.js`) in the browser, on a live clock: vehicles, arrivals and metrics move in real time, while faults happen only when you press the step button, so the alerts and trip results are the same every run. It needs no server, so the live feed cannot break it mid-pitch. Faults you trigger there stay in the demo and never reach real riders.

The on-screen text quoted below was checked on the public app on 29 November 2026 (Greek interface, deploy cf3c82c). Arrival times on the board move, so the script never reads them out.

## Before 13:30: set up the presenting laptop

1. Open **https://doko.taild4c763.ts.net** in the browser you will present from. Set the interface to Greek (Ρυθμίσεις) and turn on larger text if the room is big.
2. Press **«Επίδειξη διαταραχών»** in the top menu.
3. Check that **Σενάριο** shows **«Βλάβη ανελκυστήρα στο Σύνταγμα»** and the status line says **«Βήμα 1 από 3 · Κανονική λειτουργία»**. If not, press **«Επαναφορά σεναρίου»**.
4. Scroll so the status line, **«Τι βλέπει ο επιβάτης»** and **«Επίπτωση σε ενδεικτική διαδρομή χωρίς σκαλιά»** fit on one screen. Zoom the browser (Ctrl +) until the back row can read it.
5. Leave this tab open behind the slides. Switch to it with Alt+Tab, not by typing a URL.
6. Have the backup ready: [demo/doko-demo.webm](../demo/README.md) opened in VLC or embedded on slide 4, with the Greek text track on.
7. Turn on live captions for Σωτήρης (see [pitch/README.md](../pitch/README.md#accessible-delivery-on-the-day)).

**One thing that can surprise you:** a strip starting **«Ειδοποίηση εφαρμογής επιβάτη:»** may appear at the top. It is the real rider app announcing a train (for example "doors open, mind the gap") at the station picked on the board. It is labelled on purpose so it is not confused with the demo. Ignore it, or pick a quiet station on the board beforehand. The live feed now also runs with random faults (CHAOS=1 since 10:16), so the live board may show faults of its own. The Disruption demo is not affected.

## On stage: the 50-second run (lift scenario, 3 steps)

Say what is on screen, every time. Two judges are blind, so never say "as you can see". The speaker says their name first.

| # | You do | Screen shows | You say (≈ time) |
|---|---|---|---|
| 0 | Alt+Tab to the demo tab. | **«Βήμα 1 από 3 · Κανονική λειτουργία. Η διαδρομή είναι διαθέσιμη στην προσομοίωση.»** | «Αυτός είναι ο προσομοιωτής του Doko: ένα εικονικό δίκτυο στο κέντρο της Αθήνας, με αισθητήρες σε ανελκυστήρες, κυλιόμενες, πόρτες και συρμούς. Μια επιβάτρια σε αμαξίδιο πάει από την Ομόνοια στον Φιξ, με αλλαγή στο Σύνταγμα. Όλα λειτουργούν.» (12 s) |
| 1 | Press **«Επόμενο βήμα»**. | **«Βήμα 2 από 3 · Καταγράφηκε διαταραχή. Σύνταγμα: Ανελκυστήρας, δρόμος – αποβάθρα εκτός λειτουργίας. Αυτή η διαδρομή δεν είναι διαθέσιμη.»** Under it: the alert, the board with the lift **«Εκτός λειτουργίας»**, the trip marked blocked, and **«Εναλλακτική στην προσομοίωση»**: Γραμμή 2 ως Συγγρού-Φιξ, then walk to Φιξ. On the map, Σύνταγμα gets a «!». | «Ο αισθητήρας στο Σύνταγμα αναφέρει βλάβη στον ανελκυστήρα. Η επιβάτρια δεν το ακούει από μεγάφωνο: της έρχεται γραπτή ειδοποίηση και δόνηση. Το Doko βλέπει ότι η αλλαγή στο Σύνταγμα δεν είναι πια χωρίς σκαλιά και προτείνει άλλη διαδρομή: Γραμμή 2 ως τη Συγγρού-Φιξ και λίγο περπάτημα.» (20 s) |
| 2 | Press **«Επόμενο βήμα»**. | **«Βήμα 3 από 3 · Αποκατάσταση λειτουργίας. Σύνταγμα: Ανελκυστήρας, δρόμος – αποβάθρα λειτουργεί ξανά. Η διαδρομή είναι διαθέσιμη στην προσομοίωση.»** | «Μόλις φτιαχτεί, το μαθαίνει κι αυτό. Όχι ένα αυτοκόλλητο "προσβάσιμος σταθμός", αλλά η κατάσταση τώρα.» (10 s) |
| 3 | Alt+Tab back to the slides. | | «Σήμερα τα δεδομένα είναι προσομοίωση. Ο ίδιος server δέχεται αύριο αισθητήρες του ΟΑΣΑ ή της ΣΤΑΣΥ, και οι επιβάτες μπορούν ήδη να αναφέρουν βλάβες.» (8 s) |

That is about 50 s. If you are behind on time, skip row 2 and say its line while going back to the slides.

The «Επόμενο βήμα» button is the big filled one; «Προηγούμενο βήμα» goes back one step if you press too far. The status line is a live region, so a screen-reader user in the room hears each step.

## If something goes wrong

- **The page does not load or the Wi-Fi is down:** play the backup video and narrate it with its [transcript](../demo/README.md#απομαγνητοφώνηση-greek-transcript). Do not troubleshoot on stage.
- **Wrong scenario or step:** press «Επαναφορά σεναρίου» and start again from row 0. It always returns to the same starting state.
- **You pressed «Παύση ζωντανής ενημέρωσης»:** harmless. The clock freezes; the steps still work. Press «Συνέχιση ζωντανής ενημέρωσης» to restart it.

## For the Q&A: other scenarios

Pick them from **Σενάριο**. Each starts again at step 1. Have the answer below ready; run the scenario only if there is time.

| Question | Scenario | What it shows |
|---|---|---|
| "What if your data feed or the phone's connection drops?" | **«Διακοπή και επανασύνδεση πηγής δεδομένων»** (6 steps) | Step 2: **«Διακοπή ροής δεδομένων»**, the board keeps its last snapshot and says live alerts are paused. Step 3: a lift fails during the outage, and the rider is not told something false. Step 4: **«Η πρόσβαση χωρίς σκαλιά είναι άγνωστη. Περίμενε νέα δεδομένα ή ρώτησε το προσωπικό του σταθμού.»** Step 5: after reconnecting, the missed lift alert arrives and the trip is blocked. The metrics at the bottom show the alert delay. Doko says "unknown", never a false "OK". |
| "What about a whole station closing?" | **«Κλείσιμο σταθμού Συντάγματος»** | **«Σύνταγμα: ο σταθμός έκλεισε: βλάβη στη σηματοδότηση.»** The trip is blocked and the demo offers an alternative, as with the lift. |
| "And inside the train?" | **«Κολλημένη πόρτα στον συρμό M2-01»** | **«M2-01: η πόρτα 2 έχει κολλήσει.»** The trip stays available with a warning: the warning that otherwise only the train's speaker would give. |
| "A broken-down train?" | **«Βλάβη συρμού M2-01»** | **«M2-01: ακινητοποιήθηκε (βλάβη στη σηματοδότηση).»** M2-01 stops and drops out of the arrival times; the trip stays available with a warning. |
| "Escalators?" | **«Βλάβη κυλιόμενης σκάλας στο Σύνταγμα»** | The escalator is out, but the lift still works, so the step-free trip stays available with a warning instead of being blocked. |

Scroll down to **«Μετρικές σεναρίου»** if a judge asks about reliability data: events at the source, alerts received, time out of service, alert delay. The real server keeps the same metrics per station, train and lift (`/api/v1/metrics`, see [doko-sim/HANDOFF.md](../doko-sim/HANDOFF.md#reliability-metrics-collected-by-the-doko-server)).

## Optional: Evan's full network simulator (booth or long Q&A only)

`doko-sim/index.html` is the operator's view: a map with moving vehicles, a Break/Fix button for every lift, escalator, door and train, and an event feed that shows each event's push and vibration pattern. It is not on the public site and needs a local web server, so don't use it in the 3-minute pitch.

From the repository root:

```bash
cd doko-sim && python3 -m http.server 8000
```

Then open http://localhost:8000, pick **Syntagma** in "Choose a station", and press **Break** next to the lift. The event feed shows `station.equipment_fault · push + vibrate [80,60,80,60,80]`. That is exactly what the rider's phone receives. This page is in English and runs on its own: its faults do not reach the rider app.

## After the pitch

Press «Επαναφορά σεναρίου» so the next person starts from step 1.
