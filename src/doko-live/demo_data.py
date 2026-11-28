"""Synthetic transit data for presentations without live provider requests.

The network (stops, routes, timetables) is sample data. Everything that moves or breaks comes from
the virtual sensors in sensors.py: bus arrivals and positions, lifts and escalators, announcements.
No ΟΑΣΑ or ΣΤΑΣΥ feed is used.
"""
from datetime import datetime
import unicodedata
from zoneinfo import ZoneInfo

from sensors import SensorNet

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
LINES = [dict(line_code=901, line_id="901", line_descr=ROUTES[0]["RouteDescr"],
              line_descr_eng=ROUTES[0]["RouteDescrEng"], ml_code=901, sdc_code=1, mld_master=1)]
# Names as people write them, for the text of announcements
TITLES = {90101: "Σύνταγμα", 90102: "Εθνικός Κήπος", 90103: "Βασιλίσσης Σοφίας", 90104: "Ευαγγελισμός"}

# The virtual sensor network starts when the demo server starts.
NET = SensorNet([dict(code=code, el=TITLES[code], en=en, lat=lat, lng=lng) for code, _el, en, lat, lng in STOPS], ROUTES)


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
        return NET.bus_arrivals(code)  # from the buses' position sensors
    if action in {"webGetStops", "webRouteDetails", "getBusLocation"} and route:
        ordered = STOPS if route["RouteType"] == 1 else STOPS[::-1]
        if action == "webGetStops":
            return stop_rows(ordered)
        if action == "webRouteDetails":
            return [dict(routed_y=lat, routed_x=lng, routed_order=i)
                    for i, (_, _, _, lat, lng) in enumerate(ordered)]
        return NET.bus_positions(code)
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
    if path == "/api/oasa":
        data = oasa(query.get("act"), [query.get("p" + str(i)) for i in range(1, 4)], now)
    elif path == "/api/geocode":
        data = geocode(query.get("q", ""), lang)
    elif path == "/api/health":
        data = {"ok": True, "demo": True, "sensors": True}
    elif path == "/api/sensors":
        since = query.get("since", "")
        data = NET.snapshot(int(since) if since.isdigit() and len(since) < 12 else None)
    elif path == "/api/alerts":
        data = []  # no ΟΑΣΑ feed in the demo: announcements come from the speaker sensors (/api/sensors)
    elif path == "/api/lifts":
        data = NET.lifts()  # from the lift and escalator sensors
    else:
        raise KeyError(path)
    return {"data": data, "fetchedAt": int(now.timestamp() * 1000), "stale": False}
