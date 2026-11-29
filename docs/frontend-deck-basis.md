# Doko frontend, rebuilt on the accessibility workshop deck

On Sat 28/11 the Doko rider frontend (`src/doko-live/static/`) was refactored to follow workshop 1 of ΕΚΠΑthon 2026, "Αναπηρία και Προσβασιμότητα: Γεφυρώνοντας λειτουργικότητα και ισότιμη συμμετοχή". The workshop was given by Αριάδνη-Άννα Βελισσαροπούλου (ΕΚΠΑ Accessibility Unit). This page has two parts:
- each instruction in the deck and what changed in the app because of it;
- the 12 sources the deck links to through hyperlinks and QR codes, with what each one says.

Slide numbers are the deck's own. The deck itself is not in the repo.

**Scope:**
- **Rider-facing pages:** the main app (`index.html`), the offline metro finder (`metro.html`, which is the phone app's front door) and the old `doko-lite.html` (removed on 2026-11-29 because nothing linked to it).
- **Not touched:**
  - `doko-sim/index.html`, the presenter's simulator, which is not a rider page;
  - `docs/archive/doko.html`, the superseded prototype;
  - the server.

## What the deck asks, and what changed

| Deck (slide) | Instruction | What changed in Doko |
|---|---|---|
| 6, 21; also 2 | Ask "what do you need, here?" («Τι χρειάζεσαι ΕΣΥ ΕΔΩ»), never for a diagnosis or a disability percentage. Fit the app to the setting and to the person's abilities and preferences. Needs can be permanent, temporary or situational. | **New page "Τι χρειάζεσαι εδώ;" (`#/setup`, `js/views/setup.js`).** It asks six needs, never a diagnosis, for example "I can't rely on sound (hard of hearing, noise, headphones)" and "I need a step-free route". Each need says exactly which settings it changes. Un-ticking a need gives back only what it changed. The home page offers the setup once ("Όχι τώρα" puts it off). Settings and Help link to it. |
| 23 ("even the instructions for use"), 16, 22 (riders not informed) | The rider must manage alone from start to end, including with the instructions. | **New page "Πώς δουλεύει" (`#/help`, `js/views/help.js`), added to the menu.** It has: three steps with numbers and symbols; every alert with its symbol, title, meaning and vibration pattern, plus a button to try it; what to do if you miss an alert; the trip chain (below); and limits. The offline metro page links to it too. |
| 16–17 | The accessible chain: one inaccessible link makes the whole place inaccessible. | Help shows the trip as five links: find, wait, ride, get off, leave the station. Each link says what Doko covers and links to the page for it. Lift status is worded as a chain: "Καμία διαδρομή χωρίς σκαλιά τώρα" replaces "Μη προσβάσιμος σταθμός". |
| 24 | Avoid "sticker culture": static "accessible" badges. | The ♿ "Προσβάσιμη στάση κατά τον ΟΑΣΑ" badge on route stops is now a plainly labelled claim from the source: "Ο ΟΑΣΑ τη δηλώνει προσβάσιμη (δεν ελέγχεται ζωντανά)", with a dashed outline. The lite page's ♿ "Lifts" tab now uses 🛗, because lifts serve everyone: prams, luggage, older riders. Riders who need step-free routes get a live lift card on home, not a badge. |
| 12, principle 4 (perceptible information) | Give information in more than one form. | **Every alert now has a symbol and a short title**, then the details: 🚌/🚇 "Έρχεται…", 🔔 "Ετοιμάσου", 🚪 "Κατέβα τώρα", 🛗 lifts, 📢 news, ⚠ "Προσοχή". The same appears in the alert history, in system notifications and in what screen readers hear ("Κατέβα τώρα: …"). Metro trains get their own 🚇 kind, no longer a bus. The metro page's banner got the same treatment. |
| 12, principle 5 (tolerance for error) | Lessen the effect of mistakes. | **Stopping an alert in the "Σε προσέχω" box can be undone** for 15 s. Focus moves to the "Αναίρεση" button, and the change is announced. Ending a trip asks first. |
| 12, principle 1 (equitable use); 2, 4, 5 (no "us and them", no pity) | The same means for everyone, without singling anyone out. | Wording names situations as well as people: the sensors intro says "anyone who can't rely on sound (deaf or hard of hearing, with headphones or in noise)". The tagline says "public transport", not only buses. No wording uses pity or heroics; the repo was searched. |
| 14–15 (UDL), 21 | Several means of engagement, representation, and action and expression; personalisation. | Choice is up front (setup). Alerts come as symbol, title and text, plus flash, vibration and screen-reader speech. Every alert in Help can be tried. **The offline metro page now follows the main app's language, text size and motion choices**, so a rider sets them once. |
| 22 (pitfalls) | Broken links in maintenance, uninformed users. | **The metro page's "Buses, lifts and announcements" link pointed to `/app.html`, which exists only in the phone build, so it was dead on the web.** It now goes to `/` on the web and to `/app.html` in the phone app. |
| 23 checklist, question 4 | "Nothing about us without us": work with users at every stage. | **Not something code can do.** It is still the biggest gap: no deaf rider has tested Doko yet (see pitch/README.md). |

The 112 hint in rider reports was also fixed. It used to say only "contact 112", which a deaf rider can't do by voice. It now names the text route.

**What the Greek Civil Protection FAQ "112: Πότε και πώς καλώ" (Oct 2024) says:**
- 112 also takes SMS and MMS, email to contact@112.gov.gr, and the gov.gr app.
- A message should say what happened, where, when, and whether anyone is hurt.
- Advanced Mobile Location (AML) helps people with disabilities who use SMS.

Help repeats this, with the source.

## The 12 linked sources

Every hyperlink in the PDF was extracted, and every QR code was decoded (zbar). The QR codes give 12 targets, 10 of which are also hyperlinks. The only one without a hyperlink is the IEEE paper on slide 11, which has a QR code only. Sources marked as not read could not be fetched.

| Slide | Source | What it says, and what it meant for the frontend |
|---|---|---|
| 3 | Eurostat news, 3 Dec 2025, "Find out more about people with disabilities in the EU" ([Eurostat news item](https://ec.europa.eu/eurostat/web/products-eurostat-news/w/wdn-20251203-1)) | **Key figures:** 23.9% of people aged 16+ in the EU had a disability (activity limitation) in 2024. The share is 7.1% at ages 16–24 and 72.3% at 85+. **For Doko:** a large and ageing user base, so design for everyone (lifts, text size), not for a niche. |
| 5 | UNESCO (2024), *Disability equality in the media: representation, accessibility, management; practical manual*, CC BY-SA 3.0 IGO ([UNESCO manual in UNESDOC](https://unesdoc.unesco.org/ark:/48223/pf0000391032)). Read in the browser. | **Framing:** it warns against two framings, pity (to be "fixed") and "inspiration" (people as superheroes), and sets the medical, charity, social and human-rights models side by side. **Language:** it changes over time; Deaf communities are diverse (Deaf, DeafBlind, Hard of Hearing, Late-Deafened…), so ask how a person identifies. **Table 18, accessible digital content:** build accessibility in from the start, keyboard access, alt text, a consistent and simple interface with navigation in the same place, WCAG contrast and text, tools to adjust font size and colour, test with WAVE/axe and by hand, and ask users with diverse disabilities. **For Doko:** setup asks about needs, not identity; the wording pass; the existing settings were kept and extended. |
| 7 | WHO, ICF page ([WHO ICF page](https://www.who.int/standards/classifications/international-classification-of-functioning-disability-and-health)) and the ICF PDF on iris.who.int (QR) | **Not read:** the PDF answers with a file download. The page (read) says ICF is WHO's framework for health and disability, and that it includes environmental factors. **Codes, confirmed in WHO's ICF browser (icd.who.int):** d470 "Using transportation"; d4702 "Using public motorized transportation"; d310 "Communicating with – receiving – spoken messages"; e540 "Transportation services, systems and policies". ICF rates both capacity and performance. **For Doko:** describe the barrier as sound-only information (an environmental factor), and Doko as a facilitator, not a fix for a person. |
| 11 | Barak Ventura, Hamilton-Fletcher, Rizzo, "From abandonment to adoption: advancing assistive technologies for blindness and low vision in the AI era", *Frontiers in Digital Health* 7 (2025), perspective ([article DOI](https://doi.org/10.3389/fdgth.2025.1719746)) | **Why assistive technology is abandoned:** poor fit with needs, low user involvement, no training or follow-up (many apps come with no training at all), stigma, narrow versatility, and unreliability. **What helps adoption:** user involvement, training, and design that changes as needs change. **For Doko:** the Help page and the try-it buttons serve as training; setup can be changed at any time; and setup is about situations, so it doesn't single people out. |
| 11 | Saeed, Zainol, Zaidan, Alamoodi, "A Systematic Review on Systems-Based Sensory Gloves for Sign Language Pattern Recognition: An Update From 2017 to 2022", *IEEE Access* 10 (2022), CC BY 4.0 ([review in IEEE Xplore](https://ieeexplore.ieee.org/document/9938436)). Abstract read in the browser. | **Findings:** most glove-based work recognises static, one-hand, isolated signs. Accuracy is often above 90%, but on few gestures, and dataset size is an open problem. **For Doko:** sign recognition is not ready for a rider app, so Doko does not promise it. (The paper itself frames hearing loss in medical terms, the framing slide 5 warns about.) |
| 15 | CAST, UDL Guidelines 3.0 ([CAST UDL Guidelines](https://udlguidelines.cast.org/)), and the Greek graphic organiser, v2.0, 2011 ([PDF](https://udlguidelines.cast.org/static/udlg-graphicorganizer-v2-0-greek.pdf)) | **Structure:** 3 principles and 9 guidelines; the goal is learner agency. **Guidelines used:** 1.1 customise the display; 1.2 multiple ways to perceive information; 2.1 clarify vocabulary and symbols; 4.1 vary methods for response and navigation; 7.1 choice and autonomy; 7.4 address threats and distractions (calm alerts); 8.5 action-oriented feedback. The Greek organiser gives the official Greek terms ("Παροχή Πολλαπλών Μέσων Αναπαράστασης / Δράσης και Έκφρασης / Εμπλοκής"). |
| 19 | Υ.Α. ΥΠΕΝ/ΔΜΕΑΑΠ/124964/1561/2022, ΦΕΚ 6213/Β/7-12-2022, special rules for people with disabilities in shared pedestrian spaces ([text of the decision on e-nomothesia](https://www.e-nomothesia.gr/kat-periballon/skhedia-poleon/ya-oik-upen-dmeaap-124964-1561-2022.html)) | **Art. 2(1):** the goal of any design is a «Προσβάσιμη Αλυσίδα» with no discontinuities. **Art. 2(2):** «εύληπτη πληροφόρηση», meaning different forms of information and strong contrast, and «ίδιων ή/και ισοδύναμων μέσων». **Art. 3(1):** transit stops and platforms are covered. **Art. 19(8):** lighting helps deaf people communicate. **For Doko:** the chain wording on Help and on lifts, and the symbol + title + text alerts. |
| 19 | Υ.Α. ΥΠΕΝ/ΔΜΕΑΑΠ/99709/796/2021, ΦΕΚ 5045/Β/1-11-2021, «Τεχνικές Προδιαγραφές Μελέτης Προσβασιμότητας» ([text of the specifications on e-nomothesia](https://www.e-nomothesia.gr/kat-periballon/antiseismikos-kanonismos/upourgike-apophase-oik-upen-dmeaap-99709-796-2021.html)) | **Content:** specifications for building and outdoor accessibility studies. For gaps it points to ISO 21542 and the ADA, as slide 19 does. It also asks for accessible information signage at entrances and along accessible routes. It has no deaf-specific rule and no lift signal rule. |
| 19 | ΥΠΕΝ, «Σχεδιάζοντας για όλους» design guidelines: the page ([ΥΠΕΝ guidelines page](https://ypen.gov.gr/chorikos-schediasmos/astikos-schediasmos/politikes-kai-protypa/)) and chapter 8 (QR, PDF) | **Chapter 8 covers public toilets:** signage with the International Symbol of Access, level access, and a 1.50 m turning space (the toilet drawing on slide 18). It is about the built environment, so it does not apply to the app. |

## Verified in the browser (demo server, worktree)

- **Setup:** ticking three needs and applying them saved them and enlarged the text to 150%. Focus moved to the result.
- **Alerts:** the Help "try it" buttons showed the right symbol, title and text, and screen readers got the full "title: text".
- **Undo:** stopping a lift alert and pressing Enter on "Αναίρεση" restored it, and the lifts page's toggle stayed in sync.
- **Home:** it shows the step-free card and the history with symbols.
- **Metro page:** it follows the main app's language and text size, and its links go to `/` and `/#/help`.
- **Reflow:** home, setup, help, settings, route, lifts and sensors fit 320 px at 150% text with no sideways scroll.
- **English:** checked on setup and Help.
- **Contrast:** `python3 src/doko-live/tools/contrast.py` passes for every theme.
- **Console:** no errors.
- **Not done:**
  - an axe-core run (the server's CSP blocks injecting it);
  - a screen-reader pass with real users;
  - tests on a physical phone.

## Still open

- **Users (slide 23, question 4):** test with deaf and hard-of-hearing riders, lift users and screen-reader users, and change the app with them.
- **Greek Sign Language:** UDL 2.3 and the UNESCO manual both point to the national sign language. Doko has no ΕΝΓ content.
- **The metro route planner:** it could check the lifts at the change and destination stations, so it could warn when a step-free chain breaks. It works offline, so it would need lift data when online.
