# Doko – HANDOFF

Doko is a friendly helper for people who use Athens public transport (ΟΑΣΑ) and rely on **visual and haptic** information instead of sound. The first audience is deaf and hard-of-hearing riders. The second is riders with movement difficulties who need to know whether lifts and escalators work. The design should generalize to other disabilities.

## Status
A working front-end MVP with **fake demo data** and **placeholder mascot art**. Nothing talks to a real API yet.

- Source: `doko.html` (single file, no build step, no dependencies except one Google Font)
- Live preview: https://claude.ai/artifact/3cAgvRcUEUMkutSYNYF13k
- To run locally: open `doko.html` in a browser. For vibration, test on an Android phone.

## What exists
| Area | Behavior |
|---|---|
| Buses tab | Countdown cards (line badge, destination, stop, ETA). Under 2 min shows "arriving". |
| Metro tab | Same cards, with M1/M2/M3 line colors and a platform label. |
| Access tab | Per station: overall chip ("Step-free route works" / "Something is out") plus every elevator and escalator with a ✓/✕ status. Status uses icon and text, never color alone. |
| Alerts | Tap 🔔 to watch a ride or station. A banner with Doko, a screen-edge flash, a vibration and (if permitted) a system notification fire together. |
| Vibration patterns | bus `[120,100,120]`, metro `[500]`, access problem `[80,60,80,60,80]`. In the `PAT` object. |
| Mascot | `doko(mood)` returns an SVG string. Moods: `happy`, `alert`, `oops`. Placeholder art. |
| Scenes | Doko rides a bus or train across the top of the tab (`vehicle()`, `scene()`). |
| Demo buttons | "bus/train in 5 s", "break a lift", "fix all", "Test vibration", "Test alert". Remove or hide behind a debug flag before release. |
| Theme / a11y | Light and dark via CSS tokens, `prefers-reduced-motion` respected, visible focus rings, `aria-live` on the banner. |

## Code map (all in `doko.html`)
1. `<style>`: tokens on `:root` (light, dark under media query, plus `data-theme` overrides), then components.
2. Mascot and scene functions: `doko()`, `vehicle()`, `scene()`.
3. **Data layer**: `rides[]` and `stations[]` hold demo data. This is the part to replace.
4. `alertUser(msg, kind, mood, bad)`: banner, flash, vibration and notification.
5. View functions: `rideCard()`, `stationCard()`, `render()`.
6. Click handler (event delegation) and the 1-second clock that decrements `secs` and fires alerts.

### Data shapes
```js
ride    = { id, kind:'bus'|'metro', line, dest, where, secs }   // secs = seconds until arrival
station = { id, name, devs:[{ n:'Elevator · street ↔ lobby', ok:true }] }
```
Watched items live in `watch` (a Set of ids). Alerts already sent live in `fired`.

## Design decisions to keep
- **Tone:** playful and encouraging, never pitying. Errors say what is wrong and are lightly funny ("Oops!"). Doko is never sad.
- **Palette:** navy ink `#14213D`, sun yellow `#FFC93C` (Doko and highlights), teal `#12A594` (good), coral `#D8344A` (problem). Dark-mode variants are in the tokens.
- **Type:** Baloo 2, with a rounded system fallback.
- **Every alert needs at least two channels** (visual and haptic). Color is never the only signal.
- **Mascot variants wanted:** in a bus, in a metro, at an elevator, waving, with a bell, celebrating.

## Real data: plan (all unverified, check before building)
- **Bus arrivals:** the open ΟΑΣΑ telematics API. Probably `https://telematics.oasa.gr/api/?act=getStopArrivals&p1=<stopCode>`. Stop lookup and route actions also exist on the same endpoint.
- **A hosted web page cannot call other sites** (the preview's content-security policy blocks it). A real deployment needs either a small proxy or serverless function (also handles CORS and caching), or a native/PWA app on your own origin.
- **Metro times:** not in the bus telematics API as far as I know. Check ΟΑΣΑ open data or GTFS feeds, and STASY. A fallback is static timetable plus headway estimates, labeled as "scheduled".
- **Lift and escalator status:** I could not confirm a machine-readable source. STASY publishes out-of-service lists on its site. If there is no API, this needs scraping or a manual feed. Decide early, because the Access tab is core to the idea.
- Replace the demo `setInterval` in the clock section with: poll the proxy every 10 to 20 s, store the server ETA, and only count down locally between polls.

## Known issues
1. **`render()` runs every second on Buses and Metro**, rebuilding the DOM. That drops keyboard focus and can swallow a tap mid-render. This is a real accessibility bug. Fix: update only the ETA text nodes, or render only on data change. `refreshNumbers()` also contains a leftover no-op line.
2. Notifications and vibration are best-effort in a browser tab. Nothing fires when the page is closed or the phone is locked. That requires push notifications (PWA with a service worker and push server) or a native app.
3. iOS Safari has no `navigator.vibrate`. Native iOS haptics would need a native app.
4. The mascot's SVG is embedded in a `foreignObject` inside the vehicle SVG. This works in modern browsers but is fragile. Replace with real art when it exists.
5. English only. Greek strings (`Βουλή` and so on) are inline. Add an i18n layer (EL and EN at minimum).
6. No persistence: watched rides reset on reload. Use `localStorage` (try/catch every access) or a backend.
7. No location, stop search or favorites yet. The stop is hard-coded to Syntagma.

## Suggested next steps, in order
1. Fix issue 1 (stable DOM, ETA-only updates).
2. Stand up the proxy and wire `getStopArrivals` for one real stop. Keep demo mode behind a flag.
3. Stop picker with search, favorites and geolocation.
4. Resolve the lift-status data source, then wire the Access tab.
5. Turn it into a PWA (manifest, service worker, push) so alerts work in the background.
6. Real Doko artwork and animations. Keep the `doko(mood)` interface so the swap is a one-function change.
7. Greek and English, a "calm mode" (fewer items, larger text), and a haptic-pattern customizer for deaf-blind users.
8. Test with real users from the deaf and hard-of-hearing community and wheelchair users before polishing.

## Constraints from the original brief
- Must use the open ΟΑΣΑ API.
- Must work through visual and movement/vibration cues, not sound.
- Must feel fun and uplifting, with a mascot.
- Should be generalizable beyond hearing disabilities.

## Update 28/11: rider reports (in `src/doko-live`)
The current app is `src/doko-live`, not `doko.html`. It now has a crowdsourced loop: a rider reports a problem, other riders confirm it, and a confirmed problem becomes an alert.
- **Problem types:** bus screen off or wrong, announcement by sound only, stop sign or display, lift or escalator. They're reported against a stop, a bus (number and line) or a STASY station.
- **Server:** `reports.py` holds the rules and the JSON store. `server.py` adds `GET /api/reports` and `POST /api/reports[/<id>/vote|flag]`, which are same-origin only. Demo seeds are in `demo_data.py`. Tests: `python3 -m unittest discover tests`.
- **UI:** `static/js/reports.js` has the list, form and alert check. It's used on the stop, route and metro-lifts pages, and `views/reports.js` is the scorecard page.
- **Open questions:** is 3 the right number of confirmations? Should an operator get a moderation view? Should reports reach ΟΑΣΑ and STASY directly?
