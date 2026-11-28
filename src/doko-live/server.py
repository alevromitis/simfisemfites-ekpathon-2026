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
    /api/reports[?days=7|stop=|lines=|station=]   rider reports (see reports.py)
    /api/health

Rider reports also accept POST (JSON body, same origin only, header X-Doko-Device):
    /api/reports                {"kind": ..., "target": {...}}   report a problem
    /api/reports/<id>/vote      {"vote": "yes"|"no"}            confirm, or say it is fixed
    /api/reports/<id>/flag      {}                               flag abuse
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from reports import RULES, ReportError, ReportStore, norm_name

STATIC_DIR = Path(__file__).resolve().parent / "static"
REPORTS_FILE = Path(__file__).resolve().parent / "data" / "reports.json"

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


# ---------------------------------------------------------------- rider reports: name lookups
def stop_names(code: str):
    rows, _, _ = oasa("getStopNameAndXY", [code])
    if not rows:
        return None
    return (rows[0].get("stop_descr") or None, rows[0].get("stop_descr_matrix_eng") or None)


def station_names(name: str):
    data, _, _ = lifts()
    key = norm_name(name)
    for line in data["lines"]:
        for st in line["stations"]:
            if norm_name(st["name"]) == key:
                return (st["name"], None)
    return None


# ---------------------------------------------------------------- HTTP
CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; "
       "img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; "
       "font-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; "
       "form-action 'self'; frame-ancestors 'none'")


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
        if not getattr(self, "path", "").startswith("/api/"):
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
        if parts.path == "/api/reports":
            return self.reports_get(q)
        if self.server.demo_payload:
            try:
                return self.send_json(200, self.server.demo_payload(parts.path, q))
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

    # ------------------------------------------------------------ rider reports
    def reports_get(self, q: dict):
        try:
            days = float(q.get("days", "0") or 0)
        except ValueError:
            days = -1
        if not 0 <= days <= 30:
            return self.send_json(400, {"error": "bad_request", "message": "days must be 0 to 30"})
        lines = [x for x in (q.get("lines") or "").split(",") if x][:40]
        data = self.server.reports.list(device=self.headers.get("X-Doko-Device"), days=days,
                                        stop=q.get("stop"), lines=lines or None, station=q.get("station"))
        self.send_json(200, {"data": {"reports": data, "rules": RULES}, "fetchedAt": int(time.time() * 1000), "stale": False})

    def same_origin(self) -> bool:
        """Writes only from Doko's own pages: blocks other sites posting with a visitor's browser."""
        site = self.headers.get("Sec-Fetch-Site")
        if site and site not in ("same-origin", "none"):
            return False
        origin = self.headers.get("Origin")
        return not origin or urllib.parse.urlsplit(origin).netloc == self.headers.get("Host")

    def do_POST(self):
        parts = urllib.parse.urlsplit(self.path)
        m = re.fullmatch(r"/api/reports(?:/([a-z0-9]{1,32})/(vote|flag))?", parts.path)
        if not m:
            return self.send_json(404, {"error": "not_found", "message": "No such endpoint"})
        if not self.same_origin():
            return self.send_json(403, {"error": "forbidden", "message": "Cross-site request refused"})
        if not (self.headers.get("Content-Type") or "").startswith("application/json"):
            return self.send_json(415, {"error": "bad_request", "message": "Send JSON"})
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if not 0 <= length <= 4096:
            return self.send_json(413, {"error": "bad_request", "message": "Body too large"})
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body, dict):
                raise ValueError
        except ValueError:
            return self.send_json(400, {"error": "bad_request", "message": "Body is not a JSON object"})
        store, device, addr = self.server.reports, self.headers.get("X-Doko-Device"), self.client_address[0]
        try:
            rid, action = m.group(1), m.group(2)
            merged = False
            if action == "vote":
                data = store.vote(rid, body.get("vote"), device, addr)
            elif action == "flag":
                data = store.flag(rid, device, addr)
            else:
                data, merged = store.create(str(body.get("kind", "")), body.get("target"), device, addr)
        except ReportError as e:
            return self.send_json(e.status, {"error": e.code, "message": e.message})
        except Exception as e:  # keep the server alive
            self.log_error("internal error %s: %r", parts.path, e)
            return self.send_json(500, {"error": "internal", "message": "Unexpected error"})
        self.send_json(200 if merged or action else 201,
                       {"data": data, "merged": merged, "fetchedAt": int(time.time() * 1000), "stale": False})


def main():
    ap = argparse.ArgumentParser(description="Doko local server")
    ap.add_argument("--host", default="127.0.0.1", help="address to listen on (default 127.0.0.1)")
    ap.add_argument("--port", type=int, default=8787, help="port (default 8787)")
    ap.add_argument("--demo", action="store_true", help="use synthetic Athens transit data")
    ap.add_argument("--verbose", action="store_true", help="log every request")
    ap.add_argument("--reports-file", type=Path, default=REPORTS_FILE,
                    help="where live mode keeps rider reports (default: data/reports.json next to server.py)")
    args = ap.parse_args()
    demo_payload = None
    if args.demo:
        from demo_data import payload, report_station_names, report_stop_names, seed_reports
        demo_payload = payload
        # Demo reports live in memory and are seeded fresh on every start, so each presentation begins the same.
        reports = ReportStore(None, stop_lookup=report_stop_names, station_lookup=report_station_names,
                              seed=seed_reports(time.time()))
    else:
        reports = ReportStore(args.reports_file, stop_lookup=stop_names, station_lookup=station_names)
    httpd = ThreadingHTTPServer((args.host, args.port), Handler)
    httpd.daemon_threads = True
    httpd.verbose = args.verbose
    httpd.demo_payload = demo_payload
    httpd.reports = reports
    shown = "localhost" if args.host in ("127.0.0.1", "0.0.0.0", "::") else args.host
    mode = "sample data" if args.demo else "live data"
    print(f"Doko is running at http://{shown}:{httpd.server_port}/ ({mode}, Ctrl+C to stop)", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nBye from Doko!")


if __name__ == "__main__":
    main()
