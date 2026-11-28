"""Tests for the rider-report rules. Run from src/doko-live:  python3 -m unittest discover tests"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import reports  # noqa: E402
from reports import ReportError, ReportStore  # noqa: E402

STATIONS = {"syntagma": ("ΣΥΝΤΑΓΜΑ", "Syntagma"), "συνταγμα": ("ΣΥΝΤΑΓΜΑ", "Syntagma")}
BUS = {"type": "vehicle", "code": "101", "line": "901", "route": "9011"}


class Clock:
    def __init__(self):
        self.now = 1_800_000_000.0

    def __call__(self):
        return self.now


def dev(n):
    return f"device-{n:04d}-abcdefghij"


class ReportRules(unittest.TestCase):
    def setUp(self):
        self.clock = Clock()
        self.store = self.make()

    def make(self, path=None):
        return ReportStore(path, clock=self.clock,
                           stop_lookup=lambda code: ("ΣΥΝΤΑΓΜΑ", "Syntagma") if code == "90101" else None,
                           station_lookup=lambda name: STATIONS.get(reports.norm_name(name)))

    def report(self, n=1, kind="screen", target=BUS, addr="10.0.0.1"):
        return self.store.create(kind, target, dev(n), addr)

    def test_confirmed_after_three_riders(self):
        r, merged = self.report(1)
        self.assertFalse(merged)
        self.assertEqual((r["status"], r["confirms"], r["mine"]), ("pending", 1, "reporter"))
        r = self.store.vote(r["id"], "yes", dev(2), "10.0.0.2")
        self.assertEqual(r["status"], "pending")
        r = self.store.vote(r["id"], "yes", dev(3), "10.0.0.3")
        self.assertEqual((r["status"], r["confirms"], r["mine"]), ("confirmed", 3, "yes"))
        self.assertIsNotNone(r["confirmedAt"])

    def test_duplicate_report_counts_as_confirmation(self):
        first, _ = self.report(1)
        again, merged = self.report(2)
        self.assertTrue(merged)
        self.assertEqual((again["id"], again["confirms"]), (first["id"], 2))
        same, merged = self.report(1)  # the reporter repeating it changes nothing
        self.assertTrue(merged)
        self.assertEqual(same["confirms"], 2)
        self.assertEqual(len(self.store.list()), 1)

    def test_one_vote_per_device_and_no_self_votes(self):
        r, _ = self.report(1)
        with self.assertRaises(ReportError) as e:
            self.store.vote(r["id"], "yes", dev(1), "10.0.0.1")
        self.assertEqual(e.exception.status, 409)
        self.store.vote(r["id"], "yes", dev(2), "10.0.0.2")
        r = self.store.vote(r["id"], "yes", dev(2), "10.0.0.2")
        self.assertEqual(r["confirms"], 2)
        r = self.store.vote(r["id"], "no", dev(2), "10.0.0.2")  # changing your mind replaces the vote
        self.assertEqual((r["confirms"], r["denies"]), (1, 1))

    def test_fixed_votes_close_a_report(self):
        r, _ = self.report(1)
        self.store.vote(r["id"], "no", dev(2), "a")
        r = self.store.vote(r["id"], "no", dev(3), "a")
        self.assertEqual((r["status"], r["active"]), ("dismissed", False))
        with self.assertRaises(ReportError) as e:
            self.store.vote(r["id"], "yes", dev(4), "a")
        self.assertEqual(e.exception.status, 410)

    def test_flags_hide_a_report(self):
        r, _ = self.report(1)
        for n in (2, 3, 3, 4):  # a repeated flag from one device counts once
            r = self.store.flag(r["id"], dev(n), "a") if r["active"] else r
        self.assertEqual(r["status"], "hidden")
        self.assertEqual(self.store.list(), [])

    def test_unconfirmed_reports_expire(self):
        self.report(1)
        self.clock.now += reports.PENDING_TTL - 1
        self.assertEqual(len(self.store.list()), 1)
        self.clock.now += 2
        self.assertEqual(self.store.list(), [])
        self.assertEqual(self.store.list(days=1)[0]["status"], "expired")

    def test_confirmed_reports_last_until_a_day_after_the_last_confirmation(self):
        r, _ = self.report(1)
        self.store.vote(r["id"], "yes", dev(2), "a")
        self.store.vote(r["id"], "yes", dev(3), "a")
        self.clock.now += reports.CONFIRMED_TTL - 60
        self.store.vote(r["id"], "yes", dev(4), "a")
        self.clock.now += reports.CONFIRMED_TTL - 60
        self.assertEqual(self.store.list()[0]["status"], "confirmed")
        self.clock.now += 120
        self.assertEqual(self.store.list(), [])

    def test_rate_limit_per_device(self):
        n, _ = reports.CREATE_LIMIT
        for i in range(n):
            self.store.create("screen", {**BUS, "code": str(200 + i)}, dev(1), f"10.0.1.{i}")
        with self.assertRaises(ReportError) as e:
            self.store.create("screen", {**BUS, "code": "999"}, dev(1), "10.0.2.1")
        self.assertEqual(e.exception.status, 429)

    def test_only_known_places_and_matching_problem_types(self):
        r, _ = self.report(1, kind="lift", target={"type": "station", "code": "Syntagma"})
        self.assertEqual(r["target"]["name"], "ΣΥΝΤΑΓΜΑ")
        merged = self.report(2, kind="lift", target={"type": "station", "code": "Σύνταγμα"})[1]
        self.assertTrue(merged)  # the Greek and English names are the same station
        bad = [("lift", {"type": "station", "code": "Atlantis"}), ("lift", {"type": "stop", "code": "90101"}),
               ("stopsign", {"type": "stop", "code": "12345"}), ("screen", {"type": "vehicle", "code": "x1", "line": "901"}),
               ("screen", {**BUS, "line": "<b>hi</b>"}), ("graffiti", BUS)]
        for kind, target in bad:
            with self.subTest(kind=kind, target=target), self.assertRaises(ReportError):
                self.store.create(kind, target, dev(3), "a")
        with self.assertRaises(ReportError):
            self.store.create("screen", BUS, "short", "a")

    def test_filters(self):
        self.report(1)
        self.report(1, kind="stopsign", target={"type": "stop", "code": "90101"})
        self.report(1, kind="lift", target={"type": "station", "code": "syntagma"})
        kinds = lambda **f: sorted(r["kind"] for r in self.store.list(**f))
        self.assertEqual(kinds(stop="90101"), ["stopsign"])
        self.assertEqual(kinds(lines=["901"]), ["screen"])
        self.assertEqual(kinds(lines=["040"]), [])
        self.assertEqual(kinds(station="ΣΥΝΤΑΓΜΑ"), ["lift"])
        self.assertEqual(kinds(stop="90101", lines=["901"]), ["screen", "stopsign"])

    def test_file_keeps_only_hashed_device_ids(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "reports.json"
            self.store = self.make(path)
            r, _ = self.report(1)
            self.store.vote(r["id"], "yes", dev(2), "10.9.9.9")
            text = path.read_text("utf-8")
            self.assertNotIn(dev(1), text)
            self.assertNotIn("10.9.9.9", text)
            again = self.make(path)  # same salt after a restart, so the same device is recognised
            self.assertEqual(again.list(device=dev(2))[0]["mine"], "yes")
            self.assertEqual(json.loads(text)["version"], 1)


if __name__ == "__main__":
    unittest.main()
