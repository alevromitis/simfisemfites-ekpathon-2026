# Doko rider reports and crowdsourcing research

## Rider reports in the demo

The demo gets arrivals, announcements and equipment status from [simulated provider sensors](doko-sensors.md). Riders can share a broken lift, a broken escalator or a station closure from the station board. Reports appear alongside provider updates with their own source and timestamp. Announcement text comes from the simulated speaker system.

1. Open a station, scroll to **Lifts and escalators**, and choose a problem from the list. The form uses fixed choices and sends the station or equipment ID and a random device ID. It asks for no account, free text or GPS location. The instructions sit above the list, and the list marks problems that are already reported or that the provider already shows as out of service.
2. The first report shows as **Not confirmed yet** (a dashed outline). A second device reporting or confirming the same problem marks it **Confirmed by riders** (a solid badge). Multiple submissions from the same device count once.
3. Each report says how old it is ("Reported 12 min ago"), how many riders say it is true, when it was last confirmed and the time it will disappear. The phone remembers its own answer ("You reported this.") and marks the pressed button with a tick; the server never shows other riders who answered.
4. Use **Still true** or **Fixed now** on an existing report. Two devices voting that the problem is resolved clear it, and the board then lists it under **Recently fixed, say riders** for an hour. The original reporter sees **Take back my report** instead of **Fixed now** while nobody else has confirmed it; a report taken back is not listed as fixed.
5. Reports also appear where riders look first: a report about a lift or escalator shows next to that item's provider status ("2 riders say it is not working"), and a closure report shows under the arrivals heading. They sit next to the provider's status, never instead of it.
6. Active reports expire after one hour for a closure or three hours for an equipment fault, from the last confirmation. The server keeps them in memory and limits new reports to one per minute per device.

To try the React demo, open the same station in two browser profiles. Report a fault in the first, then choose **Still true** in the second. The other station board polls for changes roughly every five seconds. Select **Fixed now** in both profiles to clear the report. Rider reports are available only at stations in the simulated network; stations outside it (for example Άνω Λιόσια) show no live board and no report form. The [earlier Python demo](../src/doko-live/README.md) also has a rider-report flow.

## Background research

The following notes from 28 November describe Waze and transit precedents and record ideas explored before the team chose a sensor-led demo.

### Findings from the Waze research

- **Waze runs on four crowds, not one:**
  1. Every driver's phone passively sends its speed. This needs no effort and produces the traffic data.
  2. A few drivers tap reports (crash, hazard, closure).
  3. Passing drivers confirm or clear those reports with "Still there" or "Not there".
  4. Volunteer map editors keep the map right, and cities trade closure feeds for Waze data, free.
- **What carries over to Doko:**
  - the "still there?" loop, where reports fade unless people confirm them;
  - official data first, with the crowd filling the gaps;
  - a free two-way data exchange with the operators (ΟΑΣΑ, ΣΤΑΣΥ);
  - one-tap reports with fixed categories.
- **What doesn't carry over:**
  - Waze has about 180 million monthly users, and the people who report are the people who benefit.
  - Doko's core users, deaf and hard-of-hearing riders, are a small share of riders, so **the crowd will be thin**. That is the main risk.
- **An early announcement concept:** any hearing rider could relay an announcement to deaf riders on the same line. The team later chose to model announcement text from the speaker system.
- **What to avoid:**
  - "Police" style reports. In Doko that would mean ticket inspectors, and it would kill any partnership with ΟΑΣΑ.
  - Voice-only reporting. Waze's newest reporting is spoken, which shuts out deaf users.
  - Storing that a reporter is deaf. That is health data under GDPR.
- **Originality correction for [deaf-transport-ideas.md](deaf-transport-ideas.md) idea #1:**
  - The Transit app's **AutoGO** already "guesses which nearby bus you're on" ([Transit blog, June 2025](https://blog.transitapp.com/autogo)). So "Doko knows which bus you're on" is not original.
  - Reporting a broken screen against a specific bus still wasn't found.

## How Waze's crowdsourcing works

### Scale and history

