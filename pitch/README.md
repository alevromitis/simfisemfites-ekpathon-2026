# Pitch

- Put the organizers' template here: `Template Presentation EKPATHON 2026.pptx`, attached to the organizers' email of 26/11.
- Format: **3 min pitch plus 2 min Q&A**. There's no extra time if something breaks.
- The deck has to be accessible too: alt text on images, good contrast, large fonts.

## The template's 9 slides and a 3-minute budget

The template's own instructions per slide are in [../docs/event-brief.md](../docs/event-brief.md#the-pitch-template-9-slides).

| # | Slide | Time | Content |
|---|---|---|---|
| 1 | Title (team name) | 5 s | Team name and a one-line product name |
| 2 | Το πρόβλημα | 30 s | One real person or testimony, plus 1–2 numbers. Name the sub-theme. |
| 3 | Η λύση | 25 s | What it does in one sentence and why it's different |
| 4 | Υλοποίηση & Demo | 50 s | Demo clip of about 40 s (the backup if live fails) plus a one-line architecture |
| 5 | Η αγορά | 20 s | First target users or customers and the market size |
| 6 | Επιχειρηματικό Μοντέλο | 20 s | Who pays and how |
| 7 | Πλάνο Υλοποίησης | 15 s | Next steps, timeline, rough revenue and costs |
| 8 | Η ομάδα | 10 s | 3 people and roles: tech, user research and accessibility, business |
| 9 | Ευχαριστούμε | 5 s | |

That's about 3:00. Rehearse with a timer, more than once.

## Takeaways from workshop 1 (Βελισσαροπούλου)

These come from the mandatory Friday workshop "Αναπηρία και Προσβασιμότητα: Γεφυρώνοντας λειτουργικότητα και ισότιμη συμμετοχή", given by Αριάδνη-Άννα Βελισσαροπούλου of the ΕΚΠΑ Accessibility Unit (ΜοΠρο). The slide numbers are from her deck. The PDF is not in the repo.

### Framing for slides 2 and 3

- **Use the social model** (her slide 4). The barrier is in the environment, not in the rider. Say "Athens transport gives key information only by sound", not "deaf riders can't hear announcements".
- **Tell the problem as her ICF chain** (slides 6–7, "We love ICF"):
  - The impairment is hearing loss.
  - The activity limitation is not hearing the next stop, or why the train stopped in the tunnel.
  - The participation restriction is missing the stop and arriving late to a lecture.
  - Sound-only announcements are the barrier, and Doko is the facilitator.
- **No pity and no heroics.** Her slide 4 criticises the charity and "inspiration porn" models, so don't call riders "brave" or "inspiring" and don't make them objects of pity. The repo has no such wording today. Keep it out of the deck and the voice-over too.

### Lines that fit her framework

- **Against "sticker culture"** (slide 24, which shows static "ΑμεΑ Friendly" badges and Google Maps accessibility checkmarks): "A station labelled accessible isn't accessible today if its lift is broken. Doko shows the lift as it is now, not a badge."
- **The accessible chain** (slides 16–17): if one step of a trip needs hearing, the whole trip breaks. Doko covers each step:
  - at the stop: arrivals;
  - on the bus: the next stop, the doors and the stop request;
  - in the metro: announcements as text and the train's position;
  - leaving the station: lifts and escalators.
- **Universal design** (slides 10 and 12):
  - The information already exists, and Doko makes it perceptible in more than one way (principle 4, perceptible information).
  - Riders choose screen flash, vibration patterns, text size and language (principle 2, flexibility in use).
  - It helps riders who can hear too: in a noisy carriage, with headphones on, and with lifts for prams, luggage and older riders.

### Her final checklist (slide 23), and where Doko stands

