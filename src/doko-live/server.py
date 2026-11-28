#!/usr/bin/env python3
"""Doko (local): serves the accessible web app and proxies the public data it needs.

Why a server at all: the ΟΑΣΑ telematics API sends no CORS headers on its live
actions, and STASY / OpenStreetMap need a server-side fetch too. This file uses
only the Python standard library, so there is nothing to install.

    python3 server.py              # then open http://localhost:8787
    python3 server.py --port 9000  # another port
    python3 server.py --host 0.0.0.0   # reachable from a phone on the same Wi-Fi
                                       # (geolocation then needs HTTPS, see README)

Endpoints (all return JSON {"data": ..., "fetchedAt": ms, "stale": bool}):
    /api/oasa?act=<action>&p1=&p2=&p3=   allow-listed ΟΑΣΑ telematics actions
    /api/alerts?lang=el|en                ΟΑΣΑ service announcements, as plain text
    /api/lifts                            STASY metro lift status (scraped)
    /api/geocode?q=<text>&lang=el|en      address / place search (OpenStreetMap Nominatim)
    /api/reports                          rider reports (lift / escalator / closed station), live and demo
    /api/sensors?since=<event id>         demo only: the virtual sensors (sensors.py)
    /api/sim-station                     opt-in demo feed for Syntagma from doko-sim
    POST /api/reports        {kind, station, device}       report a problem (or confirm an existing one)
    POST /api/reports/vote   {id, vote: yes|no, device}    "still broken?" answer
    POST /api/sensors/trigger {action}                      demo only: a presenter makes a sensor event happen
    /api/health
"""
from __future__ import annotations

import argparse
import html
import json
import re
import secrets
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

STATIC_DIR = Path(__file__).resolve().parent / "static"

OASA_API = "https://telematics.oasa.gr/api/"
OASA_ALERTS = {
    # tag 101 = "Alerts" on the Greek site, tag 103 = alerts on the English site (checked 27/11/2026)
    "el": "https://www.oasa.gr/wp-json/wp/v2/posts?tags=101&per_page=40&_fields=id,date,modified,title,link,content",
    "en": "https://www.oasa.gr/en/wp-json/wp/v2/posts?tags=103&per_page=40&_fields=id,date,modified,title,link,content",
}
STASY_LIFTS = "https://www.stasy.gr/elevators/"
NOMINATIM = "https://nominatim.openstreetmap.org/search"
PHOTON = "https://photon.komoot.io/api/"  # OpenStreetMap search that tolerates loose queries

# A plain browser user agent: stasy.gr answers 403 to generic bot agents.
BROWSER_UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")
# Nominatim's policy asks for an agent that names the application; keep it generic.
GEOCODER_UA = "local-transit-accessibility-prototype/0.1 (single-user, cached)"

CODE = re.compile(r"^\d{1,9}$")
COORD = re.compile(r"^-?\d{1,3}(?:\.\d{1,10})?$")

# action -> (parameter kind for p1, p2, p3 ..., cache seconds)
OASA_ACTIONS: dict[str, tuple[tuple[str, ...], int]] = {
    "webGetLines": ((), 6 * 3600),
    "webGetLinesWithMLInfo": ((), 6 * 3600),
    "webGetMasterLines": ((), 6 * 3600),
    "webGetRoutes": (("code",), 6 * 3600),
    "getRoutesForLine": (("code",), 6 * 3600),
    "webGetStops": (("code",), 6 * 3600),
    "webRouteDetails": (("code",), 6 * 3600),
    "webRoutesForStop": (("code",), 6 * 3600),
    "getStopNameAndXY": (("code",), 6 * 3600),
    "getRouteName": (("code",), 6 * 3600),
    "getLineName": (("code",), 6 * 3600),
    "getMLName": (("code",), 6 * 3600),
    "getScheduleDaysMasterline": (("code",), 3600),
    "getSchedLines": (("code", "code", "code"), 3600),
    "getDailySchedule": (("code",), 1800),
    "getClosestStops": (("coord", "coord"), 3600),
    "getStopArrivals": (("code",), 10),
    "getBusLocation": (("code",), 10),
}


class UpstreamError(Exception):
    pass


