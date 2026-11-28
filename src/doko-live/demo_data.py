"""Synthetic transit data for presentations without live provider requests."""
from datetime import datetime
import random
import unicodedata
from zoneinfo import ZoneInfo

ATHENS = ZoneInfo("Europe/Athens")
STOPS = [
    (90101, "ΣΥΝΤΑΓΜΑ", "Syntagma", 37.9755, 23.7348),
    (90102, "ΕΘΝΙΚΟΣ ΚΗΠΟΣ", "National Garden", 37.9757, 23.7376),
    (90103, "ΒΑΣΙΛΙΣΣΗΣ ΣΟΦΙΑΣ", "Vasilissis Sofias", 37.9765, 23.7410),
    (90104, "ΕΥΑΓΓΕΛΙΣΜΟΣ", "Evangelismos", 37.9769, 23.7470),
]
ROUTES = [
    dict(RouteCode=9011, LineCode=901, LineID="901", RouteType=1,
         RouteDescr="ΣΥΝΤΑΓΜΑ - ΕΥΑΓΓΕΛΙΣΜΟΣ", RouteDescrEng="Syntagma - Evangelismos"),
    dict(RouteCode=9012, LineCode=901, LineID="901", RouteType=2,
         RouteDescr="ΕΥΑΓΓΕΛΙΣΜΟΣ - ΣΥΝΤΑΓΜΑ", RouteDescrEng="Evangelismos - Syntagma"),
]
# Sample metro stations (Greek name, English name, lifts as (Greek, English, working)).
STATIONS = [
    ("ΣΥΝΤΑΓΜΑ", "Syntagma", [("Οδός προς επίπεδο εισιτηρίων", "Street to concourse", False),
                              ("Επίπεδο εισιτηρίων προς αποβάθρα", "Concourse to platform", True)]),
    ("ΕΥΑΓΓΕΛΙΣΜΟΣ", "Evangelismos", [("Οδός προς αποβάθρα", "Street to platform", True)]),
    ("ΜΕΓΑΡΟ ΜΟΥΣΙΚΗΣ", "Megaro Moussikis", [("Οδός προς αποβάθρα", "Street to platform", True)]),
    ("ΑΜΠΕΛΟΚΗΠΟΙ", "Ambelokipi", [("Οδός προς αποβάθρα", "Street to platform", True)]),
]
LINES = [dict(line_code=901, line_id="901", line_descr=ROUTES[0]["RouteDescr"],
              line_descr_eng=ROUTES[0]["RouteDescrEng"], ml_code=901, sdc_code=1, mld_master=1)]


def stop_rows(stops):
    return [dict(StopCode=code, StopDescr=el, StopDescrEng=en, StopLat=lat, StopLng=lng,
                 RouteStopOrder=i, StopAmea=0)
            for i, (code, el, en, lat, lng) in enumerate(stops, start=1)]


def oasa(action, params, now):
    code = params[0]
    stop = next((s for s in STOPS if str(s[0]) == code), None)
    route = next((r for r in ROUTES if str(r["RouteCode"]) == code), None)
    if action in {"webGetLinesWithMLInfo", "webGetMasterLines", "webGetLines"}:
        return LINES
    if action in {"webGetRoutes", "getRoutesForLine"}:
        return ROUTES if code == "901" else []
    if action == "webRoutesForStop":
        return ROUTES if stop else []
    if action == "getClosestStops":
        return stop_rows(STOPS)
    if action == "getStopNameAndXY" and stop:
        _, el, en, lat, lng = stop
        return [dict(stop_descr=el, stop_descr_matrix_eng=en, stop_lat=lat, stop_lng=lng)]
    if action == "getStopArrivals" and stop:
        return [dict(route_code=9011, veh_code=101, btime2=1),
                dict(route_code=9012, veh_code=102, btime2=8)]
    if action in {"webGetStops", "webRouteDetails", "getBusLocation"} and route:
        ordered = STOPS if route["RouteType"] == 1 else STOPS[::-1]
        if action == "webGetStops":
            return stop_rows(ordered)
        if action == "webRouteDetails":
            return [dict(routed_y=lat, routed_x=lng, routed_order=i)
                    for i, (_, _, _, lat, lng) in enumerate(ordered)]
        _, _, _, lat, lng = ordered[1]
        return [dict(VEH_NO=100 + route["RouteType"], CS_LAT=lat, CS_LNG=lng,
                     VEH_HEADING=90, CS_DATE=now.strftime("%Y-%m-%d %H:%M:%S"))]
    if action == "getScheduleDaysMasterline" and code == "901":
        return [dict(sdc_code=1, sdc_descr="ΚΑΘΗΜΕΡΙΝΕΣ", sdc_descr_eng="Weekdays"),
                dict(sdc_code=2, sdc_descr="ΣΑΒΒΑΤΟΚΥΡΙΑΚΟ", sdc_descr_eng="Weekend")]
    if ((action == "getDailySchedule" and code == "901")
            or (action == "getSchedLines" and code == "901" and params[2] == "901")):
        start = 8 if action == "getSchedLines" and params[1] == "2" else 6
        hours = range(start, 24)
        return {"go": [dict(sde_start1=f"1900-01-01 {h:02d}:00:00") for h in hours],
                "come": [dict(sde_start2=f"1900-01-01 {h:02d}:15:00") for h in hours]}
    return []


def search_key(value):
    return "".join(c for c in unicodedata.normalize("NFD", value.strip().casefold())
                   if not unicodedata.combining(c))


