# Idea

> Not decided yet. Record each candidate and the final decision here.

## Direction

Aim for **everyday usefulness** and a **real product** for **blind or deaf people**. The idea must be buildable in 2 days by 3 people, and someone other than the user must be willing to pay for it.

Free general-purpose apps already exist: Seeing AI and Be My Eyes for blind users, Live Transcribe for deaf users. So an idea can't win by simply reading text or showing captions. It wins by understanding one Greek everyday situation and acting on it, and by having a paying customer besides the user.

## Candidates

The scores are rough team estimates, not the judges' scores. They were updated on 27/11 after the research in [research.md](research.md).

| # | Idea | For | Daily usefulness | Originality in Greece | Buildable in 2 days | Commercial |
|---|---|---|---|---|---|---|
| 1 | Medicine and product reader | Blind | Very high | **High** (no Greek app; Spain has one) | **High** (DataMatrix gives exact data) | Strong (EU Art. 56a duty) |
| 2 | Paperwork assistant ("what does this letter say?") | Blind | High | **Low-medium** (the sponsor Evenly's "Dialog" does it) | High | Contested (Evenly already sells to ΔΕΗ and ΑΑΔΕ) |
| 3 | Athens bus companion | Blind | Very high | Medium | Medium (unofficial API) | Weak |
| 4 | Phone calls with live captions | Deaf | Very high | **Medium** (a national relay service exists) | Medium-low | Strong (telecom rules) |
| 5 | Service-counter communication kit | Deaf | High | **Low** (it's the sponsor Evenly's product) | High | Taken by Evenly |
| 6 | Accessible course material, AI + human review | Blind / low-vision students | Medium (students only) | Low-medium (in the mentors' sheet, so crowded) | Medium-high | Universities, publishers |

**Current recommendation: #1, not decided yet. The research made the case stronger.**
- It fits **sub-theme 7, Medication**, which no mentor idea covers. Most teams will crowd the education and navigation ideas.
- Since 9/2/2025 Greek prescription boxes have carried a **DataMatrix code with the expiry date and batch number** (with some exemptions). The core feature is therefore an exact scan, not an AI guess, and that answers the "what doesn't AI see" question the workshop raised.
- **Spain proves the need** (a national app from the pharmacists' council and ONCE). We found nothing similar in Greece.
- **The EU and ΕΟΦ are moving to electronic leaflets.** ΕΟΦ's 2026 pilot covers hospital-only medicines and doesn't mention accessibility, which leaves the gap open.

**Avoid #5 and #2:** both are products the accessibility sponsor, Evenly, already sells ("Connect" and "Dialog" in its own deck), and one mentor works there. If the team prefers deaf users, #4 only works with a sharp niche next to the state relay service, for example 24/7 AI captions outside its hours. Nova, a telecom operator and award sponsor, would be the natural buyer.

### 1. Medicine and product reader (blind)
- **What it does:** point the phone at a medicine box. It reads the name, strength and **expiry date** (which isn't printed in Braille) and summarises the leaflet in plain Greek: how to take it, warnings. It can add a reminder. With barcodes it also covers groceries: product, allergens, expiry.
- **Build:** a phone web app using the camera → AI that reads the photo and pulls out fields → speech output. Groceries can come from Open Food Facts. A Greek medicines database still needs checking.
- **Demo:** two similar-looking boxes. The phone says which is the painkiller and that one has expired.
- **Who pays:** drug companies, which EU law already requires to provide the leaflet in formats blind people can use when patient organisations ask. Also pharmacy chains, and retailers for groceries. Free for users.
- **Risk:** medical safety. Present it as an assistant, not advice, and always state how confident it is.
- **Research update (27/11):**
  - **Exact data first, AI second.** Read the box's **DataMatrix code** (required on Greek prescription boxes since 9/2/2025, with some exemptions): it gives the product code, **expiry date**, **batch** and serial number with no OCR guessing. Look up the product code in the Ministry of Health's price list (a public xlsx with a BARCODE column) to get the name, active ingredient and strength. Use AI only to summarise the leaflet, and say so out loud ("summary, check with your pharmacist").
  - **New deterministic feature:** use the batch number to check **ΕΟΦ's batch-recall list** and warn "this batch has been recalled". No competitor we found does this for blind users.
  - **Fallback:** OTC medicines have no DataMatrix, so use the EAN-13 barcode plus OCR of the box.
  - **Competitors:** Spain's *Medicamento Accesible Plus* (pharmacists' council, ONCE and Vodafone Foundation) and Germany's *PatientenInfo-Service* (funded by drug companies). We found nothing in Greek or on mATHENA. Name both in the pitch: they prove the need, and we bring it to Greece with expiry and recall alerts.
  - **Price list verified (27/11):** 8,917 packs, and every Barcode is "280" + the ΕΟΦ code + a GS1 check digit. Names need an abbreviation expander for speech, e.g. `F.C.TAB` → επικαλυμμένα δισκία. OTC medicines are on a separate list. Details in [research.md](research.md#data-sources-candidate-1).
  - **Still verify tonight:** scan any prescription box at home with a DataMatrix reader and check that `(01)` equals "0" + the table's Barcode. It's very likely, but this is the one assumption the build rests on.
  - **Draft MVP:** (1) scan a DataMatrix and speak the name, strength, expiry and "expired / not expired"; (2) a recall check against a hard-coded copy of ΕΟΦ's recall list; (3) photograph the leaflet and hear a plain-Greek summary of dose and warnings, marked as AI; (4) a "my medicines" list that tells similar boxes apart. Fully usable with TalkBack and VoiceOver, with big buttons and vibration feedback.

### 2. Paperwork assistant: "what does this letter say?" (blind)
- **What it does:** photograph a bill, tax letter or bank letter. Instead of reading every line aloud, it answers who sent it, how much, by when, and what you need to do. It then sets a reminder and keeps a spoken archive.
- **Build:** the same pipeline as #1.
- **Demo:** a real electricity bill (ΔΕΗ) gives the amount, deadline and a reminder in 10 seconds.
- **Who pays:** utilities, banks and phone companies wanting "accessible bills" under their own brand, since the EU Accessibility Act covers banking and similar services. A cheap subscription for individual users is a second option.
- **Risk:** generic AI readers can partly do this, so the Greek bureaucracy knowledge has to be visibly better.
- **Research update (27/11):** the award sponsor **Snappi** is a Greek digital bank, and its App Store listing declares no accessibility features. Banking has fallen under the Accessibility Act (Greek law 4994/2022) since 28/6/2025. A "bank letters and statements, explained by voice" angle may resonate with the sponsor, but it's still the most generic of the blind ideas.
- **Research update 2 (27/11 evening): not recommended.** The accessibility sponsor's deck shows **Evenly Dialog**: letters with a link or QR code that visually impaired customers "talk to" in natural language. Its named clients are Greece's largest power provider and the tax authority, the exact buyers and the ΔΕΗ-bill demo above.

### 3. Athens bus companion (blind)
- **What it does:** a voice-first app. It knows which stop you're at, says "the 608 arrives in 2 minutes", vibrates when your bus is close, and announces your stop on board.
- **Build:** ΟΑΣΑ's real-time arrivals service (public but unofficial, still to be verified), plus GPS, speech and vibration.
- **Demo:** live arrivals at the university stop.
- **Who pays:** transport authorities and municipalities. It's the weakest commercially.
- **Risk:** reliability of the arrivals data. Moovit already has some accessibility features.

### 4. Phone calls with live captions (deaf)
- **What it does:** a deaf user calls a doctor, bank or public service, reads what the other person says as live Greek captions, and types replies, which are spoken aloud.
- **Build:** a calling service such as Twilio, plus streaming Greek speech-to-text and text-to-speech. This is the riskiest build: the account and phone number have to be set up early.
- **Demo:** call a teammate's phone live from the stage.
- **Who pays:** phone companies, since EU telecom rules require equivalent access for users with disabilities. Pricing per minute or a license.
- **Risk:** live latency and the telephony setup. Prepare a recorded fallback.
- **Research update (27/11):** the National Institute of the Deaf already runs a relay service via gov.gr: remote Greek Sign Language and lip-reading interpretation, reportedly 09:00–15:00, with more than 10,000 users. The 1555 helpline also takes video calls in Greek Sign Language. To be original, this has to complement them, for example with automatic captions 24/7 and for hard-of-hearing users who don't sign. **Nova**, a telecom operator, is an award sponsor (per the Coding Club's Discord announcement) and the natural buyer.

### 5. Service-counter communication kit (deaf)
- **What it does:** a tablet or second screen at a pharmacy, citizens' service centre (ΚΕΠ), hospital reception or bank. The clerk speaks and the deaf person reads live captions. The deaf person types or taps ready-made phrases, which are shown and spoken to the clerk. It can include a button to book a Greek Sign Language interpreter.
- **Build:** a two-screen web app using Greek speech recognition in the browser plus phrase cards.
- **Demo:** role-play a pharmacy counter.
- **Who pays:** a subscription per counter for public services, pharmacies, hospitals and banks, possibly bundled with a tablet.
- **Risk:** it overlaps partly with free caption apps. The selling points are a product built for the counter, phrases for Greek services, and data privacy.
- **Research update (27/11): not recommended.** This is essentially **Evenly**, the event's accessibility sponsor: live captions, translation and remote sign-language interpretation for service points, at Athens airport since 2014. A mentor (Αποστολίδης) is an Evenly analyst. The tax authority (ΑΑΔΕ) also piloted an app for deaf taxpayers in 2025.

### 6. Accessible course material, AI + human review (earlier lead)
- **What it does:** upload a PDF, slides or a photo of handwritten notes. AI produces an accessible document: real text, structure, math, and alt-text plus a long description for each figure. Low-confidence figures go to a human review queue, and verified descriptions are reused.
- **Background:** it merges ideas #2 and #3 from the ΕΚΠΑ Accessibility Unit mentor in the mentors' sheet.
- **Why it's no longer the lead:** it's narrower than the everyday direction above.
- **Risk:** it can look like "yet another AI wrapper".
- **Research update (27/11):** it appears almost word for word as ideas 2 and 3 in the mentors' sheet, which every team has seen. Expect several teams to build it, and the judges (from the Speech and Accessibility Lab) know this field best.

## Set aside

| Idea | Why | Date |
|---|---|---|
| AR + AI scanner of a business's premises that flags accessibility barriers | Dropped for now by the team. The field is crowded (RASSAR, Accessibility Scout, YesToAccess, a planned government app) and AR is risky to build in 2 days. | 2026-11-27 |
| Greek Sign Language recognition or avatar | Too inaccurate in 2 days, and the Deaf community often dislikes avatars. | 2026-11-27 |
| Sound alerts or plain live captions on their own | Android already does both for free (Live Transcribe, Sound Notifications). | 2026-11-27 |
| TikTok Live companion | TikTok doesn't give outside developers the live-stream access it would need. | 2026-11-27 |
| Accessible campus navigation | Needs real-time data (lifts, works) that can't be collected in 2 days. | 2026-11-27 |

Mentors' suggested ideas: the organizers' Google Sheet "EKPAthon 2026 - Λύσεις Μεντόρων".

## Decision

- **Chosen idea: Doko**, an Athens public-transport helper (ΟΑΣΑ buses, metro, lift status) that delivers every alert **visually and by vibration**. It serves deaf and hard-of-hearing riders first and riders who need working lifts second. The spec and prototype status are in [HANDOFF.md](../../doko-sim/HANDOFF.md); research is in [doko-research.md](../doko-research.md). It's close to candidate #3 above, reframed for deaf riders.
- **Sub-theme:** **3 Mobility and navigation**, with a link to 4 Communication (from https://ekpathon.di.uoa.gr/#themes; the 8 are listed in [event-brief.md](../event-brief.md)).
- **Why this one:**
  - Live data is reachable today: the ΟΑΣΑ telematics API and STASY's lift page, both tested 27/11.
  - Nothing in Athens combines bus, metro and lift status with deaf-first alerts.
  - Βαγγέλης already has a working front end.
- **Decided on / by:** 27/11 evening. The team chose it (Βαγγέλης pushed HANDOFF.md at 20:22) and Ορέστης confirmed it.
- **The medicine reader (#1)** stays documented above as researched and set aside. Its research is in [research.md](research.md).

## One-liner

> For **[users]** who **[problem]**, **[product]** is a **[category]** that **[key benefit]**. Unlike **[alternatives]**, it **[difference]**.

## MVP scope (must work for the demo)

- [ ]
- [ ]

## Out of scope (mention in the pitch as next steps)

-