# ---------------------------------------------------------------- cache
class Cache:
    """Small TTL cache with single-flight loading and stale-on-error fallback."""

    def __init__(self, max_items: int = 3000):
        self.max_items = max_items
        self._data: dict[str, tuple[float, float, object]] = {}  # key -> (expires, fetched, value)
        self._lock = threading.Lock()
        self._key_locks: dict[str, threading.Lock] = {}

    def fetch(self, key: str, ttl: float, loader, stale_for: float = 24 * 3600):
        now = time.time()
        with self._lock:
            entry = self._data.get(key)
            if entry and entry[0] > now:
                return entry[2], entry[1], False
            key_lock = self._key_locks.setdefault(key, threading.Lock())
        with key_lock:
            with self._lock:  # another thread may have loaded it while we waited
                entry = self._data.get(key)
                if entry and entry[0] > time.time():
                    return entry[2], entry[1], False
            try:
                value = loader()
            except Exception:
                if entry and time.time() - entry[1] < stale_for:
                    return entry[2], entry[1], True
                raise
            fetched = time.time()
            with self._lock:
                self._data[key] = (fetched + ttl, fetched, value)
                if len(self._data) > self.max_items:
                    for k in sorted(self._data, key=lambda k: self._data[k][0])[: len(self._data) // 5]:
                        self._data.pop(k, None)
            return value, fetched, False


CACHE = Cache()


def http_get(url: str, *, ua: str = BROWSER_UA, timeout: float = 15, accept: str = "*/*",
             lang: str = "el") -> str:
    req = urllib.request.Request(url, headers={
        "User-Agent": ua,
        "Accept": accept,
        "Accept-Language": f"{lang},el;q=0.8,en;q=0.6",
    })
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            charset = resp.headers.get_content_charset() or "utf-8"
            return resp.read().decode(charset, "replace")
    except urllib.error.HTTPError as e:
        raise UpstreamError(f"{urllib.parse.urlsplit(url).hostname} answered HTTP {e.code}") from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        reason = getattr(e, "reason", e)
        raise UpstreamError(f"{urllib.parse.urlsplit(url).hostname} unreachable: {reason}") from e


# ---------------------------------------------------------------- ΟΑΣΑ telematics
def oasa(act: str, params: list[str]):
    spec = OASA_ACTIONS.get(act)
    if spec is None:
        raise ValueError("unknown action")
    kinds, ttl = spec
    if len(params) < len(kinds):
        raise ValueError("missing parameter")
    clean = []
    for kind, value in zip(kinds, params):
        value = (value or "").strip()
        if kind == "code" and not CODE.match(value):
            raise ValueError("bad code parameter")
        if kind == "coord":
            if not COORD.match(value):
                raise ValueError("bad coordinate")
            value = f"{float(value):.4f}"  # ~10 m: plenty for "closest stops", and caches well
        clean.append(value)

    if act == "getDailySchedule":
        query = {"act": act, "line_code": clean[0]}
    else:
        query = {"act": act, **{f"p{i + 1}": v for i, v in enumerate(clean)}}
    url = OASA_API + "?" + urllib.parse.urlencode(query)

    def load():
        body = http_get(url, accept="application/json").strip()
        if body in ("", "null", '""'):
            return []  # e.g. getBusLocation / getStopArrivals when nothing is running
        try:
            return json.loads(body)
        except json.JSONDecodeError as e:
            raise UpstreamError("ΟΑΣΑ returned something that is not JSON") from e

    return CACHE.fetch(url, ttl, load)


# ---------------------------------------------------------------- HTML → plain text
class TextBlocks(HTMLParser):
    """Turns announcement HTML into [{"t": "p"|"li"|"h", "text": ...}] so the page never renders foreign HTML."""

    BLOCK = {"p": "p", "li": "li", "h1": "h", "h2": "h", "h3": "h", "h4": "h", "h5": "h", "h6": "h",
             "div": "p", "td": "p", "blockquote": "p"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks: list[dict] = []
        self.kind = "p"
        self.buf: list[str] = []
        self.skip = 0

    def flush(self):
        text = re.sub(r"[ \t\r\f\v ]+", " ", "".join(self.buf))
        text = re.sub(r" *\n *", "\n", text).strip()
        if text:
            self.blocks.append({"t": self.kind, "text": text})
        self.buf = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        elif tag in self.BLOCK:
            self.flush()
            self.kind = self.BLOCK[tag]
        elif tag == "br":
            self.buf.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = max(0, self.skip - 1)
        elif tag in self.BLOCK:
            self.flush()
            self.kind = "p"

    def handle_data(self, data):
        if not self.skip:
            self.buf.append(data)

    def close(self):
        super().close()
        self.flush()


def plain(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def alerts(lang: str):
    lang = "en" if lang == "en" else "el"

    def load():
        posts = json.loads(http_get(OASA_ALERTS[lang], accept="application/json", lang=lang))
        out = []
        for p in posts:
            parser = TextBlocks()
            parser.feed((p.get("content") or {}).get("rendered") or "")
            parser.close()
            out.append({
                "id": p.get("id"),
                "date": p.get("date"),
                "modified": p.get("modified"),
                "title": plain((p.get("title") or {}).get("rendered")),
                "link": p.get("link") if str(p.get("link", "")).startswith("https://www.oasa.gr/") else None,
                "blocks": parser.blocks,
                "lang": lang,
            })
        return out

    return CACHE.fetch("alerts:" + lang, 300, load)


# ---------------------------------------------------------------- STASY lifts
class StasyLifts(HTMLParser):
    """Parses https://www.stasy.gr/elevators/ (WordPress plugin markup, checked 27/11/2026)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.line_names: dict[str, str] = {}
        self.lines: dict[str, list] = {}
        self.order: list[str] = []
        self.cur_line = None
        self.station = None
        self.capture = None      # "linebtn" | "station" | "lift"
        self.capture_key = None
        self.buf: list[str] = []
        self.sr_depth = 0        # inside <span class="jw_sr-only"> (screen-reader text we do not want in names)
        self.stack: list[tuple[str, str]] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class") or ""
        self.stack.append((tag, cls))
        if "jw_sr-only" in cls:
            self.sr_depth += 1
        if tag == "button" and "jw_line_select" in cls and a.get("data-line") and a["data-line"] not in self.line_names:
            self.capture, self.capture_key, self.buf = "linebtn", a["data-line"], []
        elif tag == "div" and "jw_line_content" in cls and a.get("id"):
            self.cur_line = a["id"]
            self.lines.setdefault(self.cur_line, [])
            if self.cur_line not in self.order:
                self.order.append(self.cur_line)
        elif tag == "li" and "jw_line_station" in cls and self.cur_line:
            status = "unknown"
            for key, val in (("jw_statusOk", "ok"), ("jw_statusWarning", "warning"),
                             ("jw_statusError", "error"), ("jw_statusUnknown", "unknown")):
                if key in cls:
                    status = val
            self.station = {"name": "", "status": status, "lifts": []}
            self.lines[self.cur_line].append(self.station)
        elif tag == "span" and "jw_station__name" in cls and self.station is not None:
            self.capture, self.buf = "station", []
        elif tag == "li" and "jw_elevatorStatus" in cls and self.station is not None:
            self.capture, self.buf = "lift", []
            self.capture_key = "jw_elevatorStatusOk" in cls

    def handle_endtag(self, tag):
        while self.stack:
            t, cls = self.stack.pop()
            if "jw_sr-only" in cls:
                self.sr_depth = max(0, self.sr_depth - 1)
            if t == tag:
                break
        text = re.sub(r"\s+", " ", "".join(self.buf)).strip()
        if self.capture == "linebtn" and tag == "button":
            self.line_names[self.capture_key] = text
            self.capture = None
        elif self.capture == "station" and tag == "span":
            self.station["name"] = text
            self.capture = None
        elif self.capture == "lift" and tag == "li":
            self.station["lifts"].append({"name": text, "ok": bool(self.capture_key)})
            self.capture = None

    def handle_data(self, data):
        if self.capture == "lift" and self.sr_depth:
            return
        if self.capture:
            self.buf.append(data)


def lifts():
    def load():
        parser = StasyLifts()
        parser.feed(http_get(STASY_LIFTS, accept="text/html"))
        parser.close()
        out = []
        for key in parser.order:
            label = parser.line_names.get(key, key)
            m = re.search(r"\((?:Γραμμή|Line)\s*(\d+)\)", label)
            out.append({
                "id": m.group(1) if m else key,
                "name": re.sub(r"\s*\([^)]*\)\s*$", "", label).strip(),
                "stations": parser.lines[key],
            })
        if not out or not any(line["stations"] for line in out):
            raise UpstreamError("STASY page layout changed: no stations found")
        return {"lines": out, "source": STASY_LIFTS}

    return CACHE.fetch("lifts", 180, load)


# ---------------------------------------------------------------- rider reports
# Waze-style crowd reports (see docs/doko-crowdsourcing.md): a rider reports a broken lift or
# escalator, or a closed station, with one tap; riders who pass answer "still broken?".
# Reports live in memory only: nothing is written to disk, and a restart clears them.
REPORT_TTL = {"lift": 3 * 3600, "escalator": 3 * 3600, "closed": 3600}  # seconds after the last "still broken"
REPORT_CLEAR_VOTES = 2        # this many "it works now" answers remove a report (Waze used 2 in 2016)
REPORT_CONFIRMED = 2          # riders (reporter included) before a report shows as confirmed
REPORT_GAP = 60               # seconds between new reports from one device (Waze asks for 1 a minute)
REPORT_MAX = 300              # active reports at once, so a flood cannot exhaust memory
DEVICE = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
REPORT_ID = re.compile(r"^[A-Za-z0-9_-]{6,32}$")


class TooMany(Exception):
    pass


def station_key(name: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", name) if not unicodedata.combining(c))
    return re.sub(r"[\W_]+", "", s.casefold())


class Reports:
    """Thread-safe store. Devices are random IDs made by the app; they are never sent back out."""

    def __init__(self):
        self._lock = threading.Lock()
        self._active: dict[str, dict] = {}
        self._cleared: list[dict] = []  # recently fixed, so watchers can hear "it works again"
        self._last_new: dict[str, float] = {}

    @staticmethod
    def _check_device(device) -> str:
        if not isinstance(device, str) or not DEVICE.match(device):
            raise ValueError("bad device id")
        return device

    def _prune(self, now: float):
        for rid, r in list(self._active.items()):
            if now - max(r["yes"].values(), default=r["created"]) > REPORT_TTL[r["kind"]]:
                del self._active[rid]  # expired: nobody confirmed it for a while, so drop it quietly
        self._cleared = [c for c in self._cleared if now - c["at"] < 3600]
        for dev, at in list(self._last_new.items()):
            if now - at > REPORT_GAP:
                del self._last_new[dev]

    @staticmethod
    def _public(r: dict) -> dict:
        last = max(r["yes"].values(), default=r["created"])
        return {
            "id": r["id"], "kind": r["kind"], "station": r["station"],
            "created": int(r["created"] * 1000), "lastConfirmed": int(last * 1000),
            "riders": len(r["yes"]), "fixedVotes": len(r["no"]),
            "confirmed": len(r["yes"]) >= REPORT_CONFIRMED,
            "expires": int((last + REPORT_TTL[r["kind"]]) * 1000),
        }

    def snapshot(self) -> dict:
        now = time.time()
        with self._lock:
            self._prune(now)
            active = sorted((self._public(r) for r in self._active.values()), key=lambda r: -r["lastConfirmed"])
            cleared = [{k: c[k] for k in ("id", "kind", "station")} | {"at": int(c["at"] * 1000)} for c in self._cleared]
        return {"active": active, "cleared": cleared,
                "rules": {"clearVotes": REPORT_CLEAR_VOTES, "confirmed": REPORT_CONFIRMED,
                          "ttlMinutes": {k: v // 60 for k, v in REPORT_TTL.items()}}}

    def add(self, kind, station, device, now: float | None = None) -> dict:
        now = time.time() if now is None else now
        if kind not in REPORT_TTL:
            raise ValueError("unknown report kind")
        if not isinstance(station, str):
            raise ValueError("bad station")
        station = re.sub(r"\s+", " ", station).strip()
        if not (1 <= len(station) <= 80) or any(unicodedata.category(c).startswith("C") for c in station):
            raise ValueError("bad station")
        device = self._check_device(device)
        key = station_key(station)
        with self._lock:
            self._prune(now)
            same = next((r for r in self._active.values() if r["key"] == key and r["kind"] == kind), None)
            if same:  # already reported: count this as a "still broken" answer instead of a duplicate
                same["no"].pop(device, None)
                same["yes"][device] = now
                return {"report": self._public(same), "merged": True}
            if device in self._last_new:
                raise TooMany("one new report a minute, please")
            if len(self._active) >= REPORT_MAX:
                raise TooMany("too many open reports")
            rid = secrets.token_urlsafe(9)
            self._active[rid] = {"id": rid, "kind": kind, "station": station, "key": key, "created": now,
                                 "reporter": device, "yes": {device: now}, "no": {}}
            self._last_new[device] = now
            return {"report": self._public(self._active[rid]), "merged": False}

    def vote(self, rid, vote, device, now: float | None = None) -> dict:
        now = time.time() if now is None else now
        if not isinstance(rid, str) or not REPORT_ID.match(rid):
            raise ValueError("bad report id")
        if vote not in ("yes", "no"):
            raise ValueError("vote must be yes or no")
        device = self._check_device(device)
        with self._lock:
            self._prune(now)
            r = self._active.get(rid)
            if r is None:
                return {"report": None, "cleared": True}  # already fixed or expired: nothing to answer
            mine, other = (r["yes"], r["no"]) if vote == "yes" else (r["no"], r["yes"])
            other.pop(device, None)
            mine[device] = now
            # Cleared when enough riders say it works, or when nobody still says it is broken
            # (e.g. the only reporter taps "it works now").
            if len(r["no"]) >= REPORT_CLEAR_VOTES or not r["yes"]:
                del self._active[rid]
                self._cleared.append({"id": rid, "kind": r["kind"], "station": r["station"], "at": now})
                return {"report": None, "cleared": True}
            return {"report": self._public(r), "cleared": False}


REPORTS = Reports()


# ---------------------------------------------------------------- geocoding
_geo_lock = threading.Lock()
_geo_last = [0.0]


def _nominatim(q: str, lang: str) -> list[dict]:
    params = {
        "format": "jsonv2", "q": q, "countrycodes": "gr", "limit": "8", "addressdetails": "0",
        # Attica, so "Σύνταγμα" finds Athens and not a village elsewhere
        "viewbox": "23.30,38.40,24.20,37.60", "bounded": "1", "accept-language": lang,
    }
    with _geo_lock:  # Nominatim policy: at most 1 request per second
        wait = 1.1 - (time.time() - _geo_last[0])
        if wait > 0:
            time.sleep(wait)
        _geo_last[0] = time.time()
        body = http_get(NOMINATIM + "?" + urllib.parse.urlencode(params), ua=GEOCODER_UA,
                        accept="application/json", lang=lang)
    out = []
    for r in json.loads(body):
        try:
            out.append({
                "name": r.get("name") or r.get("display_name", "").split(",")[0],
                "display": r.get("display_name", ""),
                "lat": float(r["lat"]), "lng": float(r["lon"]),
                "kind": r.get("type") or r.get("category") or "",
            })
        except (KeyError, ValueError):
            continue
    return out


def _photon(q: str, lang: str) -> list[dict]:
    params = {"q": q, "lat": "37.98", "lon": "23.73", "limit": "8", "bbox": "23.30,37.60,24.20,38.40",
              "lang": "en" if lang == "en" else "default"}  # "default" = the local (Greek) names
    data = json.loads(http_get(PHOTON + "?" + urllib.parse.urlencode(params), ua=GEOCODER_UA, accept="application/json"))
    out = []
    for f in data.get("features", []):
        p, c = f.get("properties") or {}, (f.get("geometry") or {}).get("coordinates") or []
        if len(c) != 2:
            continue
        street = " ".join(x for x in (p.get("street"), p.get("housenumber")) if x)
        parts = [p.get("name") or street, street if p.get("name") else "", p.get("district") or p.get("city") or ""]
        display = ", ".join(dict.fromkeys(x for x in parts if x))
        out.append({"name": parts[0] or display, "display": display, "lat": float(c[1]), "lng": float(c[0]),
                    "kind": p.get("osm_value") or ""})
    return out


def geocode(q: str, lang: str):
    """Address or place search in Attica: Nominatim first, then Photon (looser), then a shorter query."""
    q = re.sub(r"\s+", " ", q or "").strip()
    if not (2 <= len(q) <= 120):
        raise ValueError("query must be 2 to 120 characters")
    lang = "en" if lang == "en" else "el"

    def load():
        results = _nominatim(q, lang)
        if not results:
            try:
                results = _photon(q, lang)
            except UpstreamError:
                results = []
        words = q.split(" ")
        if not results and len(words) > 1:
            results = _nominatim(" ".join(words[:-1]), lang)
        return results

    return CACHE.fetch(f"geo:{lang}:{q.lower()}", 24 * 3600, load)


# ---------------------------------------------------------------- HTTP
def sim_station(port: int):
    base = f"http://127.0.0.1:{port}/api/v1"

    def read(path):
        with urllib.request.urlopen(base + path, timeout=1.25) as response:
            return json.load(response)

    health = read("/health")
    station = read("/stations/SYN")
    approaching = read("/approaching?station=SYN&within_s=20")
    events = read("/events?station=SYN&type=vehicle.approaching&limit=100")
    return {
        "snapshot": health["last_snapshot"],
        "sequence": health["events"],
        "asOf": max(health["data_as_of"] or 0, approaching["as_of"] or 0),
        "open": station["open"],
        "messages": station["messages"],
        "approaching": approaching["approaching"],
        "events": events,
    }


CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; "
       "img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; "
       "font-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; "
       "form-action 'self'; frame-ancestors 'none'")


APP_ORIGINS = {"capacitor://localhost", "https://localhost", "http://localhost", "ionic://localhost"}


class Handler(SimpleHTTPRequestHandler):
    server_version = "DokoLocal/1.0"
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json",
        ".json": "application/json",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_DIR), **kwargs)

    def log_request(self, code="-", size="-"):
        if self.server.verbose or str(getattr(code, "value", code))[:1] in ("4", "5"):
            super().log_request(code, size)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Permissions-Policy", "geolocation=(self), camera=(), microphone=()")
        if getattr(self, "path", "").startswith("/api/"):
            origin = self.headers.get("Origin") if getattr(self, "headers", None) else None
            if origin in APP_ORIGINS:  # the Capacitor phone app calls this server from its own origin
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
        else:
            self.send_header("Content-Security-Policy", CSP)
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):  # never list folders
        self.send_error(404, "Not found")
        return None

    def send_json(self, status: int, payload):
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parts = urllib.parse.urlsplit(self.path)
        if not parts.path.startswith("/api/"):
            return super().do_GET()
        q = {k: v[0] for k, v in urllib.parse.parse_qs(parts.query).items()}
        if parts.path == "/api/reports":  # the same in-memory store in live and demo mode
            return self.send_json(200, {"data": REPORTS.snapshot(), "fetchedAt": int(time.time() * 1000), "stale": False})
        if parts.path == "/api/sim-station" and self.server.sim_port:
            try:
                data = sim_station(self.server.sim_port)
            except (OSError, ValueError, TypeError, KeyError):
                return self.send_json(502, {"error": "upstream", "message": "Simulator station feed unavailable"})
            return self.send_json(200, {"data": data, "fetchedAt": int(time.time() * 1000), "stale": not data["snapshot"]})
        if self.server.demo_payload:
            try:
                payload = self.server.demo_payload(parts.path, q)
                if parts.path == "/api/health" and self.server.sim_port:
                    payload["data"]["simStation"] = True
                return self.send_json(200, payload)
            except KeyError:
                return self.send_json(404, {"error": "not_found", "message": "No such endpoint"})
        try:
            if parts.path == "/api/oasa":
                data, fetched, stale = oasa(q.get("act", ""), [q.get("p1", ""), q.get("p2", ""), q.get("p3", "")])
            elif parts.path == "/api/alerts":
                data, fetched, stale = alerts(q.get("lang", "el"))
            elif parts.path == "/api/lifts":
                data, fetched, stale = lifts()
            elif parts.path == "/api/geocode":
                data, fetched, stale = geocode(q.get("q", ""), q.get("lang", "el"))
            elif parts.path == "/api/health":
                data, fetched, stale = {"ok": True}, time.time(), False
            else:
                return self.send_json(404, {"error": "not_found", "message": "No such endpoint"})
        except ValueError as e:
            return self.send_json(400, {"error": "bad_request", "message": str(e)})
        except UpstreamError as e:
            self.log_error("upstream error %s: %s", parts.path, e)
            return self.send_json(502, {"error": "upstream", "message": str(e)})
        except Exception as e:  # keep the server alive whatever a source returns
            self.log_error("internal error %s: %r", parts.path, e)
            return self.send_json(500, {"error": "internal", "message": "Unexpected error"})
        self.send_json(200, {"data": data, "fetchedAt": int(fetched * 1000), "stale": stale})

    def _origin_allowed(self) -> bool:
        """Writes come from Doko itself: same origin, or the phone app. Blocks other sites posting to localhost."""
        origin = self.headers.get("Origin")
        if origin is None or origin in APP_ORIGINS:
            return True
        return urllib.parse.urlsplit(origin).netloc == self.headers.get("Host", "")

    def do_OPTIONS(self):  # CORS preflight for the phone app's JSON POSTs
        if not self.path.startswith(("/api/reports", "/api/sensors/trigger")):
            self.send_error(404, "Not found")
            return
        self.send_response(204)
        if self.headers.get("Origin") in APP_ORIGINS:
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        sensors = self.server.sensors if path == "/api/sensors/trigger" else None
        if path not in ("/api/reports", "/api/reports/vote") and sensors is None:
            return self.send_json(404, {"error": "not_found", "message": "No such endpoint"})
        if not self._origin_allowed():
            return self.send_json(403, {"error": "forbidden", "message": "Only the Doko app can send this"})
        if (self.headers.get("Content-Type") or "").split(";")[0].strip().lower() != "application/json":
            return self.send_json(415, {"error": "bad_request", "message": "Send JSON"})
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if not (0 < length <= 2048):
            return self.send_json(400, {"error": "bad_request", "message": "Body must be 1 to 2048 bytes"})
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(body, dict):
                raise ValueError("body must be an object")
            if sensors is not None:
                data = sensors.trigger(body.get("action"))
            elif path == "/api/reports":
                data = REPORTS.add(body.get("kind"), body.get("station"), body.get("device"))
            else:
                data = REPORTS.vote(body.get("id"), body.get("vote"), body.get("device"))
        except TooMany as e:
            return self.send_json(429, {"error": "too_many", "message": str(e)})
        except (ValueError, UnicodeDecodeError) as e:  # json.JSONDecodeError is a ValueError
            return self.send_json(400, {"error": "bad_request", "message": str(e)})
        except Exception as e:
            self.log_error("internal error %s: %r", path, e)
            return self.send_json(500, {"error": "internal", "message": "Unexpected error"})
        self.send_json(200, {"data": data, "fetchedAt": int(time.time() * 1000), "stale": False})


def seed_demo_reports():
    """One sample rider report, so the Metro lifts page shows the feature before anyone taps."""
    now = time.time()
    REPORTS.add("escalator", "ΣΥΝΤΑΓΜΑ", "demo-rider-one", now - 14 * 60)
    REPORTS.add("escalator", "ΣΥΝΤΑΓΜΑ", "demo-rider-two", now - 6 * 60)  # a second rider confirms it
    REPORTS._last_new.clear()


def main():
    ap = argparse.ArgumentParser(description="Doko local server")
    ap.add_argument("--host", default="127.0.0.1", help="address to listen on (default 127.0.0.1)")
    ap.add_argument("--port", type=int, default=8787, help="port (default 8787)")
    ap.add_argument("--demo", action="store_true", help="use virtual sensors and sample Athens transit data")
    ap.add_argument("--sim-port", type=int, help="enable the Syntagma demo feed from doko-sim on this loopback port")
    ap.add_argument("--verbose", action="store_true", help="log every request")
    args = ap.parse_args()
    if args.sim_port is not None and (not args.demo or not 1 <= args.sim_port <= 65535):
        ap.error("--sim-port requires --demo and a port from 1 to 65535")
    demo_payload = sensors = None
    if args.demo:
        from demo_data import payload, NET
        demo_payload, sensors = payload, NET
        seed_demo_reports()
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    httpd.verbose = args.verbose
    httpd.demo_payload = demo_payload
    httpd.sim_port = args.sim_port
    httpd.sensors = sensors  # the virtual sensor network, demo only
    shown = "localhost" if args.host in ("127.0.0.1", "0.0.0.0", "::") else args.host
    mode = "demo: virtual sensors and sample data" if args.demo else "live data"
    print(f"Doko is running at http://{shown}:{httpd.server_port}/ ({mode}, Ctrl+C to stop)", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nBye from Doko!")


if __name__ == "__main__":
    main()
