# Event brief

Everything we know about ΕΚΠΑthon 2026 from primary sources, as of Fri 27/11 19:30.

**Sources:** the organizers' emails of 26/11 and 27/11 (Στέλιος Ρώτας, forwarded by Βαγγέλης), the event site [ekpathon.di.uoa.gr](https://ekpathon.di.uoa.gr/), the mentors' ideas sheet ("EKPAthon 2026 - Λύσεις Μεντόρων") and the pitch template attached to the 26/11 email.

## What the organizers are really asking for

- **Who it's for.** The site frames the challenge as solving *a real problem of fellow students* with a disability, a learning difficulty or a chronic condition. Most of the mentors' ideas are about university life. A product for everyday life outside the university still fits the 8 sub-themes, but the pitch should show how it helps a student too.
- **Stay strictly on theme.** An off-theme project scores **0 on usefulness (35%)**. Name the sub-theme on the problem slide.
- **New technology is welcome.** The site explicitly encourages AR/VR and LLMs. The second mandatory workshop, however, was "Τι δεν βλέπει το AI στην πράξη" ("What AI doesn't see in practice"). Expect judges to probe where the AI fails, and show how we handle it.
- **Collaboration (10%).** The criterion is that *"all members researched the solution from different fields"* and that it's clear what each member did. Split visibly: tech, user research and accessibility, business.

## Sub-themes (from the site)

1. **Education:** getting around, communicating with teachers, studying and exams.
2. **Work:** getting to and around the workplace, using computers and equipment.
3. **Mobility and navigation:** orientation and accessible routes outdoors, obstacles indoors.
4. **Communication:** covered by alternative channels such as images or text-to-speech.
5. **Entertainment and sport:** for example adapted sport, or music for deaf and hard-of-hearing people.
6. **Independent living:** daily tasks such as cooking, dressing and grabbing objects.
7. **Medication (Φαρμακευτικές Αγωγές):** managing treatment and accessing health information or doctors.
8. **Public administration:** checking and ensuring accessibility of roads, shops and public buildings.

## Judges (8)

Roles below come from the organisers' "Meet our Judges" post on 25/11 ([DIT Coding Club, Instagram](https://www.instagram.com/p/DgK8RryiGCs/)), which replaces the "nothing found" entries from the website. Areas are the post's labels.

| Judge | Area | Role (post) | What else we know |
|---|---|---|---|
| Γιώργος Κουρουπέτρογλου | Digital accessibility | Professor of Informatics, ΕΚΠΑ | ΕΚΠΑ Speech and Accessibility Lab. Co-author of the ATHENA and mATHENA catalogs, so he knows every existing assistive app. Don't pitch something already in them. |
| Βιβή Ρήγα | Digital accessibility | PhD in Informatics, staff of the ΕΚΠΑ Accessibility Unit (ΜοΠρο) | Same unit as mentor Βελισσαροπούλου, whose workshop set the accessibility checklist. Expect WCAG-level questions. Possibly the P. Riga of the mATHENA paper (still unconfirmed). |
| Στέλιος Κυμπουρόπουλος | Accessibility | President of the National Accessibility Authority (now confirmed) | Psychiatrist, wheelchair user, MEP 2019–2024. The lift-fault alerts and the trip planner speak directly to him. |
| Δημήτρης Σηφάκης | Accessibility | President of the Panhellenic Association of the Blind (ΠΣΤ) / disability community | An older ESAMEA document lists him as ΠΣΤ General Secretary, so he may have moved up since. In May 2026 the ΠΣΤ campaigned on banking access for blind people. |
| Γιάννης Βίτσος | Accessibility | Journalist, activist and content creator on LGBTQ+ and disability issues | Blind (pictured with a white cane on the card) and queer. Interned at ERT News's "Προσβασιμότητα" section. Speaks publicly against clichés about disability ("inspiring", "mental strength"). [Upfront](https://upfront.gr/speaker/432157335743/), [SNFCC workshop](https://www.snfcc.org/event/dialyontas-mythoys-gyro-apo-tin-tyflotita-viomatiko-ergastirio-me-stocho-tin-exoikeiosi-gyro-apo-tin-optiki-anapiria/), [reader.gr interview](https://www.reader.gr/video/giannis-bitsos-ta-tyfla-atoma-eroteyomaste-me-ta-matia-tis-psyhis-ayta-einai-mpoyrdes/615588) |
| Νίκη Χατζηχαλεπλή | Accessibility | Director of a secondary-level special education school (ΣΜΕΑΕ) | Nothing else found. Knows teenagers with disabilities and how they get to school. |
| Χρήστος Ντόκος | Entrepreneurship | Director, Marketing Communications @ **Evenly** (the accessibility sponsor) | Nothing else found. Evenly sells live captions and Dialog; position Doko as complementary, not competing. |
| Ιωάννης Πετρόπουλος | Entrepreneurship | Applied AI Research Scholar @ Job Machine | Nothing found on him or on "Job Machine". |

