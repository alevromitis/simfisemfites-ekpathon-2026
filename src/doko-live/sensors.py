"""Virtual sensors for the Doko demo.

None of these sensors exist on Athens buses, trains or stations today. They are hypothetical:
Doko simulates them to show what a deaf or hard-of-hearing rider would get if the operators
(ΟΑΣΑ, ΣΤΑΣΥ) fitted them and shared what they read. There are four kinds:

    lift / escalator    each lift and escalator reports whether it is running
    train position      beacons in the tunnel say where each metro train is, so Doko can give
                        arrival times and notice a train stopped between stations
    announcement        the speaker system of a bus, train or station sends each spoken
                        announcement as text (taken from the system itself, no microphone)
    bus screen + doors  the next-stop screen (working or dark), the doors and the stop-request lamp

The simulation is deterministic and lives in memory. Time moves on lazily, one second at a
time, whenever someone asks for a reading, so an idle server does no work. A short script
repeats every LOOP seconds so the demo keeps changing, and presenters can trigger the same
events on cue (see TRIGGERS).
"""
from __future__ import annotations

import math
import threading
import time
from collections import deque
from datetime import datetime
from zoneinfo import ZoneInfo

ATHENS = ZoneInfo("Europe/Athens")

LOOP = 720                    # the scripted events repeat every 12 minutes
EVENTS_KEPT = 400             # recent events in memory (routine ones included)
CATCH_UP = 3600               # an idle server replays at most an hour of simulated time

METRO_LINE = "3"
METRO_NAME = {"el": "Γραμμή 3 (δείγμα)", "en": "Line 3 (sample)"}
# A sample stretch of metro line 3, west to east: key (as in the lift data), Greek, English, lat, lng,
# and the side the doors open on (island platforms on the left, side platforms on the right; sample data).
STATIONS = [
    ("ΜΟΝΑΣΤΗΡΑΚΙ", "Μοναστηράκι", "Monastiraki", 37.9761, 23.7256, "left"),
    ("ΣΥΝΤΑΓΜΑ", "Σύνταγμα", "Syntagma", 37.9750, 23.7353, "right"),
    ("ΕΥΑΓΓΕΛΙΣΜΟΣ", "Ευαγγελισμός", "Evangelismos", 37.9764, 23.7470, "right"),
    ("ΜΕΓΑΡΟ ΜΟΥΣΙΚΗΣ", "Μέγαρο Μουσικής", "Megaro Moussikis", 37.9792, 23.7532, "left"),
    ("ΑΜΠΕΛΟΚΗΠΟΙ", "Αμπελόκηποι", "Ambelokipi", 37.9871, 23.7570, "right"),
]
SIDE = {"left": {"el": "αριστερά", "en": "left"}, "right": {"el": "δεξιά", "en": "right"}}

# Running times in seconds (shortened, so things happen during a demo)
BUS_RUN, BUS_DWELL, BUS_LAYOVER = 70, 20, 90
TRAIN_RUN, TRAIN_DWELL, TRAIN_LAYOVER = 90, 25, 60


def _stop(key, el, en, lat, lng, code=None, side=None):
    return {"key": key, "el": el, "en": en, "lat": lat, "lng": lng, "code": code, "side": side}