| Her question | Doko's answer | Status |
|---|---|---|
| 1. Which specific barrier do you remove? By universal design or by accommodation? Think of **all** possible users. | Transit information that comes only by sound. Deaf and hard-of-hearing riders come first, lift users second, then hearing riders in noise. The sensors give universal design at the source, and the app is the assistive layer for each rider. | Ready |
| 2. What already exists, and how was it evaluated? | [docs/doko-research.md](../docs/doko-research.md) covers this. STASY's sign-language guide is a set of FAQ videos with no live data. STASY's lift page sends no alerts. Bus countdowns already exist in the ΟΑΣΑ app, so the gap is the information given only by sound. | Competitors listed, but no evaluations cited |
| 3. Is the chain unbroken? Can the rider act alone from start to end, following the 7 principles, "even in the instructions for use"? | The Help page explains how to use the station board, test alerts, read offline estimates and report station problems. | Verify the full trip with deaf and hard-of-hearing riders. |
| 4. Did you work with users at every stage? "Nothing about us without us" (representatives and organisations). | Not yet. | **Biggest gap:** we have no testimony from, and no test with, a deaf rider. [docs/doko-research.md](../docs/doko-research.md) already calls this the weakest part of the case. It is also slide 2's best material. |

Her slide 22 names other traps to avoid:
- not telling users the solution exists;
- temporary obstacles and missing maintenance (which Doko's lift alerts address);
- "if the disabled user doesn't like it, they'll reject it";
- "I know better".

## Making the deck accessible

Status of [doko-pitch.pptx](../doko-pitch.pptx) after the 29 November accessibility review ([full review](../docs/accessibility-review.md)):

- Every slide has a unique title in the title placeholder, and text is real text, not pictures of text. Runs are marked Greek (`el-GR`).
- The mascot and the QR code have alt text. The QR alt text names the address it opens. The repeated logo, arrows and phone frame are marked decorative.
- The competition table marks its first row and first column as headers, and its corner cell is named «Υπηρεσία», so screen readers announce each answer with its service and feature. Answers use ✓ Ναι, ✕ Όχι and ● Μερικώς, not colour.
- The deck is black on white. Footnotes are 26 pt on the 20-inch-wide slide, which is about 17 pt on a standard 13.33-inch slide. Main text is 28–32 pt.
- Before presenting, run PowerPoint's Check Accessibility and open the PDF backup. Headings use "Geom Bold", so embed fonts.

## Accessible delivery on the day

- **Σωτήρης in the Q&A.** He is deaf, so turn on live captions he can read during the pitch and the two minutes of questions. PowerPoint's Subtitles (Slide Show > Subtitle Settings, if it offers Greek as the spoken language; test it before 13:30), Live Transcribe on an Android phone, or Evenly's live captions if the sponsor offers them. Ask the organizers before 13:30 whether a Greek Sign Language interpreter is available, and if not, have a teammate type each question on a phone for him. He chooses whether he answers aloud, in writing or through a teammate.
- **Blind judges (Βίτσος, Σηφάκης).** Say what each slide shows; the speaker notes mark these points with ΑΦΗΓΗΣΗ. Say the demo address aloud, since the QR code does not help them, and give it to the jury in writing. Never say "as you can see".
- **Every speaker says their name** when they start, so listeners who cannot see know who is talking.
- **The demo video** is silent. Narrate it live; its Greek description track and transcript are in [demo/](../demo/README.md).
- **Wheelchair access.** Check that the presenter position and any demo phone can be reached and used seated, in case Κυμπουρόπουλος or a teammate wants to try the app.

## Q&A prep (likely questions)

- "Does this already exist?" Name the closest competitors and say why we differ.
- "Did you test with real users? Who from the Deaf community did you work with?" Checklist question 4 above.
- "Is this universal design or a reasonable accommodation?" Both. The sensors make the transport system itself put its information out as text, which is universal design. The app is each rider's own assistive layer, which her +1 principle allows: universal design doesn't exclude assistive devices.
- "Where does the information come from?" The demo uses simulated provider data for arrivals, announcements and equipment status. Riders can report a broken lift or escalator or a station closure, and other riders can confirm or clear it.
- "What happens when the AI is wrong?"
- "Who pays, and why would they?"
- "How is the deck itself accessible?"

Speaker notes are in the deck itself, under each slide.
