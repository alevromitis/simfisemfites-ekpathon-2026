# Doko phone app (Capacitor)

Wraps the web app in `src/doko-live/static` as an Android and iPhone app. It is portrait-only and phone-only, and uses the phone's own haptics, notifications and GPS. The web version keeps working unchanged.

## The front door: offline metro finder

The app opens on **Doko Metro** (`static/metro.html`). It needs no internet and no GPS:

1. Where are you going? 2. Where are you now? Either pick your station, or say you are already on a train and give the station you just left plus the next one shown on the screen. Two neighbouring stations are enough to tell which line and direction the train is.
3. Doko says which line to take, what the platform and train sign will say, how many stops, where to change, and flags a wrong-way train.
4. **Start ride** counts stops with a timer. The rider taps once at each station to keep it in sync. Doko vibrates, flashes and shows a banner one stop before and at the stop to get off or change.
5. On the phone app the two alerts are also scheduled as **local notifications**, so the phone delivers them even if the app sleeps and there is no signal.

Station data and the route finder are in `js/metro-data.js` (24 + 20 + 27 stations, 66 unique). Time per stop is an average estimate, so the rider's tap is what keeps it accurate. The full bus, lift and announcement app is at `/app.html` in the phone build. On the web demo open `/metro.html`; the bus app stays at `/`.

## What is native

| Feature | Web | Phone app |
|---|---|---|
| Vibration | `navigator.vibrate` (Android browsers only) | Haptics plugin on Android and **iPhone** |
| System notifications | Service worker | Local notifications (Android channel with vibration) |
| GPS | Browser prompt | Native permission prompt |
| Orientation | Any | Portrait locked |

Code: `static/js/native.js` is the only place that talks to Capacitor. In a browser it does nothing.

## Setup (needs Node 20+; Android Studio for Android, a Mac with Xcode for iOS)

The app has no data of its own. It calls your Doko server, so start that first.

```bash
python3 src/doko-live/server.py --demo --host 0.0.0.0      # on your laptop
cd mobile && npm install
export DOKO_API_BASE=http://<laptop-ip>:8787 DOKO_DEV=1    # same Wi-Fi as the phone
npm run add:android      # once. Use add:ios on a Mac
npm run dev:android      # builds and runs on a connected phone
```

For a release build use an **https** server address and no `DOKO_DEV`: `DOKO_API_BASE=https://doko.example.org npm run android`, then build the APK or bundle in Android Studio (Build, Generate Signed Bundle / APK). A signed APK can go in the GitHub release as the executable.

iOS notes: plain http is blocked by App Transport Security, so use https or add an exception while testing. Set a signing team in Xcode.

## Limits to know about

- **Metro alerts are estimates.** They run on a timer, not on the train's real position. Scheduled notifications cover a locked screen, but on Android 12+ they may arrive a little late unless the user allows "Alarms & reminders" for Doko. Vibration patterns only play while the app is open; a notification uses the phone's own buzz.
- **Bus alerts fire while the app is running.** The bus watcher uses timers in the app. Android and iOS pause those soon after the screen locks, so a locked phone will not get a bus alert yet.
- **True background alerts need server push.** The server would have to hold each rider's watches, poll ΟΑΣΑ itself and send FCM (Android) and APNs (iPhone) messages through `@capacitor/push-notifications`. That needs a Firebase project and a push-capable server. It is not built yet.
- iPhone vibration is a run of taps rather than one continuous buzz, because iOS does not allow a chosen duration.
- Android cannot hide the app from tablets in the store listing by config alone. Restrict the device type in the Play Console.