Six of the eight judge on accessibility and two on business. **At least two accessibility judges are blind (Βίτσος, Σηφάκης) and one is a wheelchair user (Κυμπουρόπουλος).** Expect questions on "does this already exist?", "did you ask real users?", "who pays?" and "what happens when the data is wrong?".

### What this panel means for the Doko pitch and demo

- **Make the demo work without sight.** Two judges will not see the screen. Narrate every visual moment of the demo out loud ("a red banner and a vibration: the lift at Σύνταγμα is out"), the way an audio description would, and don't rely on the slide or the clip to carry it. If the demo is a recording, put the narration in its audio and add captions for the deaf-first story.
- **Answer "and blind riders?" before it's asked.** Doko is built for deaf and hard-of-hearing riders, but the same alerts are real text: a screen reader reads the Greek announcement (verified with Orca + Firefox, see [doko-frontend-comparison.md](doko-frontend-comparison.md#platform-coverage)). Say what is tested and what isn't (JAWS, NVDA, VoiceOver and TalkBack are still open). Don't overclaim in front of the ΠΣΤ president.
- **Lead the lift story with Κυμπουρόπουλος in mind.** The trip planner warning that a lift fault breaks a step-free route, and suggesting an alternative, is the clearest "accessible chain" moment. The National Accessibility Authority cares about the whole chain, not one app screen.
- **Respect, not inspiration.** Βίτσος writes against "inspiring" framings of disability. Keep the pitch on rights and independence, avoid "suffer from", "despite their disability" or pity imagery, and use "κωφοί και βαρήκοοι" / "άτομα με αναπηρία".
- **Students.** Χατζηχαλεπλή runs a special-education secondary school, and the site frames the challenge around students. Use a student commuting to DIT (stop 200099) as the persona.
- **Evenly is in the room twice** (Ντόκος as judge, Αποστολίδης as mentor). Say Doko covers the journey between places, where Evenly's captions at a counter or event don't reach, and that the two could work together.
- **AI question.** Πετρόπουλος works in applied AI. Doko uses no AI: alerts come from simulated sensors and rider reports. Say so plainly and explain how bad data is handled (rider reports sit alongside the sensor data).
- **Name coincidence.** The app is "Doko" and a judge is Mr Ντόκος. It's harmless, but be ready for it; don't make a joke of it unless he does.

## Mentors (16) and who to book

At least **6 sessions** with **6 different mentors**, **15 minutes each**, all on **Saturday 28/11**. Book them in the organizers' Google Sheet: see the third email below. **Morning slots must be booked before 11:00 Saturday**, and slots go first come, first served. Hours, free slots and a proposed booking are in [mentoring.md](mentoring.md).

Roles below come from the booking sheet's "Μέντορες" tab, which corrects the website. Note: **Ορφανίδου and Γκούμας both work at Snappi** (award sponsor) and **Αποστολίδης at Evenly** (accessibility sponsor).

