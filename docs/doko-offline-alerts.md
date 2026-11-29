# Doko offline alerts and app polish

How the React rider app (`App.tsx`, `alerts.ts`, `public/`) keeps alerting a rider who loses signal, for example in a metro tunnel, and what was checked. Server side: `doko-sim/server/push.js` and the Web Push section of `doko-sim/API.md`.

## What the rider gets

| Situation | What happens |
|---|---|
| App open, online | Live SSE alerts as before: on-screen text in the `role=status` live region, vibration, and a system notification when the tab is in the background (if the rider turned that on). |
| App open, signal lost | The board stays, marked "Offline. Board from HH:MM" with a heavy left rule. A watched vehicle keeps being tracked on the device: Doko estimates its approach (20 s before, in provider time) and arrival from the last ETA and the measured clock rate, and alerts then, labelled as an estimate. Estimates older than 2 minutes of no data are not shown as live. |
| Signal returns | Doko restarts the stream, pulls the events it missed from `/api/v1/events?since=` and reports them once, with times: "M1-02 arrived at Syntagma at 00:44, while Doko was offline." Several missed station changes are combined into one alert. A watch whose vehicle already arrived ends. |
| App closed or phone asleep | With "Notifications when Doko is in the background" on, the app subscribes to Web Push for its watches. The server encrypts matching events and sends them to the browser's push service. The service worker shows them as system notifications even with no Doko tab open. If the phone is offline, the push service holds the message until it reconnects (TTL: approach until it is no longer valid, arrival 10 min, station and lift changes 1 h). A newer alert for the same vehicle, lift or station replaces an older undelivered one. |
| Cold start with no connection | The service worker serves the cached app. The last board (saved in `localStorage` every 5 s, up to 12 stations' details) is shown with its time, and a watch can still start from an estimated arrival. |

Station alerts (closures, lift faults and repairs) can't be estimated, so offline they arrive through push, or as the catch-up summary when the app reconnects.

Notifications use the same tag in the page and in the service worker (`doko-<vehicle>@<station>-<type>`, or `doko-<event id>`), so a rider never gets the same alert twice. Warnings use `requireInteraction` so they stay until dismissed.

## Polish and accessibility

- Logo: the Doko rabbit on a solid tile, drawn in the theme colors (`Logo` in `App.tsx`, `aria-hidden`; the wordmark link is named "Doko, station board"). It switches with dark mode and uses system colors in forced-colors mode.
- Favicon (`public/favicon.svg`, `favicon.ico` 16/32/48), app icons 192/512, a maskable 512, an Apple touch icon and a monochrome 96 px notification badge. Source SVGs for the non-public variants are in `docs/icons/`. Rebuild with `rsvg-convert -w 512 -h 512 public/icons/icon.svg -o public/icons/icon-512.png` and the same for the other sizes.
- `public/manifest.webmanifest`: standalone app, name, description, icons. `index.html`: description, `theme-color` (updated from the app for dark mode), manifest and icon links, `viewport-fit=cover` with safe-area padding, and a `<noscript>` message.
- Settings: "Notifications when Doko is in the background" (explains denied, unsupported and iPhone cases in text), "Keep the screen on while watching" (Screen Wake Lock), and a plain-language "Without a connection" section.
- Offline and stale states are said in words and marked with a heavy rule, not by color.

## Limits

- iPhone and iPad: Web Push works only after "Add to Home Screen" (iOS 16.4+). The setting says so.
- Browsers throttle background tabs, so on-device estimates may fire late when the tab is hidden. Push is the reliable path for a closed or hidden app.
- Push needs HTTPS (the public Funnel URL has it; `localhost` also works) and a browser push service. Watches and generated VAPID keys survive restarts on persistent storage. A watch expires 30 days after the app last registers it. Background notifications use the interface language saved with the watch.
- Catch-up covers the server's last 1000 events, about a quarter hour at the demo's `SPEED=5`. After a longer gap Doko shows the current board without the full history.
- Estimates assume the vehicle keeps its last ETA. A breakdown in the tunnel shows only after reconnecting (or via push).

## Checks run (29/11, local stack: server + virtual provider, `CHAOS=0 SPEED=5`, production build)

- RFC 8291 example message reproduced byte for byte by `push.js`; VAPID JWT verified with the public key. `tsc --noEmit` passes.
- Offline through a proxy that cut the connection: the arrival estimate fired on time; on reconnect the missed arrival was reported with its time and the watch ended. Station watch catch-up combined missed changes into one alert.
- Offline cold start (web server and backend stopped): the cached app showed the saved board, its time and estimated arrivals; a watch started offline alerted and caught up afterwards.
- Firefox, real Mozilla push service: notifications turned on through the Settings toggle, Syntagma watched, page closed, lift fault injected, and the service worker showed "Escalator, street to platform at Syntagma is out". A closure sent while Firefox was not running was shown after it started again.
- axe-core (WCAG 2.2 AA + best practices): 0 violations on all four screens in light and dark. No horizontal scroll at 320 px with normal and larger text. New toggles are buttons with `aria-pressed`, 64 px tall, in tab order.

## Deploying

The public stack on the rpi copies a fixed list of files into its build. It also needs `public/`, `alerts.ts` and `doko-sim/server/push.js`. Caddy already proxies `/api/v1`, which includes the push routes. Serve `public/sw.js` without long caching. Mount writable storage for `PUSH_DATA_FILE`, which defaults to `${DATA_FILE}.push.json`. Keep the existing VAPID pair when deploying to preserve browser subscriptions.