- **Users:** about 180 million monthly active users, per [About Waze](https://support.google.com/waze/answer/6071177?hl=en). The [Waze for Cities FAQ](https://www.waze.com/ccp) says "over 200 million drivers", so Waze's own figures differ.
- **Origin:** it started in 2006 as FreeMap Israel, a crowd-made free map of Israel. Waze Mobile followed in 2008–09, and Google bought it in June 2013 ([Wikipedia](https://en.wikipedia.org/wiki/Waze)).
  - The price was widely reported as $1.1–1.3 billion. Waze's own Q2 2013 report put it at $966 million in cash ([JTA](https://www.jta.org/2013/07/29/united-states/google-purchase-price-for-waze-was-less-than-1-billion)).
- **Business model:** free for drivers and for cities, paid for by location-based ads ([Wikipedia](https://en.wikipedia.org/wiki/Waze)).

### The four layers

| Layer | Who does it | Effort | What it produces |
|---|---|---|---|
| **1. Passive data** | Every driver with the app open | None | Waze compares current average speeds with free-flow and historical speeds to find jams. It also uses the data to "check for errors" and improve the road layout ([About Waze](https://support.google.com/waze/answer/6071177?hl=en), [National Academies 2025](https://www.nationalacademies.org/read/28690/chapter/11)). |
| **2. Active reports** | Drivers who tap Report | One or two taps | Traffic, crash, hazard (construction, car on shoulder, broken traffic light, pothole, object), police, road closure, bad weather, blocked lane, map issue ([Report road hazards](https://support.google.com/waze/answer/13739290?hl=en)). |
| **3. Confirmation** | Drivers passing a report | One tap on a pop-up | "Still there" keeps a report alive. "Not there" shortens how long it's shown. Display time "changes according to the number of Wazers who react" ([Waze help](https://support.google.com/waze/answer/13739290?hl=en)). |
| **4. Map editors and cities** | Volunteer editors; government partners | High; institutional | Editors fix roads, turns and closures. Cities send closure and construction feeds and get Waze data back ([Waze for Cities](https://www.waze.com/ccp)). |

### Details that matter for Doko

- **Reports fade on their own:**
  - A community wiki says a report stays about 60 minutes unless someone confirms it ([Wazeopedia](https://wazeopedia.waze.com/wiki/Commons/User:Imper1um/Overhaul/User_Manual/Waze_Client/Waze_Map/Reporting_Live_Issues); unofficial).
  - Researchers measured in 2016 that a fake report lasted about 30 minutes, and that **two "Not there" taps removed it** ([Wang et al., MobiSys 2016](https://arxiv.org/abs/1508.00837)).
  - Waze publishes no exact thresholds. Forum users complain both about reports that never disappear and about real ones that vanish too soon ([Waze forum](https://www.waze.com/discuss/t/invalid-reports/164413)).
- **Basic rules against abuse:**
  - Waze's help page asks users to "only report incidents that you see in real time" and to report at most about once a minute.
  - Flagged reporters are blocked for 24 hours, 7 days or 30 days ([Report road hazards](https://support.google.com/waze/answer/13739290?hl=en)).
  - The reporter's username appears on the report.
- **Reputation and game:**
  - Points come from driving, reporting and confirming. Ranks go from "Baby" up to "Royalty". The top ranks depend on your percentile in your area, not a fixed score ([Waze forum wiki](https://www.waze.com/discuss/t/your-rank-and-points-client-ranks/379569); community-written).
  - A Google support thread says reports are weighted by how trustworthy each user is ([Waze help community](https://support.google.com/waze/thread/137697068/why-does-waze-not-alert-you-anymore-of-police-or-speed-traps-and-i-have-notifications-set-up?hl=en)). Waze doesn't document how.
- **Volunteer editors:**
  - Ranks run from L1 to L6. "Area managers" look after a defined area, and the role expires after 90 days of inactivity ([Waze forum wiki](https://www.waze.com/discuss/t/editing-rank/379449)).
  - Waze claims "over 500,000 volunteer Map Editors" ([Waze for Cities FAQ](https://www.waze.com/ccp)) and "20M+" monthly edits in 150+ countries ([Map editors page](https://www.waze.com/communities/map-editors)). The two pages' totals don't match.
- **Waze for Cities:**
  - A "free data-sharing partnership" with municipal governments or transit agencies.
  - Cities share planned construction and road-closure feeds. In return they get anonymised speed and traffic-flow data, analytics and tools ([Waze for Cities](https://www.waze.com/ccp)).
  - It also includes **Waze Beacons**, Bluetooth beacons that keep navigation working in tunnels without GPS.
- **Voice reporting:**
  - "Conversational Reporting" lets drivers describe a hazard in their own words to Google's Gemini model.
  - It was announced in October 2024 and rolled out from October 2025 ([Google blog](https://blog.google/waze/conversational-reporting-waze/), [9to5Google](https://9to5google.com/2025/10/06/waze-conversational-reporting-voice-command-feature/)).
  - It is good for drivers' safety, but it is the wrong default for deaf users.

### Where Waze's crowd fails

| Problem | What happened | Lesson for Doko |
|---|---|---|
| **Fake reports from fake phones** | UCSB researchers ran 1,000 virtual Waze "vehicles" on one small server. They created fake accidents and jams, and they could follow real users ([Wang et al., MobiSys 2016](https://arxiv.org/abs/1508.00837)). In 2015, researchers used "bot drivers" to fake traffic ([Black Hat Asia 2015](https://www.blackhat.com/docs/asia-15/materials/asia-15-Partush-Exploiting-Social-Navigation-wp.pdf)). In 2020, an artist created a fake Google Maps jam by walking 99 phones through Berlin in a cart ([The Next Web](https://thenextweb.com/news/artist-fakes-google-maps-traffic-jam-with-99-phones)). | Weight reports by proof of presence and agreement, not by count alone. The paper's defence is records that prove two devices were physically near each other. A light version for Doko: a report counts only if the phone was at that station. |
| **Police reports** | The NYPD sent Google a cease-and-desist letter in 2019 over checkpoint alerts. Waze replied that it shows "general police presence" ([CNBC](https://www.cnbc.com/2019/02/06/-googles-waze-revealing-dwi-checkpoints-nypd.html)). | **No ticket-inspector reports in Doko, ever.** They are the obvious transit version, and they would end any ΟΑΣΑ or ΣΤΑΣΥ partnership. |
| **Stale or vanishing reports** | Forum complaints in both directions (see above) | Set a lifetime per report type, and say on screen how old each report is |
| **Privacy** | Usernames on reports; the tracking attack in the UCSB paper | Reports are anonymous to other riders. Send the station ID, never a GPS track. |

## Transit apps that already copied Waze

Moovit was called "Waze for public transportation" early on ([Jerusalem Post](https://m.jpost.com/metro/features/waze-for-public-transportation-325957)). None of the apps below is deaf-first, and none crowdsources announcements.

| App or project | What riders contribute | Validation and incentives | Relevance to Doko |
|---|---|---|---|
| **Transit** (Montreal), GO and AutoGO | Riders opt in to share their vehicle's position while on board. Other riders never see their exact position. One rider per vehicle is enough. ([Transit help](https://help.transitapp.com/article/91-what-is-go-crowdsourcing)) | Each line has its own leaderboard. Riders earn "GO points for every nearby rider you help" and get thank-yous from riders down the line. **20% of riders say they use GO for the game.** AutoGO guesses which bus you're on; over 1 million trips have started through it. Transit says it works in 900+ cities. ([Transit blog](https://blog.transitapp.com/autogo)) | The proof that a transit crowd works. Its AutoGO overlaps Doko idea #1. |
| **Transit Rate-My-Ride** | Instant surveys during the trip: "How crowded is the vehicle?", "Do you think this stop is wheelchair accessible?" (only for users with accessibility settings on), and a star rating at the end | Agencies can receive exports with no personal or location data, and can add their own questions ([Transit partners](https://resources.transitapp.com/article/441-rate-my-ride-instant-surveys-with-go)) | A ready model for idea #4 ("I missed something"): a short question at the right moment, data sold or given to the operator. |
| **Moovit** crowding reports (2021) | One tap: not crowded to very crowded | Nearby users tap ✓ or ✗. Reports last 10 minutes. **Where an agency publishes official crowding data, Moovit shows that instead of user reports.** Launched in 3,400 cities in 112 countries. ([Moovit](https://moovit.com/press-releases/moovit-crowding-report/)) | The "official first, crowd fills gaps" rule |
| **Google Maps** crowding | After a trip, riders who opted in and were on a transit vehicle are asked how crowded it was, with four options ([Android Police](https://androidpolice.com/2019/04/16/google-maps-is-asking-commuters-how-crowded-their-trains-are/)) | Combined with historical trends to predict crowding ([Google](https://blog.google/products/maps/transit-crowdedness-trends-around/)) | Asking after the trip avoids asking at a bad moment |
| **Tiramisu** (Carnegie Mellon, Pittsburgh, 2009–2022) | GPS traces, which became arrival predictions, and how full the bus was | Built with the Pittsburgh transit agency on universal-design principles, so it served riders with disabilities and everyone else. 75,000 riders and over 200,000 contributions in 10 years ([CMU HCII](https://www.hcii.cmu.edu/hcii-impacts/tiramisu-transit)) | **The closest precedent:** crowdsourced transit, accessibility-first, with the operator. Lasted 10 years. |
| **StopInfo** (University of Washington and King County Metro, 2014) | Blind riders add details about bus stops: sign type, shelter, position relative to the intersection | A field counts as verified at 75% agreement with at least 3 votes. Metro's own data is the base, "verified by users". Top contributors earned free bus tickets. ([UW](https://www.washington.edu/news/2014/08/18/stopinfo-for-onebusaway-app-makes-buses-more-usable-for-blind-riders/), [King County Metro](https://kingcountymetro.blog/2014/10/14/metro-uw-and-riders-team-up-on-onebusaway-feature-that-makes-stops-more-accessible/)) | Clear verification rules for a **small** disability crowd, and a reward the operator can pay for (free rides) |
| **BrokenLifts.org** (Sozialhelden, Berlin) | Not crowdsourced: it shows broken lifts in Berlin's public transport stations, using fault data from the regional transport association VBB, S-Bahn Berlin and the transport company BVG | Started in 2013 by the non-profit Sozialhelden ([Land der Ideen](https://land-der-ideen.de/en/project/brokenlifts-org-platform-for-information-on-lifts-that-do-not-work-3310)). Won the German mobility award in 2016 ([data.europa.eu](https://data.europa.eu/publications/use-cases/brokenlifts)). | A small non-profit got the operators to open their lift data. That's the path Doko would take with ΣΤΑΣΥ. |
| **SoundPrint** | People measure how loud restaurants and bars are and share the readings, so others can find places quiet enough to talk | More than 3,000 venues measured by April 2018 ([Mental Floss](https://www.mentalfloss.com/article/541925/soundprint-app-measures-restaurant-noise-levels-real-time)) | The closest crowd app for hearing needs that was found. It isn't about transit. |

**What exists for announcements:** only official push systems, none from riders.
- The Transport for Wales HEAR trial sent announcements to phones over on-board Wi-Fi ([Global Railway Review](https://www.globalrailwayreview.com/?p=134822)).
- A GoMedia app for the UK Department for Transport aimed to send announcements as text messages ([Hearing Link](https://www.hearinglink.org/news/202112/help-us-improve-train-travel-for-people-with-hearing-loss/)).
- Searches for rider-sourced announcements found nothing.

**Greek precedent for citizen reports:**
- Municipalities already take reports by app: City On is used in 110 municipalities ([Protothema](https://en.protothema.gr/2025/07/30/the-greek-digital-smart-city-platform-city-on-operates-in-110-municipalities-in-greece-and-abroad/)), and Improve My City started in Thermi ([URENIO](https://icos.urenio.org/applications/improve-my-city/)).
- So Greek public bodies know how to buy and run this kind of thing.

## Ideas explored from Waze

| Waze | Doko version | Notes |
|---|---|---|
| Passive speed data | **Passive trip signals, opt-in:** the bus you're on (from GPS against `getBusLocation`), a train that has stopped between stations (motion sensors, idea #3), the time between stations | There's no public real-time metro API. The [mobile app](../mobile/README.md) already asks riders to tap at each station; combined across many riders, those taps would show real metro running times and stuck trains. That needs many riders, so it comes later. |
| Report button with fixed categories | **One-tap reports with large icons, no typing, no voice:** lift out, escalator out, station closed or trains not stopping, bus screen off or wrong, ramp broken, "something was announced that I couldn't see" (idea #4) | Fixed categories keep reports translatable (Greek and English) and hard to abuse |
| "Still there / Not there" | **"Still broken?" ✓ / ✗** when a rider opens that station or arrives there | Clear a report after 2 independent "fixed" answers, the threshold Waze used in 2016 |
| Reports fade | A lifetime per type: an announcement 20–30 min, a lift or escalator a few hours (ΣΤΑΣΥ says most lift faults are fixed within hours, see [doko-research.md](doko-research.md)), a closure until it's officially confirmed | Always show the age: "reported 12 min ago" |
| Official feeds override (Moovit, Waze for Cities) | **ΣΤΑΣΥ and ΟΑΣΑ first; the crowd fills the gaps** | The gaps are escalators (ΣΤΑΣΥ has no data), the 5 airport-branch stations listed as "unknown", and the minutes between a fault and ΣΤΑΣΥ's update |
| Disagreement | "ΣΤΑΣΥ: working · 3 riders: broken in the last 30 min" | Faults ΣΤΑΣΥ hasn't logged yet are itself something to offer the operator |
| Waze for Cities | **Doko for operators:** a free exchange first. ΟΑΣΑ and ΣΤΑΣΥ give feeds (closures, lift status, the text of announcements). Doko gives anonymised fault reports and the scorecard from idea #4. | Waze earns from ads, not from cities. Ads to a disability audience are a poor fit, so keep the exchange free and charge for the white-label app or dashboard ([doko-research.md](doko-research.md#business-model-options)) |
| Points and ranks | **Thanks, not leaderboards:** the Doko mascot shows "your report helped 14 riders today". Rewards could be free rides paid by the operator (as with StopInfo). | Fits Doko's tone: "playful, never pitying" (HANDOFF) |
| Area managers | **Station guardians:** trusted members of Deaf clubs or wheelchair groups whose reports count more for their stations | Recruit through the Hellenic Federation of the Deaf or Evenly (see [doko-research.md](doko-research.md#user-evidence)) |
| Spoken reporting (Gemini) | **Not a default.** Use taps, photos and text templates; voice is optional | Many deaf users don't use voice input |

### Earlier concept: hearing riders relay announcements

- **The idea:** a hearing rider on the same train or bus taps **"Announcement"** and picks a template:
  - "terminates at …"
  - "not stopping at …"
  - "delay"
  - "everyone off"
  - "other" (short text)
- **What happens:** deaf riders watching that line get Doko's flash, vibration and banner, labelled **"Rider report, not confirmed"**.
- **Why it matters:**
  - It covers exactly the gap in [doko-research.md](doko-research.md): information given only by sound.
  - [doko-announcements.md](doko-announcements.md) found that urgent ΣΤΑΣΥ news often never reaches stasy.gr.
- **Why hearing riders would join:**
  - Doko has to be useful to them too: lift status helps prams, luggage and older riders, and closures affect everyone (Tiramisu's universal-design argument).
  - Other reasons: "you helped N riders" thanks, friends and family of deaf riders, and group leaders (idea #5).
- **Risks:**
  - **Wrong or late reports:** templates, the "not confirmed" label, and stronger alerts only after a second report or a station guardian's report.
  - **Emergencies:** a rider report must never replace official alarms, and the app must say so.
  - **Thin crowd:** low density on any one train at first. Lines 1–3 at rush hour are the best case.
- **Automatic capture (left out):** a hearing rider's phone could transcribe announcements itself. It would record bystanders' speech, which raises privacy and GDPR questions. Existing products such as Yamaha SoundUD and SNCF already cover it (idea #12). Leave it out.

## Trust and anti-abuse for a small crowd

1. **Order of trust:** official feed > station guardian > 2 or more independent riders > 1 rider.
2. **Proof of presence:** a report or confirmation counts only if the phone was at or near that station or vehicle recently.
   - Underground there's no GPS, so use the last known location or the station the rider is riding from.
   - This is a light version of the Ghost Riders defence.
3. **Rate limits and blocks** as in Waze: about 1 report a minute, temporary blocks for reports others flag.
4. **One device, one vote**, using a random install ID. No accounts are needed to read, and none to report.
5. **Show the age and the source** of every report. Never show a crowd report as fact.

## Privacy and law (not legal advice: check with a mentor)

- **Don't record that anyone is deaf.**
  - Disability counts as health data ([GDPR Recital 35](https://gdpr-info.eu/recitals/no-35/)), which is a special category under Article 9 ([Irish DPC](https://dataprotection.ie/en/organisations/know-your-obligations/lawful-processing/special-category-data)).
  - Keep "deaf mode" and similar settings on the phone. Reports carry no profile.
- **Location:** send a station or stop ID and a time, never a GPS track. Transit's rule, "your exact position is never shared", is the right one to copy.
- **No inspector reports** (see above).

## Still to verify

- How Waze weights reporters by trust; it isn't documented. Its current report lifetimes may differ from the 2016 measurements.
- The current number of Waze for Cities partners; the page we read gives none.
- Whether any Greek or EU app already relays announcements from riders. This session's searches found none.
- Whether ΣΤΑΣΥ or ΟΑΣΑ would accept rider fault reports, and in what format.