| Mentor | Role | Saturday | Book for |
|---|---|---|---|
| Αριάδνη Βελισσαροπούλου | ΕΚΠΑ Accessibility Unit (ΜοΠρο), MSc Special Education. Gave Friday's workshop 1 and wrote 7 of the mentors' ideas. | In person, 11–14 and 15–18 | **Real student needs**, users to test with, a ΜοΠρο pilot |
| Αλέξανδρος Πίνο | ΕΚΠΑ staff, assistive technology and digital accessibility. Co-author of ATHENA/mATHENA. | In person, 11–14 and 15–18 | **"Does this already exist?"**, Greek TTS |
| Εμμανουήλ Ζούλιας | ΕΚΠΑ staff, **Health Informatics Lab, Nursing** | Online, 11–12, 13–14, 15–16, 17–18 | **Medical safety of the medicine reader** |
| Ροδή Ορφανίδου | UI/UX and Accessibility Specialist at **Snappi**. Gave Friday's workshop 2 on AI's blind spots. | In person, 11–14 | **AI failure modes**, accessible UX |
| Νικόλαος Αποστολίδης | Accessibility Analyst at **Evenly**, software engineer | In person, 11–14 | **TalkBack/VoiceOver review**, what Evenly covers |
| Αθανασία Λουκίδου | Accessibility Specialist (Univ. of Macedonia), lecturer in entrepreneurship | Online, 11–14 | Accessibility plus business in one session |
| Θεόδωρος Κρίντας | Founder and CEO of Koubaras Ltd, professor at AUEB | In person, 11–14 | **Who pays, business model** |
| Αλέξανδρος Γκούμας | ESG Analyst at **Snappi Bank**. Gives the 11:00 ESG workshop. | In person, 11:30–14 | ESG plus compliance pitch to companies |
| Γεώργιος Μαρκατάτος | Founder and GM of GM395 | In person, 11–14 | Business model, pitch |
| Ευθύμης Σερπετζόγλου | Founder and CEO of Musubi, innovation consultant | In person, 11–14 and 15–18 | Business model, pitch |
| Μιχάλης Βιταντζάκης | Digital Accessibility Specialist | In person, 11–14 and 15–18 | Second accessibility review |
| Θοδωρής Έξαρχος | AI/ML Engineer | In person, 11–14 and 15–18 | Tech and AI architecture |
| Χριστίνα Ζέρη | Founder and CEO of Perfectaki (accessibility data) | In person, 15–18 | Data sourcing, go-to-market |
| Χρήστος Καρακασίδης | Founder of TheHappyAct, neurodiversity advocate (quiet room) | In person, 11–14 (afternoon unconfirmed) | Tech and business sanity check |
| Βασιλική Ζήση | Museologist and musician, cultural accessibility consultant | Online, 15–18 | User needs (entertainment and culture) |
| Παύλος Πετσάβας | ΕΚΠΑ Pedagogy lecturer (wrote AccessMyStudies and NeuroFlow) | Online, 15–18 (unconfirmed) | Inclusive education |

**All business and sponsor mentors are available only in the morning**, so the morning fills first.

## Third email: mentor booking (Fri 27/11, 20:07)

