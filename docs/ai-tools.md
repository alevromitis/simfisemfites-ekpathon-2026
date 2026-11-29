# AI tools and libraries used

The organizers require this declaration as part of the submission. Add every tool as you use it.

## AI tools

| Tool | What we used it for |
|---|---|
| Anthropic Claude | Research synthesis, rider reporting implementation, and simulator fault-injection checks. See commit `8c46958` and [simulator fault testing](doko-sim-chaos.md). |
| OpenAI Codex | Code review, implementation and regression verification for route access labels, provider restarts, offline updates and background notifications. |

## Libraries / frameworks / APIs

| Name | Version | License | Purpose |
|---|---|---|---|
| React and React DOM | 19.3.1 | MIT | Rider interface and rendering |
| Leaflet | 1.9.4 | BSD-2-Clause | Rider maps in the React and Python demos |
| TypeScript | 5.9.3 | Apache-2.0 | Type checking and application development |
| Vite | 7.3.8 | MIT | Development server and production bundle |
| Capacitor | 8.x | See [upstream licenses](https://github.com/ionic-team/capacitor/blob/main/LICENSE) | Native wrapper and plugins for the earlier Python demo frontend |
| Node.js and Python standard libraries | Node.js 22.12+ for the React build, Python 3 for the earlier demo | See [Node.js](https://github.com/nodejs/node/blob/main/LICENSE) and [Python](https://docs.python.org/3/license.html) | Simulator backend and transit data proxy |

## Datasets / open-source code reused

| Source | License | How it is used |
|---|---|---|
| [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | Open Database License (ODbL) | Athens stop locations and line topology. The maps use OSM tiles and the address search uses Nominatim. |
| [OASA](https://www.oasa.gr/en/oasa-network/) and [STASY](https://www.stasy.gr/en/) | Provider terms apply | Published service and fare information. The earlier Python demo also requests public OASA arrivals and STASY lift updates. |

Versions for the React demo are from `package-lock.json`. The team should add any tools or sources used outside the repository before submitting this declaration.
