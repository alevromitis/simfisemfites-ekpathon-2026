# Doko: service announcements (urgent and planned)

Where Doko can get public announcements for Athens transport: closed stations, detours, strikes, delays, temporary lines and app outages. Doko would turn them into visual and vibration alerts for the lines and stations a rider watches. Researched Fri 27/11/2026, 22:50–23:30. Everything marked **tested** was fetched live from a Greek connection at that time. Lift status is covered in [doko-research.md](doko-research.md) and isn't repeated here.

## Verdict

- **Three official sources cover almost everything, and two of them are machine-readable:**

  | Source | Covers | Format | Browser can call it directly (CORS) | Marks urgency itself |
  |---|---|---|---|---|
  | **ΟΑΣΑ "Alerts"** | Buses, trolleys, temporary buses that replace closed metro sections, outages of ΟΑΣΑ's live-arrivals system | RSS **and** JSON (WordPress API) | **Yes** for the JSON, no for the RSS | No |
  | **Hellenic Train notifications** | Suburban railway (Προαστιακός) delays, single-track running, incidents | JSON list plus an HTML page with the message text | No | Yes ("urgent" or "moderate"), but see the caveat below |
  | **ΣΤΑΣΥ website** | Metro lines 1–3 and tram | HTML only: a status bar on the homepage and a notice box on each line's timetable page | No | Only the status bar (green and red seen) |

- **Urgent ΣΤΑΣΥ news often never reaches stasy.gr.** The Ομόνοια evacuation and reopening on 26/11/2026 appear only in press reports. The current Line 2 evening closures appear only on the Line 2 timetable page, not in ΣΤΑΣΥ's news or announcements sections. Doko needs the homepage status bar, the line pages *and* a news fallback.
- **No official alerts feed exists in a standard format.** The national access point lists only static ΟΑΣΑ data, with no disruption feed in GTFS-Realtime or SIRI-SX. The community real-time feeds for Athens carry vehicle positions and arrival times, not alerts. Doko has to normalise three different sources itself. That is also a pitch point: the EU travel-information rule is phasing in dynamic data such as disruptions ([doko-research.md](doko-research.md), "Laws and why now").
- **Deaf-specific gap, in ΟΑΣΑ's own words:** alerts end with "for more information call **11185**", a phone line. Doko can be the text-and-vibration channel for the same information.
- **A real alert is available for the pitch:** since 15/11, Line 2 closes at 21:40 every Sunday to Thursday between Ανθούπολη and Σεπόλια, and the Χ26 bus replaces it. ΟΑΣΑ has extended the Χ26 to 29/11–03/12, so the closures should still apply on pitch day, Sunday 29/11. See "Demo" below.

## Urgent or planned: how Doko should sort them

None of the sources is consistent about urgency, so Doko should decide it itself:

| Doko level | Rule | Examples found tonight | What the rider gets |
|---|---|---|---|
| **Urgent** | Happening now or within about 2 hours, on a watched line, station or route | ΣΤΑΣΥ status bar not "Κανονική Λειτουργία"; a Hellenic Train delay or incident on a watched route; an ΟΑΣΑ alert whose time window includes now; ΟΑΣΑ's live-arrivals system down | Full `alertUser()`: banner, screen-edge flash and vibration |
| **Planned** | Starts later (within 7 days) on a watched line or station | ΟΑΣΑ detours for road works; temporary lines Χ25 and Χ26; ΣΤΑΣΥ line-page notices; Hellenic Train single-track running | A quiet card in a "Heads-up" list and one short vibration the first time |
| **Ignore** | Not about service | ΟΑΣΑ categories Διαγωνισμοί (tenders), Δελτία Τύπου and Εταιρικά Νέα (corporate news); ΣΤΑΣΥ hiring notices | Nothing |

Keywords that mean "urgent" when the time is now: `διακοπή`, `κλειστ`, `εκκένωση`, `στάση εργασίας`, `απεργ`, `εκτός λειτουργίας`, `ακινητοποί`, `καθυστέρηση`, `έκτακτ`. Times and dates are free text ("από 29/11/2026 έως και 03/12/2026 … 21:40"), so parse them with regular expressions, and when unsure show the alert as "planned".

## Sources

### 1. ΟΑΣΑ alerts (tested)