class Vehicle:
    """A bus or train that runs one direction of one route, over and over.

    phase "layover": waiting at the first stop before it starts; "dwell": stopped at stop `idx`;
    "move": between stop `idx` and `idx + 1`, `t` seconds after leaving.
    """

    def __init__(self, kind, vid, line, route, stops, to, run, dwell, layover):
        self.kind, self.id, self.line, self.route = kind, vid, line, route
        self.stops, self.to = stops, to
        self.run, self.dwell, self.layover = run, dwell, layover
        self.phase, self.idx, self.t = "layover", 0, 0
        self.held = 0             # seconds still stopped in the tunnel (trains)
        self.held_since = None
        self.stop_req = False     # bus: the stop-request lamp for the next stop
        self.screen_ok = True     # bus: the next-stop screen
        self.trips = 0

    @property
    def last(self):
        return len(self.stops) - 1

    def where(self):
        """(lat, lng, heading in degrees) from the stops; straight lines between them."""
        a = self.stops[self.idx]
        if self.phase != "move":
            b = self.stops[min(self.idx + 1, self.last)] if self.idx < self.last else a
            f = 0.0
        else:
            b = self.stops[self.idx + 1]
            f = min(1.0, self.t / self.run)
        lat, lng = a["lat"] + (b["lat"] - a["lat"]) * f, a["lng"] + (b["lng"] - a["lng"]) * f
        dy, dx = b["lat"] - a["lat"], (b["lng"] - a["lng"]) * math.cos(math.radians(a["lat"]))
        heading = (math.degrees(math.atan2(dx, dy)) + 360) % 360 if (dx or dy) else 0
        return lat, lng, round(heading)


