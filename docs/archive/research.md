# Research

Supports the **usefulness** (35%) and **originality** (30%) scores, and the market and business-model slides. Event facts (judges, mentors, sponsors, template) are in [event-brief.md](../event-brief.md).

Researched on 27/11. "Verify" marks a claim we haven't confirmed first-hand yet.

## What the research changes

| Candidate (see [idea.md](idea.md)) | Verdict | Why |
|---|---|---|
| 1. Medicine and product reader (blind) | **Stronger** | Sub-theme 7 (Medication) has no mentor idea. Since 9/2/2025 Greek prescription boxes carry a DataMatrix code with the **expiry date and batch number**, so we can read them reliably, without guessing from a photo. Spain has a national app for this; we found no Greek one. EU law already obliges drug companies to provide leaflets in formats for blind people. |
| 2. Paperwork assistant (blind) | **Weaker** | The sponsor Evenly already sells **Dialog**: letters with a QR code that customers "talk to", aimed at visually impaired people, with Greece's largest power provider and the tax authority as clients. Generic AI readers cover the rest. |
| 3. Athens bus companion (blind) | Slightly weaker | An unofficial ΟΑΣΑ telematics API exists (an npm wrapper has `getStopArrivals`), but there's no official documentation or terms. Reliability is unknown. |
| 4. Phone calls with live captions (deaf) | Weaker | A national relay service already exists: the National Institute of the Deaf (ΕΙΚ) offers remote Greek Sign Language and lip-reading interpretation via gov.gr. |
| 5. Service-counter communication kit (deaf) | **Much weaker** | This is the product of **Evenly, the event's accessibility sponsor** (at Athens airport since 2014), and one of the mentors works there. |
| 6. Accessible course material (students) | Crowded | It matches ideas 2 and 3 of the ΕΚΠΑ Accessibility Unit's mentor, so many teams will pick it. |

## Problem evidence

### Blind people and medicines (candidate 1)
- **EU Braille labelling covers the name only.** Directive 2001/83/EC Art. 56a requires the medicine's *name* in Braille. The expiry date, batch number and leaflet are not in Braille. ([Art. 56a](https://www.legislation.gov.uk/eudr/2001/83/article/56a/data.html))
- **Malaysia, 2017, 100 visually impaired respondents:** 89% couldn't read prescription labels, **75% didn't know their medicine's expiry date**, and 58% didn't know its name. ([Archives of Pharmacy Practice](https://doaj.org/article/486a409c56a345988c42cd8fcc9d8b83))
- **Saudi Arabia, 2020, 215 visually impaired adults:** over half couldn't identify the name, dose, expiry date or instructions, and most relied on caregivers. ([Saudi Pharmaceutical Journal](https://doaj.org/article/52e5a8dec8b54003b877b5208eeec5d8))
- **South Africa, 2022, 82 blind adults on chronic medication:** recurring problems were spotting expiry dates, recognising the medicine, dosing accurately and reading warnings. ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9772741))
- **American Foundation for the Blind, informal survey:** some people took the wrong medicine because they couldn't tell the containers apart. ([AFB](https://afb.org/blindness-and-low-vision/disability-rights/rx-label-enable-campaign/access-drug-labels-survey))
- **Caveat:** these are small, self-reported studies. Pair them with **one real testimony** from a Greek blind user, which the problem slide explicitly asks for. Ask Βελισσαροπούλου (ΜοΠρο) whether she can connect us with someone on Saturday.

### Deaf and hard-of-hearing people (candidates 4 and 5)
- Evenly cites **over 800,000 people with hearing problems in Greece**. That figure comes from the company's own marketing material. ([Evenly / ΣΕΤΕ presentation](https://sete.gr/wp-content/uploads/2025/10/evenly-sete-presentation.pdf))

### Still missing
- [ ] An official count of blind and visually impaired people in Greece. Try the ELSTAT 2021 census disability tables or the bulletins of the ΕΣΑμεΑ disability observatory. Don't quote unverified numbers on a slide.
- [ ] At least one interview or conversation with a real user (in person, by phone or on Discord).

## Existing solutions

