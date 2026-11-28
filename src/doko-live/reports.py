"""Rider reports: a rider reports a problem in one tap, other riders confirm it,
and Doko alerts the riders it affects once it is confirmed.

Privacy and abuse controls, by design:
- No accounts, no free text, no photos and no location. A report is only a problem type
  plus a stop code, a bus number with its line, or a metro station from STASY's list.
- Each browser sends a random anonymous ID. Only a salted hash of it is stored, and only
  to allow one vote per device. Network addresses are used for rate limits in memory only.
- A report counts as confirmed when CONFIRM_AT riders agree (the reporter included).
  Reporting a problem that is already open counts as a confirmation, not a new report.
- Unconfirmed reports expire, "fixed or not true" votes close them, and abuse flags hide them.

Standard library only. Storage is one JSON file, written atomically after each change.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import threading
import time
import unicodedata
from collections import defaultdict, deque
from pathlib import Path
from typing import Callable

# problem type -> the kinds of place it can be reported against
KINDS: dict[str, tuple[str, ...]] = {
    "screen": ("vehicle",),                       # the bus's next-stop screen is dark or wrong
    "announce": ("vehicle", "stop", "station"),   # something was announced by sound only
    "stopsign": ("stop",),                        # the stop's arrival display or sign is broken
    "lift": ("station",),                         # a lift or escalator is out
}

CONFIRM_AT = 3                 # riders who must agree, counting the reporter
DISMISS_AT = 2                 # "fixed or not true" votes that close a report, if they match or outnumber confirmations
HIDE_AT = 3                    # abuse flags that hide a report
PENDING_TTL = 2 * 3600         # an unconfirmed report disappears after 2 hours
CONFIRMED_TTL = 24 * 3600      # a confirmed one stays open until 24 hours after the last confirmation
KEEP_DAYS = 30                 # history kept for the operator scorecard
MAX_REPORTS = 20000            # hard cap on the file size
CREATE_LIMIT = (12, 3600)      # new reports per device per hour
WRITE_LIMIT = (60, 600)        # writes (reports, votes, flags) per network address per 10 minutes

DEVICE = re.compile(r"^[A-Za-z0-9_-]{16,64}$")
CODE = re.compile(r"^\d{1,9}$")
LINE_ID = re.compile(r"^[0-9A-Za-zΑ-Ωα-ω]{1,6}$")
REPORT_ID = re.compile(r"^[a-z0-9]{12}$")

RULES = {
    "confirmAt": CONFIRM_AT, "dismissAt": DISMISS_AT, "hideAt": HIDE_AT,
    "pendingHours": PENDING_TTL // 3600, "confirmedHours": CONFIRMED_TTL // 3600,
    "perHour": CREATE_LIMIT[0], "keepDays": KEEP_DAYS,
}


class ReportError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def norm_name(s: str) -> str:
    """Accent- and case-insensitive key for station names."""
    s = unicodedata.normalize("NFD", str(s or "")).casefold()
    return "".join(c for c in s if c.isalnum())


# A lookup returns (greek_name, english_name_or_None), None for "no such place",
# or raises when the source cannot be reached.
Lookup = Callable[[str], "tuple[str | None, str | None] | None"]


class ReportStore:
    def __init__(self, path: Path | None = None, *, stop_lookup: Lookup | None = None,
                 station_lookup: Lookup | None = None, seed: list[dict] | None = None,
                 clock: Callable[[], float] = time.time):
        self.path = path
        self.stop_lookup = stop_lookup
        self.station_lookup = station_lookup
        self.clock = clock
        self.lock = threading.Lock()
        self.reports: dict[str, dict] = {}
        self.salt = secrets.token_hex(16)
        self._creates: dict[str, deque] = defaultdict(deque)
        self._writes: dict[str, deque] = defaultdict(deque)
        if path and path.exists():
            self._load()
        for r in seed or []:
            self.reports[r["id"]] = r

    # ------------------------------------------------------------ storage
    def _load(self):
        try:
            raw = json.loads(self.path.read_text("utf-8"))
        except (OSError, ValueError) as e:
            raise SystemExit(f"Cannot read the reports file {self.path}: {e}") from e
        self.salt = raw.get("salt") or self.salt
        self.reports = {r["id"]: r for r in raw.get("reports", []) if isinstance(r, dict) and "id" in r}
        self._prune(self.clock())

    def _save(self):
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"version": 1, "salt": self.salt, "reports": list(self.reports.values())},
                                  ensure_ascii=False, separators=(",", ":")), "utf-8")
        os.replace(tmp, self.path)

    def _prune(self, now: float):
        cutoff = now - KEEP_DAYS * 86400
        for rid in [k for k, r in self.reports.items() if r["created"] < cutoff]:
            del self.reports[rid]
        if len(self.reports) > MAX_REPORTS:
            for rid in sorted(self.reports, key=lambda k: self.reports[k]["created"])[: len(self.reports) - MAX_REPORTS]:
                del self.reports[rid]

    # ------------------------------------------------------------ helpers
    def device_hash(self, device: str | None) -> str | None:
        if not device or not DEVICE.match(device):
            return None
        return hashlib.sha256((self.salt + device).encode()).hexdigest()[:24]

    @staticmethod
    def _limit(bucket: dict[str, deque], key: str, limit: tuple[int, int], now: float):
        n, window = limit
        q = bucket[key]
        while q and q[0] <= now - window:
            q.popleft()
        if len(q) >= n:
            raise ReportError(429, "rate_limited", "Too many reports or votes. Try again later.")
        q.append(now)

    @staticmethod
    def counts(r: dict) -> tuple[int, int]:
        yes = sum(1 for v in r["votes"].values() if v["v"] > 0)
        return yes, len(r["votes"]) - yes

    def state(self, r: dict, now: float) -> tuple[str, bool, float]:
        """(status, active, expires_at). status: pending | confirmed | dismissed | hidden."""
        yes, no = self.counts(r)
        if len(r.get("flags", [])) >= HIDE_AT:
            return "hidden", False, r["updated"]
        if no >= DISMISS_AT and no >= yes:
            return "dismissed", False, r["updated"]
        if yes >= CONFIRM_AT and yes > no:
            last_yes = max(v["at"] for v in r["votes"].values() if v["v"] > 0)
            expires = last_yes + CONFIRMED_TTL
            return "confirmed", now < expires, expires
        expires = r["created"] + PENDING_TTL
        return "pending", now < expires, expires

    def _touch(self, r: dict, now: float):
        r["updated"] = now
        status, _, _ = self.state(r, now)
        if status == "confirmed" and not r.get("confirmedAt"):
            r["confirmedAt"] = now

    def view(self, r: dict, now: float, dev: str | None) -> dict:
        yes, no = self.counts(r)
        status, active, expires = self.state(r, now)
        mine = None
        if dev:
            if r.get("reporter") == dev:
                mine = "reporter"
            elif dev in r["votes"]:
                mine = "yes" if r["votes"][dev]["v"] > 0 else "no"
        ms = lambda s: int(s * 1000) if s else None
        return {
            "id": r["id"], "kind": r["kind"], "target": dict(r["target"]),
            "created": ms(r["created"]), "updated": ms(r["updated"]), "expiresAt": ms(expires),
            "confirmedAt": ms(r.get("confirmedAt")), "confirms": yes, "denies": no, "need": CONFIRM_AT,
            "status": status if active or status in ("dismissed", "hidden") else "expired",
            "active": active, "mine": mine, "flaggedByMe": bool(dev and dev in r.get("flags", [])),
        }

    @staticmethod
    def target_key(t: dict) -> str:
        if t["type"] == "station":
            return "station:" + norm_name(t["code"])
        return f'{t["type"]}:{t["code"]}'

    def clean_target(self, kind: str, raw) -> dict:
        if kind not in KINDS:
            raise ReportError(400, "bad_request", "Unknown problem type")
        if not isinstance(raw, dict):
            raise ReportError(400, "bad_request", "Missing target")
        typ = raw.get("type")
        if typ not in KINDS[kind]:
            raise ReportError(400, "bad_request", "This problem type cannot be reported there")
        if typ == "vehicle":
            veh, line, route = str(raw.get("code", "")), str(raw.get("line", "")), str(raw.get("route", "") or "")
            if not CODE.match(veh) or not LINE_ID.match(line) or (route and not CODE.match(route)):
                raise ReportError(400, "bad_request", "Bad bus number, line or route")
            return {"type": "vehicle", "code": veh, "line": line, "route": route or None}
        if typ == "stop":
            code = str(raw.get("code", ""))
            if not CODE.match(code):
                raise ReportError(400, "bad_request", "Bad stop code")
            names = None
            try:
                names = self.stop_lookup(code) if self.stop_lookup else (None, None)
                if names is None:
                    raise ReportError(400, "bad_request", "No such stop")
            except ReportError:
                raise
            except Exception:  # source unreachable: a bare code carries no free text, so accept it
                names = (None, None)
            return {"type": "stop", "code": code, "name": names[0], "nameEn": names[1]}
        # station: only names that exist in STASY's list are accepted, so no free text gets in
        name = str(raw.get("code") or raw.get("name") or "")[:120]
        if not name or not self.station_lookup:
            raise ReportError(400, "bad_request", "Missing station")
        try:
            names = self.station_lookup(name)
        except Exception as e:
            raise ReportError(503, "upstream", "Cannot check the station list right now") from e
        if names is None:
            raise ReportError(400, "bad_request", "No such station")
        return {"type": "station", "code": names[0], "name": names[0], "nameEn": names[1]}

    # ------------------------------------------------------------ public API
    def list(self, *, device: str | None = None, days: float = 0, stop: str | None = None,
             lines: list[str] | None = None, station: str | None = None) -> list[dict]:
        """Open reports (days=0), or every report created in the last `days` days."""
        now = self.clock()
        dev = self.device_hash(device)
        st = norm_name(station) if station else None
        want_filter = bool(stop or lines or st)
        out = []
        with self.lock:
            for r in self.reports.values():
                if days:
                    if r["created"] < now - days * 86400:
                        continue
                elif not self.state(r, now)[1]:
                    continue
                t = r["target"]
                if want_filter and not ((stop and t["type"] == "stop" and t["code"] == stop)
                                        or (lines and t["type"] == "vehicle" and t["line"] in lines)
                                        or (st and t["type"] == "station" and norm_name(t["code"]) == st)):
                    continue
                out.append(self.view(r, now, dev))
        order = {"confirmed": 0, "pending": 1}
        out.sort(key=lambda v: (order.get(v["status"], 2), -v["updated"]))
        return out

    def create(self, kind: str, target, device: str | None, addr: str) -> tuple[dict, bool]:
        """Returns (report, merged). merged=True when an open report already existed and this counted as a vote."""
        dev = self.device_hash(device)
        if not dev:
            raise ReportError(400, "bad_request", "Missing or bad device ID")
        tgt = self.clean_target(kind, target)  # may call a data source: outside the lock
        key = self.target_key(tgt)
        now = self.clock()
        with self.lock:
            self._limit(self._writes, addr, WRITE_LIMIT, now)
            for r in self.reports.values():
                if r["kind"] == kind and self.target_key(r["target"]) == key and self.state(r, now)[1]:
                    if r.get("reporter") != dev and r["votes"].get(dev, {}).get("v") != 1:
                        r["votes"][dev] = {"v": 1, "at": now}
                        self._touch(r, now)
                        self._save()
                    return self.view(r, now, dev), True
            self._limit(self._creates, dev, CREATE_LIMIT, now)
            rid = secrets.token_hex(6)
            r = {"id": rid, "kind": kind, "target": tgt, "created": now, "updated": now,
                 "reporter": dev, "votes": {dev: {"v": 1, "at": now}}, "flags": [], "confirmedAt": None}
            self.reports[rid] = r
            self._touch(r, now)
            self._prune(now)
            self._save()
            return self.view(r, now, dev), False

    def _get_open(self, rid: str, now: float) -> dict:
        r = self.reports.get(rid) if REPORT_ID.match(rid or "") else None
        if not r:
            raise ReportError(404, "not_found", "No such report")
        if not self.state(r, now)[1]:
            raise ReportError(410, "closed", "This report has already closed")
        return r

    def vote(self, rid: str, value, device: str | None, addr: str) -> dict:
        if value not in ("yes", "no"):
            raise ReportError(400, "bad_request", "vote must be yes or no")
        dev = self.device_hash(device)
        if not dev:
            raise ReportError(400, "bad_request", "Missing or bad device ID")
        now = self.clock()
        with self.lock:
            r = self._get_open(rid, now)
            if r.get("reporter") == dev:
                raise ReportError(409, "own_report", "You reported this yourself")
            self._limit(self._writes, addr, WRITE_LIMIT, now)
            r["votes"][dev] = {"v": 1 if value == "yes" else -1, "at": now}
            self._touch(r, now)
            self._save()
            return self.view(r, now, dev)

    def flag(self, rid: str, device: str | None, addr: str) -> dict:
        dev = self.device_hash(device)
        if not dev:
            raise ReportError(400, "bad_request", "Missing or bad device ID")
        now = self.clock()
        with self.lock:
            r = self._get_open(rid, now)
            if r.get("reporter") == dev:
                raise ReportError(409, "own_report", "You reported this yourself")
            self._limit(self._writes, addr, WRITE_LIMIT, now)
            if dev not in r.setdefault("flags", []):
                r["flags"].append(dev)
                r["updated"] = now
                self._save()
            return self.view(r, now, dev)
