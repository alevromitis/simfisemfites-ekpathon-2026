# Doko review against the event sources (29/11, 01:30)

Reviewed: `doko-pitch.pptx` (commit 6fbd6b6, Evan's draft), the React rider app (`App.tsx`, 8cdaa19) and the docs on `main`.
Later additions (19fb141 and the trip planner) are covered in "Update 01:30" below.

Sources:
1. Mentors' ideas sheet, "EKPAthon 2026 - Λύσεις Μεντόρων"
2. Velissaropoulou, *Αναπηρία και Προσβασιμότητα* (ΕΚΠΑ Accessibility Unit workshop, 24 slides)
3. Livieratos, *Elevator Pitch* (pitching workshop, 47 slides)
4. Microsoft, [Check accessibility while you work](https://support.microsoft.com/el-gr/accessibility/office-accessibility/check-accessibility-while-you-work-in-office-apps) and the linked [Accessibility Checker rules](https://support.microsoft.com/el-gr/accessibility/office-accessibility/rules-for-the-accessibility-checker)

The deck was checked by unpacking the file and rendering it with LibreOffice. PowerPoint's own Accessibility Checker has not been run (no PowerPoint here). Run it before 13:30.

## Status (01:25)

`doko-pitch.pptx` now has fixes 1–8 and 11 below, uncommitted in the working tree. Fix 5 fills slide 10 only from the deck's own speaker notes and slide 7, and marks the € figures as assumptions. Still open:
- **9 (team.md):** each member has to write their own line.
- **10 (font size):** card body text is already 28–30 pt. Only the small labels and footnotes are 22 pt, so this is optional.
- **The organizers' template** question.
- **The Livieratos suggestions** below: a screenshot, photos and a TAM.
- **PowerPoint's Accessibility Checker** has still not been run. The fixes were checked by rendering with LibreOffice and inspecting the XML.

The React app is changing again (a trip-planner session claimed `App.tsx` at 01:20), so the app findings below describe 8cdaa19.

## Fix before submitting (13:30 freeze)

| # | Where | Problem | Fix | Source |
|---|---|---|---|---|
| 1 | Slides 2–11, the bunny logo in the slide layout | Alt text is `preencoded.png`. The checker reports alt text containing a file name as an **error**. | In the slide master, mark the logo **decorative**. | 4 |
| 2 | Slide 8, comparison table | No header row is set, so screen readers can't announce column headers. The checker reports this as an **error**. | Table Design → tick **Header Row**. | 4 |
| 3 | Slides 4, 5, 9: arrows and the phone frame | Shapes have no alt text and aren't marked decorative. | Mark them decorative. | 4 |
| 4 | Slide 4 | Reading order is phone frame → phone text → the left "ΜΕ ΤΟ DOKO" card, the reverse of the visual order. The checker flags reading order as a warning. | Selection Pane / Reading Order: put the left card first. | 4 |
| 5 | Slide 10, plan | The three timeline boxes (0–12 months, 12–24 months, year 3) and "ΕΤΟΣ 1 (ΕΚΤΙΜΗΣΗ)" are **empty**. The template's slide 7 requires next steps, a timeline, needs, and a first revenue and cost estimate. The ~€60k revenue / €50k cost estimate is only in the speaker notes. | Fill them in: user tests with deaf and hard-of-hearing riders, a STASY/OASA pilot, the needs, and the year-1 numbers, marked as assumptions. | 3, event brief |
| 6 | Slide 6, test bar | "12 οθόνες × 2 γλώσσες · 320 px στο 200%" doesn't match our test report. `docs/doko-frontend-comparison.md` reports axe-core with **0 violations in six states at 320 CSS px**, plus checks at 400% zoom with forced colors. | Say what was measured: "axe-core: 0 παραβιάσεις σε 6 καταστάσεις · 320 px · ζουμ 400%". | report |
| 7 | Slide 11 | The repo link `github.com/simfisemfites-ekpathon-2026` is wrong. | `github.com/alevromitis/simfisemfites-ekpathon-2026` | — |
| 8 | Slide 1 | "Υποθέμα 3: Κινητικότητα και Πλοήγηση" doesn't match the organizers' name. Both the mentors' sheet and the pitching deck use **"Μετακίνηση & Πλοήγηση"**. The event brief also says to name the sub-theme on the **problem** slide (an off-theme project scores 0 on usefulness, 35%). | "Υποθεματική 3: Μετακίνηση & Πλοήγηση" on slide 1, and again on slide 2. | 1, 3 |
| 9 | `docs/team.md` | It's empty, and **Σωτήρης isn't listed** although the deck names him. Collaboration counts for 10%. | One line per member, all four of them. | event brief |
| 10 | Body text | Most card text is 22 pt (footnotes too). Our checklist target is 28 pt or more on this 20-inch slide. | Raise it where it fits, at least on slides 2–5. | checklist |
| 11 | Typos | Slide 5: "Οργανισμου*" (no accent, and the `*` has no footnote). Slide 10: "δικτυο". Slide 5 footnote: "Doko-sim" but "Doko-Sim" elsewhere. | Fix them. | — |

Also open: the deck isn't in the **organizers' template** (no event logos). The submission checklist lists the template as required. Decide on this as a team: either move the content into the template (marking its 18 logos decorative) or confirm that our own design is acceptable.

## Pitching workshop (Livieratos)

| Workshop advice | Deck now | Suggestion |
|---|---|---|
| 8-part order: cover, problem, solution, market, competition, business model, team, next steps | All present (extra WCAG slide). Team comes after plan, which is fine for "Ευχαριστούμε". | Keep. |
| Problem: high-level number, then a person's story | Slide 2 figures, then Σωτήρης on slide 3. ✓ | Add the specific station, how often, and the consequence in his own words. The notes already leave room for this. |
| Solution: **no bullets**, show a demo, video or mockup. Large, high-resolution photos. | Slides 4–5 are text cards. **No real app screenshot appears anywhere.** | Put a real phone screenshot of a lift alert on slide 4 (alt text: what the alert says). Use the 40-second video as the demo fallback. |
| Market: up to 3 segments, a **persona**, **TAM** | 800,000 (sponsor figure, labeled as such), 5–6 lift faults a day. No persona card, no € market size. | Add a one-line TAM, e.g. number of operators × annual subscription. Σωτήρης already serves as the persona. |
| Competition: benchmark that includes **price** | The table has 4 features and no price. Uses symbols plus words, not color alone. ✓ | Optional: add "Κόστος για επιβάτη: δωρεάν" as a row or column. |
| Team: **faces**, qualifications tied to the idea, roles, mentors (with their permission) | Initials only, roles in one shared line. | Photos (alt text: name), one specific credential each, and a role per person instead of the shared line. |
| Numbers need meaning; use analogies | No analogy. | E.g. "Οι υπότιτλοι του μετρό" ("the metro's subtitles"), or translate 5–6 faults a day into how many riders are affected. |
| About 2 words per second, so ~360 words in 3 minutes | The notes' timings add up to about 3:00 with no slack. | Rehearse, and cut slide 6 or 8 to a single line if it runs over. |

## Accessibility workshop (Velissaropoulou)

Slide-23 checklist:

1. **Which specific barrier? Universal design or adjustment?** ✓ A clear barrier: information given only by sound. The deck doesn't say that this is **universal design**, and it's the strongest framing available. Principle 4 is "Αισθητή πληροφορία" (perceptible information), and the notes already say it helps hearing riders in noise or with headphones. Put that line on slide 4, not only in the notes.
2. **What already exists, and is it in the literature?** Slide 8 compares apps but cites no studies. `docs/doko-research.md` already has them (Goodman CHI 2020, TCRP, MTA). Have one ready for Q&A.
3. **An unbroken accessibility chain, from start to end, even in the instructions.** The app still has **no help or instructions page**, and no text route to **112** in an emergency (both still missing in `App.tsx`). This is the gap a judge from the Accessibility Unit is most likely to raise. The slide's "χρησιμοποίησε την έξοδο Πανεπιστημίου" (an alternative exit) is a good example of the chain. Say it out loud.
4. **"Nothing about us without us."** Σωτήρης is on the team (✓, and it's in the Q&A notes). Testing with a wider group of deaf and hard-of-hearing riders is honestly listed as the next step. If any contact with deaf organizations happens, that belongs on slide 10.

Also from the workshop:
- **Social or ICF model wording:** ✓ "Δεν ήταν δικό του λάθος: η ενημέρωση δεν ήταν προσβάσιμη" places the barrier in the environment. "Ρυθμίσεις «τι χρειάζεσαι»" echoes the ICF "what do you need" question. No inspiration-porn framing, no "ΑμεΑ" label. Keep it that way in the spoken pitch.
- **The "sticker culture" warning:** slide 6 says "δεν δηλώνουμε πιστοποίηση" (we don't claim certification). ✓ Fixing item 6 above keeps the claims exact.

## Mentors' sheet

Doko fits the sub-theme **Μετακίνηση & Πλοήγηση**, which has two mentor ideas:
- **Smart Campus Navigation (Velissaropoulou):** live temporary barriers (a broken lift), a **report → forward to the responsible party → track until closed** loop, and a **Call for Help** button. Doko covers the live barrier. Rider reports exist only in `src/doko-live`, not in the React app or the deck. A help button is the same gap as 112 above.
- **One accessible journey (Ζέρη):** a continuous accessibility chain from the station to the inside of a place. Doko covers the information link of that chain. Call it that, without claiming more.

## Update 01:30: 19fb141 and the trip planner

Reviewed the laptop's 19fb141 (`src/doko-live` sim station view, `docs/doko-frontend-comparison.md`) and the trip-planner session's work, which is **uncommitted** (`TripPlanner.tsx`, `MapView.tsx`, `planner.ts`, `geo.ts`, changes to `App.tsx`, `index.css` and `README.md`). Findings are from reading the code and docs. I didn't run the app.

**Matches the sources well**
- **The accessibility chain (Velissaropoulou, slides 16–17 and 23; Ζέρη's "One accessible journey").** The planner warns when a lift fault, closure or breakdown breaks the rider's usual route, and suggests another one. This is the "weak link breaks the chain" example made into a feature, and it answers Smart Campus's "alternative route when there's an obstacle". Use this sentence in Q&A.
- **Think of ALL potential users (slide 23).** "I need step-free routes" extends Doko from deaf riders to wheelchair users, people with prams and older riders, which is universal design. Keep the pitch centred on deaf riders and present this as one more audience, not a change of topic.
- **Map accessibility (Microsoft and WCAG).** The map is one labelled region whose drawn layers are hidden from screen readers, and every station, step and warning is also in a list. Pins use "!" and text, not color alone. The steps list names each line, so line colors aren't the only cue.
- **Demo faults** ("Demo: pretend a lift is out…") run only on the device. They give the pitch a safe live demo without touching the public network.
- **19fb141 documents** a real Orca screen-reader pass with Greek speech and the fixes for the earlier walkthrough. This is the evidence behind slide 6, and it fits the "δεν δηλώνουμε πιστοποίηση" tone.

**Gaps**
1. **The interface is English only.** `App.tsx` and the planner have English strings, and only announcements can be switched to Greek (with `lang="el"`). Slide 6 says "Ελληνικά και αγγλικά" under 3.1.1, which reads as if the whole app is bilingual. Either reword it to "ανακοινώσεις σε ελληνικά και αγγλικά", or say in the pitch that the interface translation is the next step. Judges and riders are Greek.
2. **Still no help page and no text route to 112** (`App.tsx` has neither). The planner adds instructions inline, but the workshop's "even in the instructions" point and the mentors' "Call for Help" stay open.
3. **Reporting and follow-up (Smart Campus):** still only in `src/doko-live`, not in the React app.
4. **Privacy wording:** "Doko uses your location only when you ask, and only on this device" is true for location. Address searches, however, are sent to OpenStreetMap (Nominatim), and "Walking directions" or "Compare with Google Maps" send both points to Google. The README says so, but the screen doesn't. Add one line under the search box.
5. **Deploy:** the public stack needs the 4 new files, and if Caddy sets a CSP, it must allow `tile.openstreetmap.org` and `nominatim.openstreetmap.org` (the trip-planner session's own note). Commit the planner before the submission tag, or the demo won't match the repo.
6. **The deck doesn't mention the planner.** If it ships, one line on slide 4 or 5 ("ειδοποίηση αν χαλάσει η διαδρομή σου") is enough. A new slide would break the 3-minute limit.

## Update 01:52: gaps 1–6 fixed

- **1. Greek interface.** The React app can now switch between Greek and English. The setting is **Γλώσσα · Language** in Settings, with a one-tap switch in the top bar that names the language it switches to. The default comes from the phone's language.
  - Every on-screen text, including the planner and the map, is written in both languages next to each other (`i18n.ts`), and `<html lang>` follows the choice.
  - Station names come from the provider's `name_el`, and equipment labels and fault reasons are translated.
  - Alerts are rebuilt in Greek from the event's own fields (for example "Σύνταγμα: Ανελκυστήρας, δρόμος – αποβάθρα εκτός λειτουργίας"), so the screen reader speaks them with `lang="el"`.
  - Announcements keep their own language setting. Slide 6 is still accurate, and could now also say the interface is in Greek.
  - **Not covered:** a closed app's Web Push notifications still use the server's English text.
- **2. Help and 112.** There is a new **Βοήθεια** page, reached from the top bar, from Settings and from the reports note. It covers:
  - the first steps
  - what an alert looks like, with a **test alert** button that uses the real strip, the live region and vibration
  - what happens offline
  - rider reports
  - limits (simulated data)
  - **112 in writing:** `sms:112` (MMS too, located by AML), `mailto:contact@112.gov.gr` and the gov.gr app ("gov.gr Wallet"), citing the Civil Protection source. Only the routes that exist today are listed, as `docs/doko-research.md` asks.
- **3. Rider reports.** These are now in the React app, under "Lifts and escalators" on the station board.
  - A rider picks a lift or escalator, or "the station is closed", from a list. There is no free text.
  - Other riders see the report marked as a rider report, with how many riders confirmed it, and can answer **Ισχύει ακόμα / Διορθώθηκε**.
  - The server side (`doko-sim/server/reports.js`, documented in `doko-sim/API.md`) follows the Python app's rules:
    - A repeat report counts as a confirmation.
    - Two "fixed" answers clear a report.
    - Each device can send one new report a minute.
    - Reports expire after 3 h (equipment) or 1 h (closure), are kept in memory only, and use a random device id.
- **4–6** were done earlier: the privacy line (7e08a9c), the planner commit and redeploy (7e08a9c, da418d8), and the slide 4 line.
- **Checked:**
  - `tsc` and `vite build` pass.
  - axe-core finds 0 violations in 12 states: 6 views × (Greek dark, English light).
  - At 320 px, no view scrolls sideways. To get there, the report picker was made to fit and the Greek "Ειδοποιήσεις" in the bottom nav got a soft hyphen.
  - A Greek station alert, the test alert, sending a report and clearing it were tried on a local stack.
  - Not yet checked: a real screen reader pass over the new texts.
- **Deploy:** the rpi stack must copy `i18n.ts`, `Help.tsx`, `Reports.tsx` and `doko-sim/server/reports.js` before `make deploy`.

## Not yet covered


- PowerPoint's own Accessibility Checker and a screen-reader pass over the deck, which need PowerPoint.

## Update 29 November 2026 — Athens trip planner

The planner now uses 136 Athens stations and stops on 13 metro, tram, suburban rail and airport express bus lines. The English and Greek directions include the destination displayed on the platform, estimated platform access and waiting times, and full and reduced fares. The map credits OpenStreetMap and the planner lists lines outside their service hours in Athens time.

Lift and closure data still come from the eight simulated stations. The nearest-station list identifies stops without live lift data, and the planner labels step-free access at other stops as an assumption. Frequencies, ride times and hours are estimates. Bus coverage is limited to airport express routes.

TypeScript, Vite and the handoff’s headless trips passed. Chromium at 320 px reported zero axe violations in the tested nearest-station and planner views in English and Greek, including a simulated closure and offline overnight planning. The public Raspberry Pi deployment served the same build and showed both Metro Line 3 and X95 fare options for Syntagma to the airport. The build copy list now includes `athens-network.ts`, which must be included in the submission ref.
