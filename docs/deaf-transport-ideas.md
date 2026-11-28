# Transport ideas for deaf riders

More ideas for **Doko** (see [HANDOFF.md](../doko-sim/HANDOFF.md) and [doko-research.md](doko-research.md)), plus some bigger ones for "what's next". The brief was to find ideas that few or no other projects cover. Researched Fri 27/11, 22:00–22:30.

**How originality was checked:** about 20 web searches in English and Greek. "Nothing found" means those searches found nothing. It does not prove nobody has built it. Before pitching, ask a mentor who knows the field "does this already exist?" (the [event brief](event-brief.md) suggests Πίνο, co-author of the mATHENA catalogue).

## At a glance

| # | Idea | Doko feature? | Originality | Closest thing that exists |
|---|---|---|---|---|
| 1 | Doko works out which bus you're on, and you can report a broken screen | Yes (ΟΑΣΑ API) | **High** | Moovit's general crowdsourcing |
| 2 | "I'm stuck in this lift" text SOS | Yes (STASY's lift list) | **Medium-high** | US code requires text in *new* lifts; NYC subway QR codes for an interpreter |
| 3 | Detects a train stuck in a tunnel | Yes | **High** for deaf riders | Subway tracking by phone sensors (research, Transit app) |
| 4 | "I missed an announcement" button feeding a scorecard | Yes | **High** | Survey research by RNID (UK) only |
| 5 | Group trip broadcast: a teacher or guide taps, everyone's phone buzzes | Yes | **High** | Amsaan Tours (group chat only) |
| 6 | Alerts for station closures and "trains won't stop here" | Yes | Low globally, none in Athens | Service alerts in Moovit and Citymapper |
| 7 | Ferry helper: "your port is next, drivers go to the garage" | Separate product | **High** | Cruise-line pagers; signs at one NYC Ferry landing |
| 8 | ΚΤΕΛ coach helper with a rest-stop break timer | Separate | **High** | Nothing found |
| 9 | Car sounds turned into alerts for deaf drivers (indicator left on, flat tyre) | Separate | **High** for sounds inside the car | Siren and horn apps (alrt) |
| 10 | Driving lessons: the instructor taps, the learner sees a big arrow | Separate | **High** | UK examiners' paper prompt cards |
| 11 | QR code that turns a voice-only intercom into a text chat | Separate (sold to businesses) | Medium-high | A US petition asking for it |
| 12 | Announcement catcher: chime, then vibration, then a filtered transcript | Yes | **Low** | Yamaha SoundUD (Japan), SNCF (France) |
| 13 | Greek Sign Language notices built from clips of a real signer | Later | Medium | Signing avatars (Swiss rail, Sydney Trains) |

## Recommendation for Sunday

- **Add #2:** it costs almost nothing because Doko already has the lift data, and it's the strongest moment in the demo.
- **Add #4:** it's cheap, and it gives a buyer and a second sub-theme (8, public administration).
- **Add #1 if there's time.**
- **Put #7 and #8 on the "what's next" slide** as "Doko at sea" and "Doko on the coach".

Not decided by the team yet.

## Ideas that fit Doko now

### 1. Doko knows which bus you're on

- **Problem:** on board, the next-stop screen is a deaf rider's only source of information, and not every bus has a working one.
- **What it does:**
  - Doko compares the phone's GPS track with the live positions of the buses on that line. After about a minute it knows which bus you're in.
  - Stop alerts then work without the rider choosing a bus.
  - One tap reports "this bus's screen is off or wrong" against that exact bus. ΟΑΣΑ gets a fault list per vehicle.
- **Feasibility (tested 27/11, 22:23):** `getBusLocation&p1=<routeCode>` returns, for every bus on the route, `VEH_NO`, `CS_LAT`, `CS_LNG`, `VEH_HEADING` and a timestamp `CS_DATE`. Tested on line 040 (route codes 3923 and 3924). Positions were between a few seconds and about 3 minutes old. Like the other live endpoints, it needs the proxy (no CORS header).
- **What exists:** Moovit's general crowdsourcing ([GOOD](https://good.is/articles/moovit-crowdsourcing-public-transit-data-for-better-bus-rides)) and a New Zealand next-stop display project ([VUW](https://ecs.wgtn.ac.nz/Groups/HCI/NextStopDisplay)). Nothing per vehicle or for deaf riders.
- **Build:** medium. Demo with a recorded GPS trace.

### 2. "I'm stuck in this lift"

- **Problem:** a lift's alarm button opens a voice intercom, so a deaf rider can't hear "help is coming" or answer questions. A 2024 study found that lift alarm requirements lack effective alternatives to voice ([MDPI Buildings](https://mdpi.com/2075-5309/14/10/3300)).
- **What it does:**
  - Doko already knows all 216 STASY lifts by name (see [doko-research.md](doko-research.md#stasy-lift-status-checked-2035)).
  - One big button prefills an SMS to 112 with the station, the lift's name and "I'm deaf, text only", then shows a visual "message sent" screen.
  - A pilot with STASY could put a QR code in each lift that reaches their control room.
- **112 by SMS:** a Civil Protection leaflet says 112 accepts SMS and can locate the sender ([leaflet](https://civilprotection.gov.gr/sites/default/files/2024-10/FAQ_Πότε%20και%20Πώς%20καλώ_Οκτ_24_3.pdf)). 112 was also announced to accept video and real-time text ([Protothema](https://en.protothema.gr/2024/05/09/the-number-112-will-now-accept-video-and-photo-calls-and-will-guide-those-in-danger)). **Verify both before relying on them.**
- **What exists:**
  - US building code requires two-way text in new lifts. It's hardware, sold by lift-phone vendors ([Elevator World](https://elevatorworld.com/?p=108890)).
  - The NYC subway has QR codes that connect to a sign-language interpreter, for general help ([Engadget](https://www.engadget.com/mobile/new-york-metro-transit-systems-add-on-demand-sign-language-interpreters-152034505.html)).
  - No phone-based, lift-specific SOS for transit found.
- **Demo:** never text 112. Use a teammate's number.
- **Build:** high. It's a form and an `sms:` link.

### 3. A train stuck in a tunnel

- **Problem:**
  - Engadget reported a deaf rider stuck on a New York train that had lost power, where every update was spoken ([Engadget](https://www.engadget.com/mobile/new-york-metro-transit-systems-add-on-demand-sign-language-interpreters-152034505.html)).
  - A researcher working with Dutch Railways hoped an app could warn deaf passengers about unexpected stops. That is still only a proposal ([Railway Technology](https://www.railway-technology.com/features/assisting-deaf-passengers-with-train-travel-introducing-ai-sign-language/)).
- **What it does:**
  - The phone's motion sensors notice "stopped, but not at a station" for more than a minute.
  - Doko vibrates, shows STASY's latest notice, and opens a card for the person next to you: "I'm deaf. What did the driver say?", with a big keyboard.
  - **Bonus:** the same sensors can count stations underground, so "your stop is next" works without GPS.
- **What exists:** the technique is well researched: [SubTrack](https://www.winlab.rutgers.edu/~yychen/papers/SubTrack-%20Enabling%20Real-time%20Tracking%20of%20Subway%20Riding%20on%20Mobile%20Devices.pdf), [barometer localization](https://www.comp.nus.edu.sg/~chanmc/papers-by-year/2014-sensys-barometer.pdf), and the Transit app tracks trains underground ([MacStories](https://www.macstories.net/linked/transit-can-now-track-underground-trains-without-gps/)). Using it for deaf riders: not found.
- **Caveat:** as far as we know, browsers give access to the accelerometer but not the barometer, so a web version would be rough and a native app better. For the demo, replay a recorded trip.

### 4. "I missed something" button and scorecard

- **Problem:** deaf riders know exactly when they got less information than hearing riders, and today that knowledge is lost.
- **What it does:**
  - One button logs "something was announced that I couldn't see", tagged automatically with the time, line, station or bus (from #1).
  - The reports add up to a scorecard per line, station and vehicle, for example "line 1: 23 spoken-only announcements this month".
- **Why it helps the pitch:**
  - It adds sub-theme 8 (public administration: checking accessibility).
  - It gives ΟΑΣΑ and STASY data worth paying for.
  - The [event brief](event-brief.md) notes that judge Κυμπουρόπουλος is reportedly the new President of the National Accessibility Authority (one news source).
- **What exists:** RNID's 2025 research project uses surveys and focus groups ([RNID](https://rnid.org.uk/2025/04/understanding-accessibility-on-public-transport-rnid-launches-new-research-project/)). No crowdsourced tool found.
- **Build:** high. It's a button, a store and a summary page.

### 5. Group trip broadcast

- **Problem:** a teacher with deaf pupils, a Deaf club outing or a guide with deaf tourists can't sign across a packed metro car. One person missing "we get off at the next stop" splits the group.
- **What it does:**
  - The leader opens a room (members join by QR code) and taps "off next stop", "stay on", "change to line 3" or "wait here".
  - Every phone vibrates and flashes the same pattern. Members tap ✓, and the leader sees who hasn't.
- **What exists:** Amsaan Tours offers group chat and interpreters for deaf travellers ([App Store](https://apps.apple.com/app/id6469696457)). No haptic broadcast found.
- **Build:** high. A tiny real-time server plus Doko's existing `alertUser()`.

### 6. Station closures and "trains won't stop here"

- **Problem:** STASY often closes Σύνταγμα and Πανεπιστήμιο on police orders, and trains pass through without stopping ([Οδηγός του Πολίτη](https://www.odigostoupoliti.eu/metro-kleistoi-stathmoi-tin-protomagia-2025/)). It once evacuated all of lines 2 and 3 over a bomb threat ([Athens Voice](https://www.athensvoice.gr/greece/739047-kleinoyn-oles-oi-grammes-toy-metro-tilefonima-gia-vomva)). Hearing riders hear this on board; deaf riders end up a station too far.
- **What it does:** Doko checks STASY's announcements and alerts riders about stations they watch, with the lift status at the next station.
- **Originality:** low globally (Moovit and Citymapper have service alerts), but no push alerts from STASY were found. A cheap win.

## Bigger ideas: separate products or "what's next"

These don't use the ΟΑΣΑ API, which the original brief requires, so they fit the "scale" or "what's next" slide rather than the MVP.

### 7. Ferry helper

- **Problem:** arrival calls and "drivers go to the car deck" are made only by loudspeaker. A deaf passenger can miss their island or hold up the garage.
- **What it does:**
  - It combines the phone's GPS, the ship's live position from AIS and an area around each port.
  - Alerts such as "Paros in 30 min", "drivers to the garage now" and "docking".
  - Works offline at sea.
- **Data:** [aisstream.io](https://aisstream.io) streams ship positions over a WebSocket for free, with an API key. One vendor claims a 1–3 minute lag on the free tier (unverified).
- **What exists:**
  - The cruise line NCL hands out pagers for announcements ([NCL](https://www.ncl.com/cruise-preparation/accessibility/deaf-or-low-hearing)), and Seabourn has alert lights ([Seabourn](https://www.seabourn.com/en/faq/accessibility/what-options-are-available-for-guests-who-are-deaf-or-hard-of-hearing)).
  - NYC Ferry added signs at one landing ([amNY](https://www.amny.com/nyc-transit/nyc-ferry-installs-new-signage-to-help-deaf-and-hard-of-hearing-passengers/)).
  - Greece's shipping ministry announced an accessibility plan in December 2024, along with a decree to make the measures mandatory. Its status now is unknown ([Greek City Times](https://greekcitytimes.com/2024/12/03/greece-accessibility-shipping-ports/)).
  - No app found.
- **Who pays:** ferry operators, a booking partner, the ministry's plan.

### 8. ΚΤΕΛ coach helper

- **Problem:** drivers call out stops and break lengths. A deaf passenger at a rest stop doesn't know whether the break is 10 or 30 minutes.
- **What it does:**
  - GPS alerts before your stop.
  - At a rest stop (rest areas from OpenStreetMap), it shows a card for the driver: "I'm deaf, how many minutes is the break?", with big number buttons.
  - The phone counts down, vibrates at 5 and 2 minutes, and keeps a photo of the coach and its number plate.
- **Legal hook:** the EU rules on bus and coach passenger rights (Reg. 181/2011, probably Art. 24; **verify**) include travel information in accessible formats on request.
- **What exists:** nothing found about deaf ΚΤΕΛ passengers, in Greek or English. A ministry committee on access to ΚΤΕΛ and taxis was being formed ([iefimerida](https://www.iefimerida.gr/ellada/katholiki-prosbasi-amea-sta-mmm)). The UK has guidance on accessible on-board information ([gov.uk](https://www.gov.uk/government/publications/providing-accessible-information-onboard-local-bus-and-coach-services/providing-accessible-information-onboard-local-bus-and-coach-services)).

### 9. Car sounds as alerts for deaf drivers

- **Problem:** many car warnings are only sounds: the ticking indicator, chimes, a horn aimed at you, a thumping flat tyre, squealing brakes.
- **What it does:** a phone on the dashboard listens.
  - Ticking for 20 seconds with no change in heading shows "indicator still on".
  - A horn flashes the screen edge.
  - A thump that speeds up with the car says "check your tyres".
- **What exists:** apps detect sirens and horns ([alrt](https://devpost.com/software/hacktx-2021)), and TomTom has a visual-only navigation mode ([TomTom](https://www.tomtom.com/blog/navigation/amigo-hearing-impaired-mode/)). Nothing found for the indicator or fault sounds.
- **Build:** medium. A regular tick is simple signal processing. Horns need a pretrained sound classifier.

### 10. Driving lessons

- **Problem:** instructors and examiners give directions by voice while the learner watches the road. UK examiners use printed prompt cards for deaf candidates, but not while the car is moving ([gov.uk](https://www.gov.uk/government/publications/driving-tests-prompt-cards-to-support-learner-drivers-who-are-deaf/how-prompt-cards-will-be-used-during-your-driving-test-if-youre-deaf-or-have-a-hearing-impairment)).
- **What it does:** the instructor taps big arrows on their phone (left, right, roundabout exit 2, pull over). The learner's dashboard phone shows a huge arrow and buzzes. The route is logged for review after the lesson.
- **What exists:** hand signals agreed in advance and deaf instructors ([NDCS](https://ndcs.org.uk/information-and-support/parenting-and-family-life/parenting/parenting-a-deaf-teenager/learning-to-drive)). No device found.
- **Who pays:** driving schools. Using it in exams would need a rule change.

### 11. Intercom to text chat

- **Problem:** parking exit barriers, metro help points and building gates have voice-only intercoms.
- **What it does:** a QR code next to the intercom opens a text chat with whoever answers it, on a web console.
- **What exists:** a US petition asks for exactly this ([Change.org](https://www.change.org/p/require-equal-access-to-spoken-information-for-deaf-and-hard-of-hearing-people)). No product found except for lifts.

## Low priority

### 12. Announcement catcher

- **What it does:** detects the chime before an announcement, vibrates, transcribes the announcement and shows it only if it mentions your line or station.
- **Why low priority:** it already exists.
  - Japan has Yamaha's Omotenashi Guide, which also handles live announcements ([App Store](https://apps.apple.com/us/app/omotenashi-guide-soundud/id980596965)).
  - France has SNCF's Mon Assistant Visuel ([SNCF](https://www.sncf-voyageurs.com/en/travel-with-us/plan-your-trip/accessibility/mon-assistant-visuel-mav/)).
  - Icomera sends announcements to passengers' phones over on-board Wi-Fi ([Icomera](https://www.icomera.com/icomera-accessibility-solutions/)).
  - Hackathon prototypes include HearMeOut ([Devpost](https://devpost.com/software/hearmeout-emergency-alerts-for-the-deaf)).
- Only worth it with the "only my line" filter, and judges may know the Japanese product.

### 13. Greek Sign Language notices from clips of a real signer

- **What it does:** short clips recorded by a native signer are composed into templates ("line 2 · Σύνταγμα · closed · until · 18:00").
- **What exists:** signing avatars, such as Trainslate for Swiss rail ([University of Zurich](https://cl.uzh.ch/en/research-groups/accessibility/projects/past-projects/signlang.html)) and Sydney Trains with QUT ([QUT](https://qut.edu.au/news/realfocus/for-deaf-people-train-travel-can-be-a-gamble.-but-an-ai-powered-auslan-avatar-can-help)). [idea.md](archive/idea.md) notes that the Deaf community often dislikes avatars, so clips of a real person would be different.
- **Blocker:** needs a signer partner. Not doable by Sunday.

## Already well covered: skip

- Siren and horn alerts for drivers (alrt and several university projects).
- GPS "wake me at my stop" alarms (common in transit apps).
- Signing avatars for train announcements (see #13).
- Spoken announcements turned into text (see #12).
- Intercom apps for residents, such as Ring Intercom.

## Still to verify

- That 112 in Greece accepts SMS today, and whether it needs registration (#2).
- The article in Reg. 181/2011 on accessible travel information (#8).
- That the free AIS feed covers Aegean ferry routes with acceptable lag (#7).
- The originality of #1–#5 with a mentor, before claiming "nobody does this" on a slide.