- **Feeds:**
  - All news, RSS: `https://www.oasa.gr/feed/`. Each item carries categories; service items are `Ανακοινώσεις` plus `Alerts`.
  - Alerts only, RSS: `https://www.oasa.gr/blog/tag/alerts/feed/`.
  - English, RSS: `https://www.oasa.gr/en/feed/`. It's a smaller selection, but the Χ26 notice was translated the same day.
  - JSON: `https://www.oasa.gr/wp-json/wp/v2/posts?tags=101&per_page=20&_fields=id,date,modified,title,link,content`. Tag `101` is "Alerts". Category `82` is Ανακοινώσεις; `83`, `84` and `78` are press releases, tenders and corporate news.
- **CORS:**
  - The JSON API echoes the caller's `Origin` and allows credentials, so a browser page can call it with no proxy. Tested with a foreign origin.
  - The RSS feed sends no CORS header.
- **Volume:** 1,601 alerts in total. The latest 100 span 27/10–27/11/2026, about 3 a day.
  - By title: 89 are route changes, 28 mention works, 6 mention events, and 3 are temporary lines replacing metro sections.
  - There were no strike notices in that month.
- **Shape:** the title names the line, for example "γραμμής 046", "Α10" or "Χ26". The body is free text with dates, hours and the street-by-street detour. Match it to the rider's watched lines through the line number in the title.
- **Examples tested tonight:**
  - *Χ26 extended to 29/11–03/12, Sunday to Thursday, 21:40 to end of metro service.* It covers the closed Line 2 section.
  - *Χ26 cancelled 24–25/11.* This is a same-day change.
  - *Maintenance on the telematics system from 26/11 22:00 to 27/11 02:00* (another on 23/10). These are outages of the API that Doko's live arrivals use. **Doko can read them and show "live times paused" instead of wrong countdowns.** The API answered normally again tonight (tested about 23:10).
