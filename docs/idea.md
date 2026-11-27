# Idea

> Not decided yet. Record each candidate and the final decision here.

## Direction

Aim for **everyday usefulness** and a **real product** for **blind or deaf people**. The idea must be buildable in 2 days by 3 people, and someone other than the user must be willing to pay for it.

Free general-purpose apps already exist: Seeing AI and Be My Eyes for blind users, Live Transcribe for deaf users. So an idea can't win by simply reading text or showing captions. It wins by understanding one Greek everyday situation and acting on it, and by having a paying customer besides the user.

## Candidates

The scores are rough team estimates, not the judges' scores.

| # | Idea | For | Daily usefulness | Originality | Buildable in 2 days | Commercial |
|---|---|---|---|---|---|---|
| 1 | Medicine and product reader | Blind | Very high | Medium-high | High | Strong (EU obligation) |
| 2 | Paperwork assistant ("what does this letter say?") | Blind | High | Medium | High | Medium-strong |
| 3 | Athens bus companion | Blind | Very high | Medium | Medium | Weak |
| 4 | Phone calls with live captions | Deaf | Very high | High | Medium-low | Strong (telecom rules) |
| 5 | Service-counter communication kit | Deaf | High | Medium-high | High | Strong |
| 6 | Accessible course material, AI + human review | Blind / low-vision students | Medium (students only) | High | Medium-high | Universities, publishers |

**Current recommendation: #1, not decided yet.** It's used daily, the safety story is strong ("blind people can't read expiry dates"), the demo is reliable, and there's a buyer with a legal reason to pay. If the team prefers deaf users, #5 is the safe choice and #4 the ambitious one.

### 1. Medicine and product reader (blind)
- **What it does:** point the phone at a medicine box. It reads the name, strength and **expiry date** (which isn't printed in Braille) and summarises the leaflet in plain Greek: how to take it, warnings. It can add a reminder. With barcodes it also covers groceries: product, allergens, expiry.
- **Build:** a phone web app using the camera → AI that reads the photo and pulls out fields → speech output. Groceries can come from Open Food Facts. A Greek medicines database still needs checking.
- **Demo:** two similar-looking boxes. The phone says which is the painkiller and that one has expired.
- **Who pays:** drug companies, which EU law already requires to provide the leaflet in formats blind people can use when patient organisations ask. Also pharmacy chains, and retailers for groceries. Free for users.
- **Risk:** medical safety. Present it as an assistant, not advice, and always state how confident it is.

### 2. Paperwork assistant: "what does this letter say?" (blind)
- **What it does:** photograph a bill, tax letter or bank letter. Instead of reading every line aloud, it answers who sent it, how much, by when, and what you need to do. It then sets a reminder and keeps a spoken archive.
- **Build:** the same pipeline as #1.
- **Demo:** a real electricity bill (ΔΕΗ) gives the amount, deadline and a reminder in 10 seconds.
- **Who pays:** utilities, banks and phone companies wanting "accessible bills" under their own brand, since the EU Accessibility Act covers banking and similar services. A cheap subscription for individual users is a second option.
- **Risk:** generic AI readers can partly do this, so the Greek bureaucracy knowledge has to be visibly better.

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

### 5. Service-counter communication kit (deaf)
- **What it does:** a tablet or second screen at a pharmacy, citizens' service centre (ΚΕΠ), hospital reception or bank. The clerk speaks and the deaf person reads live captions. The deaf person types or taps ready-made phrases, which are shown and spoken to the clerk. It can include a button to book a Greek Sign Language interpreter.
- **Build:** a two-screen web app using Greek speech recognition in the browser plus phrase cards.
- **Demo:** role-play a pharmacy counter.
- **Who pays:** a subscription per counter for public services, pharmacies, hospitals and banks, possibly bundled with a tablet.
- **Risk:** it overlaps partly with free caption apps. The selling points are a product built for the counter, phrases for Greek services, and data privacy.

### 6. Accessible course material, AI + human review (earlier lead)
- **What it does:** upload a PDF, slides or a photo of handwritten notes. AI produces an accessible document: real text, structure, math, and alt-text plus a long description for each figure. Low-confidence figures go to a human review queue, and verified descriptions are reused.
- **Background:** it merges ideas #2 and #3 from the ΕΚΠΑ Accessibility Unit mentor in the mentors' sheet.
- **Why it's no longer the lead:** it's narrower than the everyday direction above.
- **Risk:** it can look like "yet another AI wrapper".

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

- **Chosen idea:**
- **Sub-theme:** (from https://ekpathon.di.uoa.gr/#themes)
- **Why this one:**
- **Decided on / by:**

## One-liner

> For **[users]** who **[problem]**, **[product]** is a **[category]** that **[key benefit]**. Unlike **[alternatives]**, it **[difference]**.

## MVP scope (must work for the demo)

- [ ]
- [ ]

## Out of scope (mention in the pitch as next steps)

-
