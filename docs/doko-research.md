# Doko: research

Research for **Doko**, the Athens public-transport helper described in [HANDOFF.md](../doko-sim/HANDOFF.md). It's for deaf and hard-of-hearing riders first (visual and vibration alerts) and riders who need working lifts second. Researched Fri 27/11, 20:25–20:45, with a second pass on competitors at 22:50–23:15. Everything marked "tested" was checked live then. A third pass on Sat 28/11, 22:30–23:00, checked the accessibility workshop deck's checklist and references: see [Workshop checklist (slide 23)](#workshop-checklist-slide-23).

## Verdict

- **On theme:** sub-theme **3, Mobility and navigation**, with a link to **4, Communication** (information without sound). See [event-brief.md](event-brief.md).
- **The data is real and reachable today:**
  - ΟΑΣΑ's telematics API serves live bus arrivals and positions, needs no key, and was tested.
  - STASY publishes live lift status for all 3 metro lines, tested.
  - Static metro, tram and bus timetables are on data.gov.gr.
  - **No public real-time metro API was found.**
- **The gap is real, but not where the current MVP starts** (second pass, see the table below):
  - **Bus arrival alerts are not a gap for deaf riders.** The official ΟΑΣΑ app already shows live arrivals and sends arrival notifications (iOS Live Activities), and phone notifications already vibrate. Expect the judges to ask "why not just use the ΟΑΣΑ app?"
  - **The open gap is information given only by sound:** station closures, trains not stopping, breakdowns, emergencies in a lift, and the next stop when the bus screen is off. No push alerts from STASY were found, and no deaf-focused alert app exists in Athens.
  - STASY's lift page shows status but sends no alerts. That gap is real, but it helps wheelchair users, not deaf riders.
  - Evelity is a beacon pilot at one station (Acropolis). STASY's own app for deaf riders is a set of sign-language FAQ videos with no live data (see [Existing solutions](#existing-solutions)).
  - Nobody combines **bus + metro + lift status** with **deaf-first visual and vibration alerts** for a watched trip.
- **Main risks:**
  1. Overlap with the mobility ideas in the mentors' sheet (Βελισσαροπούλου's campus navigation, Ζέρη's "One Tool. One Accessible Journey") and with the team **Free2Move**. Differentiate on *deaf-first alerts*, not on maps.
  2. Metro times are schedule-only, so label them honestly.
  3. ΟΑΣΑ or STASY could build this themselves. Pitch Doko as the accessible front end to data they already publish or must publish.
     - STASY has already backed one app for deaf riders (the sign-language guide, 2024). The ministry announced a metro guidance app for blind riders in May 2026.
     - So a buyer exists, and the state is also active in the space next to Doko.
  4. **Leading with bus countdowns makes Doko look like a copy of the ΟΑΣΑ app.** Lead the pitch and the demo with the moments announced only by sound instead: see the table below and ideas #1, #2, #3 and #6 in [deaf-transport-ideas.md](deaf-transport-ideas.md).

### Which features fill a real gap (checked 27/11, 23:00)

| Doko feature | A real gap for deaf riders? | Already exists |
|---|---|---|
| Bus countdown with an arrival alert | **No.** Arrival times are already visual, and notifications already vibrate. | ΟΑΣΑ app (Live Activities, notifications), Busmate, Bus & Go, Moovit |
| Metro countdown | Weak. There's no live metro data, so it can only show the timetable. | Station boards, timetable-based apps |
| Lift alerts for a watched station | Yes, but it's a problem for wheelchair users | STASY's lift page, which sends no alerts |
| *Not built yet:* closures and trains not stopping, a train stuck in a tunnel, a lift SOS, "your stop is next" on the bus | **Yes. These are announced only by sound.** | Nothing found in Athens |

- **Answer to "why not the ΟΑΣΑ app?":** Doko uses the same arrival data and doesn't compete on it. It covers the moments announced only by sound.
- **Closure alerts: sources checked 27/11.** They can be polled. STASY posts closures as a homepage status bar and as notice boxes on each line's timetable page, not as news. It has no feed, and its site links no X or Facebook account. ΟΑΣΑ and Hellenic Train publish alerts as JSON. Details in [doko-announcements.md](doko-announcements.md).

## Data sources

### ΟΑΣΑ telematics API (tested 20:28)

Base URL: `https://telematics.oasa.gr/api/?act=<action>&p1=...&p2=...`. Plain GET, no API key, JSON response. **There's no official documentation or terms of use**, so cache responses and poll politely.

| Action | Returns (tested) | CORS for browsers |
|---|---|---|
| `getStopArrivals&p1=<stopCode>` | `[{route_code, veh_code, btime2}]`, where **`btime2` is minutes** | **No**: needs a proxy |
| `getClosestStops&p1=<lat>&p2=<lng>` | 20 nearest stops: `StopCode`, Greek and English name, street, lat/lng, distance | **No** |
| `getStopNameAndXY&p1=<stopCode>` | stop name, lat/lng, heading | **No** |
| `getRouteName&p1=<routeCode>` | route name in Greek and English | **No** |
| `getBusLocation&p1=<routeCode>` | live GPS of each bus on the route, with a timestamp | **No** |
| `webRoutesForStop&p1=<stopCode>` | every route at a stop, with `RouteCode` → `LineID` (for example "250") | **Yes** (`Access-Control-Allow-Origin: *`) |
| `webGetLines`, `webGetRoutes&p1=<lineCode>` | all lines; routes per line | **Yes** |

Implications for the build:
- **The live endpoints send no CORS header, so a browser page can't call them directly.** HANDOFF.md already says a proxy is needed.
- `getStopArrivals` returns a `route_code`, not the line number people know. Map it with `webRoutesForStop` once per stop.
- Doko's `secs` field should become `btime2 * 60`. Refresh every 15–20 s and count down locally in between, as HANDOFF suggests.
- **`getBusLocation` enables an on-board feature:** vibrate *before your stop*. Deaf riders can't rely on audio stop announcements, and on-board screens aren't on every bus.

**Demo stop at the venue:** `200099` "6η ΠΑΝΕΠΙΣΤΗΜΙΟΥΠΟΛΗΣ", about 70 m from DIT, with lines **221, 250 and Ε90**. It had 2 live arrivals at 20:40. Line **250 goes to Ευαγγελισμός metro (line 3)**, so a bus → metro → lift-status demo fits naturally. The nearby stops on Εθνικής Αντιστάσεως (`230016`, `230013`) are a backup.

### STASY lift status (checked 20:35)

- **Page:** https://www.stasy.gr/elevators/. It's live since Feb 2024, updated by staff in the metro control centres ([CNN.gr](https://www.cnn.gr/ellada/story/403583/efarmogi-gia-to-metro-tha-enimeronei-ta-atoma-me-kinitiki-anapiria-gia-tin-leitourgia-ton-asanser)), and the page reloads itself every 3 minutes.
- **No API:** the data is server-rendered HTML from a WordPress plugin, and the plugin's JavaScript only toggles tabs. Scrape it on the proxy every 3 minutes. The markup is stable:
  - per station: `li.jw_line_station` with class `jw_statusOk`, `jw_statusWarning`, `jw_statusError` or `jw_statusUnknown`, plus a screen-reader text such as "Κηφισιά: has a partial elevator problem."
  - per lift: `li.jw_elevatorStatusOk` or `li.jw_elevatorStatusError`, with the lift's name, e.g. "Οδός Τατοΐου - Υπόγεια Διάβαση".
- **Snapshot at 20:35:**
  - 71 station entries; interchange stations appear twice.
  - **216 lifts, 8 out of service**, at Κηφισιά (2), Ειρήνη (2), Πειραιάς, Σταθμός Λαρίσης and Νομισματοκοπείο.
  - The **5 airport-branch stations shared with the suburban railway** (Νερατζιώτισσα, Παλλήνη, Παιανία–Κάντζα, Κορωπί, Αεροδρόμιο) show **"unknown"**.
  - STASY itself reports 5–6 faults a day across about 210 lifts, mostly fixed within hours.
- **Lifts only; escalators aren't covered.** The Access tab should say so rather than imply escalator data.
- Before going live, check stasy.gr's terms and ask STASY for a feed. See the EU MMTIS rule below.

### Metro, tram and bus timetables
- **Static GTFS on data.gov.gr:** `stasy_gtfs.zip` (metro and tram, [MobilityData](https://mobilitydatabase.org/feeds/gtfs/mdb-3221); its validity window ended 30/6/2026, so check for a fresher file) and `osy_gtfs.zip` (buses and trolleys, 485 routes, [MobilityData](https://mobilitydatabase.org/feeds/gtfs/mdb-3220)).
- **No public real-time metro API found.** Transitland lists a GTFS-Realtime feed for "Athens Public Transit" ([transit.land](https://www.transit.land/feeds/f-dnvx-athenspublictransit~rt)), but it's behind a subscription and unverified. **For the demo, show metro times as "scheduled" from GTFS headways.**
- **Greek National Access Point** for transport data: [data.nap.gov.gr](https://data.nap.gov.gr/), a CKAN catalogue run by the Hellenic Institute of Transport. It lists a multimodal trip planner. The live status of ΟΑΣΑ and STASY datasets there is unverified.

## User evidence

- **Deaf riders and audio-only information:**
  - RNID (Wales): **80%** of people with hearing loss who use public transport face barriers, and **38%** always or often avoid some types of transport. ([nation.cymru](https://nation.cymru/news/major-report-reveals-public-transport-inaccessible-to-thousands-of-deaf-people-in-wales/))
  - Poland, 2023, 71 deaf and hard-of-hearing respondents: problems getting up-to-date information from boards in stations and vehicles. ([Młodystach et al.](https://yadda.icm.edu.pl/baztech/element/bwmeta1.element.baztech-e85f3c2b-d9f4-45f9-88f6-6438205b4953/c/at2023_2_mlodystach_i_in_tomaszewski_evaluation_of_public.pdf))
    - A search engine's summary of the abstract says respondents rated accessibility as adequate overall. **Unverified:** both copies of the paper refused automated access on 27/11.
    - If that's true, it supports the pitch: routine trips work, and the gap is up-to-date and unplanned information.
  - Australia's Deafness Forum recommends combining audio with real-time **text** information. ([Deafness Forum](https://www.deafnessforum.org.au/?p=12615))
- **Evidence on how to design alerts (checked 28/11):**
  - **Goodman et al., CHI 2020:**
    - 16 deaf and hard-of-hearing participants tried smartwatch sound feedback in three forms: visual only, visual with a simple vibration, and visual with vibration patterns. One of the real-world test locations was a bus stop.
    - Out in the world, participants asked to **filter feedback, especially vibration**. They also raised distraction, learnability and whether they could trust the alerts.
    - For Doko: vibrate only for the watched trip, keep the vibration patterns few and distinct, and keep labelling where each alert comes from. ([paper](https://makeabilitylab.cs.washington.edu/media/publications/Goodman_EvaluatingSmartwatchBasedSoundFeedbackForDeafAndHardOfHearingUsersAcrossContexts_CHI2020.pdf))
    - The same paper cites a survey of 201 deaf and hard-of-hearing people. They preferred smartwatches over phones and head-mounted displays for sound awareness, so a watch is a natural next device for Doko.
  - **The transit question is still open research.** TRB's TRID database lists "Leveraging Emerging Technologies to Support Accessible Communication in Transit for Riders Who Are Deaf/Hard-of-Hearing".
    - Search results describe it as a US Transit Cooperative Research Program project. It aims to document current practice, assess vibration and visual alerts and live ASL interpreting, and write guidance for transit agencies.
    - No published results were found. The record itself refused the connection on 28/11, so its sponsor and dates are unverified. ([TRID](https://trid.trb.org/View/2636144))
- **Greece:**
  - ΟΑΣΑ's accessibility commitments target **blind riders** (audible stop announcements) and **wheelchair users** (showing whether an arriving bus is accessible). **Nothing deaf-specific was found.**
  - A December 2023 parliamentary reply says bus screens show messages "per ΟΑΣΑ instructions". ([dnews](https://www.dnews.gr/dhmosio/114052/oasa-draseis-gia-tin-kalyteri-eksypiretisi-tyflon-epivaton), [Parliament PDF](https://www.hellenicparliament.gr/UserFiles/67715b2c-ec81-4f0c-ad6a-476a34d732bd/12474165.pdf))
  - The ministry's accessibility plan of May 2026 (10 actions, funded by the EU Social Climate Fund) includes enhanced *audio* announcements on line 1 and a guidance app for visually impaired riders. **It has nothing for deaf riders.** ([To Vima](https://www.tovima.com/society/a-more-inclusive-metro-network-by-2027/))
- **Lifts:** an October 2024 parliamentary question complained that metro and suburban-rail lifts were out of service for long periods. Right now 8 of 216 are down.
- **Scale (sponsor figures, not independent):** Evenly cites 34M deaf or hard-of-hearing people in the EU (7.8%) and over 800,000 people with hearing problems in Greece.
  - **An independent figure for all disabilities:** about 1 in 4 people aged 16 and over in the EU reported a disability in 2024, 23.9% in the Council's figures. This is the "¼" on slide 3 of the workshop deck. It counts every kind of disability, not only hearing. ([Eurostat](https://ec.europa.eu/eurostat/statistics-explained/index.php/Population_with_disability), [Council](https://consilium.europa.eu/en/infographics/disability-eu-facts-figures))
- **Still needed:** one real testimony from a deaf rider and one from a wheelchair user. This is the weakest part of the case, and usefulness is 35% of the score. On 28/11 at 23:00, the [mentoring log](mentoring.md#log) recorded no outcome from either session below.
  - Ask Αποστολίδης at our 11:30 session. Evenly is a member of the Hellenic Federation of the Deaf, so Evenly may be able to introduce us to a deaf rider.
  - Ask Βελισσαροπούλου at our 13:15 session, or contact the Ελληνική Ομοσπονδία Κωφών (Hellenic Federation of the Deaf).

## Existing solutions

| Name | What it does | Gap Doko fills |
|---|---|---|
| **ΟΑΣΑ official app** ([App Store](https://apps.apple.com/app/id1104863353)) | Live bus arrivals, route map, arrival notifications, iOS Live Activities, spoken arrival announcements | No declared accessibility features and no lift status. **But its notifications are already visual and vibrate**, so arrival alerts alone aren't a gap; it only lacks the screen flash and distinct vibration patterns. Mixed reliability in reviews. |
| Third-party bus apps: Busmate ([App Store](https://apps.apple.com/app/id6477835676)), Bus & Go | Live arrivals from the same ΟΑΣΑ data, favourite stops | No declared accessibility features; nothing deaf-first. They show that bus arrivals are a crowded, ordinary feature. |
| **STASY lift page** ([stasy.gr/elevators](https://www.stasy.gr/elevators/)) | Live lift status per station | A web page you must check yourself: no alerts, no link to your trip, lifts only |
| **ΣΤΑ.ΣΥ Sign language guide** ([App Store](https://apps.apple.com/gr/app/id6736364432?l=en)). Developer Nikolaos Pachtas (DIN). Version 1.0 on 7/10/2024, last update 2.2 on 7/11/2024. | Short Greek Sign Language videos answering common questions (tickets, departures, travel tips) for the metro, the tram and ΗΣΑΠ. Listed for iPad. | A static FAQ: no live alerts, arrivals or lift status, and no ratings yet. It was renamed at the request of ΣΤΑΣΥ and SHARP AS IKE, so **STASY has already backed an app for deaf riders**. That makes STASY a likely buyer or partner, not only a competitor. |
| **Evelity** at Acropolis station (since Dec 2024) | Indoor guidance by Bluetooth beacons; text instructions for deaf users | One pilot station, needs installed beacons, no live arrivals or lift alerts |
| **Ministry metro guidance app**, announced 5/5/2026 by Κυρανάκης ([To Vima](https://www.tovima.com/society/a-more-inclusive-metro-network-by-2027/)) | A guidance app for the Athens and Thessaloniki metros, like the Acropolis pilot, for visually impaired riders. Part of a 10-action plan funded by the EU Social Climate Fund; station works start in 2027. | No deaf features, lift alerts or live arrivals mentioned, and no builder or launch date named. Watch it: the state could extend it into Doko's space. |
| Moovit, Google Maps | General trip planning, some step-free routing | Not deaf-first, and no STASY lift status found. Moovit's wheelchair data depends on transport agencies supplying it, and Athens isn't among the agencies named ([Moovit](https://moovit.com/press-releases/realtime-crowding-info-wheelchair-accessibility-feature/)). One third-party guide says both predict Athens buses worse than the ΟΑΣΑ app, and that Google often shows the timetable instead of live positions ([secnews](https://www.secnews.gr/en/729141/oasis-tilematiki-odigos/); unverified). |
| mATHENA "Navigation/GPS" (22 apps) | Almost all are for blind users (Blind Assistant, Guide Dots, ViaOpta Nav and others) | No Athens-transit or deaf-first app listed |
| **Taptic** (US start-up, on the Zero Project's 2026 list; App Store since Apr 2024, Google Play since Jul 2025) ([Zero Project](https://zeroproject.org/view/project/5158227c-0747-f011-877a-6045bde1137d)) | Recognises household and danger sounds on the phone (alarms, sirens, doorbells, a baby crying) and turns them into vibration, flashlight and on-screen alerts. A paid tier adds speech-to-text. | Not about transit: it reacts to sounds nearby and knows nothing about closures, trains or lifts. Its 2,800+ users and 87% three-month retention are self-reported. It shows that deaf users adopt vibration-and-light alerts. |
| New York MTA QR-code interpreting pilot ([ACL](https://acl.gov/node/11774); from a search summary, page not read) | QR codes in stations connect riders to a live sign-language interpreter, free of charge | Human interpretation, like Syntagma's "iris" below, not trip alerts |
| The national relay service and the "iris" video-interpreting station at Syntagma metro. Syntagma opened in Dec 2020 as a one-year pilot run by the Εθνικό Ίδρυμα Κωφών ([Greek City Times](https://greekcitytimes.com/2020/12/16/syntagma-metro-service-deaf/)); whether it still runs is unverified. | Remote sign-language interpretation | Human interpretation for conversations, not trip alerts |

**Doko's one-liner:** the only Athens transit helper where every alert arrives **visually and by vibration**, and where *your* station's lifts warn *you* before you travel.

**A sharper one-liner** (proposed 27/11 23:15, not decided): Doko warns deaf riders about what Athens transport only says out loud (closures, trains not stopping, breakdowns), and about broken lifts on their route, with a flash and a vibration, on the trip they're taking. Use it only once at least one of those alerts is built.

## Workshop checklist (slide 23)

The mandatory workshop deck is by Αριάδνη-Άννα Βελισσαροπούλου (ΕΚΠΑ Accessibility Unit): "Αναπηρία και Προσβασιμότητα: Γεφυρώνοντας λειτουργικότητα και ισότιμη συμμετοχή", 24 slides, emailed to the team on 28/11. It ends with four questions. Their status on 28/11 at 23:00:

| Slide 23 question | Doko's answer | Status |
|---|---|---|
| 1. Which specific barrier do you solve? Universal design or accommodation? Have you considered all possible users? | The barrier is information given only by sound (closures, trains not stopping, breakdowns), plus broken lifts on the rider's own route. Visual and vibration alerts are universal design: they help anyone who can't hear an announcement, not only deaf riders. | Answered: see [Verdict](#verdict) |
| 2. What already exists, and how was it evaluated? | No Athens app sends deaf-first trip alerts. The closest study supports visual alerts plus vibration, with filtering. | Answered: see [Existing solutions](#existing-solutions) and [User evidence](#user-evidence) |
| 3. Can the rider manage alone from start to finish, "even the instructions"? | The Python app (`src/doko-live`) has a help page with alert examples and the 112 text routes. The React frontend now used for the demo has no help page, alert test or 112 text ([doko-frontend-comparison.md](doko-frontend-comparison.md)). | **Partly** |
| 4. Were users involved at every stage? ("Nothing about us without us") | No deaf rider has tested Doko or given a testimony yet | **Open**, and the weakest part of the case |

Lessons from the deck's own references:
- **People abandon assistive technology.** A Frontiers in Digital Health perspective, "From abandonment to adoption" (Barak Ventura, Hamilton-Fletcher and Rizzo, 2025/26), is about blind and low-vision users. It finds abandonment widespread and recommends participatory research, integrated technology ecosystems and social support. For Doko: co-design with deaf riders, and plug into the data and channels ΟΑΣΑ and STASY already run rather than stand alone. ([article](https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2025.1719746/full))
- **Sign-language recognition isn't ready for a pitch.** A systematic review of sensor gloves (Saeed et al., IEEE Access 2022, covering 2017–2022) found most work recognises static, single-hand, isolated gestures in the lab. ([DOAJ](https://doaj.org/article/a46d614bfce9456b87354424d6df47e3))
- **Avoid "sticker culture" (slide 24).** Static "accessible" badges and map checkmarks are the deck's example of what not to do. Doko's live lift status for the rider's own station is the opposite, so say so in the pitch. Growthfund's Monastiraki pilot marked STASY lifts on Google Maps, which is a static label of this kind (see [Laws and "why now"](#laws-and-why-now)).

## Laws and "why now"

- **The European Accessibility Act does *not* cover urban transport information.** For urban, suburban and regional transport it only covers self-service terminals such as ticket machines (Directive 2019/882 Art. 2). Real-time information for ΟΑΣΑ and STASY isn't mandated, which is exactly why the gap exists. ([Directive text](https://www.legislation.gov.uk/eudr/2019/882/chapter/I/data.html))
  - **Greek law says the same (checked 28/11).** The Act was transposed by ν. 4994/2022 (ΦΕΚ 215/Α/18-11-2022). Art. 3(2)(γ) lists websites (γα), apps (γβ), e-tickets (γγ), real-time travel information (γδ) and self-service terminals (γε). It then exempts urban, suburban and regional services, for which «ισχύει μόνο η υποπερ. γε)». Art. 5(2) also exempts them from the service requirements in Annex I, Section III. ([e-nomothesia](https://www.e-nomothesia.gr/kat-nomothesia-genikou-endiapherontos/n-4994-2022.html))
  - Use this to answer slide 11 of the workshop deck, which speaks of a "strong legal framework". The framework is strong, but it skips exactly the trip information that deaf riders in Athens miss.
- **ΟΑΣΑ's owner already asks for it (checked 28/11).** Growthfund (Υπερταμείο) owns 100% of the ΟΑΣΑ group, including ΟΣΥ and ΣΤΑΣΥ ([Growthfund](https://growthfund.gr/en/sector/transportation/athens-urban-transport-organization/)). Its paper [*Accessibility: Building value for all by removing barriers*](https://growthfund.gr/wp-content/uploads/2024/06/Accessibility-Expectation-Document_DIGITAL_ENGL_F.pdf) (Expectations Document #2, June 2024, 11 pages) sets out what it expects from the companies it owns:
  - **Deaf riders:** the first communication measure it lists is "text facilities for the deaf". All digital systems must also work for deaf and hard-of-hearing people, and companies should audit them.
  - **Transport companies:** they should keep engaging disabled riders and let them co-design solutions.
  - **Infrastructure:** tender and contract documents should build in universal accessibility.
  - **Its own pilot with the ΟΑΣΑ group at Monastiraki metro:**
    - It was finished in December 2022 and was being repeated at Kallithea.
    - It surveyed disabled riders.
    - It audited the station for wheelchair users, blind and partially sighted people, and autistic people. **Deaf riders are not mentioned.**
    - It also marked STASY lifts on Google Maps.
  - **Pitch use:**
    - The law skips trip information, but the owner's own policy asks for it.
    - Doko meets a written expectation of the likely buyer and fills the gap in that buyer's own pilot.
    - This is also the "S" in ESG that Γκούμας's workshop was about. See [workshop-speakers.md](workshop-speakers.md).
- **Accessible 112 has a legal deadline.**
  - ν. 4994/2022 art. 3(3) brings the answering of 112 emergency calls into scope after 28/6/2027.
  - Today, 112 accepts SMS or MMS (located by AML), email to contact@112.gov.gr, and the gov.gr app, listed in the stores as "gov.gr Wallet". ([Civil Protection](https://civilprotection.gov.gr/en/node/72639), [FAQ](https://civilprotection.gov.gr/en/node/72638))
  - Real-time text, video calls and a "Total Conversation" app are only planned. A news report that appears to date from 2024 put them in a €27M upgrade expected in about two years. ([Protothema](https://en.protothema.gr/the-number-112-will-now-accept-video-and-photo-calls-and-will-guide-those-in-danger/))
  - Doko's help page in `src/doko-live` lists only the current routes. Keep it that way until the new ones are live.
- **The EU multimodal travel information rule (MMTIS)** is Delegated Regulation 2017/1926, amended by **2024/490**. It phases in *dynamic* data, with a first tranche due 1/12/2025 that reportedly includes the **"status of access node features"** (lifts) next to disruptions and estimated times. This comes from a Commission (DG MOVE) slide; verify it in the Official Journal. If correct, STASY and ΟΑΣΑ should already be publishing lift status in machine-readable form on the national access point. Doko becomes the accessible app for data the EU requires them to open. ([EUR-Lex](https://eur-lex.europa.eu/eli/reg_del/2024/490/oj), [DG MOVE slides](https://its-norway.no/wp-content/uploads/2026/02/Presentation_MOVE_B4_MMTIS_NEMU-1.pdf))
- **Ridership is growing.** Athens metro ridership rose over 13% in two years ([Protothema](https://en.protothema.gr/2025/10/26/athens-is-crammed-into-the-metro-explosive-rise-in-ridership-of-over-13-in-the-last-two-years/)), and the operators are already investing in accessibility (STASY's lift page, the Evelity pilot).

## Business model options

- **Free for riders.** No user should pay to know whether a lift works.
- **Business-to-government:** license or white-label Doko to ΟΑΣΑ, STASY or the Region of Attica as their accessible front end, priced per year. They already fund similar pilots (Evelity, the lift page). Their owner, Growthfund, already expects "text facilities for the deaf" (see [Laws and "why now"](#laws-and-why-now)).
- **Grants:** EU programmes (Digital Europe, CEF, Horizon "inclusive mobility" calls), the national Recovery Fund, municipalities.
- **Sponsorship and CSR:** a telecom (the award sponsor **Nova**) for connectivity and visibility; tourism partners (airport, cruise port) for visitors who don't speak Greek, the same visual-first need.
- **Scale:** any city with GTFS and GTFS-Realtime feeds. Thessaloniki (ΟΑΣΘ) is next.

## Build recommendations for the 2-day MVP

1. **Proxy first** (a Cloudflare Worker, a Vercel or Netlify function, or a small Node server) with three endpoints:
   - `/arrivals?stop=` → `getStopArrivals` plus the line-number mapping, cached 15 s.
   - `/stops/near?lat&lng` → `getClosestStops`.
   - `/lifts` → the scraped stasy.gr data as JSON, cached 3 min.
2. **Fix HANDOFF issue 1 before anything else:** re-rendering every second drops keyboard focus. Accessibility judges *will* tab through and use a screen reader.
3. **Greek UI first, English toggle.** The judges are Greek; Greek strings are inline today.
4. **Demo on an Android phone**, since iOS Safari has no vibration. Pair it with the screen-edge flash so the alert is visible on the projector.
5. **Demo script (about 40 s):**
   1. Live arrivals at stop `200099` outside DIT.
   2. Watch line 250 and show the flash, vibration and banner.
   3. Switch to Ευαγγελισμός metro: lift status from STASY live, plus a real outage elsewhere (8 are down tonight).
   4. "Doko vibrates one stop before yours."
6. **Label honestly:** metro times "scheduled", airport-branch lifts "unknown (not reported by STASY)", escalators "no data".
