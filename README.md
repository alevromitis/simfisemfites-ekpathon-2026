# simfisemfites · ΕΚΠΑthon 2026

Team **simfisemfites**'s entry for ΕΚΠΑthon 2026 (27–29 Nov 2026, Τμήμα Πληροφορικής & Τηλεπικοινωνιών ΕΚΠΑ).
The theme is *Innovation in Digital Accessibility Technologies for People with Disabilities (ΑμεΑ)*.

## Doko demo

Doko gives Athens transit riders visual and vibration alerts for bus arrivals and when to get off. Riders can also report what leaves deaf and disabled riders out, such as a dark bus screen, an announcement made only by sound or a broken lift. Once 3 riders confirm a report, Doko alerts the riders it affects, and a scorecard shows operators where problems repeat. The demo uses sample data, so it runs without a live transit feed.

```bash
python3 src/doko-live/server.py --demo
```

Open [Doko on localhost](http://localhost:8787/) after starting the server. See the [demo guide](src/doko-live/README.md) and [accessibility and transport standards](src/doko-live/STANDARDS.md).

## License

Doko is free software under the [GNU Affero General Public License v3.0](LICENSE) or any later version. Anyone who runs a modified Doko as a service must offer its source code to their users, so improvements by a transit operator stay open too. The app's footer links to the source for that reason. Bundled Leaflet keeps its own [BSD 2-Clause license](src/doko-live/static/vendor/leaflet/LICENSE).

Copyright © 2026 team simfisemfites.

## Team

| Member | Role |
|---|---|
| Ορέστης Αλεύριτης | |
| Βαγγέλης Συρσίρης | Team contact |
| Θεοφάνης Μοτσενίγος | |
| Σωτήρης Μπογιατζής |

## Key deadlines

| When | What |
|---|---|
| Sat 28/11 18:00 | Mandatory Pitching Workshop (at least 1 member must attend) |
| Sat 28/11 evening | Target: working demo, pitch deck started |
| **Sun 29/11 13:30** | **Submission. Nothing may change in the code or deck after this, or the team is disqualified.** |
| Sun 29/11 16:00–19:00 | Pitch: 3 min plus 2 min Q&A |

## Judging

| Criterion | Weight |
|---|---|
| Usefulness: on theme, accessible, solves a real problem | 35% |
| Originality: how it differs from what already exists | 30% |
| Implementation: it works and is sustainable | 25% |
| Collaboration: each member's contribution is visible | 10% |

## Repository layout

```
docs/        idea, research, mentoring notes, contributions, AI-tools declaration, submission checklist
pitch/       pitch deck (organizers' template) and speaker notes
demo/        demo video and screenshots
src/         source code (structure decided once the idea and stack are fixed)
```

## Deliverables

Reply to the organizers' email before Sun 29/11 13:30. The checklist is in [docs/submission-checklist.md](docs/submission-checklist.md).

1. The pitch deck, made accessible itself → `pitch/`
2. What each member did → [docs/team.md](docs/team.md)
3. The source code (this repo) and an executable → `src/`, plus a GitHub release
4. A demo video → `demo/`
5. The AI tools and libraries used → [docs/ai-tools.md](docs/ai-tools.md)