- **Accessibility tag:** ΟΑΣΑ has a tag `ΑΜΕΑ` (id 109) with only 12 posts, none of them service alerts. The newest is the new disability card (16/01/2026). One from 2024 announced ΣΤΑΣΥ's lift-status mini app.
- **Social media:** oasa.gr links only to Instagram, LinkedIn and YouTube, with no X or Facebook. ΟΑΣΑ has warned about fake ΟΑΣΑ pages and scam texts ([iefimerida](https://www.iefimerida.gr/ellada/oasa-prosohi-me-nea-apati), [Protothema](https://www.protothema.gr/greece/article/1817528/pliroste-120-gia-na-apofugete-prostimo-i-proeidopoiisi-tou-oasa-gia-paraplanitika-sms/)), so Doko shouldn't use social media as a source.

### 2. ΣΤΑΣΥ: metro lines 1–3 and tram (tested)

ΣΤΑΣΥ has no feed and no open API. `/feed/` redirects to the homepage, and the WordPress API answers 401. The site sits behind Cloudflare: a generic bot user agent got **403**, while a normal browser user agent works. robots.txt allows everything except `/wp-admin/`. There's no CORS, so this needs the proxy. ΣΤΑΣΥ publishes in three places:

1. **Homepage status bar: the network-wide urgent flag.**
   - Markup: `.msg-div > p.alert-msg` holds the text. Its icon colour is set in the inline `<style>` right after it (`.far.fa-dot-circle { color: … }`).
   - Tonight it reads "Κανονική Λειτουργία", green.
   - The Wayback Machine copy from **01/05/2025 15:49**, a May Day strike, reads **"Διακοπή Κυκλοφορίας Μετρό και Τραμ"**, red ([snapshot](https://web.archive.org/web/20250501154913/https://www.stasy.gr/)).
   - Rule: anything other than "Κανονική Λειτουργία" is urgent. Poll every 2–3 minutes.
2. **Notice box on each line's timetable page: planned changes.**
   - Example: on `https://www.stasy.gr/δρομολόγια/γραμμή-2/` the box titled "Έκτακτες κυκλοφοριακές ρυθμίσεις στη Γραμμή 2 του Μετρό από την Κυριακή 15 Νοεμβρίου 2026" lists:
     - the closed stations: Ανθούπολη, Περιστέρι, Άγιος Αντώνιος and Σεπόλια, from 21:40, Sunday to Thursday;
     - the last trains from each station;
     - the Χ26 replacement bus.
   - Markup: `.gem-textbox` → `h4.gem-textbox-title` (headline) and `.gem-textbox-description` (body).
   - **To detect a change without scraping every page,** read `https://www.stasy.gr/page-sitemap.xml`: each page has a `lastmod`. The Line 2 page changed on 13/11 16:00, two days before the closures. The Line 3 and tram pages changed on 13/11 and 17/11. Take the page URLs from the sitemap, not from this doc.
3. **News and announcements posts: rarely about service.**
   - Category 40 (Ανακοινώσεις) and 41 (Δελτία Τύπου) are mostly hiring, tenders and corporate news.
   - Occasionally a post covers service, such as "Λειτουργία Μετρό & Τραμ την Τετάρτη 1η Οκτωβρίου 2025" for a strike day.
   - Every post is listed in `post-sitemap1.xml` to `post-sitemap5.xml` (918 posts) with `lastmod`, which is the cheapest way to spot new ones.

**Gaps (tested):**
- No post or page on stasy.gr covers the **Ομόνοια evacuation and reopening on 26/11/2026**, although press reports quote "the ΣΤΑΣΥ announcement" (Reader.gr, Dikastiko.gr and Lawandorder.gr, found through the Google News feed below).
- The Line 2 closures appear only on the line page. [To Vima](https://www.tovima.gr/2026/11/15/society/allages-sto-metro-kleistoi-4-stathmoi-tis-grammis-2-apo-tis-2140/) quotes a ΣΤΑΣΥ announcement that isn't posted as news.
- Google News lists "Λειτουργία Μετρό & Τραμ την Τετάρτη 25 Νοεμβρίου" from stasy.gr, dated 24/11/2026, but nothing matching is in stasy.gr's sitemaps. Its origin is unconfirmed.
- **ΣΤΑΣΥ links no X or Facebook account from its site,** only YouTube. Its urgent messages seem to go to journalists.

### 3. Hellenic Train: suburban railway (tested)

The Προαστιακός runs to the airport, Piraeus, Kiato and Chalkida. It shares the airport branch with metro Line 3, where the ΣΤΑΣΥ lift page shows "unknown".

- **Active notices, JSON:** `https://www.hellenictrain.gr/wp-json/wp/v2/notification?per_page=100`.
  - Each notice has `id`, `date`, `modified`, `title`, `notification_line` and `notification_route`.
  - **There's no message text in the JSON.** Only current notices seem to be kept: 30 tonight, the oldest from 25/08.
  - Line `40` = "Προαστιακές - Περιφερειακές Γραμμές Αθήνας" (from `/wp-json/wp/v2/notification_line`).
  - Routes come from `/wp-json/wp/v2/notification_route`, for example `222` Α. Λιόσια–Αεροδρόμιο and `226` Αεροδρόμιο–Πειραιάς.
- **Message text and severity, HTML:** `https://www.hellenictrain.gr/eksypiretisi-epivaton/katastasi-kykloforias/important-information/`.
  - Markup: `article.notification-card` has an event type in `.notification-card__event`, for example "Καθυστέρηση Δρομολογίου", "Έκτακτο γεγονός" or "Μονοδρόμηση Γραμμής".
  - Inside each card are entries `.notification-card__entry--urgent` or `--moderate`, each with a `time[datetime]` and a `.notification-card__message`.
  - The id in `notification-card-<id>` matches the JSON `id`.
- **Fresh:**
  - On 27/11 there were 10 delay notices on the Athens lines between 08:56 and 22:53. For example: "train 2302 Πειραιάς–Κιάτο, 21:14, left 10 minutes late" and "1559 Χαλκίδα–Αθήνα left 44 minutes late".
  - Αφίδναι station has been on single-track running since 04/11, "until further notice".
- **Severity caveat:** tonight 11 entries are "urgent" and 19 "moderate", but the labels don't match real urgency.
  - Live delays are "moderate".
  - Long-running notices, even a ticket-office opening-hours change, are "urgent".
  - Use the event type and age instead: a delay under 2 hours old on a watched route is urgent.
- **CORS:** none, so it needs the proxy. Hellenic Train is also on [X](https://x.com/HellenicTrain) and [Facebook](https://www.facebook.com/HellenicTrainGr/), as linked from its site.

### 4. Fallbacks and sources checked but not worth using

| Source | What it is | Verdict |
|---|---|---|
| **Google News RSS** `https://news.google.com/rss/search?q=ΣΤΑΣΥ+OR+ΟΑΣΑ+when:7d&hl=el&gl=GR&ceid=GR:el` (tested) | 53 items in 7 days, including the Ομόνοια evacuation from several outlets | The only source that caught the evacuation, but noisy: tenders and political stories. Use it only for an "In the news (unconfirmed)" line with the outlet's name, never for a vibration alert. Check Google's terms before shipping. |
| [Οδηγός του Πολίτη](https://www.odigostoupoliti.eu/feed/) RSS (tested) | Reposts official announcements, mixed with welfare and weather news | No transit-only feed (the category feed is a 404). Manual reading only. |
| **112 / Civil Protection** | Emergency alerts go out by cell broadcast and are posted on the official 112 X and Facebook accounts ([Civil Protection FAQ](https://civilprotection.gov.gr/en/node/72640), question 7). The site's RSS (`civilprotection.gov.gr/rss.xml`, tested) has planning documents, not alerts. | No API. Phones already show and vibrate cell-broadcast alerts, so Doko shouldn't duplicate them. |
| **Traffic police** [astynomia.gr/kykloforiakes-rythmiseis](https://www.astynomia.gr/kykloforiakes-rythmiseis/) (tested) | Road closures for fires and extreme weather only. Daily Athens closures are press releases. | No feed (404). ΟΑΣΑ already publishes the bus detours that follow from closures. |
| **ΟΣΥ** `osy.gr/feed/` (tested) | The bus operator: hiring and corporate news | Skip. ΟΑΣΑ publishes the route changes. |
| **Ελληνικό Μετρό** `ametro.gr/?feed=rss2` (tested) | Line 4 construction progress, tenders | Skip for now. |
| **National access point** [data.nap.gov.gr](https://data.nap.gov.gr/) (tested) | 57 datasets. ΟΑΣΑ's are all static: GTFS ZIPs, stops, line 1 lift locations, stops with kerb extensions (accessible boarding). | No disruption or lift-status feed yet. Pitch point. |
| **ΟΑΣΑ telematics API** | Live arrivals | No announcements action found. The site's JavaScript is obfuscated, so this isn't fully ruled out. |
| **Community real-time feeds** ([athens-transit-rt](https://github.com/GreekCaptain/athens-transit-rt), [staseis-rt](https://github.com/angelospk/staseis-rt)), [Transitland](https://www.transit.land/feeds/f-dnvx-athenspublictransit~rt) | Vehicle positions, arrival times, Προαστιακός delays | No service alerts. |

## Build notes for the proxy

- **Add one endpoint, `/alerts`,** returning normalised JSON:
  ```js
  alert = { id, source: 'oasa'|'stasy'|'ht'|'news', mode: 'bus'|'metro'|'tram'|'rail',
            lines: ['250','M2'], stations: ['Ανθούπολη'], title, body, url,
            published, starts, ends, level: 'urgent'|'planned'|'info' }
  ```
- **Polling, politely:**
  - ΣΤΑΣΥ status bar: every 2–3 min.
  - Hellenic Train JSON: every 2 min. Fetch the HTML page only when a new id appears.
  - ΟΑΣΑ JSON: every 5 min.
  - ΣΤΑΣΥ sitemaps: every 10 min. Re-scrape only pages whose `lastmod` changed.
  - Send a normal browser user agent to stasy.gr.
- **Doko's code:** urgent alerts reuse `alertUser(msg, kind, mood, bad)` with the existing `PAT.access` vibration, or a new `PAT.disruption`. Planned ones go to a new "Heads-up" list with no flash. Every alert links to its source, and its text stays in Greek until there's an English version (ΟΑΣΑ's English feed has the main ones).
- **Hosting risk, unverified by us:** two community projects report that **telematics.oasa.gr answers only Greek IP addresses**, even timing out from Cloudflare Workers outside Athens ([athens-transit-rt README](https://github.com/GreekCaptain/athens-transit-rt#self-hosting-docker)). Host the proxy in Greece, or on a teammate's laptop for the demo, and test with `curl -m 20 "https://telematics.oasa.gr/api/?act=getStopArrivals&p1=200099"` first. Whether oasa.gr, stasy.gr and hellenictrain.gr have the same limit is untested.

## Demo (Sunday 29/11)

Use a real planned alert:
1. Watch **Line 2** or station **Περιστέρι**.
2. Doko shows a "Heads-up" card: "Tonight from 21:40 Ανθούπολη–Σεπόλια is closed. Last train from Περιστέρι to Ελληνικό at 21:37. After that, bus Χ26 runs a loop between Ομόνοια and Ανθούπολη." The sources are the ΣΤΑΣΥ Line 2 page and ΟΑΣΑ's Χ26 alert.
3. Switch on demo mode to show the urgent version with flash and vibration. Use the ΣΤΑΣΥ status bar set to the real May Day 2025 text "Διακοπή Κυκλοφορίας Μετρό και Τραμ" from the Wayback copy, labelled as a replay.
4. If there's time, show a live Hellenic Train delay. There were 10 on the Athens lines today.

**Re-check on Sunday morning** that the Line 2 notice and the Χ26 alert are still up; the current extension runs 29/11–03/12/2026.
