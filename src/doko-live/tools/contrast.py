#!/usr/bin/env python3
"""Checks the colour pairs Doko uses against WCAG 2.2 contrast thresholds, for every theme.

    python3 tools/contrast.py      # exits 1 if any pair fails

Text needs 4.5:1 (AA), non-text parts such as input borders and focus rings need 3:1.
"""
import re
import sys
from pathlib import Path

CSS = (Path(__file__).resolve().parent.parent / "static" / "css" / "doko.css").read_text(encoding="utf-8")


def block(selector_regex: str) -> dict:
    m = re.search(selector_regex + r"\s*\{([^}]*)\}", CSS)
    if not m:
        raise SystemExit(f"theme block not found: {selector_regex}")
    return dict(re.findall(r"--([\w-]+):\s*(#[0-9A-Fa-f]{6})", m.group(1)))


light = block(r":root")
themes = {
    "light": light,
    "dark": {**light, **block(r':root\[data-theme="dark"\]')},
    "contrast": {**light, **block(r':root\[data-theme="contrast"\]')},
}


def lum(hex_colour: str) -> float:
    rgb = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def ratio(a: str, b: str) -> float:
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


TEXT = [  # (foreground, background, where)
    ("ink", "bg", "body text"), ("ink", "card", "text on cards"), ("mute", "bg", "secondary text"),
    ("mute", "card", "secondary text on cards"), ("link", "bg", "links"), ("link", "card", "links on cards"),
    ("good", "good-bg", "'working' chip"), ("bad", "bad-bg", "'out of order' chip"), ("warn", "warn-bg", "'warning' chip"),
    ("good", "card", "online pill"), ("bad", "card", "errors, lifts down"), ("sun-ink", "sun", "primary buttons, banner"),
    ("badge-ink", "badge", "line badges"), ("ink", "warn-bg", "arriving-soon rows, stale notice"),
    ("mute", "warn-bg", "muted text in arriving-soon rows"),
]
NON_TEXT = [
    ("focus", "bg", "focus ring"), ("focus", "card", "focus ring on cards"), ("field", "card", "input and button borders"),
    ("field", "bg", "input borders on page"), ("route", "card", "route line diagram"),
]
FIXED = [("#FFFFFF", "#8F1730", "urgent banner text"), ("#FFFFFF", "#14213D", "banner OK button"),
         ("#FFFFFF", "#9A3412", "express badge (light)")]

failed = 0
for name, t in themes.items():
    print(f"\n{name}")
    for fg, bg, where in TEXT:
        r = ratio(t[fg], t[bg])
        ok = r >= 4.5
        failed += not ok
        print(f"  {'ok ' if ok else 'FAIL'} {r:5.2f}  text      {fg} on {bg} ({where})" + ("  AAA" if r >= 7 else ""))
    for fg, bg, where in NON_TEXT:
        r = ratio(t[fg], t[bg])
        ok = r >= 3
        failed += not ok
        print(f"  {'ok ' if ok else 'FAIL'} {r:5.2f}  non-text  {fg} on {bg} ({where})")
    x = ratio(t["badge-ink"] if name != "light" else "#FFFFFF", t["badge-x"])
    failed += x < 4.5
    print(f"  {'ok ' if x >= 4.5 else 'FAIL'} {x:5.2f}  text      express badge")
print("\nfixed colours")
for fg, bg, where in FIXED:
    r = ratio(fg, bg)
    failed += r < 4.5
    print(f"  {'ok ' if r >= 4.5 else 'FAIL'} {r:5.2f}  {where}")
print(f"\n{'all pairs pass' if not failed else f'{failed} pair(s) fail'}")
sys.exit(1 if failed else 0)
