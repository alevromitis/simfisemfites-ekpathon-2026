# Accessibility review of the whole entry

29 November 2026, before the 13:30 submission. This review looks at everything a disabled judge, teammate or rider meets during ΕΚΠΑthon: the rider app, the disruption demo, the earlier Python app and standalone simulator, the pitch deck, the demo video, the documentation and the pitch itself. It complements the [functional and accessibility audit](doko-application-qa.md) and the [frontend comparison](doko-frontend-comparison.md), which cover earlier snapshots.

Automated tools find only part of the problems. Most findings below came from reading what a screen reader would hear in order, tabbing through each view, and checking that text alternatives say what a picture is for, not only that one exists. [W3C evaluation guidance](https://www.w3.org/WAI/test-evaluate/) · [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Tools and coverage

| Tool | What it checked | Result after the fixes |
| --- | --- | --- |
| axe-core 4.14.1 in Chromium 158 | 11 states each (board with and without a station, planner with and without results, status with map, alerts, settings, help, test alert, disruption demo at steps 1 and 3) in 6 configurations: English and Greek at 390 px, English dark mode with larger text at 320 px, Greek with larger text at 320 px, forced colors, desktop at 1280 px. WCAG 2.0–2.2 A and AA rules plus best practices. | 66 states, 0 violations, no horizontal scrolling |
| Chromium accessibility tree | A linear transcript of each view in reading order, like a screen reader's browse mode, and the Tab order with focus outline for each stop | Reviewed by hand. Findings below. |
| IBM Equal Access Accessibility Checker 4.0.35 | Board, planner with results, status, settings, demo, WCAG 2.2 policy | 0 violations, except a false positive on the planner's two demo fieldsets inside a closed `<details>` (both have legends) |
| pa11y 9.1.1 (HTML_CodeSniffer and axe runners) | Landing page, WCAG2AA | No issues |
| Lighthouse 12.8.2 | Landing page, mobile preset | Accessibility 100, best practices 100. Its 10 manual checks were covered by the tree and Tab-order review. |
| html-validate 10.17.1 | Rendered DOM of the board, planner and demo | Found invalid `autocomplete` values on the address fields. Fixed. |
| python-pptx 1.0.2 and LibreOffice 26.2 | Deck titles, reading order, alt text, decorative flags, language tags, font sizes, table headers, speaker notes; slides rendered to images to compare alt text with what is shown | Findings below |
| ffprobe and ffmpeg 9.1 | Demo video streams, callout timing and text | Findings below |
| Markdown scan | Every tracked document outside `docs/archive/`: image alt text, link text, heading order, symbols | Findings below |

Not covered here: VoiceOver on iOS and macOS, TalkBack, NVDA and JAWS, switch and voice control, refreshable braille and physical vibration. Orca and Speech Dispatcher are not installed on this machine, so no speech was captured in this round; the [earlier Orca checks](doko-frontend-comparison.md#real-screen-reader-speech) still apply. No deaf or hard-of-hearing rider outside the team has tested Doko.

## Walkthroughs by rider

- **Deaf or hard of hearing (the main audience).** Every alert is visible text in the strip above the menu, stays in the Alerts tab, and can vibrate. Nothing depends on sound. Two problems for people reading quickly on a platform: arrival times were raw seconds ("313 s"), and trains ending at the chosen station said "Towards Syntagma" on Syntagma's own board. Both fixed. Many Deaf signers learn Greek Sign Language first and written Greek second, so short plain sentences matter. The app's alert texts are short; the Help page is the longest text and is the first candidate for a plain-language review with Deaf users.
- **Blind, using a screen reader.** Headings run h1 for the view, then h2 sections and h3 sub-sections, with no skipped levels. Every control has a name, toggles expose a pressed state, and alerts reach a polite live region with Greek marked as Greek. Decorative SVGs are hidden. The maps are hidden from the accessibility tree and every map fact is also in a list. Problems found: the map instructions came after the map controls, the Station status list had no heading, and the rider-report instructions came after the form. All fixed (the last by the rider-reports owner).
- **Low vision.** At 320 px with larger text and at 400% zoom, nothing scrolls sideways. Focus is a 3 px solid outline on every stop, including in forced colors. Status always pairs a symbol and words with colour.
- **Keyboard or switch.** Tab order follows the visual order: skip link, header, main content, the alert strip, then the bottom menu. Reaching the menu takes about 15–20 presses on the board, which matches the screen layout but is long; the skip link and the navigation landmark help screen-reader users.
- **Wheelchair users.** The step-free filter, lift status on the board and the failover alert cover the accessible chain. "Step-free" is never claimed where lift data is missing; the planner labels those steps unverified.
- **Cognitive and learning.** One task per view, consistent bottom menu, confirmation of each pick ("Showing the board for Syntagma."). Line names now read the same on the board and the status list ("Metro Line 2" rather than "M2").

## Findings and fixes in this round

### Rider app ([App](../App.tsx), [Trip Planner](../TripPlanner.tsx), [Map](../MapView.tsx), [Disruption demo](../ChaosDemo.tsx), [i18n](../i18n.ts))

| Finding | WCAG | Fix |
| --- | --- | --- |
| Arrival times as raw simulator seconds, up to "690 sec", on the board and in the demo | 3.1.5 (AAA advisory), cognitive load | Minutes and seconds in both languages: "5 min 13 s", «5 λεπ. 13 δευτ.» |
| A train ending at the chosen station read "Towards Syntagma" on the Syntagma board | 1.3.1, 3.3.2 (clarity) | "Terminates here" / «Τερματίζει εδώ» on the board and in the demo |
| Station status list had no heading, so heading navigation skipped from the h1 to "Vehicle disruptions" | 1.3.1, 2.4.6 | New h2 "Stations with live status" that also names the list |
| Station status showed line codes ("M1, M2") while the board shows names | 3.2.4 | Line names, as on the board |
| Map instructions came after the map and its direction buttons | 1.3.2 | Moved above the map and linked to the map region with `aria-describedby` |
| Address search fields used `autocomplete="street-address"` on a single-line search box, which is invalid, so autofill could not help | 1.3.5 | Text field with `autocomplete="address-line1"` and a Search key hint |
| Rider-report instructions came after the select and Send button | 1.3.2, 3.3.2 | Reported to the rider-reports owner, who moved them above the form and linked them |

### Earlier Python app ([index.html](../src/doko-live/static/index.html))

The demo notice sat outside every landmark, so landmark navigation skipped it (axe best practice `region`). It is now an `aside`. All other sampled views and the standalone [simulator page](../doko-sim/index.html) passed axe at 360 px.

### Pitch deck ([doko-pitch.pptx](../doko-pitch.pptx))

The deck was already strong: unique titles in title placeholders, real text, black on white, Greek language tags, decorative logo and arrows marked, slide numbers, and narration cues (ΑΦΗΓΗΣΗ) in the notes for the two blind judges.

| Finding | Fix |
| --- | --- |
| The cover title was "DOKO•". Screen readers spell capitals letter by letter and read the dot as "bullet". | Title text is "Doko", shown in capitals by formatting. The dot was dropped. |
| The comparison table marked only its first row as headers, and the corner cell was empty, so a screen reader read "Ναι" without saying which service it was about | First column marked as headers; corner cell named «Υπηρεσία» |
| The QR alt text said what it is, not where it goes | «Κωδικός QR που ανοίγει το δημόσιο demo του Doko, doko.taild4c763.ts.net» |
| On slide 5 the slide number was read before the demo invitation | Slide number moved to the end of the reading order |
| Blind judges cannot use the QR code | Speaker note asks the presenter to say the address aloud and give it in writing |
| Footnotes were 22 pt on a 20-inch slide, about 15 pt on a standard slide | Raised to 26 pt; checked in a rendered copy for overflow |

The mascot's alt text describes the character and is appropriate. The team slide reads each member's initials before the name, which is redundant but harmless.

### Demo video ([demo/](../demo/README.md))

The recording is silent, so it needs no captions for deaf viewers, but its only explanation is small English callouts that change every 4 to 6 seconds; step 1 is about 27 words on screen for 4 seconds. Blind judges get nothing from it, and Greek-only readers get little. Added Greek and English WebVTT description tracks, embedded in the WebM (Greek by default) and as separate files, and a Greek transcript next to the English one. A re-recording with slower, larger callouts on the current network would be better than tracks, but it was not possible before the freeze.

### Documentation

[frontend-deck-basis.md](frontend-deck-basis.md) had nine links named only "link". Each now names its source. No document has images without alt text, skipped heading levels or link text such as "here". Bare URLs remain only inside code.

## The hackathon process

- **A deaf teammate in the pitch.** Σωτήρης is deaf, and the Q&A is spoken. [The pitch notes](../pitch/README.md#accessible-delivery-on-the-day) now plan live captions, a request to the organizers for a Greek Sign Language interpreter, and a teammate typing questions as a fallback.
- **Blind judges.** The deck notes already require narration of every visual. The demo address and the silent video now have spoken and written alternatives.
- **A wheelchair-using judge.** The lift story and step-free planner speak to him; check that the demo phone can be used from a seated position.
- **Nothing about us without us.** The pitch notes name the missing test with deaf riders outside the team as the biggest gap. This review does not change that.
- **Contributions.** [team.md](team.md) still has no entries for two members; the collaboration criterion needs them.

## Still open

- Screen-reader speech on the platforms judges and riders use: VoiceOver with Safari, TalkBack with Chrome, NVDA and JAWS on Windows.
- A plain-language review of Help with Deaf users, and Greek Sign Language versions of the key help.
- The bottom menu is last in the reading order. A "Skip to menu" link would shorten keyboard paths.
- The board's arrival rows and the planner's station picker still show line codes ("M3 · M3-01", "M2, M3") where the rest of the app uses names.
- A slower, re-recorded demo video on the current network.
