# Doko accessibility and transport standards

Reviewed 28 November 2026 for the browser-based ΕΚΠΑthon demo.

## Standards and scope

| Reference | How it applies to Doko |
|---|---|
| WCAG 2.2 Level AA and ISO/IEC 40500:2025 | The testable web accessibility target for the demo. ISO/IEC 40500:2025 publishes WCAG 2.2. [W3C Recommendation](https://www.w3.org/TR/WCAG22/) · [ISO catalogue](https://www.iso.org/standard/91029.html) |
| EN 301 549 V4.1.1 | Use clause 9 for the web app and review clauses 10 and 12 as applicable to documentation and support. The 2026 edition aligns the web criteria with WCAG 2.2. The Commission separately lists V3.2.1, based on WCAG 2.1, under the public-sector Web Accessibility Directive. [ETSI V4.1.1](https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf) · [Commission harmonisation overview](https://digital-strategy.ec.europa.eu/en/policies/web-accessibility-directive-standards-and-harmonisation) |
| European Accessibility Act, Directive (EU) 2019/882 | Article 2(2)(c) limits its passenger-transport provisions for urban, suburban and regional services to interactive self-service terminals. Doko is a browser demo for urban transport information. Reassess scope for the actual operator, service and market before a production release. [EUR-Lex, Article 2](https://eur-lex.europa.eu/eli/dir/2019/0882/oj/eng) |
| ISO 9241-171:2025 and ISO 9241-210:2019 | The published scopes guide accessible software design and human-centred evaluation. Use rider trials to evaluate whether people can distinguish alerts, find a route without the map and recover a missed alert. Include deaf and hard-of-hearing riders, screen-reader users and people who rely on lift status. [ISO software accessibility](https://www.iso.org/standard/86308.html) · [ISO human-centred design](https://www.iso.org/standard/77520.html) |
| EU multimodal travel information, Regulation (EU) 2017/1926 as amended by 2024/490 | Consider National Access Point feeds and their profiles when expanding provider integrations. Articles 4 and 5 reference NeTEx for relevant static data and SIRI for relevant dynamic public transport data, with alternatives described in the regulation. Preserve source, age, affected stops or services, language, and unknown accessibility status as data moves into the rider interface. The demo uses its own synthetic data and the live adapter consumes the existing provider endpoints. [EUR-Lex, amending regulation](https://eur-lex.europa.eu/eli/reg_del/2024/490/oj/eng) |

## Implementation and review

| Rider task | WCAG criteria and checks |
|---|---|
| Find a stop or plan a trip | Keyboard operation and logical focus, labelled fields and input errors, named search landmarks, text-based complete route and nearby stop lists (2.1.1, 2.4.3, 3.3.1, 3.3.2, 4.1.2). |
| Read the app at a larger size or in either language | Theme contrast, 320 px layouts, 200% text, document and component language (1.4.3, 1.4.4, 1.4.10, 1.4.11, 3.1.1, 3.1.2). |
| Follow arrivals, buses and lift status | Pause stop, route and lift updates, use text and icons for status, and preserve or recover keyboard focus on changes (1.4.1, 2.2.2, 2.4.3, 2.4.7, 2.4.11). |
| Receive and recover alerts | Persistent-by-default banner, live regions, reduced-motion option, flash spacing and alert history. Vibration and system notifications supplement the written alert (2.2.1, 2.3.1, 4.1.3). |

## Verification results

- Isolated Chromium and axe-core reported zero violations in 12 views in each language. Each view fit a 320 CSS pixel viewport at 100% and 200% app text size. The bundled contrast checker passed for light, dark and high-contrast themes.
- Browser runs exercised keyboard skip and focus recovery, sample arrival and get-off alerts, address validation, direct trip planning, timetable changes, lift watches and pause. The demo made zero requests outside its own server. Live endpoint checks reached ΟΑΣΑ and STASY. Controlled browser tests also exercised stale arrivals, notification delivery and GPS accuracy checks.
- A prior desktop Orca test delivered the Greek test alert to speech output. Physical-device testing remains open.
- Rider reports were added on 28 November 2026 and checked in a browser.
  - **The two-tab flow worked:** a report, then an alert in the watching tab, then "works now", then the "fixed" alert in the watching tab.
  - **Keyboard focus:** it stayed on the control that was used, or moved to the station's alert button when that control disappeared.
  - **Labels and states:** answer buttons have a group label ("Still broken?") and expose `aria-pressed`. Feedback is both visible and announced.
  - **Layout:** no horizontal overflow at 320 px at 100% and 200% text size.
  - **Contrast:** new borders on the report box measure above 3:1 in all three themes.
  - **Server:** it rejected writes from other sites (403), non-JSON writes (415), oversized or invalid bodies (400) and quick repeat reports (429).

- The Sensors page, sensor watches, rides that follow a vehicle, and lift and escalator readings were added on 28 November 2026 and checked in a browser.
  - **Flows:** these produced the expected alerts in Greek and English, each with banner, flash and history:
    - a bus ride gave "get ready" (with the STOP state) and "get off now";
    - a train ride gave "get ready" and "get off now", with the door side;
    - a metro arrival watch;
    - a line watch on a held train;
    - a station watch on an escalator repair.
  - **Combined alerts:** several events at once arrive as one alert, one line each.
  - **Keyboard focus:** it stays on the same "alert me" button while the page redraws every 5 seconds. The live bar can pause the updates (2.2.2).
  - **Labels and states:** the ride form has labelled selects. An invalid stop sets `aria-invalid`, links the error with `aria-describedby`, and is announced. Toggles expose `aria-pressed`.
  - **Layout:** no horizontal overflow on the Sensors page at 320 px.
  - **Contrast:** the new styles use only the existing theme colours. The bundled contrast checker still passes.
  - **Server:** the trigger endpoint rejected writes from other sites (403), non-JSON writes (415) and unknown actions (400). In live mode `/api/sensors` answers 404.
- The workshop-deck refactor (28 November 2026, see [docs/frontend-deck-basis.md](../../docs/frontend-deck-basis.md)) added a needs-based setup, a "How it works" page, an alert symbol and title, and undo for stopped alerts. It was checked in a browser.
  - **Flows:** the setup changed the settings it says it changes and moved focus to the result. Undo restored a stopped lift watch from the keyboard. The Help "try" buttons produced each alert kind, and screen readers got "title: text".
  - **Layout and language:** no horizontal overflow at 320 px with 150% text on home, setup, help, settings, route, lifts and sensors. Greek and English both render.
  - **Contrast:** the new styles use only the existing theme colours, and the bundled contrast checker passes.

- A follow-up Chromium audit on 28 November 2026 ran axe-core 4.10.3 with WCAG 2.0, 2.1 and 2.2 A/AA rule tags. The 13 demo views tested in Greek and English had zero automated violations and no horizontal overflow at 320 CSS px with default text sizing. The views included Setup, Help, Sensors and Metro lifts with its sample rider report. This scan covered the rendered views before interacting with their controls.

Automated checks cover part of WCAG. The demo uses WCAG 2.2 AA as a target and makes no conformance or certification claim. Complete representative rider testing on physical devices and broader assistive-technology testing before making a conformance claim. Physical vibration patterns, Android TalkBack, iOS VoiceOver and real journeys with weak GPS remain to be evaluated.
