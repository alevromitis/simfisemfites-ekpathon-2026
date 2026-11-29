# Doko application functional and accessibility audit

29 November 2026. The audit covers the React rider app, its installable web app and the Node simulator that serves it. Tests used a local production build, a fresh simulator state and controlled events to reproduce timing and fault conditions. The earlier Python demo and phone wrapper received separate regression checks.

## Rider features and simulator rules

| Area | Verified behavior |
| --- | --- |
| Station board | Station and vehicle selection, approach and arrival alerts, duplicate and expired approach suppression, automatic end of an arrival watch, station alert cancellation when changing stations and preservation when returning to the same station. |
| Announcements and disruptions | English and Greek announcement selection and fallback, lift and escalator faults and repairs, station closures and reopenings, step-free transfers, vehicle breakdowns and jammed doors, frozen board and map during pause, live explicit watches while paused and resumed updates. |
| Nearby stations and trip planning | Sample location, permitted, denied and unavailable geolocation, distance order, unavailable live lift data, board links for simulator stations, missing and identical endpoints, address search with success, empty and failed responses, cancellation when a rider selects a different stop, transfer and platform instructions, daytime and overnight Athens service, urban and airport fares, ticket expiry, alternative routing, demo closure controls and followed-route fault and recovery alerts. |
| Rider reports | Form validation, equipment and closure reports, station filtering, duplicate merging, confirmation by a second rider, one-minute rate limit, one-hour and three-hour expiry, confirmation renewing expiry, and removal by two fixed votes or by the last reporter withdrawing. |
| Settings and help | Language and announcement language, dark mode, larger text, step-free routes, vibration calls, wake-lock acquisition and release through browser substitutes, notification permission outcomes, test alerts, duplicate visibility handling and history across reload. Verified the SMS and email link destinations without contacting 112. [Official Greek Civil Protection guidance](https://civilprotection.gov.gr/en/112/faq-frequently-asked-questions) |
| Offline app and notifications | Cold reload from the service worker cache, saved board and first trip plan while disconnected, a timed offline arrival estimate, authoritative arrival on reconnect, and summary of missed station changes. Push tests used a relay substitute to check expiry, routing to the right watch, payload decryption, replacement topics, unsubscribe and the notification worker's display and click handlers. |
| Backend and provider | API discovery, health, topology, stations, vehicles, approaching filters, transfers, active messages, events, SSE replay from cursor zero, status, JSON and Prometheus metrics and report and push routes. The reference provider delivered approach and arrival alerts to the React app at 5× speed and bilingual messages to the simulator bridge. The bridge preserved a frozen snapshot and resumed updates. |

## Accessibility checks

Safari and Chromium are the primary browser targets. The browser checks below use the completed application audit snapshot from 29 November 2026.

The target was WCAG 2.2 Level AA. Checks included semantics and text alternatives, keyboard access and focus, text resize and reflow, contrast and text spacing, language, status announcements, pointer controls and the ability to pause live updates. The project's workshop review and earlier standards and platform checks provided the rider scenarios. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C evaluation guidance](https://www.w3.org/WAI/test-evaluate/) · [Frontend workshop review](frontend-deck-basis.md) · [Project standards](../src/doko-live/STANDARDS.md)

- Chromium 156 and axe checked the station board, planner with results and demo faults, status with map, alert history, settings and help with a test alert. The 24 combinations of six views, two languages and default or forced colors had zero automated violations at 400% browser zoom from a 1280 px window. All six Greek views also reflowed at 320 CSS px with a simulated 200% browser font preference and the app's larger-text setting enabled.
- An additional 12 dark-mode checks at 320 CSS px passed with the WCAG text-spacing overrides in both languages. All four map direction buttons moved the map with a click or Enter. A live alert at 320 × 203 CSS px kept the focused control fully visible. [W3C text spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) · [W3C focus visibility](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) · [W3C dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- Keyboard tests checked the skip link, view headings, controls and map zoom, focus after alert dismissal, and focus recovery when rider reports were removed. The alert batch test confirmed that both messages reach the live region, with Greek marked as Greek.
- Chromium 156 with Orca 48.1 spoke the English lift outage and arrival, the planner’s From field label, and the route results heading.
- Playwright WebKit 26.5 on Linux passed 12 checks across all six views with iPhone viewport emulation, larger text and both interface languages. It reported no automated violations or horizontal overflow at 320 CSS px. The saved station board and trip planner opened after the test cut both the web and API connections.
- The supplementary Firefox ESR 153.8 and Orca 48.1 check sent the English lift outage, English arrival, planner input label, route results heading, follow switch and a Greek station announcement to Speech Dispatcher. The Greek utterance produced synthesized audio with the Greek voice, while focus stayed on the board control.

## Safari and Chromium retest

A local build of the 02:42 Athens-time working-tree snapshot passed the same test in Chromium 156 and Playwright WebKit 26.5. Each engine passed all six views in Greek and English at 320 CSS px with Larger text enabled, for 24 axe checks without violations or horizontal overflow. Both engines opened the saved station board and planned a route after the web and API connections were cut. The public deployment also opened the 136-stop planner and showed the €9 metro and €5.50 X95 airport options in both engines.

On the 02:40 snapshot, Chromium with Orca announced the English lift and arrival alerts, planner input and result heading, and a Greek station announcement while keyboard focus stayed on the board control. Native Safari with VoiceOver and installed iOS web app behavior still require an Apple device.

## Reproduced defects corrected

- The simulator counted a broken escalator as loss of step-free access. Station status now uses lifts and platform lifts for that decision.
- A delayed location or address lookup could override a rider's newer selection. A new selection invalidates the previous lookup.
- Opening the planner for the first time after an offline reload could fail when the map code was unavailable. The cached application shell now includes the map component. It displays a message when map tiles are unavailable.
- Greek text overflowed at larger sizes, and a new alert could cover the focused control. Text can wrap and the bottom bar reserves its measured height. Keyboard focus stays visible when the bar expands.
- A focused report vote lost focus on removal. Focus now moves to the report heading when its row disappears. A report form also resets when the rider changes stations.
- The planner's two sets of fields now have distinct accessible names. The map has Greek zoom labels and direction buttons for single-pointer movement. Nearby and status map data follow the paused board.
- Rapid alerts previously replaced the pending screen-reader announcement. A short batch now preserves each alert's text and language.
- SSE replay omitted the first event when the client supplied cursor zero. The push relay could send an expired approach warning. Both now follow their time and cursor rules.

## Standalone simulator and earlier mobile prototype

The standalone visual simulator passed play and pause, all four speed choices, random fault switching, all eight station selections, closures, lift and escalator failures, vehicle breakdown and door fault controls. A vehicle drawn over a station no longer intercepts the station click. The station has a native selector, faults preserve focus, and the simulation starts paused when reduced motion is enabled. The sampled standalone view had no horizontal overflow or axe violations at 320 CSS px.

The earlier Python demo passed contrast and 26 browser view checks in Greek and English at 320 CSS px. The Capacitor web packaging command produced the offline metro entry and full web app. Native builds and device behavior remain open.

## Coverage limits

- The WebKit checks cover engine behavior. Safari with VoiceOver on iOS and macOS still requires Apple-device testing, including the installed web app. Chromium with TalkBack on Android and with NVDA or JAWS on Windows also requires platform testing, along with switch access, voice control, refreshable braille and OS-level magnification.
- Physical vibration, mobile GPS permissions and notification delivery through a real mobile push service were outside the local fixture. The initial relay fixture used English notification text. The SMS and email destinations were inspected without making emergency contact.
- TypeScript and Vite built successfully. Including the map in the offline shell raised the main JavaScript bundle above Vite's 500 KB minified warning threshold. It is about 157 KB compressed.
- The audit fixes are in the shared working tree. The Raspberry Pi still serves the earlier trip planner deployment.

## Files changed

- Rider interactions and display in [App](../App.tsx), [Trip Planner](../TripPlanner.tsx), [Map](../MapView.tsx), [Rider Reports](../Reports.tsx), [Help](../Help.tsx) and [CSS](../index.css).
- Simulator rules and controls in [server](../doko-sim/server/server.js), [push relay](../doko-sim/server/push.js) and [visual simulator](../doko-sim/index.html).
