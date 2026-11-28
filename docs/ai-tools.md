# AI tools and libraries used

The organizers require this declaration as part of the submission. Add every tool as you use it.

## AI tools

| Tool | What we used it for |
|---|---|
| Claude Code (Anthropic) | Built the rider-reports feature (server rules, UI, tests and seeded demo data), added the AGPL-3.0 license, and updated docs, 28/11. The team chose the scope, problem types and license. |
| | |

## Libraries / frameworks / APIs

| Name | Version | License | Purpose |
|---|---|---|---|
| Leaflet | 1.9.4 | BSD 2-Clause | Optional maps (bundled in `src/doko-live/static/vendor/leaflet`) |
| Python standard library | 3.9+ | PSF | Local server, rider-report store and tests (no other packages) |
| axe-core | 4.10.2 | MPL 2.0 | Automated accessibility checks during testing only (not shipped) |
| Playwright with Chromium | preinstalled | Apache 2.0 | Browser test runs during development only (not shipped) |
| | | | |

## Datasets / open-source code reused

| Source | License | How it is used |
|---|---|---|
| ΟΑΣΑ telematics API | Open API (check terms) | Live arrivals, bus positions, stops, routes, timetables |
| ΟΑΣΑ announcements (oasa.gr) | Check terms | Service announcements, as plain text |
| STASY lift status (stasy.gr/elevators) | Check terms | Lift status, and the list of stations riders can report |
| OpenStreetMap tiles, Nominatim, Photon | ODbL (data) | Basemap and address search |
| AGPL-3.0 text | Verbatim copying permitted | `LICENSE`, from GitHub's choosealicense.com repository |
| | | |