class SensorNet:
    """All the virtual sensors. Every public method is thread-safe and first brings time up to now."""

    def __init__(self, bus_stops, bus_routes, start: float | None = None):
        self._lock = threading.Lock()
        self.start = int(time.time() if start is None else start)
        self.clock = self.start
        self.events: deque = deque(maxlen=EVENTS_KEPT)
        self.seq = 0
        self.pending_hold = 0

        # metro line 3: three trains each way
        st = [_stop(k, el, en, lat, lng, side=side) for k, el, en, lat, lng, side in STATIONS]
        self.routes = {
            "M3-up": {"line": METRO_LINE, "kind": "train", "stops": st, "to": {"el": st[-1]["el"], "en": st[-1]["en"]}},
            "M3-down": {"line": METRO_LINE, "kind": "train", "stops": st[::-1], "to": {"el": st[0]["el"], "en": st[0]["en"]}},
        }
        self.trains = []
        for d, route in (("up", "M3-up"), ("down", "M3-down")):
            for n in range(3):
                v = Vehicle("train", f"3{'A' if d == 'up' else 'B'}{n + 1}", METRO_LINE, route,
                            self.routes[route]["stops"], self.routes[route]["to"], TRAIN_RUN, TRAIN_DWELL, TRAIN_LAYOVER)
                v.dir = d
                self.trains.append(v)

        # buses: two on each direction of the sample line
        self.buses = []
        for r in bus_routes:
            code = str(r["RouteCode"])
            ordered = bus_stops if r["RouteType"] == 1 else bus_stops[::-1]
            stops = [_stop(str(s["code"]), s["el"], s["en"], s["lat"], s["lng"], code=str(s["code"])) for s in ordered]
            self.routes[code] = {"line": r["LineID"], "kind": "bus", "stops": stops,
                                 "to": {"el": stops[-1]["el"], "en": stops[-1]["en"]}}
            first = 101 if r["RouteType"] == 1 else 102
            for n in range(2):
                self.buses.append(Vehicle("bus", str(first + 2 * n), r["LineID"], code, stops,
                                          self.routes[code]["to"], BUS_RUN, BUS_DWELL, BUS_LAYOVER))

        # spread them along their routes, silently
        cycle_t = TRAIN_LAYOVER + (len(st) - 1) * (TRAIN_RUN + TRAIN_DWELL)
        cycle_b = BUS_LAYOVER + (len(bus_stops) - 1) * (BUS_RUN + BUS_DWELL)
        for i, v in enumerate(self.trains):
            self._skip(v, (i % 3) * cycle_t // 3 + (40 if v.dir == "down" else 0))
        for i, v in enumerate(self.buses):
            self._skip(v, (i % 2) * cycle_b // 2 + (i // 2) * 35 + 10)  # two per route, half a cycle apart

        # lifts and escalators: two of each at every station
        self.equipment = {}
        for i, (key, el, en, *_rest) in enumerate(STATIONS):
            for eid, kind, name_el, name_en in (
                (f"s{i}-l1", "lift", "Ασανσέρ από την οδό στα εκδοτήρια", "Lift from the street to the ticket hall"),
                (f"s{i}-l2", "lift", "Ασανσέρ από τα εκδοτήρια στις αποβάθρες", "Lift from the ticket hall to the platforms"),
                (f"s{i}-e1", "escalator", "Κυλιόμενη σκάλα προς την έξοδο (άνοδος)", "Escalator up to the exit"),
                (f"s{i}-e2", "escalator", "Κυλιόμενη σκάλα προς τις αποβάθρες (κάθοδος)", "Escalator down to the platforms"),
            ):
                self.equipment[eid] = {"id": eid, "station": key, "stationEl": el, "stationEn": en, "kind": kind,
                                       "name": {"el": name_el, "en": name_en}, "ok": True, "since": self.start * 1000}
        # Known faults when the demo starts: a lift at Syntagma, and the screen of bus 102.
        self.equipment["s1-l1"].update(ok=False, since=(self.start - 25 * 60) * 1000)
        for v in self.buses:
            if v.id == "102":
                v.screen_ok = False

    # ------------------------------------------------------------ time
    def _skip(self, v: Vehicle, seconds: int):
        for _ in range(seconds):
            self._step(v, quiet=True)

    def _advance(self, now: float):
        target = int(now)
        if target - self.clock > CATCH_UP:
            self.clock = target - CATCH_UP
        while self.clock < target:
            self.clock += 1
            elapsed = (self.clock - self.start) % LOOP
            for offset, action in SCRIPT:
                if offset == elapsed:
                    getattr(self, action)()
            for v in self.trains + self.buses:
                self._step(v)

    def _blocked(self, v: Vehicle) -> int:
        """Seconds until the tunnel section ahead of a train is free (a train ahead is still in it)."""
        wait = 0
        for o in self.trains:
            if o is not v and o.route == v.route and o.phase == "move" and o.idx == v.idx:
                wait = max(wait, o.held + max(1, o.run - o.t))
        return wait

    def _step(self, v: Vehicle, quiet=False):
        if v.phase in ("layover", "dwell"):
            v.t += 1
            if v.t < (v.layover if v.phase == "layover" else v.dwell):
                return
            if v.phase == "dwell" and v.idx == v.last:  # end of the line: back to the start, out of service
                v.phase, v.idx, v.t = "layover", 0, 0
                v.trips += 1
                return
            if v.kind == "train" and self._blocked(v):
                return  # signals hold it in the station until the section ahead is clear
            v.phase, v.t = "move", 0
            v.stop_req = False
            if not quiet:
                self._on_depart(v)
            return
        if v.held:
            v.held -= 1
            if not v.held and not quiet:
                self._on_release(v)
            return
        v.t += 1
        if v.kind == "train" and self.pending_hold and v.t == 15 and not quiet:
            self._hold(v, self.pending_hold)
            self.pending_hold = 0
            return
        if v.kind == "bus" and v.t == 15:
            v.stop_req = (int(v.id) + v.idx + v.trips) % 3 != 0  # someone pressed STOP (or nobody did)
        if v.t >= v.run:
            v.idx += 1
            v.phase, v.t = "dwell", 0
            if not quiet:
                self._on_arrive(v)

    # ------------------------------------------------------------ events
    def _emit(self, kind, level, text, source, *, sensor, line=None, station=None, vehicle=None,
              direction=None, routine=False, between=None):
        self.seq += 1
        self.events.append({
            "id": self.seq, "at": self.clock * 1000, "kind": kind, "sensor": sensor, "level": level,
            "routine": routine, "line": line, "station": station, "vehicle": vehicle, "dir": direction,
            "between": between, "text": text, "source": source,
        })

    @staticmethod
    def _source(v: Vehicle, what_el="μεγάφωνο", what_en="speaker"):
        if v.kind == "bus":
            return {"el": f"Λεωφορείο {v.line} · όχημα {v.id} ({what_el})", "en": f"Bus {v.line} · vehicle {v.id} ({what_en})"}
        return {"el": f"Τρένο {v.id} προς «{v.to['el']}» ({what_el})", "en": f"Train {v.id} to {v.to['en']} ({what_en})"}

    def _pa(self, v: Vehicle, el, en, *, routine):
        self._emit("pa", "info" if routine else "warn", {"el": el, "en": en}, self._source(v),
                   sensor="announcement", line=v.line, vehicle=v.id, direction=getattr(v, "dir", None), routine=routine)

    def _on_depart(self, v: Vehicle):
        nxt = v.stops[v.idx + 1]
        if v.kind == "bus":
            self._pa(v, f"Επόμενη στάση: «{nxt['el']}».", f"Next stop: {nxt['en']}.", routine=True)
        else:
            side = SIDE[nxt["side"]]
            self._pa(v, f"Επόμενος σταθμός: «{nxt['el']}». Οι πόρτες θα ανοίξουν από τα {side['el']}.",
                     f"Next station: {nxt['en']}. The doors will open on the {side['en']}.", routine=True)

    def _on_arrive(self, v: Vehicle):
        if v.idx == v.last:
            self._pa(v, "Τέλος διαδρομής. Παρακαλούμε αποβιβαστείτε.", "This is the last stop. Please leave the vehicle.",
                     routine=True)

    def _hold(self, v: Vehicle, seconds: int):
        v.held, v.held_since = seconds, self.clock
        a, b = v.stops[v.idx], v.stops[v.idx + 1]
        self._emit("held", "bad",
                   {"el": f"Τρένο {v.id} προς «{v.to['el']}»: σταματημένο στη σήραγγα, ανάμεσα στους σταθμούς «{a['el']}» και «{b['el']}».",
                    "en": f"Train {v.id} to {v.to['en']}: stopped in the tunnel between {a['en']} and {b['en']}."},
                   {"el": "Αισθητήρες θέσης στη σήραγγα", "en": "Tunnel position sensors"},
                   sensor="train-position", line=v.line, vehicle=v.id, direction=v.dir, between=[a["key"], b["key"]])
        self._pa(v, "Το τρένο θα παραμείνει για λίγα λεπτά λόγω τεχνικού προβλήματος. Παρακαλούμε μείνετε μέσα στο τρένο.",
                 "This train will be held for a few minutes because of a technical problem. Please stay on the train.",
                 routine=False)

    def _on_release(self, v: Vehicle):
        mins = max(1, round((self.clock - (v.held_since or self.clock)) / 60))
        self._emit("released", "good",
                   {"el": f"Τρένο {v.id} προς «{v.to['el']}»: κινείται ξανά, με καθυστέρηση περίπου {mins} λεπτ.",
                    "en": f"Train {v.id} to {v.to['en']}: moving again, about {mins} min late."},
                   {"el": "Αισθητήρες θέσης στη σήραγγα", "en": "Tunnel position sensors"},
                   sensor="train-position", line=v.line, vehicle=v.id, direction=v.dir)
        self._pa(v, "Ευχαριστούμε για την υπομονή σας. Το τρένο συνεχίζει.", "Thank you for your patience. The train is moving again.",
                 routine=False)
        v.held_since = None

    def _set_equipment(self, eid: str, ok: bool):
        e = self.equipment[eid]
        if e["ok"] == ok:
            return False
        e.update(ok=ok, since=self.clock * 1000)
        state = {"el": "λειτουργεί ξανά", "en": "is working again"} if ok else {"el": "είναι εκτός λειτουργίας", "en": "is out of service"}
        self._emit(e["kind"], "good" if ok else "bad",
                   {"el": f"{e['name']['el']} στον σταθμό «{e['stationEl']}» {state['el']}.",
                    "en": f"{e['name']['en']} at {e['stationEn']} station {state['en']}."},
                   {"el": "Αισθητήρας ασανσέρ" if e["kind"] == "lift" else "Αισθητήρας κυλιόμενης σκάλας",
                    "en": "Lift sensor" if e["kind"] == "lift" else "Escalator sensor"},
                   sensor=e["kind"], line=METRO_LINE, station=e["station"])
        return True

    def _station_pa(self, idx: int, el: str, en: str):
        key, st_el, st_en, *_rest = STATIONS[idx]
        self._emit("pa", "warn", {"el": el, "en": en},
                   {"el": f"Σταθμός «{st_el}» (μεγάφωνο)", "en": f"{st_en} station (speaker)"},
                   sensor="announcement", line=METRO_LINE, station=key)

    # ------------------------------------------------------------ the script (and presenter triggers)
    def syntagma_pa(self):
        self._station_pa(1, "Το ασανσέρ από την οδό προς τα εκδοτήρια είναι εκτός λειτουργίας. "
                            "Αν χρειάζεστε βοήθεια, απευθυνθείτε στο προσωπικό του σταθμού.",
                         "The lift from the street to the ticket hall is out of service. "
                         "If you need help, please ask the station staff.")

    def escalator_fail(self):
        if self._set_equipment("s2-e1", False):
            self._station_pa(2, "Η κυλιόμενη σκάλα προς την έξοδο είναι εκτός λειτουργίας. Χρησιμοποιήστε το ασανσέρ ή τις σκάλες.",
                             "The escalator up to the exit is out of service. Please use the lift or the stairs.")

    def escalator_fix(self):
        self._set_equipment("s2-e1", True)

    def lift_fail(self):
        self._set_equipment("s2-l1", False)

    def lift_fix(self):
        self._set_equipment("s2-l1", True)

    def megaro_lift_fail(self):
        self._set_equipment("s3-l2", False)

    def megaro_lift_fix(self):
        self._set_equipment("s3-l2", True)

    def hold_train(self, seconds: int = 100):
        """Holds a train in the tunnel: the one heading east that is deepest in its section, if any."""
        moving = [v for v in self.trains if v.phase == "move" and not v.held]
        if not moving:
            self.pending_hold = seconds  # the next train to leave a station stops 15 s later
            return
        moving.sort(key=lambda v: (v.dir != "up", -v.t))
        self._hold(moving[0], seconds)

    def bus_announce(self):
        """The driver of a bus toward Evangelismos announces a temporary stop (sample service change)."""
        route = next(code for code, r in self.routes.items() if r["kind"] == "bus")  # the first direction
        buses = sorted((v for v in self.buses if v.route == route), key=lambda v: (v.phase != "move", v.phase == "layover"))
        if not buses:
            return
        v = buses[0]
        self._emit("pa", "warn",
                   {"el": "Λόγω έργων, η στάση «Βασιλίσσης Σοφίας» εξυπηρετείται από προσωρινή στάση στην είσοδο του Εθνικού Κήπου.",
                    "en": "Because of road works, the Vasilissis Sofias stop is served from a temporary stop at the National Garden entrance."},
                   self._source(v, "ανακοίνωση οδηγού", "driver announcement"),
                   sensor="announcement", line=v.line, vehicle=v.id)

    def screen_toggle(self):
        v = next((b for b in self.buses if b.id == "101"), None)
        if v is None:
            return
        v.screen_ok = not v.screen_ok
        self._emit("screen", "good" if v.screen_ok else "warn",
                   {"el": f"Λεωφορείο {v.line} · όχημα {v.id}: η οθόνη «επόμενη στάση» " + ("λειτουργεί ξανά." if v.screen_ok else "έσβησε. Το Doko δείχνει την επόμενη στάση στο κινητό."),
                    "en": f"Bus {v.line} · vehicle {v.id}: the next-stop screen " + ("works again." if v.screen_ok else "went dark. Doko shows the next stop on the phone.")},
                   {"el": "Αισθητήρας οθόνης λεωφορείου", "en": "Bus screen sensor"},
                   sensor="bus-screen", line=v.line, vehicle=v.id)

    def toggle_escalator(self):
        (self.escalator_fix if not self.equipment["s2-e1"]["ok"] else self.escalator_fail)()

    def toggle_lift(self):
        (self.lift_fix if not self.equipment["s2-l1"]["ok"] else self.lift_fail)()

    def trigger(self, action) -> dict:
        if action not in TRIGGERS:
            raise ValueError("unknown sensor action")
        with self._lock:
            self._advance(time.time())
            getattr(self, TRIGGERS[action])()
            return {"ok": True, "lastId": self.seq}

    # ------------------------------------------------------------ readings
    def _etas(self, v: Vehicle, horizon=1800):
        """[(stop index, seconds until the vehicle is at that stop)] from now on, without changing anything."""
        out, secs = [], 0
        phase, idx, t, held = v.phase, v.idx, v.t, v.held
        first = True
        for _ in range(3 * len(v.stops) + 2):
            if phase in ("layover", "dwell"):
                out.append((idx, secs))
                secs += max(0, (v.layover if phase == "layover" else v.dwell) - t)
                if first and v.kind == "train":
                    secs += self._blocked(v)
                if phase == "dwell" and idx == v.last:
                    phase, idx, t = "layover", 0, 0
                else:
                    phase, t = "move", 0
            else:
                secs += held + max(0, v.run - t)
                held, idx, phase, t = 0, idx + 1, "dwell", 0
            first = False
            if secs > horizon:
                break
        return out

    def _public(self, v: Vehicle) -> dict:
        lat, lng, heading = v.where()
        moving = v.phase == "move"
        nxt = v.idx + 1 if moving or v.idx < v.last else None  # the next stop it will reach
        out = {
            "id": v.id, "kind": v.kind, "line": v.line, "route": v.route, "dir": getattr(v, "dir", None), "to": v.to,
            "phase": v.phase, "at": None if moving else v.idx, "from": v.idx if moving else None,
            "next": nxt,
            "progress": round(v.t / v.run, 2) if moving else None,
            "held": v.held, "heldFor": (self.clock - v.held_since) if v.held and v.held_since else 0,
            "doors": "closed" if moving else "open",
            "lat": round(lat, 6), "lng": round(lng, 6), "heading": heading,
            "nextIn": None if nxt is None else next((s for k, s in self._etas(v) if k == nxt and s > 0), None),
        }
        if v.kind == "bus":
            out.update(stopRequested=v.stop_req, screen="ok" if v.screen_ok else "off")
        else:
            side_at = v.stops[v.idx + 1]["side"] if moving else v.stops[v.idx]["side"]
            out.update(doorSide=side_at)
        return out

    def _station_status(self, key: str) -> str:
        items = [e for e in self.equipment.values() if e["station"] == key]
        lifts = [e for e in items if e["kind"] == "lift"]
        if lifts and not any(e["ok"] for e in lifts):
            return "error"
        if any(not e["ok"] for e in lifts):
            return "warning"
        if any(not e["ok"] for e in items):
            return "escalator"
        return "ok"

    def snapshot(self, since: int | None = None, now: float | None = None) -> dict:
        with self._lock:
            self._advance(time.time() if now is None else now)
            stations = []
            for i, (key, el, en, lat, lng, _side) in enumerate(STATIONS):
                nxt = {}
                for d, route in (("up", "M3-up"), ("down", "M3-down")):
                    stops = self.routes[route]["stops"]
                    j = next(k for k, s in enumerate(stops) if s["key"] == key)
                    trains = []
                    for v in self.trains:
                        if v.route != route:
                            continue
                        hit = next((s for k, s in self._etas(v) if k == j), None)
                        if hit is not None:
                            trains.append({"train": v.id, "secs": hit, "min": math.ceil(hit / 60), "held": bool(v.held)})
                    nxt[d] = sorted(trains, key=lambda x: x["secs"])[:3] if j < len(stops) - 1 else []
                stations.append({"key": key, "el": el, "en": en, "status": self._station_status(key), "next": nxt})
            if since is None or since > self.seq:
                events = [e for e in self.events if not e["routine"]][-30:]
            else:
                events = [e for e in self.events if e["id"] > since][-120:]
            return {
                "now": self.clock * 1000, "lastId": self.seq, "hypothetical": True,
                "metro": {"line": METRO_LINE, "name": METRO_NAME, "stations": stations,
                          "directions": {"up": self.routes["M3-up"]["to"], "down": self.routes["M3-down"]["to"]}},
                "routes": {code: {"line": r["line"], "kind": r["kind"], "to": r["to"],
                                  "stops": [{k: s[k] for k in ("key", "el", "en", "code")} for s in r["stops"]]}
                           for code, r in self.routes.items()},
                "trains": [self._public(v) for v in self.trains],
                "buses": [self._public(v) for v in self.buses],
                "equipment": sorted(self.equipment.values(), key=lambda e: e["id"]),
                "events": events,
            }

    # ------------------------------------------------------------ the shapes the app already reads
    def bus_arrivals(self, stop_code: str) -> list[dict]:
        """ΟΑΣΑ getStopArrivals rows, from the buses' position sensors."""
        with self._lock:
            self._advance(time.time())
            rows = []
            for v in self.buses:
                j = next((k for k, s in enumerate(v.stops) if s["code"] == stop_code), None)
                if j is None:
                    continue
                hit = next((s for k, s in self._etas(v) if k == j), None)
                if hit is not None:
                    rows.append({"route_code": int(v.route), "veh_code": int(v.id), "btime2": math.ceil(hit / 60)})
            return sorted(rows, key=lambda r: r["btime2"])

    def bus_positions(self, route_code: str) -> list[dict]:
        """ΟΑΣΑ getBusLocation rows."""
        with self._lock:
            self._advance(time.time())
            out = []
            for v in self.buses:
                if v.route != route_code:
                    continue
                lat, lng, heading = v.where()
                out.append({"VEH_NO": int(v.id), "CS_LAT": round(lat, 6), "CS_LNG": round(lng, 6), "VEH_HEADING": heading,
                            "CS_DATE": datetime.fromtimestamp(self.clock, ATHENS).strftime("%Y-%m-%d %H:%M:%S")})
            return out

    def lifts(self) -> dict:
        """The /api/lifts shape, from the lift and escalator sensors. Escalators carry kind 'escalator'."""
        with self._lock:
            self._advance(time.time())
            stations = []
            for key, el, en, *_rest in STATIONS:
                items = [e for e in self.equipment.values() if e["station"] == key]
                stations.append({"name": key, "nameEn": en, "status": self._station_status(key), "lifts": [
                    {"name": e["name"]["el"], "nameEn": e["name"]["en"], "ok": e["ok"], "kind": e["kind"], "since": e["since"]}
                    for e in items]})
            return {"lines": [{"id": METRO_LINE, "name": "Δείγμα", "nameEn": "Sample", "stations": stations}],
                    "source": None, "sensors": True}


# (offset in the loop in seconds, method)
SCRIPT = (
    (40, "syntagma_pa"),
    (120, "escalator_fail"),
    (240, "hold_train"),
    (330, "bus_announce"),
    (420, "escalator_fix"),
    (540, "megaro_lift_fail"),
    (660, "megaro_lift_fix"),
)
# presenter controls: action name -> method
TRIGGERS = {
    "escalator": "toggle_escalator",
    "lift": "toggle_lift",
    "hold": "hold_train",
    "announce": "bus_announce",
    "screen": "screen_toggle",
}