"ΕΚΠΑthon 2026 - Πρόγραμμα Μεντόρων και Excel Ανάθεσης Συνεδριών σε Ομάδες", forwarded by Βαγγέλης.
- The [booking sheet](https://docs.google.com/spreadsheets/d/1WldYH8Wfn0p-MY6kncSFRpF_dr6thDCZb1vwxOvnszc/edit?usp=sharing): click a mentor's time cell and pick the team name from the dropdown.
- "Run to book": other teams may take the slots. Don't leave it to the last minute. **Morning sessions must be booked before 11:00 Saturday.**
- Again: at least 6 *different* mentors, never the same one twice. It repeats the link to the mentors' ideas sheet.
- **Status at 20:25:** 25 teams registered, 90 of 254 slots booked, 11 teams at 6/6. **simfisemfites is at 6/6, OK.** Our sessions are listed in [mentoring.md](mentoring.md).
- Other team names, for a sense of the competition: VisionAid (probably for blind users), EchoSTEM, Free2Move, Innovaid, FineLife, Mentalists, DITclusion, I.D.E.A., Γλαῦξ, AMMITA and others. None suggests medication.

## Mentors' ideas sheet (full list)

| Mentor | Idea | Sub-theme |
|---|---|---|
| Κρίντας | Technology, innovation, trust and work: AI for inclusion in work and training | Work |
| Βελισσαροπούλου | 1. Smart campus navigation, live obstacles plus reporting | Mobility |
| | 2. Converter for handwritten notes and slides into accessible material | Education |
| | 3. AI alt-text with human verification (crowdsourced) | Education |
| | 4. Greek speech-to-text for lectures, plus plain language and pictograms | Communication |
| | 5. Digital guide for starting university (dashboard, plain language, social stories) | Independent living |
| | 6. Executive-function "coach" and study rooms (ADHD, autism) | Education |
| | 7. Accessibility awareness "badges" | Education |
| Αποστολίδης | 1. Accessible TikTok Live companion app | Entertainment |
| | 2. Accessibility prompts and checks for e-shop builders such as Shopify | Work |
| | 3. Accessible video games in Greek, or an accessibility mod | Entertainment |
| Ζέρη | One tool for outdoor and indoor accessible navigation ("One Tool. One Accessible Journey.") | Mobility |
| Πετσάβας | 1. AccessMyStudies: platform for students' reasonable accommodations | Education |
| | 2. NeuroFlow: work procedures turned into cognitively accessible formats | Work |

Note: **no mentor idea covers sub-theme 7 (Medication).** Many teams will pick from this sheet, so the education and navigation ideas will be crowded.

## Sponsors and organizers

- **Organizers:** DIT Coding Club (students), with the ΕΚΠΑ Accessibility Unit (ΜοΠρο) and ΕΚΠΑ's technology-transfer and innovation unit «Αρχιμήδης».
- **Award sponsors: Nova and Snappi.** The website shows only the Snappi logo. Nova is named in the Coding Club's Discord announcement of 11/11.
  - **Nova** is a Greek telecom operator, relevant to idea #4 (phone calls for deaf users).
  - **Snappi** is Greece's first ECB-licensed digital-only bank, launched in 2025 (Piraeus Bank and Natech joint venture). Its App Store listing declares no accessibility features yet.
- **Accessibility sponsor: Evenly** (by Skymakers). It provides this event's live captions. Its October 2025 sales deck (for ΣΕΤΕ) shows two products:
  - **Connect:** live captions, translation and remote Greek Sign Language interpretation, on site, by QR code or for call centres. At Athens airport since 2014.
  - **Dialog:** websites and documents you can *talk to*. Letters carry a QR code and the customer asks questions about them in natural language, explicitly "for the visually impaired and foreigners".
  - Clients named in the deck: the largest power provider in Greece (52% retail share), the tax and customs authority, and the largest network of diagnostic centres. Its partners include the Hellenic Federation of the Deaf.
  - **So service-counter captions (#5) and "what does this letter say?" (#2) both compete with the sponsor.**

**Who can take part:** anyone over 18 from any department or field (informatics, health, humanities and social sciences, business), per the Coding Club announcement. A health or business person on the team would also help the collaboration score.

## Deliverables: website vs email

- **Website:** (1) the problem, (2) the solution, (3) implementation and demo, (4) market research, business model and implementation plan, (5) the team. If software was built: **source code, an executable and a recording video**.
- **Email of 27/11:** reply to that email with the **PowerPoint file or Canva link** and the **GitHub repo** (if any). Present from our own laptop or phone at our own risk.
- **From earlier notes, not in either email or on the site:** the AI-tools declaration and "what each member did". Keep both. They cost little and help the implementation and collaboration scores.
- **Deadline:** Sun 29/11 at **13:30 exactly**. Send earlier. From 13:30 until our pitch, *any* change to the deck or code means **disqualification**, and it will be checked.
- **Pitch:** **3 min plus 2 min Q&A, strictly.** No extra time for technical failures. Test everything in the pitch room between 13:30 and 16:00.

## The pitch template (9 slides)

16:9 at 20 × 11.25 in. Headings are in "Geom Bold", body text in "Arimo".

| # | Slide | What the template asks |
|---|---|---|
| 1 | Title | Team name |
| 2 | Το πρόβλημα | A *real* problem, beyond what we assume, backed by **data or real testimonies** |
| 3 | Η λύση | What makes it stand out, the innovation, the impact on the user |
| 4 | Υλοποίηση & Demo | How we built it, the architecture and tech, optionally a live or video demo |
| 5 | Η αγορά | Main users or customers, market size, **first target audience** |
| 6 | Επιχειρηματικό Μοντέλο | Revenue model, distribution, funding |
| 7 | Πλάνο Υλοποίησης | Next steps, a simple timeline, what we need, a **first revenue and cost estimate** |
| 8 | Η ομάδα | 3 boxes: name and role |
| 9 | Ευχαριστούμε | — |

Practical notes:
- **7 content slides in 3 minutes is about 25 seconds per slide.** The demo has to be a short clip of about 40 seconds or a very fast live action.
- **The template itself isn't accessible.** The title slide has 18 decorative images and no slide has alt text. Mark the logos as decorative, add alt text to every image we add, and keep the reading order right. The judges will check, because the deck "must be accessible too".
- **The template's body text is 18.7–22.5 pt on a 20-inch-wide slide**, roughly 12–15 pt at normal size. Use **at least 28 pt** for body text.
- **Fonts:** "Geom Bold" may be missing on the presenting machine. Embed fonts or bring a PDF export as a backup, and check it during the 13:30–16:00 test.

## Logistics

- **Registration:** Sat 10:00, Sun 09:00. Bring a student pass or ID.
- **Wi-Fi:** eduroam plus guest codes. Help: [noc.uoa.gr Wi-Fi guide](https://www.noc.uoa.gr/ypiresies/syndesi_sto_diktyo/asyrmati_syndesi_wi_fi). Don't let the demo depend on venue Wi-Fi; use a phone hotspot or a recorded fallback.
- **Live captions (Evenly):** a QR code on site gives live Greek and English captions. You can ask for captions during mentoring too.
- **Discord:** https://discord.gg/8RgdNCm3. Final-submission details were to be announced there. See the Discord section below.
- **Protecting the idea:** the ideas belong to the teams. Optional paid timestamping: [ΟΠΙ](https://opi.gr/xronosimansi/) or [timestamp.gr](https://www.timestamp.gr/). Our public git history already gives a free, rough timestamp.
- **Existing tools:** [ATHENA](https://athena.uoa.gr/) lists free desktop assistive software. [mATHENA](https://mobileathena.uoa.gr/) lists **644** free mobile assistive apps in 49 categories, run by the ΕΚΠΑ Speech and Accessibility Lab. Check every idea against them; see [research.md](archive/research.md).

## Discord (checked Fri 27/11, 20:00)

The ΕΚΠΑthon server has 9 text channels, and almost nothing beyond what the emails already say.
- **#resources:** the same pitch template (pinned) and the mentors' ideas sheet.
  - At 18:52 a participant asked for the **workshop slides**, because some QR codes on them weren't readable. No reply or upload yet.
  - The **mentor-booking Excel** isn't posted either.
  - **Watch this channel** for both.
- **#announcements and #announcments:** both empty so far. Expect the final-submission details there.
- **#rules:** abusive content or harassment, on or off the server, gets the user *and their team* disqualified.
- **#γενικά, #απορίες (questions), #off-topic, #απολεσθέντα-αντικείμενα (lost and found):** empty or chit-chat only.

The DIT Coding Club server's #announcements has the 11/11 launch post. It's the source of the Nova sponsor, the open-to-all-fields rule and the full name of «Αρχιμήδης».