### mATHENA and ATHENA (built by the ΕΚΠΑ Speech and Accessibility Lab, whose head is a judge)
- [mATHENA](https://mobileathena.uoa.gr/) lists **644** free mobile apps in 49 categories. Its "Medical" category has 14 apps: vision tests, one pill reminder (RxmindMe) and similar. Its "Barcode readers" category has 10: generic barcode and QR readers (IDEAL Item Identifier, ScanLife, CamFind, Google Goggles). **None reads Greek medicine packs or leaflets.**
- [ATHENA](https://athena.uoa.gr/) lists free desktop software (screen readers, magnifiers and so on). Nothing medicine-specific.

### Candidate 1: medicine reader
| Name | What it does | Gap for us |
|---|---|---|
| **Medicamento Accesible Plus** (Spain) | National free app from the Spanish pharmacists' council, Fundación ONCE and Fundación Vodafone. Scan the barcode or **DataMatrix**, then get an accessible leaflet; it added pictograms and alerts in 2025. ([farmaceuticos.com](https://www.farmaceuticos.com/farmaceuticos/recursos-farmaceuticos/apps-farmaceuticas/medicamento-accesible-plus/)) | **Spain only, Spanish database.** It proves the need and the funding model, and that a deterministic scan beats OCR. An ONCE audit (Android, 11/2025) found accessibility bugs in its scan button. |
| **PatientenInfo-Service** (Germany) | Leaflets in large print, screen-reader web and DAISY audio, funded by drug companies under German law (§11 AMG) and run with the German blind association. ([patienteninfo-service.de](https://patienteninfo-service.de/)) | Germany only, website rather than scanning. **Warning:** voluntary uptake was low, 21 of about 350 companies in 2014. |
| Leaflet – Barcode Reader (Jordan) | Reads DataMatrix or QR, opens e-leaflets with TTS and sign-language video. ([App Store](https://apps.apple.com/us/app/leaflet-barcode-reader/id1638799624)) | Jordanian and regional leaflets only. |
| Greek professional drug apps (Mediately, "Φάρμακα", Pharmacogenie, Greekdrugs) | Drug databases, some with barcode scanning | **Aimed at doctors and pharmacists.** No accessibility support, and none reads the expiry date. |
| General AI readers (Seeing AI, Be My Eyes / Be My AI, Envision, Google Lookout) | Read any text or describe a photo | Guess from photos. They don't know Greek medicine data, batch recalls or what a Greek leaflet says. Greek support unverified. |

**Not found:** any Greek app for blind users that scans a medicine box and reads the Greek leaflet aloud. The search was in Greek and English; confirm with Πίνο, who co-authored mATHENA.

### Candidates 4 and 5: deaf communication in Greece
| Name | What it does |
|---|---|
| **Evenly** (Skymakers), the **event's accessibility sponsor** | Live captions, translation and remote Greek Sign Language interpretation for service points. At Athens airport since 2014. ([EU AccessibleEU](https://accessible-eu-centre.ec.europa.eu/service-deaf-and-hard-hearing-travelers-athens-international-airport-eleftherios-venizelos-greece_en), [Skymakers](https://skymakers.biz/evenly.html)) Details from its deck are below. |
| **National relay service** (ΕΙΚ via gov.gr) | Remote Greek Sign Language and lip-reading interpretation by video, after registration. Hours reported as 09:00–15:00, over 10,000 users (undated sources). ([gov.gr](https://www.gov.gr/ipiresies/ugeia-kai-pronoia/atoma-me-anaperies-kai-khronies-patheseis/ex-apostaseos-parokhe-diermeneias-ellenikes-noematikes-glossas-kheileanagnoses-relay-service)) |
| 1555 helpline video call in Greek Sign Language | Ministry of Labour, announced 1/9/2025. ([forin.gr](https://www.forin.gr/articles/article/86506/upourgeio-ergasias-nea-uphresia-tou-1555-binteoklhsh-sthn-ellhnikh-nohmatikh-glwssa)) |
| Tax authority (ΑΑΔΕ) pilot app | For deaf, hard-of-hearing and foreign-language taxpayers, June 2025. ([aade.gr](https://www.aade.gr/sites/default/files/2025-06/odigies_kwfoi_varikooi_xenoglwssoi.pdf)) |
| Soniox app; Google Live Transcribe | Greek live captions, marketed for deaf users and classrooms (Soniox); free Android captions (Live Transcribe). |

So a deaf-focused idea needs a sharp niche, for example 24/7 AI captioning *outside* the relay service's hours, without competing with Evenly at counters.

### The sponsor Evenly's own sales deck (October 2025, for ΣΕΤΕ)
Source: [evenly-sete-presentation.pdf](https://sete.gr/wp-content/uploads/2025/10/evenly-sete-presentation.pdf), 22 slides, text extracted locally.
- **Two products:**
  - **Connect:** real-time captions, translation and live Greek Sign Language interpretation, on site or remote.
  - **Dialog:** "making websites and documents conversational".
  - It also offers WCAG adaptation of websites and apps ("Comply"), plus events.
- **Use cases:**
  - On site with one shared device, or by QR code on the client's phone.
  - Call centres by link, events, hotels, the airport.
  - **Healthcare (doctors, pharmacies, clinics, hospitals, diagnostic centres)**, but as *communication with deaf clients*, not medicine information.
  - Use case 10: **"Personalized digital and hard copy documents for the visually impaired and foreigners"**. Digital letters carry a link and printed letters a QR code with a "Talk to me" label. The customer asks about the content in natural language.
- **Clients and validation named:** Greece's largest power provider (52% retail, 65% corporate share), the tax and customs authority, and the biggest network of diagnostic centres. It is also listed in the national startup registry, a partner of the national public-sector innovation hub, and a member of the Hellenic Federation of the Deaf.
- **Its pitch to companies:** the Accessibility Act deadline of 28/6/2025, penalties "up to 5% of annual revenue", ESG reporting, and new customers.
- **Statistics it cites (its own figures, sources not given):**
  - EU: 34M deaf or hard-of-hearing (7.8%) and 30M with a visual impairment (6.8%).
  - Worldwide: 466M with hearing loss and 422M with a visual impairment.
  - "More than 4 in 10 people need to communicate better."
- **What this means for us:**
  - #5 (counter captions) is Evenly Connect.
  - #2 (explain my bill) is Evenly Dialog, already sold to the likely buyers.
  - #1 (medicine boxes) is *not* covered. Dialog also needs the issuer to add a QR code, while we read the DataMatrix that is **already printed on every prescription box**, without the drug company's cooperation. Use that contrast in Q&A.

### Candidate 3: buses
- ΟΑΣΑ Telematics: an unofficial npm wrapper [`oasa-telematics`](https://www.npmjs.com/package/oasa-telematics) exposes `getStopArrivals(stopCode)`, `getBusLocations(routeCode)` and more. There's no official ΟΑΣΑ documentation or terms. Moovit and BlindSquare already exist.

### Candidate 6: course material
- Same as ideas 2 and 3 in the mentors' sheet (Βελισσαροπούλου), so other teams will likely build it.

## Legal and market drivers

### Medicines (candidate 1)
- **EU Art. 56a, Directive 2001/83/EC:** marketing-authorisation holders must, *on request of patients' organisations*, provide the leaflet in formats suitable for blind and partially sighted people. This is an existing legal duty, which gives drug companies a reason to pay.
- **Greece joined the EU anti-counterfeiting system on 9/2/2025** (ΥΑ Δ3(α) 6030/2025, ΦΕΚ 407/Β/07.02.2025; ΕΟΦ circular 30784/13.03.2025). Prescription medicines (and reimbursed ones) carry a **2D DataMatrix** with a product code, serial number, **batch** and **expiry date** (Delegated Regulation (EU) 2016/161). Most OTC medicines are exempt and have no DataMatrix. ([summary](https://zeya.com/newsletters/new-ministerial-decision-60302025-key-changes-pharmaceutical-regulations); verify against the ΦΕΚ)
- **EU pharma reform:** a provisional agreement in Dec 2025 requires **electronic product information (ePI)**, with leaflet content published digitally. It still needs formal adoption. ([EMA](https://www.ema.europa.eu/en/news/ema-welcomes-political-agreement-new-eu-pharmaceutical-legislation))
- **EMA reflection paper:** proposes linking a box to its ePI **through the existing DataMatrix**, with no new codes on packs. Our scan-the-DataMatrix design matches where the EU is heading. ([EMA PDF](https://www.ema.europa.eu/system/files/documents/other/draft-reflection-paper-linking-epi-eu-medicine-packages_en.pdf))
- **ΕΟΦ e-PIL pilot** (draft announcement, June 2026): a two-year electronic-leaflet pilot with the European Commission, **only for hospital-only medicines**. Participation by drug companies is voluntary, expressions of interest were due by 15/9/2026, and e-leaflets will be listed as URLs on the ΕΟΦ portal. **It doesn't mention accessibility or blind patients**, and it doesn't cover pharmacy medicines. That's our gap. ([ΕΟΦ PDF](https://www.eof.gr/wp-content/uploads/2026/06/Σχέδιο-Ανακοίνωσης-Πρόσκλησης-E-PIL.pdf))
- **ΕΟΦ publishes batch recalls** ([category page](https://www.eof.gr/category/farmaka/anakliseis-farmakon-anthropinis-xrisis-farmaka/anakliseis-partidon-darmakon/)). With the batch number from the DataMatrix, the app could warn "this batch has been recalled". No competitor we found does this for blind users.
  - **Checked 27/11:** recalls are **rare and published as free text**. The page lists 7 notices from 17/3/2025 to 14/8/2026, several for hospital products.
  - Notices name the batch and sometimes the ΕΟΦ code or the 13-digit product code, e.g. "Κωδικός προϊόντος: 2803246601011". The batch and the code are what our scan returns.
  - So: hand-curate a small recall table. Present it as a rare safety net, not the main feature. A real recall works for the demo, e.g. CLONOTRIL TABLET 2MG, recalled 14/8/2026.

### Products and services in general (candidates 2 and 5)
- **European Accessibility Act** (Directive 2019/882), transposed by **Greek law 4994/2022** (ΦΕΚ 215/Α/18-11-2022, amended by 5218/2025). It has applied since **28/6/2025** to banking, e-commerce, e-books, transport ticketing and electronic communications. Very small service providers are exempt. ([e-nomothesia](https://www.e-nomothesia.gr/kat-nomothesia-genikou-endiapherontos/n-4994-2022.html)) Medicine leaflets fall under pharmaceutical law, not the Accessibility Act.

## Data sources (candidate 1)
- **Ministry of Health price list: verified 27/11.** The latest consolidated table is "Ο.Ε. Πίνακας Επικ. ΔΤΦ 09-2026.xlsx", posted 5/10/2026, 1 MB, one sheet. ([moh.gov.gr](https://www.moh.gov.gr/articles/times-farmakwn/deltia-timwn/14818-epikairopoihsh-deltioy-timwn-farmakwn-me-enswmatwsh-dioikhtikwn-metabolwn))
  - **Columns:** Κωδικός (ΕΟΦ code), Barcode, Προϊόν (name, form, strength, pack), ATC, Μη Αποζημιούμενο (not reimbursed), the producer, wholesale and retail prices, Δραστική ουσία (active ingredient), Κάτοχος Άδειας Κυκλοφορίας (marketing-authorisation holder), ΦΠΑ.
  - **8,917 packs, 1,472 active ingredients and 404 marketing-authorisation holders.**
  - **Every Barcode is "280" + the 9-digit ΕΟΦ code + a valid GS1 check digit** (8,917 of 8,917). In the DataMatrix this should appear as `(01)` "0" + the Barcode (14 digits). The lookup is then exact.
  - **Product names use English pharma abbreviations**, e.g. `GLUCOPHAGE F.C.TAB 850MG/TAB BTx30`. Speaking them needs a small expansion table: `F.C.TAB` → επικαλυμμένα δισκία, `BTx30` → κουτί με 30, `INJ.SOL` → ενέσιμο διάλυμα, `CAPS` → καψάκια, and so on. The most common tokens are TAB, F.C.TAB, VIAL, CAP(S), INJ.SOL and PF.SYR.
  - **OTC medicines (Depon, Panadol, Nurofen) aren't in this table.** The ministry publishes separate "ΜΗΣΥΦΑ" price lists for them; not checked yet.
  - **Market sizing:** the 404 marketing-authorisation holders are the companies with the Art. 56a duty in Greece, i.e. our possible B2B customers.
- **Leaflet text:** no public ΕΟΦ leaflet search API found yet. Options: (a) photograph the paper leaflet, OCR it and summarise; (b) EMA ePI or EMA product pages for centrally authorised medicines; (c) a small hand-made set of leaflets for the demo.
- **Groceries:** Open Food Facts (barcode → product, allergens). Greek coverage not yet checked.

## Technical feasibility (candidate 1)
- The DataMatrix holds GS1 fields: `(01)` product code (14 digits), `(17)` expiry as YYMMDD, `(10)` batch, `(21)` serial. Decode it in the browser with the `BarcodeDetector` API (Chrome on Android supports `data_matrix`) or with zxing-js.
- **Verify tonight on any medicine box at home:** scan the DataMatrix and check that `(01)` without its leading 0 matches the 13-digit BARCODE in the ministry table. If it does, both identifying the medicine and reading its expiry date are exact lookups. The table's barcodes are all valid GS1 codes built from the ΕΟΦ code, so this is very likely; only a real box can confirm it.
- OTC medicines and groceries have no DataMatrix: fall back to the EAN-13 barcode plus OCR of the box.

## Sustainability and business model (candidate 1)
- **Free for users.** Blind users must never pay for safety information.
- **Who pays:**
  - Drug companies, to meet their Art. 56a duty and for the "S" in ESG. Γκούμας' workshop topic is exactly this.
  - Pharmacy chains and the pharmacists' associations, the Spanish model.
  - Corporate foundations, also the Spanish model.
  - Health insurers.
- **Partners to name:** Πανελλήνιος Σύνδεσμος Τυφλών and Εθνική Ομοσπονδία Τυφλών (users, validation), ΕΟΦ (data, the e-PIL pilot), Πανελλήνιος Φαρμακευτικός Σύλλογος (pharmacies), ΣΦΕΕ (drug companies), and the ΕΚΠΑ Accessibility Unit (first pilot with students).
- **Risk to address:** Germany shows that drug companies sign up slowly when it's voluntary. That argues for a pharmacy or foundation channel first, with drug companies as an upsell.