def geocode(query, lang):
    query = search_key(query)
    if len(query) < 2:
        return []
    matches = []
    for _, el, en, lat, lng in STOPS:
        if query in search_key(el) or query in search_key(en):
            name = en if lang == "en" else el
            matches.append(dict(name=name, display=name, lat=lat, lng=lng))
    return matches


def payload(path, query):
    now = datetime.now(ATHENS)
    lang = query.get("lang", "el")
    en = lang == "en"
    if path == "/api/oasa":
        data = oasa(query.get("act"), [query.get("p" + str(i)) for i in range(1, 4)], now)
    elif path == "/api/geocode":
        data = geocode(query.get("q", ""), lang)
    elif path == "/api/health":
        data = {"ok": True, "demo": True}
    elif path == "/api/alerts":
        data = [{
            "id": 1, "date": now.replace(hour=0, minute=0, second=0, microsecond=0).isoformat(),
            "lang": "en" if en else "el",
            "title": "Sample notice · Line 901 stop relocation" if en else "Δείγμα · Μεταφορά στάσης γραμμής 901",
            "blocks": [{"t": "p", "text": (
                "In this example, line 901 boards at the temporary stop by the park entrance."
                if en else "Στο παράδειγμα, η γραμμή 901 επιβιβάζει από την προσωρινή στάση στην είσοδο του κήπου."
            )}],
        }]
    elif path == "/api/lifts":
        data = {"lines": [{"id": 3, "name": "Sample" if en else "Δείγμα", "stations": [
            {"name": st_en if en else st_el,
             "status": "ok" if all(ok for _, _, ok in lifts) else "warning",
             "lifts": [{"name": l_en if en else l_el, "ok": ok} for l_el, l_en, ok in lifts]}
            for st_el, st_en, lifts in STATIONS
        ]}]}
    else:
        raise KeyError(path)
    return {"data": data, "fetchedAt": int(now.timestamp() * 1000), "stale": False}


# ---------------------------------------------------------------- rider reports
def report_stop_names(code):
    stop = next((s for s in STOPS if str(s[0]) == code), None)
    return (stop[1], stop[2]) if stop else None


def report_station_names(name):
    key = search_key(name)
    for el, en, _ in STATIONS:
        if key in (search_key(el), search_key(en)):
            return (el, en)
    return None


def _vehicle(veh, route=9011):
    return {"type": "vehicle", "code": str(veh), "line": "901", "route": str(route)}


def _stop(code):
    el, en = report_stop_names(str(code))
    return {"type": "stop", "code": str(code), "name": el, "nameEn": en}


def _station(el):
    _, en = report_station_names(el)
    return {"type": "station", "code": el, "name": el, "nameEn": en}


def _report(rid, kind, target, created, yes, no=0, flags=0, spread=1800.0):
    """yes includes the reporter. Votes arrive one after another, `spread` seconds apart on average."""
    votes, at = {}, created
    for i in range(yes + no):
        votes[f"seed{rid}v{i}"] = {"v": 1 if i < yes else -1, "at": at}
        at += spread
    r = {"id": f"{rid:0>12}", "kind": kind, "target": target, "created": created, "updated": at - spread,
         "reporter": f"seed{rid}v0", "votes": votes, "flags": [f"seed{rid}f{i}" for i in range(flags)],
         "confirmedAt": None}
    if yes >= 3 and yes > no:  # same rule as reports.CONFIRM_AT
        r["confirmedAt"] = created + 2 * spread
    return r


def seed_reports(now):
    """About 37 sample reports: 5 open now and a week of history for the operator scorecard.

    The open ones are set up for the presentation: on stop 90101, bus 101's dark screen has
    2 of 3 confirmations, so confirming it once fires the "confirmed" alert.
    """
    rng = random.Random(2026)
    out = [
        _report("a1", "screen", _vehicle(101), now - 25 * 60, yes=2, spread=600),
        _report("a2", "stopsign", _stop(90101), now - 3 * 3600, yes=4, spread=2400),
        _report("a3", "lift", _station("ΣΥΝΤΑΓΜΑ"), now - 5 * 3600, yes=5, spread=3600),
        _report("a4", "announce", _stop(90102), now - 12 * 60, yes=1),
        _report("a5", "announce", _vehicle(102, 9012), now - 50 * 60, yes=2, no=1, spread=900),
    ]
    history = [  # (kind, target, how many times in the past week)
        ("screen", _vehicle(104), 7), ("screen", _vehicle(101), 4), ("screen", _vehicle(106, 9012), 2),
        ("announce", _vehicle(102, 9012), 3), ("announce", _stop(90101), 3),
        ("stopsign", _stop(90103), 4), ("stopsign", _stop(90101), 2),
        ("lift", _station("ΣΥΝΤΑΓΜΑ"), 5), ("lift", _station("ΕΥΑΓΓΕΛΙΣΜΟΣ"), 2),
    ]
    n = 0
    for kind, target, times in history:
        for _ in range(times):
            n += 1
            created = now - rng.uniform(27, 166) * 3600
            roll = rng.random()
            if roll < 0.72:
                out.append(_report(f"h{n}", kind, target, created, yes=rng.randint(3, 7)))
            elif roll < 0.9:
                out.append(_report(f"h{n}", kind, target, created, yes=rng.randint(1, 2)))
            else:
                out.append(_report(f"h{n}", kind, target, created, yes=1, no=2))
    out.append(_report("h99", "announce", _stop(90104), now - 40 * 3600, yes=1, flags=3))  # a prank, hidden
    return out
