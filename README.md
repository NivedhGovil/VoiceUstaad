# Voice Ustaad

**Turning field fixes into shared intelligence.**

> A technician speaks. The shop's verified experience answers. The Ustaad preserves new knowledge. The entire team benefits.

A junior technician asks about a fault aloud, hears the fix *their own shop* has verified, and logs the job in one sentence. Approved fixes, tips and learned words stay with the shop.

Built for the Wispr Flow × Scaler hackathon. Any repair shop can set itself up in four short steps: an appliance or electronics shop, a mobile and computer shop, AC and refrigeration, a garage, an electrician, a plumber, or a trade of its own. A new shop starts with its own people and an empty record; its knowledge grows only from its own jobs and its own Ustaad's approvals.

The people, shop and machines in the original brief (Rohan, Rameshbhai, Vadodara, the LG microwave) are kept as a separate, clearly labelled **demo shop** that can be opened, explored and reset without touching a real shop.

```bash
docker compose up
```

After `git pull`, the same command builds and runs the new version (the compose file always builds from the code in the folder). If a browser still shows the old page, reload it once.

Then open **http://localhost:8080**. A new device opens on the landing page in English (in Hindi on a phone set to Hindi), with the other five languages one tap away in the header: what the app is in one sentence, **Start free: set up my shop**, **Watch the 3-minute demo** (opens the demo shop and runs the guided story), and **Explore the demo shop**. Below that, in plain words and swipe-through cards: why a phone call to the Ustaad loses the answer, what the app does (six cards) beside a real reply worked out by the app's own engine on the demo shop, how a shop starts (three cards), the demo shop's customers and team, the free launch plan (₹0 during the launch phase; the optional Sarvam, internet and WhatsApp services use the shop's own keys and are billed by those companies), a few folded questions, one of which explains the four buttons at the bottom of the app, and **Meet the founders** (Nivedh Govil and Jivesh Govil, see [Founders](#founders)). A **Home** button on every screen returns here, and the language chosen here stays for the whole app. The page shows no user counts, ratings or savings figures, because none have been measured. No `.env` file, no API keys and no passwords are needed, in the app or in onboarding.

Three optional features are off until you switch them on, each with your own key on the server: **Sarvam AI speech to text** for the Bolo button (Hindi, Gujarati, Marathi, Kannada, English and mixed speech; without it the browser's own recognition is used, see [How the voice works](#how-the-voice-works)); **internet answers** (Anthropic web search), see [Internet answers](#internet-answers-optional); and **sending records and receipts by WhatsApp** (WhatsApp Cloud API), see [Sending records by WhatsApp](#sending-records-by-whatsapp-optional). Without a key, each says plainly that it is not set up, and never pretends.

---

## Contents

1. [The problem](#the-problem)
2. [Who it is for, and what it does](#who-it-is-for-and-what-it-does)
3. [Demo for judges: three minutes](#demo-for-judges-three-minutes)
4. [Set up your own shop](#set-up-your-own-shop)
5. [See it in one minute (the demo shop)](#see-it-in-one-minute-the-demo-shop)
6. [What it does](#what-it-does)
7. [How the voice works](#how-the-voice-works)
8. [How an answer is produced](#how-an-answer-is-produced)
9. [Internet answers (optional)](#internet-answers-optional) · [Sending records by WhatsApp (optional)](#sending-records-by-whatsapp-optional) · [The look: built for the workbench](#the-look-built-for-the-workbench) · [The landing page: proof, not promises](#the-landing-page-proof-not-promises)
10. [Run it](#run-it)
11. [Environment variables](#environment-variables)
12. [Architecture](#architecture)
13. [Third-party dependencies](#third-party-dependencies)
14. [Testing](#testing)
15. [Decisions where the brief pulled two ways](#decisions-where-the-brief-pulled-two-ways)
16. [Data handling and privacy](#data-handling-and-privacy)
17. [Wispr Flow](#wispr-flow)
18. [Known limitations](#known-limitations)
19. [Future improvements](#future-improvements)
20. Latest changes, newest first: [Short bullet answers, shop records first, conversation fixes](#latest-short-bullet-answers-shop-records-first-conversation-fixes) · [The internet beside the shop's records; every job to the owner and the Ustaad; delete a shop](#latest-the-internet-beside-the-shops-records-every-job-to-the-owner-and-the-ustaad-delete-a-shop) · [Repair help first, records, the bill by WhatsApp with its status](#latest-repair-help-first-records-that-keep-every-job-the-bill-by-whatsapp-with-its-real-status) · [Internet search with no API; job lists; "what can you do"; dictation 3 s](#latest-internet-search-with-no-api-job-lists-what-can-you-do-dictation-waits-3-s) · [Submission check, the bill to a number, help requests, the heading](#latest-submission-check-keys-envexample-docker-the-bill-to-a-number-help-requests-the-heading) · [Owner reports; trusted after two jobs](#latest-owner-reports-a-fix-is-trusted-after-it-works-on-two-jobs-the-voice-says-what-to-do-first) · [The voice gets to the point; every step says exactly what to check](#latest-the-voice-gets-to-the-point-every-step-says-exactly-what-to-check) · [Corrections and new details change the advice](#latest-corrections-and-new-details-change-the-advice) · [The owner's portal, "not fixed yet", +91 only, bigger text](#latest-the-owners-portal-not-fixed-yet-understood-91-only-bigger-text) · [A machine or part from outside the shop's trade](#latest-a-machine-or-part-from-outside-the-shops-trade-is-understood) · [3 seconds to pause, Bolo inside the box](#latest-3-seconds-to-pause-bolo-inside-the-box) · [English first, no AI captions](#latest-english-first-no-ai-captions) · [Full check against the day's requests](#full-check-against-the-days-requests). The *Prompt N* sections further down are the build's log, oldest first; where a later change replaced an earlier one, the later section says so and wins.

---

## The problem

Rohan, 22, four months into the job, is kneeling in a kitchen in Vasna Bhayli with a dead LG microwave open in front of him. His Ustaad, Rameshbhai, is behind a chiller in Makarpura and cannot pick up the phone. Rohan guesses: an ₹1,800 magnetron. The real fault was a ₹40 diode. The customer will not pay twice, the shop eats the loss, and Rameshbhai's twenty years of instinct stay in his head.

A general AI assistant would hand Rohan a textbook list of five possible faults. It does not know what *this shop* has found on *this machine*.

Voice Ustaad answers from the shop's own verified jobs, as counts:

> **"LG ke aise 11 mein se 9 mein HV diode kharab nikla."**

and when the shop has no record it says so, asks the Ustaad for that machine, and tells Rohan not to change a part until the answer comes.

Speaking is not a feature here; it is the only way in. Greasy hands, a multimeter in one hand, live wiring nearby, and a head full of Hinglish rather than drop-down menus.

**Why an ordinary chat interface is not enough.** A chatbot answers from the internet's average, with no idea what this shop has seen on this machine, and it sounds just as sure when it is wrong. A small shop needs the opposite: answers only from its own confirmed repairs, a plain "no record" when there is none, and a senior person who decides what becomes knowledge. And it needs that by voice, in the language the bench speaks.

## Who it is for, and what it does

**Who it helps.** Small Indian repair businesses: appliance, electronics, mobile and computer, AC and refrigeration, two-wheeler and car, electrical, plumbing, general maintenance. Three people use it: the **junior technician** at the machine, the **Ustaad** (the senior technician whose knowledge the shop runs on), and the **owner**.

**What it does.** Four things, and nothing a general assistant would add on top:

1. **Ask by voice.** Hinglish, Hindi, English, Gujarati, Marathi, Kannada or a mix, by the Bolo button, Wispr Flow dictation, or typing.
2. **Answer from the shop's own experience.** Only from jobs the Ustaad has verified, with the count behind it ("9 of 11 LG jobs"), the safety line first, who approved the fix, and the jobs themselves one tap away. No record: it says so and offers the Ustaad.
3. **Preserve expertise.** A new fix or answer becomes shop knowledge only on the Ustaad's explicit "yes". He can also send it back with a question first.
4. **Complete work by voice.** One sentence logs the job, bill, account entry and warranty. Spoken commands show records and change them ("mark this job as completed", "Shah ji ne UPI se pay kiya"), each change read back and done only on "yes".

**Key features**

| | |
|---|---|
| Voice-first screen | Big Bolo button, live level and timer, the transcript to review and correct before it goes, Record again, replay of every reply |
| Spoken commands | "Mere khule job dikhao", "pichhla LG microwave repair dikhao", "LG microwave mein sabse common dikkat", "is mahine kitne job hue", "Nish ne kitne job kiye", "sabse zyada job kisne kiye", "baaki payment dikhao", "mera fix approve hua?", "approval ke liye kya baaki hai"; by role, from the records, with a results card that opens Records |
| Answer provenance | Every answer's source is kept: verified shop experience, the Ustaad's approved answer, no verified record, from the internet (optional). On the technician's screen it is a small silent icon tag on the card (the words for a screen reader and on hover), never said or written in the reply; the records and the Ustaad's review show it in full. The evidence line, its scope (brand or machine), the approver, and a lifecycle strip: asked → shop record searched → sent to Ustaad → reviewed → approved → available to all |
| Ustaad desk | What is waiting, recent decisions, knowledge gaps, the questions asked most, the team this month, search; a review card with what else was observed, what was not stated, and the shop's record for that fault; Approve, Reject, or Ask for more info |
| Records Portal | All jobs, Verified knowledge, **Knowledge map**, Pending approvals, Technicians, Finance, **Customers**, Shop dictionary; search, filters, date ranges, sorting, detail pages; every figure from one stats module, and the job tiles follow the filters |
| Shop Knowledge Map | Machine → fault → fix → the jobs, technicians and approver behind it, or part → where it fixed things; verified and waiting jobs counted apart; built from the shop's own jobs |
| Owner impact | Jobs completed, open, verified fixes, questions answered from shop knowledge vs. sent to the Ustaad, repeat visits, busiest technicians, commonest faults: counted, never estimated. Time saved is not shown, because it is not measured |
| Guided story | Fifteen acts in the demo shop, on the real app: the problem, a spoken question, the shop's answer, a gap, the Ustaad's decision, the knowledge kept, another technician benefiting, the job finished, the WhatsApp bill, the account and warranty, the two common causes, "it worked" saving the job, the internet search, the Ustaad's view of his team, and the language and text settings |
| Any shop | Four-step onboarding, nine shop types, the shop's own equipment and words, several shops per device, a labelled demo shop that resets on its own |

## Demo for judges: three minutes

```bash
docker compose up
```

Open **http://localhost:8080** (a phone-sized window, or full desktop: on a wide screen the dashboard sits beside the conversation).

1. **Explore the demo shop** (marked *Sample data*). Every person, job and record in it is sample data, and a banner says so on every screen.
2. Tap **Guided story** in the banner. It resets the demo (never a real shop) and walks eleven acts. Each act has one button that does one visible thing in the real app: switch person, open Records, or send a sample line, which the conversation labels **Sample** (never shown as heard speech). Speak or type the line yourself instead if you like. An act is ticked only when the records show it happened.
3. **Act 1** is the core idea: Rohan asks by voice and the green box says *"Shop ke 11 milte-julte verified job mein se 9 mein yahi nikla"*, who approved the fix, and **Kyun? 11 job dekho** lists the jobs.
4. **Act 2**: the IFB microwave sparking is not in the shop's records, so the app does not send it straight to the Ustaad: it gives causes two at a time (up to three rounds, with one question after the first), and offers Rameshbhai only when they are used up (the story's button answers "Nahi bana" for you). **Act 3**: Rameshbhai approves Rohan's proposed fix and answers the sparking question. **Act 4**: Imran asks the same thing later and gets Rameshbhai's answer at once; it is in Records too. *One technician's experience becomes knowledge the whole shop can use.*
5. Then try: **Records → Gyaan ka naksha** (the Knowledge Map); log in as **Owner** (Hasmukhbhai) for the impact panel; say *"is hafte kitne job poore hue"*; on the Ustaad screen tap **Aur jaankari maango**.
6. **Demo band karo** leaves the demo; **Set up my shop** starts a real, empty shop.

## Set up your own shop

On the welcome page choose the language for the screens, then **Set up my shop**. A progress bar shows the step. Fields marked *optional* can be skipped and filled in later in **Settings**; a missing required field is named before you can move on.

1. **Your shop.** Shop name, owner's name, city or area, and the shop type: Appliance repair, Electronics repair, Mobile and computer repair, AC and refrigeration repair, Automobile and two-wheeler repair, Electrical repair, Plumbing, General maintenance, or Other (with your own name for it). Optionally: the street or landmark, what you repair, a contact number, the shop's language, and the currency (₹ by default). The shop type sets the equipment the app expects; you can untick what you do not repair and add your own.
2. **Your Ustaad.** The senior person who verifies fixes and answers questions: name, role (for example "Head technician"), language, and an optional contact.
3. **Your technicians.** As many as you like: full name, language, and optionally experience and role (junior, senior, apprentice, or your own). More can be added later.
4. **Check and confirm.** A summary of all three, each with an **Edit** button. **Confirm and start** saves the shop and opens its dashboard.

What you typed is kept while you fill it in, so a refresh mid-way does not lose it. Once the shop is saved, a refresh opens the shop, never onboarding again.

From then on every name the app says or shows is your shop's: the dashboard greets the person using it, a question nobody has answered becomes `Jo tareeke the, sab dekh liye. Ab Imranbhai ko bhej doon?` if your Ustaad is Imranbhai, and the bill carries your shop's name and city. The new shop has **no sample buttons, no seeded jobs and no fixes**: until your own Ustaad approves something, the honest answer to every question is that there is no record yet, and the question goes to them. The brief's evidence rule holds: a fix is offered as an answer once at least three verified jobs share the machine and the fault (an answer the Ustaad gave to a question is offered at once).

Several shops can live on one device, each in its own storage. **Menu → Switch or add a shop** returns to the welcome page; **Settings → Shops on this device** lists them.

## See it in one minute (the demo shop)

On the welcome page tap **Explore the demo shop** (it carries a *Sample data* label, and a banner stays on every demo screen). The login page asks who you are: leave **Technician** selected, choose **Rohan** from the list and tap **Shuru karo**. Under his name the page shows which Ustaad he turns to for each machine (Mukeshbhai for fridges, Rameshbhai for everything else); leave those as they are.

You are now Rohan, on the Technician screen. Every scripted line has a **sample button** (the row above the text box, and **Menu → Demo guide**). A sample is always labelled *Sample*, so it is never mistaken for real speech.

| # | Who | Say (or tap the sample) | The app replies |
|---|-----|-------------------------|-----------------|
| 1 | Rohan | `LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.` | `LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.` |
| 2 | Rohan | `Diode theek hai.` | `Toh magnetron check karo. 11 mein se 2 baar wahi nikla.` |
| 3 | Rohan | `Microwave nahi chal raha` | `Display band hai, ya light chalu hai par garam nahi ho raha?` |
| 4 | Rohan | `IFB microwave mein sparking` | `Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?` |
| 5 | Rohan | `Yes` | `Bhej diya. Jawab aane tak part mat badlo.` |
| 6 | Rohan | `LG microwave, heating issue, HV diode badla, 350 rupaye.` | `Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?` |
| 7 | Rohan | `Yes.` | `Ho gaya. Bill tayyar hai.` and four tiles: WhatsApp bill, hisaab & warranty, skill log, diagnostic card |
| 8 | Rameshbhai (tap **Ustaad**) | — | `Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?` |
| 9 | Rameshbhai | `Yes` | `Pakka ho gaya.` |
| 10 | Rameshbhai | `HV fuse bhi check karna` then `Yes` | `Tip: HV fuse bhi check karna. Yes ya no?` then `Pakka ho gaya.` |
| 11 | Rameshbhai | — | `Rohan ka sawaal: IFB microwave mein sparking.` |
| 12 | Rameshbhai | `Mica sheet jal gayi hogi, badal do` then `Yes` | `Jawab: Mica sheet jal gayi hogi, badal do. Yes ya no?` then `Pakka ho gaya. Rohan ko bhej diya.` |
| 13 | Rohan (tap **Technician**) | — | `Jawab aa gaya. IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do` |

More to try:

| Say | The app replies |
|-----|-----------------|
| `haan` or `hmm` at any "Yes ya no?" | `Yes ya no boliye.` Nothing is saved. |
| `No` to a job | `Kya galat hai: machine, part ya paisa?` then it re-asks only that. |
| `LG microwave, heating issue, HV diode badla, 3500 rupaye.` | `₹3,500 ya ₹350?` |
| `Naya shabd: pankho matlab fan` | `Pankho matlab fan?` After `Yes`, "pankho" works for everyone. |
| `Samsung microwave, garam nahi ho raha, megnetron badla, 2400 rupaye` | `Magnetron bola?` After `Yes`, the shop remembers "megnetron". |
| `LG microwave garam nathi thatu` / `LG microwave not heating` | The same answer as step 1. One symptom, three languages. |
| Noise twice (`khrrr… shhh…`) | `Suna: "khrrr… shhh…". Par machine ya dikkat samajh nahi aayi…` then tap buttons: machine, symptom. "Phone paas laakar" is said only when the microphone level was measured and was weak. |

**Counts are real.** After you save the job in step 7, step 1 honestly answers "12 mein se 10". **Menu → Demo data reset** (or **Settings → Reset the demo data**) restores the script and returns you to the login page. It replaces only the demo shop; a real shop on the same device is not touched.

**The Ustaad varies by product.** Ask `Samsung fridge se awaaz aa rahi hai` and the line becomes `Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?`; the question lands in Mukeshbhai's queue, not Rameshbhai's.

**The owner's page.** Log out (tap the name at the top, then **Logout**), choose **Owner** and **Hasmukhbhai**. A fourth tab, **Settings**, lets him add a technician or an Ustaad and say which Ustaad covers which machine. The new name is on the login page at once.

The table above is the app as it starts, with no key. With [internet answers](#internet-answers-optional) switched on, step 4 first says `Ek pal, dekh raha hoon.` and the line in step 4 follows only if the internet does not help.

## What it does

**Welcome and onboarding**

- A device with no shop open shows the welcome page: set up a shop, explore the demo, or open a shop this device already holds.
- Onboarding is the four steps [above](#set-up-your-own-shop). It asks for no API key and no password.

**Dashboard** (Home)

- The shop's name and city, a greeting for whoever is using it, the shop's Ustaad (or Ustaads, with the machines each covers), the team, questions still waiting for the Ustaad, and the most recent jobs. The **Bolo** button stays the main control; once a conversation starts the dashboard folds into one line above it.

**Login**

- The app opens on a login page. Choose Technician, Ustaad or Owner, pick your name from the list, and start. There is no password: it is a name list for a shop's shared phones, not a lock.
- A technician sees, under his name, his Ustaad for each machine. The list is filled in from the shop's own (set by the owner) and he can change any line. His choices are remembered.
- An Ustaad sees which machines he covers.
- Tapping the name at the top switches person without going back to the login page; **Logout** there returns to it.

**Technician screen**

- One big **Bolo** button, live transcription, and a status line that always says whether the app is listening, about to send, working, or speaking.
- Every reply is spoken *and* shown. Every question has big tap buttons for its valid answers.
- An answer card under each reply: the safety warning first, the fix to check first, the count (`9 of 11 LG jobs`) with one dot per job, Rameshbhai's tip, the usual bill, and **"Kyun? 11 job dekho"**, which lists the eleven job records the count comes from.
- Under each thing you say, **Samjha** chips show what was understood: machine, brand, symptoms, fix, amount.
- One sentence logs a job. Missing pieces are asked for one at a time; nothing already said is asked twice.

**Ustaad screen**

- Only what is new reaches an Ustaad, and only for the machines he covers: fixes nobody has approved for that fault, and questions the records could not answer. A fridge question goes to Mukeshbhai and a microwave question to Rameshbhai. Each is read out with the technician's original words.
- He says "yes" or "no", and only that word decides: "pakka hai", "No problem, sahi hai" or "yes, ye galat hai" get `Yes ya no boliye.` A tip or an answer is read back and saved only on "yes".
- An approved fix is available to every technician at once. A rejected fix is kept on record as rejected and can never reach an answer.
- **A fix that did not hold comes back to him.** Two repeat visits against a fix, or a tap on "Dobara check karwao" in Records, return it to his queue: `Dobara check: Fan, dheere chal raha hai, capacitor badla. Is par 2 baar customer wapas aaya. Abhi bhi pakka hai? Yes ya no?` While he decides, the fix keeps its place and its counts, and every answer that names it says so aloud: `… LG ke aise 11 mein se 9 mein HV diode kharab nikla. Is fix ke baad 2 baar customer wapas aaya, Rameshbhai dobara check kar rahe hain. …` His "no" takes it out of every answer.

**Records Portal**

Six sections, one search box that works across them (spelling and script do not matter: `phuse` finds fuse jobs), filters for machine, brand, person, status and date (today, 7 days, 30 days, or your own range), and a row of totals counted from the shop's records. Every row opens a detail page.

- **All jobs.** Job ID, bill number, machine, brand (the model is shown as not recorded, because the app does not ask for it), the reported problem in the technician's own words, the diagnosis (and the verified fix it matched, if any), the repair, parts with their list price, technician, date and time, status, amount, payment and knowledge status. From a job: its bill, hisaab entry, diagnostic card, the technician's profile, and the knowledge record it belongs to.
- **Verified knowledge.** Approved fixes by default; rejected ones on request. Each shows the machine, fault, fix, brands, the number of completed jobs with it, who first reported it, who approved it and when, the tip, and the supporting jobs. The Ustaad's answers to questions are listed here too.
- **Pending approvals.** Open questions, fixes sent back (customers came back, or by hand) and fixes logged with no fault named (a fix that worked on a job with a known fault never waits here: it is a trial, trusted after a second job), each with the technician's original words, what the app understood, the job, and whose decision it is. Only the responsible Ustaad gets **Approve** / **Reject** (or **Answer**); this uses the same path as their spoken "yes" or "no". Everyone else sees whose decision it is.
- **Technician records.** Per person, all computed from their records and nothing else: jobs completed, verified and awaiting approval, questions asked, the equipment they have worked on, the repairs they have done, verified skills, month by month activity, and recent jobs and questions.
- **Financial records.** Each bill with its amount, payment mode and warranty, filterable by payment (including "not recorded"); totals billed and still due; part cost only where the shop's price list has one. Nothing is filled in that nobody recorded.
- **Shop dictionary.** Every word the shop taught: the word, its meaning, the script it was said in, the other ways it is said, when and by whom it was added. The owner or an Ustaad can change the meaning or remove it; anyone can add one.

The pilot's own measures, recorded by the product, stay at the top of All jobs: jobs logged by voice, and repeat visits (the count, with the rate per 100 jobs that the concept note names as its main signal). A repeat visit is recorded on the job it follows. Records seeded in the demo shop carry a *Sample* chip.

**One spoken job, four outputs** (all four are views of the same job record, so they cannot disagree)

1. **WhatsApp bill** with a `wa.me` link, and a `upi://pay` link when the shop has set its UPI ID.
2. **Hisaab & warranty entry.** Payment mode and warranty are recorded only when someone says or taps them.
3. **Skill log line** for the technician, marked verified or awaiting approval.
4. **Diagnostic card** with the fix, the evidence count and the tip; copy or share.

**Settings (the owner)**

- **Shop details:** name, city, street or landmark, shop type (or your own trade name), services, contact, currency, language and UPI ID.
- **Equipment:** tick the machines the shop repairs, and add the shop's own equipment, parts, brands and faults by name, with other ways people say them. They are understood in speech at once, in this shop only. A name the app already knows is refused, so one phrase never means two things.
- **Shop dictionary**, **demo data** (open it, or reset it without touching this shop), and **shops on this device** (switch, set up another, or remove one with all its records).
- The owner adds a technician (name, language, role, experience, contact) or an Ustaad (also the machines they will cover). They are on the login page at once.
- One list says which Ustaad covers which machine. Questions and new fixes follow it; a technician can still choose differently for himself at login.
- A person can be edited or removed. Someone removed is no longer offered at login; their past jobs and approvals stay, and the machines an Ustaad covered pass to another Ustaad, as does a machine unticked on his card. Waiting questions and waiting fixes move with the machine. The shop always keeps its owner, at least one Ustaad and at least one technician: the last of either cannot be removed or turned into the other.

**Who a question goes to.** For a given machine: the technician's own choice at login, else the shop's list, else his general Ustaad, else any Ustaad. Every line that names an Ustaad uses that name: `Jo tareeke the, sab dekh liye. Ab Mukeshbhai ko bhej doon?`

**People and languages.** Each person has a name, a language and, for technicians, an Ustaad per machine; interface, replies, warnings, questions, bills and receipts follow that language. Six languages: **Hinglish, Hindi, English, Gujarati, Marathi and Kannada**, chosen at onboarding, in Settings for each person, and in each person's profile. See [Six languages](#six-languages).

### Six languages

- **One language for the whole device.** The language chosen on the landing page (or later in the header, or in one's profile) is kept on the device and used everywhere: every screen, every person (switching from Rohan to Rameshbhai does not switch the language), every reply, bill, demo line and internet answer, and after a reload. Each choice names its script: *Hinglish (Hindi, ABC)* is Hindi in English letters, *हिन्दी (देवनागरी)* is Hindi in Devanagari. Only a technician's own recorded words stay as they were said, marked as what the technician said. `e2e/languages.spec.ts` chooses each language once on the landing page and checks the login, home, Records (every tab), Settings and Ustaad screens, a reload and the landing page again, failing on any sentence from another language.
- **One translation system.** Interface text lives in `src/i18n/ui*.ts` (Hinglish, Hindi, English) and `src/i18n/locales/{gu,mr,kn}/ui.ts`; replies in `src/i18n/messages.ts` and `src/i18n/locales/*/messages.ts`; machine, fault and part names in `src/i18n/locales/*/labels.ts`. Newer strings are written in all six at once (`src/i18n/ui7.ts`). TypeScript refuses to build if a Gujarati, Marathi or Kannada table misses a key, and `src/i18n/locales/complete.test.ts` checks every string, reply and catalogue label again at run time.
- **Technical terms stay as technicians say them.** Part and brand names such as HV diode, magnetron, PCB, UPI and WhatsApp are kept in English inside the other languages; the confirm words stay **Yes / No** in every language, as the brief asks.
- **Every screen.** `e2e/languages.spec.ts` opens the technician screen, every Records tab, Settings and the Ustaad screen in each of the six languages, and fails if a single Hinglish interface sentence is left on screen or the language's own script is missing. A live answer button follows the person's language even if its question was asked before they switched.
- **Speaking.** Replies are spoken with a voice for that language when the phone has one (`gu-IN`, `mr-IN`, `kn-IN`); Marathi falls back to a Hindi voice, which reads Devanagari. If no voice can read the script, the reply is shown only as text and a banner says which voice to add, rather than reading it out wrongly.
- **Listening and understanding.** The microphone can be set to Gujarati, Marathi or Kannada too; with Sarvam, **Auto** detects the language of each recording. The parser reads Marathi (Devanagari) and Kannada script as Sarvam returns them, code-mixed with English part names: machines and brands, parts, faults, negation (नाही, ಇಲ್ಲ, and Kannada verbs with the negation built in such as ತಿರುಗುತ್ತಿಲ್ಲ), fixes done and advised (बदलला, ಬದಲಾಯಿಸಿದೆ), yes/no/cancel, money and warranty words, and amounts in words (साडेतीनशे, ಮುನ್ನೂರೈವತ್ತು), plus case endings stuck to a word (मायक्रोवेव्हमध्ये, ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ). Words that would collide with Hindi or Gujarati meanings (Marathi होत read as "hot", गळती as गलती) are matched by exact spelling only or left out; `src/nlu/marathiKannada.test.ts` covers them. Every demo sample line exists in all six languages and is tested to mean the same thing in each. Known gaps: a bare Marathi हो is not taken as yes (होय is), bare गळत reads as "galat", Marathi advice बदला reads as "replaced", and the non-appliance trades have no Marathi or Kannada words yet.
- **The demo is in the chosen language too.** There is no recorded demo video: the guided story and the demo guide drive the real app, so their titles, steps, sample lines (in all six languages), replies and spoken narration (the app's own voice for that language) follow the chosen language. Nothing English is left in a Marathi demo except kept technical terms and the records' quoted speech.
- **Who wrote them.** The Gujarati, Marathi and Kannada text was written for this build and has not yet been reviewed by native-speaking technicians; corrections go in the locale files.

## How the voice works

### What was wrong: why it kept saying "bring the phone closer"

An audit of the first voice build found that the line `Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.` had nothing to do with the microphone:

1. **It was the parser's "I don't understand", not an audio measurement.** The brief scripts that line for any question or job "with neither machine nor symptom". So every sentence with an unknown word, every slightly misheard transcript, and every instruction such as "Check the capacitor, but first verify the power supply" was answered with "bring the phone closer". The app never measured the microphone at all.
2. **Empty sessions got the same line.** When the browser's engine ended with no words (its own "no speech" timeout, a ten-second watchdog, or Android stopping at the first pause), an empty line was sent, and it got the same "closer" reply.
3. **Speech was cut and sent too early.** On Android the engine stops at the first pause; the app then sent whatever had been heard two seconds later, with no chance to read it. Half a sentence became a turn.
4. **Errors were mislabelled.** "No speech" and "aborted" showed "the mic did not start", and every unknown engine error looked the same.

There was no audio upload, MIME type, sample rate or threshold involved: the first build never touched the audio. The browser's engine did all of it.

### Sending by itself after 3 seconds of quiet

The Bolo button no longer needs a second tap. After the person has spoken, **3 seconds of quiet** end the recording and send it for transcription (it was 1 second for a while; it is back to 3 so a technician can pause to look at the machine or think mid-sentence without being cut off). A countdown ring shows *Sending in 3 s · speak to keep going*, and it starts again whenever the person speaks. The quiet is measured on the recorded audio itself (`src/voice/audio/recorder.ts`: speech is sound above the background level heard so far), and the countdown only starts once real speech was heard, so silence before speaking, a click or a cough never sends anything. A recording with no speech is not sent at all. The words come back for review on the send button (with its own short countdown) before the line is sent, so they can be corrected; Stop sends at once; Retry is kept. With the browser's own engine, the same 1 second runs from its last words, and any sound above the background restarts it. Browser tests play real clips into Chromium's microphone: a 6.3 s sentence is sent about 1 s after it ends without tapping Stop, a 0.6 s breath shows the countdown and then cancels it when speech resumes (the whole clip is sent once), a 1.5 s pause sends the first sentence on its own, and Home during a recording asks first.

### What changed

- **"Bring the phone closer" only after a measured weak level.** The app now measures the microphone (RMS level of every 50 ms, the room's background level, how long sound stood above it) in `src/voice/audio/analyse.ts`. Each unusable line gets its real cause, in Hinglish, Hindi and English:

  | What happened | What the app says |
  |---|---|
  | Speech present but very quiet, measured (below −48 dBFS after the browser's gain control) | The brief's `Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.` |
  | Only the room's own sound | `Koi bolta hua sunai nahi diya. Bolo dabao aur dobara bolo.` (I couldn't detect speech.) |
  | No signal at all | `Mic se koi awaaz nahi aayi. Dekho mic band ya dhaka toh nahi hai…` (muted or covered) |
  | Loud background, speech hardly above it | `Peeche shor bahut hai…` (background noise) |
  | Speech present, but the engine returned no words | `Awaaz aayi, par shabd saaf samajh nahi aaye…` (heard you, couldn't understand) |
  | No words, and nothing could be measured (e.g. Android) | `Koi shabd nahi mila. Dobara bolo, ya likh do.` |
  | A tap and an immediate stop | `Recording bahut chhoti thi…` (too short) |
  | Words, but no machine or fault in them | `Suna: "…". Par machine ya dikkat samajh nahi aayi…`, showing what was heard so it can be corrected (typed text gets its own wording) |
  | Permission refused, no microphone, microphone busy, offline, network, timeout, service down or busy, key rejected, no credit, daily limit, unsupported format | Each its own message in the dock; **Record again** where a retry can help |

  After two unusable lines the tap buttons still take over, as the brief asks.
- **Nothing with sound in it is thrown away.** A recording is held back from the speech service only when it is too short to hold a word or has no signal at all. Weak and noisy recordings are sent.
- **Review before sending.** Tap **Bolo**, speak, tap **Ruko** (or pause for three seconds). The words appear in the box for review, with a four-second countdown, **Record again** and **Send now**. Touching the words stops the countdown, so they can be corrected; a transcript the engine itself marked as unsure never sends on its own. Typed text still sends two seconds after the keys stop, as the brief says; dictated text (voice typing, Wispr Flow) waits three seconds, like the microphone.
- **Android no longer cuts a sentence at the first pause.** The engine is started again, keeping what was heard, until the person taps Stop.
- **Raw and tidied transcripts are kept apart.** Each spoken line stores exactly what the engine returned (`heard.raw`) beside what was sent. The tidied text only rejoins names the engine split (`L G micro wave` → `LG microwave`), applies spelling corrections the shop confirmed (`megnetron` → `magnetron`), and writes Indian digits as 0–9 (`src/nlu/normalizeTranscript.ts`). Nothing is translated or added. **Original transcript** under a line shows the raw text, which engine heard it, and whether it was edited.
- **The shop's speech terms.** Records → Dictionary → *Words for speech recognition*: the owner or an Ustaad adds parts, brands and abbreviations (`thermistor`, `PCB`, `HV diode`). They are offered to the engine first, before the trade's own parts, brands and machines.
- **Spoken replies** skip web addresses, code and markup symbols, and stop after five sentences (the safety line always comes first, so it is never the part cut). Every reply has a replay button. An English voice says **"Ustaad" the Indian way** (spoken as "Oostaad", shown as "Ustaad"), and prefers an Indian English voice (en-IN) when the phone has one. In every other language the word is written and spoken in that language's script (उस्ताद, ઉસ્તાદ, ಉಸ್ತಾದ್).

### The engines

| Job | What is used | API key |
|-----|--------------|---------|
| **The Bolo button, primary** | **Sarvam AI, Saaras v4** (`saaras:v4`), through this app's server (`POST /api/transcribe`, `server/transcribe.mjs`). The page records the audio itself (`src/voice/audio/recorder.ts`: mono, echo cancellation and gain control on, Opus in WebM/Ogg or AAC in MP4, whichever the browser can record, nothing converted) and the server forwards it with `mode=codemix`, the language, word timings and up to 50 shop terms as `keyterms`. | `SARVAM_API_KEY`, on the server only |
| **The Bolo button, fallback** | The browser's own **Web Speech API** (`SpeechRecognition`). Used when no Sarvam key is set, or when the browser cannot record audio. Several guesses per stretch, the shop's words as a phrase list where the engine takes one. | None |
| **Dictation into the text box** | **Wispr Flow**, or any keyboard microphone. The box is always ready; the line is sent three seconds after the text lands (the same quiet as the microphone). | None in this app |
| **Spoken replies** | The browser's own voices (`speechSynthesis`): a Hindi voice for Hinglish and Hindi, an English voice for English. | None |
| **Understanding** | The rule-based parser in `src/nlu`. No language model. | None |

The engine in use, and whether it is the primary or the fallback, is on **Menu → Voice status**, with the reason when Sarvam is off. The two are not presented as equally accurate.

**Why Sarvam.** It was chosen for this use, not for popularity: one model covering Hindi, Gujarati, English and 19 more Indian languages; a code-mix mode that keeps English words in English and Hindi or Gujarati words in their own script, which is how technicians speak (`मेरा phone number है`); language detection per recording (`language_code=unknown`), so mixed speech is never forced into one language; shop terms as hints; a 30-second synchronous REST endpoint that suits short workshop lines. The request and reply follow Sarvam's official SDK (`sarvamai` 1.1.23 on npm, which documents the endpoint, fields, languages, formats, limits and error codes). Sarvam's documentation site could not be reached from the build environment.

| Option | Hindi / Gujarati / mixed | Key | Cost (as listed when checked) | Verdict |
|--------|--------------------------|-----|------|---------|
| **Sarvam Saaras v4** | 22 Indian languages and English; code-mix mode; detection | Yes | about ₹30 per hour of audio | **Primary.** |
| Deepgram Nova-3 | Multilingual code-switching includes Hindi; Gujarati supported as a single language, not documented inside the mixed mode | Yes | per minute | Good; weaker for Gujarati-English mixing. |
| OpenAI transcription | Strong Hindi; Gujarati and Indian code-mixing less documented | Yes | per minute | Possible later. |
| Google Speech-to-Text v2 | `hi-IN`, `gu-IN`, `en-IN` | Yes (service account) | per minute | Heaviest setup. |
| Bhashini | Indian languages | Yes, after approval | free tier for trials | Approval wait. |
| Browser Web Speech API | One language per recording; Hindi mode returns English words mixed in | No | Free | **Fallback.** |

### Languages

| | Sarvam (primary) | Browser (fallback) |
|---|---|---|
| Hindi, Hinglish | `hi-IN`, or detected; codemix output | `hi-IN` |
| Gujarati, Gujarati-English | `gu-IN`, or detected; codemix output | `gu-IN` |
| Marathi | `mr-IN`, or detected | `mr-IN` |
| Kannada | `kn-IN`, or detected | `kn-IN` |
| English (Indian) | `en-IN`, or detected | `en-IN` |
| Mixed in one recording | Yes: **Mic: Auto** (the default with Sarvam) detects the language of each recording | No: one language per recording; tap the **Mic** chip to change it |

The interface language (any of the six) and the listening language are set separately, per person. The parser reads Roman, Devanagari and Gujarati script, so codemix output needs no translation.

### Spoken replies: said like a person, in each language's own voice

Replies are no longer read out as written. Before speaking, each reply goes through a spoken layer (`src/voice/talk.ts`): an answer opens the way a person would (*"Achha Rohan, suno."*, *"Haan ji, dekho."*; in English *"Okay, listen."*; in Gujarati *"સારું, સાંભળો."*; the person's first name about one reply in three), a list is said as *"pehli baat… doosri baat…"* instead of "1) 2)", asides in brackets, slashes and "₹" are not read out, ranges are words ("1 se 5 minute"), and an answer from the shop's records ends with an invitation (*"Karke dekho, phir batana."*). Only fixed, harmless phrases are added, so the advice never changes; the screen keeps the written reply. The Hindi phrases are everyday Delhi speech, and no phrase uses a first-person verb, so they fit a male or a female voice.

**Voices.** With `SARVAM_API_KEY` set, replies are spoken by Sarvam's Bulbul voices through this app's server (`POST /api/speak`, `server/speak.mjs`; the key stays on the server), one conversational voice per language: Hindi (`amit_hi_conversational`), Hinglish (`shubh_enhi_companion`, a Hindi-English voice), Indian English (`dev_en_conversational`), and native Gujarati, Marathi and Kannada voices, so each language is heard in its own region's accent. Sarvam's catalogue names voices by language and style, not by city, so "a Delhi accent" for Hindi means its conversational Hindi voice; any voice can be changed in `.env`. A line already made is kept and reused, so common lines cost one request. On any failure the phone's own voice speaks instead (Indian English `en-IN` for English, `hi-IN` for Hindi and Hinglish, and each language's own voice for Gujarati, Marathi and Kannada where the phone has one), and after three failures in a row the app stops asking the server for that visit. The request follows Sarvam's official SDK (npm `sarvamai` 1.1.23) and is tested against a stand-in; it has not been run against Sarvam itself here (no key was available). What leaves the device: the words of the reply, sent by the server to Sarvam.

### Setting up Sarvam

1. Get a key from Sarvam AI (dashboard.sarvam.ai).
2. Put it in `.env` next to `docker-compose.yml`: `SARVAM_API_KEY=…` (see `.env.example`; optional: `SARVAM_STT_MODEL`, `SPEECH_DAILY_LIMIT`, `SARVAM_BASE_URL`).
3. `docker compose up --build`. The server log says `Speech to text: Sarvam AI saaras:v4 …`, and **Menu → Voice status** shows Sarvam *In use*.

The key never reaches the browser; the page only learns that Sarvam is on. Each recording is up to 28 seconds (Sarvam's REST endpoint takes under 30); a longer one stops at the limit and says so. `SPEECH_DAILY_LIMIT` (default 2,000 recordings a day) caps the bill. What leaves the device: the recording and the shop's speech terms, sent by the server to Sarvam. No names, customers or amounts are added to it.

### Limits, stated plainly

- **Sarvam has not been called for real.** No Sarvam key was available while this was built, so no real recording was ever transcribed by it, and no accuracy, latency or cost was measured. What was tested: the server's request against Sarvam's documented shape and every documented error, with a stand-in (`server/transcribe.test.ts`, 18 tests).
- **The Sarvam recording path in the browser is finished and tested end to end**, against a stand-in for Sarvam's API: `e2e/speech.spec.ts` (13 tests) plays WAV files into Chromium's fake microphone and checks capture, the full recording reaching the server (a 1.5 s pause does not cut it), review, the raw and tidied transcript, a service that is down, a rejected key, empty results, a quiet room, a muted microphone, a faint voice, a refused microphone permission, and a browser that cannot record a format Sarvam takes. What it has not met is Sarvam itself, with a real key.
- **The level thresholds were set on synthetic speech.** The clips in `test-audio/` are espeak-ng voices (Hindi, Gujarati, English) at normal, bench (−14 dB) and faint (−34 dB) levels, over workshop-like hum and noise, made by `scripts/make-test-audio.sh`. On them, normal and bench speech is "ok", faint speech is "weak", speech in loud noise is "noisy", the quiet room is "no speech", silence is "silent" (`src/voice/audio/analyse.node.test.ts`). They are not human recordings from a real workshop.
- **Noise suppression starts off.** Browser noise suppression is tuned for calls and can remove parts of speech, so it is a switch on **Voice status** (*Background noise filter*). Its effect on recognition was not measured.
- **No accuracy figures.** Word or character error rates, technical-term accuracy and false "closer" prompts were not measured, because neither engine could be reached from the build environment with real speech. No improvement percentage is claimed.
- **No word-level confidence.** Sarvam returns word timings but no per-word confidence, and the app does not invent one. Uncertain words are handled by the shop's word lists (`Magnetron bola?`) and by review.
- **The browser fallback** keeps its old limits: Chrome sends audio to Google's service and needs a network; one language per recording; Safari needs Siri enabled; Firefox Android and Brave do not work; microphones need `https://` or `http://localhost` (see [On a phone](#on-a-phone)).

### Real speech versus samples

Every line shows how it arrived: **Mic** (with the engine named under *Original transcript*), **Dictation** (Wispr Flow, a keyboard mic, or paste), **Likha** (typed), **Button** (tapped), or **Sample** (a demo button). There is no mock transcription mode, and prepared text is never shown as if it had been heard.

## How an answer is produced

From the shop's records, Voice Ustaad **never makes up a fix and never uses general repair knowledge.** There is no language model in this path. A shop answer can come from exactly two places, both of which you can open and read:

1. **Verified jobs**, as counts. A job is verified only while the fix it used is approved by the Ustaad.
2. **The Ustaad's own replies** to earlier questions.

The matching rule (`src/kb/kb.ts`), as specified:

1. Take verified jobs on the same machine that **share two symptoms** with the question, or **one if either side names only one**.
2. Use the **most specific group that has three**: the same brand, else the whole machine.
3. **Group by fix, count, and name the group.** "LG ke aise 11 mein se 9 mein HV diode kharab nikla."

If there is no group of three and no reply from the Ustaad, the app does **not** go straight to the Ustaad any more: it first walks the technician through [guided troubleshooting](#before-the-ustaad-guided-troubleshooting), and only when that is exhausted says `Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?`, naming the Ustaad for that machine.

**One optional step can come before that line.** If the owner has switched on [internet answers](#internet-answers-optional), the app first looks on the web, says plainly that what it found is from the internet and not the shop's record, and falls back to the same line when that does not help. It is the only place a language model is used, it runs only when the shop has nothing, and nothing it says is ever counted as verified. With no key set, which is how the app starts, this step does not exist.

One deliberate tightening, always in the safe direction: at least one of the shared symptoms must be a *fault*. Two jobs that only share "light chalu hai" are not the same fault.

Other safeguards:

- The machine's **safety warning is spoken before any guidance**, and shown first on the card, **once in a conversation** (since 30 Nov): later replies leave it out of the words and the card, for any machine. Another technician gets their own first warning. Machines with high voltage inside also show "Sirf trained technician kholein. Shak ho toh Rameshbhai se poochho.", naming that machine's Ustaad. Warnings are short reminders; the app gives no step-by-step procedures for charged components.
- Every card says: "Ye pichhle kaam ka record hai, guarantee nahi."
- Pending and rejected fixes are stored but are structurally excluded from counts: verification is derived from the fix record's status, not copied onto jobs.
- **The main risk is that the app repeats what was done, not what worked.** A job counts when it is logged, not when the machine stays fixed. So repeat visits are counted against each fix, and a fix with two goes back to the Ustaad. Until he decides, the fix is still named with its counts and the caution is spoken with it; hiding it would only push the next fix, often the costlier part, to the front on a handful of jobs.
- **A fix is approved for a fault, not for a machine.** A job logged with no fault recorded is never vouched for by a fix approved for a known fault, and a fix approved without a fault never vouches for one. "Capacitor badla" approved for one complaint does not make "capacitor badla" for sparking verified.
- **Only the word saves, and it is matched by spelling.** The name "Yash" is not "yes". A yes that is taken back in the same breath ("yes nahi", "yes, galat hai") is not a yes. Everything "yes" will save is in the read-back, including a warranty if one was said.
- **A late tap answers nothing.** Each button belongs to the question it was shown with; a double tap, or a tap from a tab that fell behind, is dropped instead of answering the next question.
- A word that is already on the built-in list cannot be re-taught with a new meaning ("Naya shabd: diode matlab magnetron" is refused).
- A negated answer from the Ustaad ("Magnetron mat badlo…") is kept as his words and never becomes a fix.
- Anything not said stays empty: no invented customer, price, warranty or UPI ID.

### Before the Ustaad: guided troubleshooting

Asked by the project owner after a demo where "light on, plate not rotating" on a microwave went straight to Rameshbhai. Now the order is (`src/dialogue/guide.ts`, `src/kb/guide.ts`):

1. **The shop's own records first.** Verified jobs as above, then anything related in the shop's history: earlier job cards on the same machine with the same fault (approved or not, marked as such) and that customer's earlier visits. These are shown as leads, never as counted answers.
2. **The two most common causes.** From the built-in troubleshooting guide: for each machine and fault, the commonest causes in order, each with how to check it and what to do (e.g. microwave, plate not rotating: the coupler under the plate, then the turntable motor, then the roller ring). Parts already ruled out are skipped. The card is marked **"Troubleshooting guide, not this shop's record"** and is never counted as shop knowledge. High-voltage, gas and mains steps say they are for the Ustaad. With [internet answers](#internet-answers-optional) on, up to three internet answers take this place. Messages never say how many rounds or searches were made (*Wajah abhi pakdi nahi gayi. Ab Ustaad ki madad lete hain.*).
3. **It worked:** the conversation ends there and the job is logged as usual, the fault carried over.
4. **It did not:** one targeted question that splits the causes ("Kya motor ki awaaz aati hai?"), then the next round of checks based on the answer.
5. **Two rounds that did not find it:** only then the offer to send it to the Ustaad, with everything already checked listed in the question (`…coupler, turntable motor check ho chuka hai`). "Send it to Rameshbhai" works at any point.
6. **The Ustaad's answer did not fix it either:** the app asks for 2–3 photos of the machine and the faulty part (added on the question card, from the camera or gallery, shrunk on the phone to at most 960 px; the device keeps photos on its six newest questions). With `INTERNET_ANSWERS_API_KEY` set, the photos are first looked at by Claude: the reply says only what the photos visibly show (burn marks, a broken or loose part, a leak), what to check next, and what a photo cannot show, marked **"AI reading, not the shop's record"**; HV and gas work stays with the Ustaad. Either way the question goes back to the Ustaad with the photos, what was tried, and that his answer did not fix it. Without the key the app says photo reading is off and sends the photos as they are.

The guide covers 88 common faults on 13 machines (AC, fridge, microwave, TV, RO, washing machine, vacuum cleaner, laptop, mobile, geyser, fan, mixer, cooler), 542 steps in all, plus the error-code chart (87 codes from 8 brands, 305 steps), in all six languages. It holds no counts, success rates or prices: it names causes in the order repair guides give them, not how often they occur in any shop. Tested in `src/dialogue/guide.test.ts`, `src/dialogue/photos.test.ts`, `server/photos.test.ts` and `e2e/photos.spec.ts`; photo reading has not met the real API (no key in the build environment).

### How speech becomes structure

`src/nlu` turns one line into machine, brand, symptoms, fix, part and amount:

- **Normalise before matching.** Devanagari and Gujarati script are transliterated; spellings are folded phonetically (`phuse` → fuse, `woltage` → voltage, `theek`/`thik`, `awaaz`/`awaj`). Words of three letters or fewer are matched by spelling only, so "ise" is never heard as "ice".
- **Symptoms are concepts plus polarity**, not phrases. "garam" + a negation attached to it = *not heating*, whether the negation is `nahi`, `nathi` or `not`. A negation is attached to its concept before any keyword is read, so "garam ho raha hai" is not a fault and "light nahi jal rahi" is not "light on".
- **Number words become numbers**: `teen sau pachaas`, `saade teen sau`, `साढ़े तीन सौ`, `three fifty`, `3 sau 50` are all 350, and `24 sau` is 2,400. Answering "Kitna paisa liya?", only a number counts: "bata do" and "ek minute" are asked again.
- **A part's state is read across the pause.** "Diode theek hai", "diode toh theek hai", "diode check kiya, theek hai" and "diode aur magnetron dono theek hain" all rule the part out. "Diode badal diya phir bhi garam nahi ho raha" is a part ruled out, not a finished job.
- **Word lists per trade and language** live in `src/lexicon`, with common mispronunciations. The shop's own list is checked first and can be taught by voice.

## Internet answers (optional)

Off by default. The project owner asked for this after the first version: when the shop has no record, look on the internet, talk it through, and only then fall back to the Ustaad. It needs the owner's own Anthropic API key. Without a key the app behaves exactly as described everywhere else in this README.

### What changed in Prompt 6

- **The key was the problem.** On the deployment where search "did not work at all", no `INTERNET_ANSWERS_API_KEY` was set, so search was off; the app now says so on the "no confirmed record" card in every language, and offers the Ustaad.
- **Pages are read, not only listed.** The request now has two server tools: web search, then web fetch, which opens the one or two most useful results so the answer rests on what the pages say. Pages that were opened are listed as sources right after the cited ones; a page that could not be opened is not a source.
- **Three answers, then the Ustaad, without counting out loud.** "Nahi bana" after an internet answer sends it back to the internet, saying the last suggestion did not fix it, up to three answers. After the third that does not work, the app simply offers the Ustaad for that machine (*Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?*). It never tells the technician how many searches or checks it made; it keeps that count to itself. "Send it to Rameshbhai" works at any point.

### When the app is not sure: guess, ask, then search

The app no longer says it "could not tell the machine or the fault" when it heard one of them (`src/dialogue/guess.ts`):

- **Machine heard, fault not** ("microwave kharab hai", then "microwave mein dikkat hai" or "pata nahi"): it guesses the commonest fault for that machine in the shop's own records and asks: *Microwave samajh gaya, par dikkat pakki nahi samjhi. Mera andaaza: garam nahi ho raha (shop mein microwave ki sabse aam dikkat). Yahi hai?* with Yes/No and the machine's faults as buttons.
- **Nothing placed:** a word that sounds like a machine is guessed and asked about (*Kya aap microwave ki baat kar rahe ho?*); a fault heard without a machine asks only for the machine.
- **Asked twice and still not sure:** with internet answers on, it stops asking and searches with what it has: the machine if known, and his own words, with the names of the shop's people and customers and anything like a phone number taken out (*Pakka nahi samjha, isliye jo bola usi se dhoondh raha hoon*). Three internet answers that do not help lead to the Ustaad. With internet answers off, it says so and shows the machine's faults as buttons, with a button to send it to the Ustaad.
- **Machine buttons** list the commonest first: AC, Fridge, Microwave, TV, RO, Washing machine, Vacuum cleaner, Laptop, Mobile (after the machine of the job in hand). Appliance shops now also understand the vacuum cleaner (weak suction) and the laptop and mobile with their own faults (not charging, hanging, screen, network…); a bare "phone" stays a phone call.
- **Internet search needs `INTERNET_ANSWERS_API_KEY`.** Without it, none of the searching above happens, and the app says so.
- **Every answer** is marked as internet and never as shop knowledge (since 30 Nov it names no site and lists no pages: see the latest section), gives a number only when a page publishes it from real data (whose figure, how many cases), and ends with what is uncertain.
- **Not tested against the real API.** No Anthropic key was available in the build environment, so a real search was never run; the whole chain is tested against a stand-in that answers in the API's real format, web fetch results included (`server/assist.test.ts`, `e2e/web-chain.spec.ts`). Treat the first real lookup as the test.

### When it is used

Only when all of these are true:

- the shop has nothing for the fault: no group of three verified jobs and no reply from the Ustaad, or every fix on record for it has already been checked and ruled out;
- no question about the same fault is already waiting with the Ustaad;
- the server has a key and the device is online.

A fault the shop knows never goes to the internet.

### What the technician hears

| Step | Says or taps | The app replies |
|------|--------------|-----------------|
| 1 | `IFB microwave mein sparking` | `Ek pal, dekh raha hoon.` |
| 2 | (the search returns) | `IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. …the answer… Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.` with three buttons: **Kaam ban gaya**, **Nahi bana**, **Rameshbhai ko bhejo** |
| 3 | `Mica sheet theek hai, ab kya dekhun?` | `Aur dekh raha hoon.` then a second answer |
| 4a | `Kaam ban gaya` | `Badhiya. Kaam poora ho jaaye toh ek line mein bolo: machine, kya badla, kitna paisa.` |
| 4b | `Nahi bana`, `samajh nahi aaya` or `Rameshbhai ko bhejo` | `Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?` |
| 5 | `Yes` | `Bhej diya. Jawab aane tak part mat badlo.` |

- The card under an internet answer looks different from a shop answer on purpose: a small silent globe tag (its words, *Internet se*, are for a screen reader and on hover; nothing about the source is said or written in the reply), the safety warning, no counts and no "verified". Since 30 Nov it lists no pages, and the answer is short bullet checks.
- What the technician says about the repair goes back to the search with the conversation so far, for up to three internet answers per fault: a part, what he checked, what he sees, or a question such as `aur batao` or `kaise check karun`. A stray remark (`customer aa gaya`, a phone number, noise) starts no search: it gets the "not understood" line for how it arrived and the three buttons stay, however often it happens.
- While the search is out, `theek hai`, `haan` or a cough does not cancel it (`Abhi dekh raha hoon. Ek pal ruko.`); only a new question, a job or `Rameshbhai ko bhejo` takes over. A reload asks the search again. An answer that comes back while the technician is on Records or logged out is held, and spoken when he is back on his screen, warning first.
- The standard line also follows when the search finds nothing (`Iska pakka jawab nahi mila.`), fails (`Abhi jawab nahi aa paya.`), or says the job needs a senior hand (`Ye Ustaad ke saath karne ka kaam hai.`).
- The question still goes to the Ustaad only on "yes". It arrives with what the internet suggested, under **Internet ne ye bataya tha**, so he can see what was tried.

### What it never does

- **It is never shop knowledge.** An internet answer is not stored as a fix, is not counted in any "11 mein se 9", and is never shown as verified. If it works and the technician logs the job, that fix is a trial, and is trusted once it works on a second job (see the latest section; it used to wait for the Ustaad's approval).
- **It never answers from memory.** Every answer, follow-ups included, must come with a page from a search made in that same turn; one without is dropped and treated as "nothing found". Only pages the search actually returned can be shown as sources.
- **It does not replace the warning.** The machine's safety warning is spoken first, as always. The model is told the technician is inexperienced, told not to give step-by-step instructions for live mains, high-voltage parts, refrigerant or bypassing a safety device, and told to hand such work to the Ustaad.
- **It can still be wrong.** These are web pages, read by a language model. That is why its card carries a silent source tag and the pages it used, its source is kept in the records, and the Ustaad stays one sentence away.
- **It invents no figures.** The model is told to give a percentage, success rate or repair frequency only when a page it found publishes one from real data, and then to say whose figure it is and how many cases it counts; otherwise no number at all. A suggestion that is its own reading, not stated by a page, must be called unconfirmed. Unclear words are asked about, not guessed. The shop's own figures ("11 mein se 9") come only from the shop's records (`src/kb/stats.ts`).
- **When it is off, it says so.** With no key, or with the phone offline, the "no confirmed record" card says that the internet was not searched and why, and offers the Ustaad.

**An unclear line is asked about, not guessed.** "Drum was not working so we change the drum loop, is solid working" is read as a fault at the washing machine's drum. "Not working" is not turned into "not spinning", and "drum loop" is not a part the catalogue knows, so it is not taken as one. The app says exactly that and asks what was replaced (belt, bearing, motor, or something else), keeping the rest of the line; a drum that is only "not working" gets *which fault: not spinning, noisy, shaking?* (`src/dialogue/drum.ts`).

### What leaves the device

For one lookup the browser sends this app's server, and the server sends the Anthropic API: the machine, the brand, the fault and the parts already ruled out (as the app's own English labels), the reply language, and, of the technician's own words in that one conversation, only those the app's lists know. A word no list knows (a name, most of an address) and any run of five or more digits are taken out in the browser before anything is sent. Anthropic's servers run the web search.

Never sent: customer names, phone numbers, addresses, bills, job records, the shop's fixes, or who is asking. The key stays on the server; the page is only told whether the feature is on. A browser test reads what actually went over the wire and checks this, including for a name and a number said in the question itself.

### Cost and limits

Each lookup is billed to the key's Anthropic account: the model's tokens plus a charge per web search. At list prices when this was written (November 2026), `claude-opus-5-5` is $4 per million input tokens and $20 per million output tokens, and web search is $10 per 1,000 searches; check the [pricing page](https://platform.claude.com/docs/en/about-claude/pricing). What one lookup comes to was not measured here. The server log prints what each one used, never what was asked:

```
Internet answer: found. Web searches: 2. Tokens: 18250 in, 410 out.
```

(The numbers in that line are an example of the format, not a measurement.)

Limits built in: at most 3 web searches and 75 seconds per lookup, 3 internet answers per fault, 40 lookups in ten minutes from one address, and 300 lookups a day in total (`INTERNET_ANSWERS_DAILY_LIMIT`). Past a limit the app says the search did not come through and goes to the standard line.

### Switch it on

```bash
cp .env.example .env
```

In `.env`, set your key:

```
INTERNET_ANSWERS_API_KEY=sk-ant-...
```

```bash
docker compose up
```

**Menu → Voice status** then shows **Internet se jawab: Chalu hai**, and the server log says `Internet answers: ON`. With no key it shows **Band hai: server par key nahi lagi**. To switch it off again, empty the line in `.env` and run `docker compose up` once more.

The variable has this app's own name on purpose. A key already exported in your shell for other tools (`ANTHROPIC_API_KEY`) is never picked up, so the app cannot start spending on a key by accident, and the demo script reads the same on every machine.

**If you put a keyed copy on the open internet,** remember the app has no passwords: anyone who can open it can ask questions, and each unanswered one is a lookup on your key. The limits above put a ceiling on that. Keep a keyed copy on the shop's own network, or put your own access control in front of it.

## Sending records by WhatsApp (optional)

**"Machine and the bill came out to be 350 rupees, send that record to the owner Niteshbhai with a copy of the receipt."**

### What the app does with that line

1. **Reads it.** The action (*send*), the recipient (*the owner*, by role, or by name, also when the name is said in two words: "Nitesh Bhai" for Niteshbhai; the owner is the one in the shop's own people list), the amount (₹350), any machine, brand or customer, and *receipt*. Words for *send*, *receipt* and *owner* are known in all six languages (`src/dialogue/send.ts`).
2. **Finds the job** among the finished jobs this person may see (their own; the whole shop's for the owner and the Ustaads): by amount, machine and brand. "That record" with nothing else means the job just saved.
3. **Asks only for what is missing.** If ₹350 fits jobs on two different machines, it asks *which machine was it?* and keeps the amount and the recipient. If the line also describes a new repair ("HV diode badla 900 rupaye, receipt malik ko bhejo"), the job goes through its usual read-back and save first, and the send is offered after.
4. **Reads it back and waits for "yes":** *Hasmukhbhai ko WhatsApp par bhejun: Shah ji ka LG microwave, ₹350, bill VU-0041, receipt ke saath? Yes ya no?* The card under it shows the exact message. "No" sends nothing.
5. **Sends it** from the server, through Meta's WhatsApp Cloud API: the receipt is uploaded as a text document, then the record goes as a text message and the receipt as a document, in the recipient's language (`server/messaging.mjs`).
6. **Says what really happened.** Only when WhatsApp accepts the messages does the reply say they were sent, with how many, and the job records it. A refusal is reported as a refusal with its reason: the token was rejected; the number is not on WhatsApp; WhatsApp is busy; the server could not reach it; or the 24-hour rule (below). If the page closes mid-send, the app says it cannot tell whether it went; it never sends twice on its own.

### When it is not set up

Without `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` the app **sends nothing and says so**: *…WhatsApp bhejna abhi set nahi hai, isliye maine kuch nahi bheja.* It offers a **wa.me** link that opens WhatsApp on the person's own phone with the message filled in, labelled *you send it; the app has sent nothing*. Without the recipient's phone number it says that the number is missing and where to add it (**Settings → People**; the owner's falls back to the shop's phone).

### Switch it on

1. In Meta's developer site, add the WhatsApp product to an app and note the **phone number ID** and an **access token** (a permanent system-user token for real use).
2. Put both in `.env`: `WHATSAPP_TOKEN=…`, `WHATSAPP_PHONE_NUMBER_ID=…` (optional: `WHATSAPP_API_VERSION`, default `v21.0`). Restart. The server log says *Sending records: WhatsApp Cloud API*.
3. Save the owner's (or anyone's) number in **Settings → People**. A 10-digit Indian number gets 91 in front.

**WhatsApp's 24-hour rule.** WhatsApp delivers free-form business messages only to someone who wrote to the shop's WhatsApp number in the last 24 hours; outside it, WhatsApp needs a pre-approved template: set `WHATSAPP_RECEIPT_TEMPLATE` (see [Repair help first](#latest-repair-help-first-records-that-keep-every-job-the-bill-by-whatsapp-with-its-real-status)). Without one the app reports the refusal in plain words and names the setting. "Accepted" means WhatsApp took the message; delivered, read and failed come by webhook (`WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`) and show on the job's card. Without the webhook a bill stays "accepted", never "delivered".

**Tested how.** `server/messaging.test.ts` checks settings, number and content validation, the three calls and their order, the token header, and the error mapping; `src/dialogue/send.test.ts` the whole conversation in Hinglish and Marathi; `e2e/send.spec.ts` the real page and server against a WhatsApp stand-in (`e2e/fake-whatsapp.mjs`), including that nothing reaches WhatsApp before the "yes", a refusal, and the no-key path. **It has not met the real WhatsApp API**: no token was available while it was built.

## Prompt 14: a cinematic landing page, and icons for every choice

- **A reel of machines behind the landing hero.** AC, fridge, microwave, washing machine, TV, RO, geyser, laptop and phone, drawn as glowing amber line art on a faint drafting grid, each fading in, drifting and slowly pushing in for five seconds before the next (`src/ui/screens/HeroReel.tsx`). A dark wash on the text side keeps the words readable; on phones the reel sits to the right, a little brighter. It is all SVG and CSS (no image files, nothing fetched), hidden from screen readers, and still for anyone who asks their phone for less motion.
- **Icons on every choice**, so the app reads at a glance like a business tool: each Records tab (jobs, verified knowledge, knowledge map, approvals, technicians, accounts, customers, dictionary) has its own icon and count, with the open tab highlighted; the login roles show a wrench (technician), a hard hat (Ustaad) and a shop (owner); every Settings section has an icon in its title; the main landing button has the shop icon; the bottom bar already uses toolbox, hard hat and clipboard.
- **Fixes found in the review:** the login button no longer stretches into a large block while no name is chosen; on phones the person button shows only the initial, so "Voice Ustaad" is never cut off, whoever is logged in.

## Prompt 13: no "record nahi" lines; one question at the end

- The technician is never told "iska pakka record nahi hai", "shop ka record nahi" or that the shop has no answer. The app simply gives its suggestions in order: the shop's records, then the two common causes, then (with the key) the internet, and only when those are used up asks **"Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?"** (in each of the six languages), still waiting for "yes" before anything is sent.
- Lines changed in all six languages (some changed again in Prompt 20, where the source is no longer said at all): the guide starts with "Pehle ye do cheezein dekho:", the search said "Internet par dhoondh raha hoon." (now "Ek pal, dekh raha hoon."), an internet answer started "Internet se mila:" (now just the answer), a photo reading says "(AI ki jaanch)", and "not sent" says "Bina pakka kiye part mat badlo". The separate "cause not found" line before the question is gone.
- Where an answer came from is still shown, plainly and without the negative: small labels "Internet se" and "Aam jaankari" on the cards (since Prompt 20, a small silent icon tag instead of words), and internet and guide answers are still never counted as the shop's verified knowledge.

## Prompt 12: app language and answer language; quicker speech

- **Two languages in ⋯ → My profile.** **App language** is the screen's (buttons, menus, cards; the same setting as ⋯ → Language, kept for the whole phone). **Answer language** is the person's: replies, the voice that speaks them and the language the microphone listens in. "Same as app" is the default; choose another and the screen can stay in English while the answers come in Gujarati, Hindi or any of the six. Kept with the person, so two people on one phone can each have their own.
- **Speech 8% quicker.** Replies are spoken at 1.08× by default. **My profile → Speaking speed** offers Normal (1.08×) and 0.90×, 0.95×, 1.00×, 1.05×, 1.10×, 1.15×; tapping one says a short line at that speed. Kept for the phone.

## Prompt 11: three internet tries, said quietly; one safety warning; Ustaad said right

- **Internet: three answers before the Ustaad**, and the app never says how many it tried ("do baar dekh liya" is gone). The same goes for the guided troubleshooting rounds and for "asked twice": the count is kept, not spoken.
- **The safety warning once per machine** in a conversation (words and card), not on every reply.
- **"Ustaad" in English** is spoken the Indian way; in other languages it is in their own script, including the fallback when no Ustaad is named.
- **The brand** "Voice Ustaad" shows in full beside the logo on every phone width, in plain white.
- **Hinglish "Next"** in the guided story reads **Aage**.

## Prompt 10: a cleaner screen, settings in the menu, and a fuller demo

- **Language on the landing page, then in the ⋯ menu.** The landing page keeps the language box in its header, next to the logo. Inside a shop the header shows the logo and **"Voice Ustaad" in full on every phone width** (on the narrowest phones the person chip shows only the initial to make room), and the ⋯ menu starts with **Language** (the whole app changes), then **Text size and font**, then sound.
- **Text size and font, per phone.** Small, Normal, Large or Extra large scale the whole interface (Normal is a little smaller than before); the font can be Anek (the original), Mukta (rounder, Hindi and Marathi script included) or the phone's own font. Both are bundled or built into the phone, so nothing is fetched from elsewhere.
- **A chat-style bottom bar.** No more big Speak button taking 40% of the screen: a text box with a small round mic in the corner, like a chat app. Tap it, speak, see the words, and it sends after a short wait on the send button (or tap to change them). Answer buttons are smaller, and the sample lines fold into the status line until opened. While speaking, the bar is one recording line plus the text box.
- **The demo always starts on the landing page.** The demo is open in the current tab only: a refresh, or the app opened in another tab, goes back to the landing page (the demo's records are kept). A real shop still opens where it was left.
- **The guided story has fifteen acts.** After the original eight: the **WhatsApp bill**, the **account and warranty entry**, **no record? the two common causes first**, **"it worked" saves the job by itself**, **the internet search** (with no key on the server it says so plainly, and with a key, up to three answers before the Ustaad), **the Ustaad looks over his technicians** (Records → Technicians) and **language, text size and font** in the menu. Each act is ticked only when the app shows it happened.

## Prompt 9: remembers shops, adds people, records what is solved, talks like a person

- **The phone remembers its shops.** The landing page lists every shop opened on this phone, newest first, with its city, when it was last opened and who was last in, and a button **Continue as Gitaben** that opens the shop as that person in one tap (**Someone else** opens the login portal with that person already chosen). The login portal also starts on whoever was last in.
- **Add people from the login portal.** Under the name list, **Add a technician** / **Add an Ustaad** takes a name, adds the person to the shop and chooses them. The owner can still add and edit people, with more detail, in Settings.
- **A solved problem goes into the records by itself.** After any answer (the shop's record, the troubleshooting guide, an internet answer or the Ustaad's answer) the technician gets **Kaam ban gaya / Nahi bana**. "Kaam ban gaya" (tapped or said) is the confirmation: if more than one fix was suggested it asks which one with buttons ("Kuch aur kiya" lets him say it), then the job is saved at once with the machine, the fault, the fix, who solved it (technician, owner or Ustaad) and where the answer came from, shown as a chip on the job ("Guide se hal", "Ustaad ke jawab se hal"…). Then it asks the amount, which updates the same record; "Baad mein" leaves it to fill in from Records. "Part and amount together" ("coupler badla, 150 rupaye") saves both at once. The fix still goes to the Ustaad for approval as before, so nothing becomes verified knowledge by itself. "Nahi bana" after a shop answer now moves on to the next recorded fix. A line naming a machine is still a new job, read back for "yes".
- **It talks like a person (built in, no AI model).** Greetings, thanks, "tum kya kar sakte ho", "aap kaun ho", "ab kya karun", frustration and goodbye each get a short reply in the person's language that says what to do next, by name (`src/dialogue/chat.ts`). A greeting with a problem in it is the problem. Everyday phrases the parser missed are now understood: "barf nahi jam rahi", "garam pani nahi de raha", "remote se on nahi hota", "display chala gaya", "kachra nahi kheench raha".
- **Smarter internet search.** A model code he says ("MS2049", "RT28-K3022") now goes with the search (only codes mixing letters and digits, so never a phone number or a name). The model is told to search in English with brand, model, machine and fault, to try again with "service manual" or "troubleshooting" when results are thin, to prefer the brand's own support pages and service manuals, then repair references, then forums, and to answer with the first two checks in order, each with what finding points to it. Still untested against the real API (no key here).
- **Not done, by the owner's choice:** Rajasthani and Bhojpuri. No speech engine (Chrome or Sarvam) supports them, so they were dropped rather than half-added.

## The look: built for the workbench

Chosen by the project owner ("Workshop safety"): the dark panels and safety-yellow stay, and colour goes where a technician looks.

- **Every machine has its own coloured tile** (`src/ui/machineIcons.tsx`): AC blue, fridge teal, microwave orange, TV purple, RO cyan, washing machine indigo, and so on; other equipment uses its family's tile (screens, power, cooling, vehicles, plumbing). The tile is on the machine chip under what he said, on each answer card, and on the machine buttons.
- **Safety lines look like safety signs:** black on yellow with a hazard stripe, and a red high-voltage strip when the machine needs a trained technician. Green, amber and red chips mean done, check and danger.
- **Workshop icons** in the bottom bar: a house for Home, a toolbox for the Technician, a hard hat for the Ustaad, a clipboard for Records.
- **A slim panel while speaking.** When he presses Bolo, the answer buttons and sample lines step aside and the panel shrinks to the recording line and the text box (about 150 px on a phone instead of about 340), so the conversation stays in view. The demo banner is one line.

## The landing page: proof, not promises

Three parts of the landing page answer "why should I try this?" without inventing anything (`src/ui/screens/LandingProof.tsx`):

- **You do not start from zero.** The built-in library a new shop gets on day one, counted live from the app itself: 47 machines and equipment, 112 parts, 87 brands, 61 fault names, 87 error codes with their meaning, 847 troubleshooting steps (the guide's 542 and the error-code chart's 305), 6 languages, with the commonest machines as chips. The page says these are counts of the library, not of customers or repairs.
- **A day in the demo shop.** Short quotes from Rohan (technician), Rameshbhai (Ustaad) and Hasmukhbhai (owner), in the chosen language, each tagged **"Example from the demo shop"**, with a line saying they are the demo's fictional people, not real customers, and a link to try the demo. Their portraits are AI-generated with OpenArt (project "Voice Ustaad") and captioned **"AI-generated image of a fictional person"**; the files go in `src/assets/personas/` (see the README there), and until they are added the page shows simple drawn avatars. The project owner first asked for made-up testimonials with realistic AI faces presented as real users; that was declined, and these labelled examples were agreed instead.
- **From real shops.** Stories people send through **Share your experience** (name, city, role, two or three lines, and a consent box). Nothing appears until a person approves it. Until then the section says there are none yet. Without `STORIES_REVIEW_KEY` the form says sending is off.

**Reviewing stories.** With `STORIES_REVIEW_KEY` set (16 characters or more) and server storage on, stories wait in `SHOP_DATA_DIR/stories.v1.json`:

```bash
curl -H "X-Review-Key: $STORIES_REVIEW_KEY" http://localhost:8080/api/stories/review
```

```bash
curl -X POST -H "X-Review-Key: $STORIES_REVIEW_KEY" -H "Content-Type: application/json" -d '{"id":"<id>","decision":"approve"}' http://localhost:8080/api/stories/review
```

Use `"reject"` to turn one down. Only the name, city, role, language and words of approved stories are ever sent to a page, at most twelve, newest first. Links and phone numbers are refused, and one address can send five an hour.

## Run it

### Docker (the supported way)

```bash
docker compose up
```

Open http://localhost:8080. The first run builds the image.

Stop it:

```bash
docker compose down
```

Rebuild after changing the code:

```bash
docker compose up --build
```

Use another port:

```bash
PORT=3000 docker compose up
```

**Reset the demo data:** in the app, **Menu → Demo data reset**. It says exactly what will be erased and what comes back. Data lives in your browser, not in the container, so restarting Docker does not reset it and the page never resets itself on reload.

### Without Docker

Needs Node.js 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. For the production build served the same way as the container:

```bash
npm run build
```

```bash
npm start
```

Internet answers live in the Node server, so they work with `npm start` and Docker (with `INTERNET_ANSWERS_API_KEY` set in the environment) and are off under `npm run dev`.

### On a phone

The microphone needs `https://`. `http://localhost` is fine on the machine running Docker, but a phone opening `http://192.168.x.x:8080` will get no microphone (typing, dictation and tap buttons still work). To use the Bolo button on a phone, put the app behind HTTPS: any static host works, because `dist/` is a plain static site with relative paths, or use an HTTPS tunnel to port 8080. Behind a tunnel or proxy, set `TRUST_PROXY=1` so each phone gets its own per-person limits.

### Building behind a corporate proxy

If your network inspects TLS, pass its CA certificate as a build secret; the Dockerfile uses it only for `npm ci`:

```bash
docker build --secret id=npm_ca,src=/path/to/ca.crt -t voice-ustaad .
```

## Environment variables

**None are required.** `docker compose up` works on a fresh clone with no `.env` file. Six variables are secrets, all optional: the key for [internet answers](#internet-answers-optional) (which also reads photos), the key for [Sarvam speech to text](#setting-up-sarvam), the [WhatsApp](#sending-records-by-whatsapp-optional) token, its webhook's verify token and app secret, and the [stories review key](#the-landing-page-proof-not-promises). Every variable is listed in [`.env.example`](.env.example) with an empty placeholder; no real key is in this repository.

| Variable | Default | What it does |
|----------|---------|--------------|
| `PORT` | `8080` | Port on your computer. |
| `SHOP_NAME` | `Demo Appliance Repair` | Shop name in the header and on bills. |
| `SHOP_UPI_ID` | *(empty)* | The shop's own UPI ID for the `upi://pay` link on bills. **Empty means bills say "UPI ID set nahi hai" and no payment link is made.** The app never invents one. An invalid value is ignored with a warning in the server log. |
| `SHOP_UPI_NAME` | the shop name | Name shown in the customer's UPI app. |
| `INTERNET_ANSWERS_API_KEY` | *(empty: feature off)* | **Secret.** Your own Anthropic API key. Set it to switch on internet answers and the reading of photos after an Ustaad answer that did not work. It stays on the server and is never sent to the browser. |
| `INTERNET_ANSWERS_MODEL` | `claude-opus-5-5` | Model used for internet answers. A model that does not accept the newer request fields is asked again in a plainer form, and the server log says so. |
| `INTERNET_ANSWERS_EFFORT` | `low` | How hard the model works on a lookup: `low`, `medium`, `high`, `xhigh` or `max`. Low is quickest; a technician is waiting. |
| `INTERNET_ANSWERS_MAX_SEARCHES` | `3` | Most web searches for one question (1 to 10). |
| `INTERNET_ANSWERS_DAILY_LIMIT` | `300` | Most lookups in a day from everyone together: a ceiling on the bill. |
| `INTERNET_ANSWERS_BASE_URL` | `https://api.anthropic.com` | Only if your organisation reaches the Anthropic API through its own gateway. |
| `SARVAM_API_KEY` | *(empty: browser speech recognition)* | **Secret.** Your own Sarvam AI key. Set it to use Sarvam Saaras v4 for the Bolo button. It stays on the server. |
| `SARVAM_STT_MODEL` | `saaras:v4` | `saaras:v4` or `saaras:v3`. Key terms and word timings need v4. |
| `SPEECH_DAILY_LIMIT` | `2000` | Most recordings sent to Sarvam in a day from everyone together. |
| `SARVAM_BASE_URL` | `https://api.sarvam.ai` | Only for a gateway or a local stand-in; `https://` or `http://localhost` only. |
| `SARVAM_TTS` | *(on when `SARVAM_API_KEY` is set)* | `off` keeps Sarvam for listening but speaks replies with the phone's own voices. |
| `SARVAM_TTS_MODEL` | `bulbul:v4-flash` | `bulbul:v4-flash` or `bulbul:v3`. |
| `SARVAM_VOICE_HI`, `_HINGLISH`, `_EN`, `_GU`, `_MR`, `_KN` | `amit_hi_conversational`, `shubh_enhi_companion`, `dev_en_conversational`, `bhavik_gu_conversation`, `nilesh_mr_conversation`, `chetan_kn_conversation` | The Sarvam voice for each language (lowercase, as Sarvam names them; it must match the model). |
| `SARVAM_TTS_PACE` | `1` | Speaking speed, 0.5 to 2.0. |
| `SPEAK_DAILY_LIMIT` | `3000` | Most new spoken clips a day from everyone together; a line already made is reused and not counted. |
| `WHATSAPP_TOKEN` | *(empty: sending off)* | **Secret.** WhatsApp Cloud API access token. With the next one, switches on sending records and receipts by WhatsApp. It stays on the server. |
| `WHATSAPP_PHONE_NUMBER_ID` | *(empty)* | The shop's WhatsApp Business phone number ID (digits, from Meta's API Setup page). |
| `WHATSAPP_API_VERSION` | `v21.0` | Graph API version. |
| `WHATSAPP_BASE_URL` | `https://graph.facebook.com` | Only for a local stand-in; `https://` or `http://localhost` only. |
| `WHATSAPP_RECEIPT_TEMPLATE` | *(empty: free-form messages only)* | An approved template (DOCUMENT header; body {{1}} job, {{2}} amount, {{3}} bill number) so the bill reaches a customer who never wrote to the shop's number. |
| `WHATSAPP_TEMPLATE_LANG` | `en` | The template's language code. |
| `WHATSAPP_VERIFY_TOKEN` | *(empty: no delivery reports)* | **Secret.** The verify token you set for the webhook in Meta's app settings. With the next one, switches on delivery reports. |
| `WHATSAPP_APP_SECRET` | *(empty)* | **Secret.** The Meta app secret; every webhook call's `X-Hub-Signature-256` is checked with it, and an unsigned or wrongly signed call is refused. |
| `SHOP_STORAGE` | *(empty: on)* | `off` keeps real shops only in each browser. On, each real shop is also saved on this server, reached only with its shop key. |
| `SHOP_DATA_DIR` | `./data/shops` (Docker: `/data/shops`, the `shop-data` volume) | Where the server keeps real shops, one JSON file each. Back it up like business data. |
| `STORIES_REVIEW_KEY` | *(empty: stories off)* | **Secret.** 16+ characters. Switches on **Share your experience** on the landing page; stories wait in `SHOP_DATA_DIR` until approved with this key ([how](#the-landing-page-proof-not-promises)). Needs server storage. |
| `TRUST_PROXY` | *(empty: off)* | Set to `1` only when an HTTPS tunnel or reverse proxy is in front. The per-person limits (speech, internet answers, saves, photos, stories) then count each phone by the address the proxy adds to `X-Forwarded-For`, instead of counting everyone as the proxy. Off by default, because without a proxy anyone could write that header. |
| `HOST` | `0.0.0.0` | Address the server listens on inside its container or machine. Only change it to keep the server to one address (for example `127.0.0.1`). |
| `STATIC_DIR` | `dist/` next to the server | Folder of the built web app the server hands out. Only for running the server against a build kept elsewhere. |

The three shop settings can also be set per device in **Menu → Shop settings**; those win over the server's.

**Menu → Voice status** shows which speech engine is in use (Sarvam, primary, or the browser's, fallback), and says **Band hai: server par SARVAM_API_KEY nahi lagi** when no Sarvam key is set; whether spoken replies are available and which voices were found; the background-noise switch; and whether internet answers are on.

## Architecture

```
            speech                    text                 structure                 knowledge
 Wispr Flow / keyboard mic ─┐
 Bolo (Web Speech API) ─────┼─► one text box ─► parser (src/nlu) ─► dialogue engine ─► shop record
 typing / sample / tap ─────┘   sends after 2 s    + word lists       (src/dialogue)     (src/kb)
   best of the engine's guesses                                            │    │            │
   (src/voice/rerank.ts)            spoken + shown reply ◄── templates ◄───┘    │            │
                                    (src/i18n, src/voice/tts)                   │            ▼
                                                                                │   one job record ─► bill · hisaab ·
        only when the shop has no record, and only if a key is set              │   skill log · diagnostic card
        ┌───────────────────────────────────────────────────────────────────────┘   (src/jobs/outputs.ts)
        ▼
 POST /api/assist (server/serve.mjs) ─► Claude + web search (server/assist.mjs) ─► an answer marked
                                                                                   "from the internet", with its pages
```

Everything below the text box is **pure functions over one data object**, with no browser APIs, which is why the acceptance tests can assert every quoted reply without a browser. The internet step keeps to that: the engine only records that a lookup is open, the app fetches the answer, and the engine is handed the result as one more input.

```
src/
  domain/types.ts        Data model: people, jobs, fix records, questions, words, conversations
  lexicon/               Built-in word lists and language
    appliance/           machines, brands, parts, symptoms, concepts, actions
    packs/               the shop types, and the equipment, parts, brands and faults of the other trades
    common.ts            negations, the confirm word, money and duration words
    numbers.ts           number words in Hinglish, Hindi, English
  nlu/                   Speech-to-structure
    translit.ts          Devanagari / Gujarati → Roman
    normalize.ts         tokens and phonetic folding
    repair.ts            rejoins words the speech engine split, joined or spelt out
    numbers.ts           "saade teen sau" → 350
    lexindex.ts          longest-phrase lookup; shop words win
    parse.ts             machine, brand, symptoms, fix, part, amount; "… bola?" check
  kb/kb.ts               Matching rule, verification, each Ustaad's queue, who covers which machine
  dialogue/
    technician.ts        Ask, clarify, escalate, internet follow-up, log a job, corrections, word learning
    ustaad.ts            Approve, reject, tip, answer
    samples.ts           One sample line per spoken line in the brief
  assist/client.ts       The page's side of internet answers: what is sent, and nothing more
  i18n/                  Replies and interface text in Hinglish, Hindi, English;
                         shown form and spoken form of every reply
  jobs/outputs.ts        The four outputs, as views of one job record
  kb/stats.ts            Every figure the app shows, computed from the records (the one source of truth)
  kb/map.ts              The Knowledge Map: machine → fault → fix → jobs, people, approvers
  dialogue/commands.ts   Spoken commands: grammar, role rules, answers, read-back of changes
  app/story.ts           The guided story: acts, completion checks from the records, next move
  store/                 One storage slot per shop, the demo seed, a new shop from onboarding, optional server settings
  nlu/normalizeTranscript.ts  The tidied transcript for review; the raw one is kept beside it
  app/actions.ts         Everything the interface can do: log in, send a line, add a person
  voice/
    audio/recorder.ts    Microphone capture: constraints, container choice, level frames, pause and length limits, clean-up
    audio/analyse.ts     What the level shows: ok, weak, noisy, no speech, silent, too short
    stt/sarvam.ts        Sarvam Saaras v4 through POST /api/transcribe (primary, with a key)
    stt/types.ts         Speech-to-text provider interface
    stt/browserSpeech.ts Web Speech API adapter
    stt/registry.ts      The list of providers and microphone languages
    rerank.ts            Chooses among the engine's guesses
    phrases.ts           The shop's words, offered to engines that take a phrase list
    tts/browserTts.ts    speechSynthesis
    useComposer.ts       The one input: mic, dictation, typing, samples; 2-second send
    useSpeaker.ts        Speaks each new reply once
  ui/                    React components, cards and sheets
    screens/             Welcome and onboarding, Login, Technician (with the dashboard), Ustaad, Records Portal, Settings
server/
  serve.mjs              Serves the built app (+ /config.js, /healthz, POST /api/assist, POST /api/transcribe)
  assist.mjs             Internet answers: the request to Claude, and reading the reply
  transcribe.mjs         Sarvam speech to text: the request, limits, and honest error reasons
e2e/                     Browser tests
```

**Swapping the speech engine.** The app talks to speech recognition only through `SttProvider` (`src/voice/stt/types.ts`). To add an engine, implement that interface in one file and add it to the list in `registry.ts`. Nothing else changes.

**Shop types and equipment.** One catalogue holds every machine, part, brand and fault with a unique id (`src/lexicon/appliance`, `src/lexicon/packs`). A shop type (`src/lexicon/packs/index.ts`) picks which of them a shop starts with, its default safety line, and its fault buttons; the shop narrows or extends that list in Settings. Machines without an either-or clarification fall back to the fault buttons. A tested rule keeps every phrase naming one thing within a shop (`src/lexicon/packs.test.ts`). To add a shop type, add an entry to `PACKS`.

**Data, organised around the shop.** Each shop is one JSON object in its own `localStorage` slot (`voice-ustaad:shop:<id>`); an index (`voice-ustaad:shops:v2`) lists the shops on the device and which is open. The demo is one more slot (`voice-ustaad:shop:demo`), marked as a demo. Nothing is shared between slots. Inside a shop:

| Entity | Where it lives |
|--------|----------------|
| Shop, owner, location, type, currency, equipment, the shop's own catalogue | `shop` |
| Owner, Ustaads, technicians (role, language, designation, experience, contact) | `users` |
| Jobs (customer, machine, brand, fault, fix, parts, amount, payment, warranty) | `jobs` |
| Fix submissions and verified fixes (pending, approved, rejected; who and when) | `fixes` |
| Questions for the Ustaad and their answers | `questions` |
| Shop vocabulary | `words` |
| Part price list | `prices` |
| Customers, transactions, warranty records and skill logs | Derived from `jobs` when shown, so they can never disagree with the job |

Every record carries the person's id rather than their name, so renaming someone changes the name everywhere at once. A backend would replace the storage functions in `src/store/db.ts` and keep everything else. Data saved by the first builds (`voice-ustaad:db:v1`) is moved into the demo slot on first load, and the device opens on the welcome page; it never becomes a real shop's identity. Two tabs stay in step, so you can keep a technician in one window and the Ustaad in another. A service worker caches the app shell so the app opens without a signal; shop data never passes through it. The server stores nothing.

**What leaves the device.** Nothing beyond what you switch on: with a Sarvam key, each recording and the shop's speech terms go through this app's server to Sarvam; an [internet lookup](#what-leaves-the-device) sends the machine, the fault and what was said about it. Without a Sarvam key, the browser's own speech recognition sends audio to the browser vendor, as described [above](#limits-stated-plainly).

**Stack.** TypeScript, React 19, Vite 8. Tests with Vitest and Playwright. The container is `node:22-alpine` running a small Node server. The server has one runtime dependency, the Anthropic SDK, and loads it only when that key is set; the Sarvam call uses Node's built-in `fetch` and `FormData`, so it adds no dependency.

## Third-party dependencies

**Runtime services**

| Service | Role | Key | Cost | Risk | Fallback |
|---------|------|-----|------|------|----------|
| Browser Web Speech API: `SpeechRecognition` | The Bolo button | None | Free | Run by the browser vendor; no SLA; not in every browser; needs a network in Chrome | Dictation, typing, tap buttons |
| Browser Web Speech API: `speechSynthesis` | Spoken replies | None | Free | Voices vary by device | Replies are always on screen |
| Wispr Flow (optional, the user's own) | Dictation into the text box | None in this app | Free tier / Pro | A separate product on the user's device | The Bolo button, typing |
| WhatsApp `wa.me` link | Sending the bill | None | Free | Opens WhatsApp only if installed | Copy the bill text |
| `upi://pay` link | Payment | None | Free | Needs a UPI app; not clickable inside a WhatsApp message on every phone | The UPI ID is shown in the bill |
| Anthropic API: Claude (`claude-opus-5-5`) with web search. **Optional, off by default** | Internet answers when the shop has no record | Your own, in `INTERNET_ANSWERS_API_KEY` | Paid per use: tokens plus a charge per search ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)); see [Cost and limits](#cost-and-limits) | A paid outside service with no guarantee from this project; what it returns is unverified; needs a network | No key, offline, any error or a limit reached: the standard line and the Ustaad |

No other network calls are made. There is no analytics and no font CDN, and the server keeps no data.

**Packages in the app**

| Package | Role | Licence |
|---------|------|---------|
| `react`, `react-dom` | Interface | MIT |
| `@fontsource-variable/anek-latin`, `-devanagari`, `-gujarati`, `-kannada`, `@fontsource/mukta` | The Anek type family (and Mukta), bundled so Latin, Devanagari, Gujarati and Kannada match and work offline | OFL-1.1 |
| `@anthropic-ai/sdk` | On the server only: the call to Claude for internet answers. Loaded only when a key is set | Apache-2.0 |

**Development only:** `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test`, type packages.

## Testing

```bash
npm test
```

1,220 unit and acceptance tests (Vitest). They include every quoted line in the brief, asserted word for word against the seeded shop, in Hinglish, Hindi and English.

Two independent reviews shaped them. The first, of the conversation logic, found twenty ways the app could save, approve or say something nobody meant; each is fixed and has its test in `src/dialogue/hardening.test.ts` (107 tests). The second, of the login page, Ustaads by product, the speech changes and internet answers, found a dozen more, among them a speech guess that could become "yes" and a demo step that could speak as the wrong person; those fixes are tested in `src/voice/rerank.test.ts`, `src/app/people.test.ts`, `src/dialogue/web.test.ts` and `server/assist.test.ts`.

`hardening.test.ts` also runs two 1,500-turn random conversations and checks that nothing is saved, approved, rejected, learned or sent on any line that is not a plain "yes" or "no". The second runs with internet answers switched on, between all seven people, with the internet returning good answers, nothing, errors, and text written to look like an approval; it also checks that nothing the internet said became a fix, a tip, an answer or a word, and that every question reached the Ustaad for its machine.

`src/lexicon/packs.test.ts` checks every shop type's word list (no phrase names two things), parses sample sentences for each trade, and checks that equipment one shop adds is understood there and nowhere else. `src/store/shops.test.ts` runs the store against an in-memory localStorage: a new shop has no knowledge, two shops never see each other's records, resetting the demo replaces only the demo, and data from the first builds becomes the demo.

For the hackathon build: `src/kb/stats.test.ts` checks that every figure agrees with the records it comes from (open + done = all jobs; verified + pending + rejected + unverifiable = done; money received + due + unrecorded = billed; per-technician totals add up to the shop's; filtered sets give figures for that set; the Knowledge Map's totals equal the verified and waiting jobs) and that figures move when a job is logged. `src/dialogue/commands.test.ts` covers every spoken command, its role rules, the read-back before completing a job or recording a payment, English phrasings, and the Ustaad's ask-for-more-information loop. `e2e/product.spec.ts` runs the guided story's eight acts on the real app, a command with its results card, provenance on answers and on a gap, ask-for-info end to end, the Knowledge Map, the owner's impact panel, customers and sorting, and the wide and phone layouts (including no sideways scrolling).

The rest cover who a question goes to (`routing.test.ts`), the owner's changes and data saved by the first build (`people.test.ts`), choosing among the speech engine's guesses and repairing broken words (`rerank.test.ts`), the internet conversation (`web.test.ts`), and the server's side of it (`server/assist.test.ts`). The server tests use the official Anthropic SDK against a small stand-in for the Anthropic API that speaks the same streaming protocol, so the request the app really sends and the reply it really reads are both checked without a key or a network.

```bash
npm run e2e
```

210 browser tests (Playwright), including deleting a shop (`e2e/shop-delete.spec.ts`), the repair workflow (`e2e/repair-workflow.spec.ts`), the owner's portal (`e2e/owner.spec.ts`), internet answers with no API key against a stand-in search site (`e2e/web-keyless.spec.ts`), the landing page and founders (`e2e/landing.spec.ts`, `e2e/later.spec.ts`), language chosen once and kept everywhere (`e2e/languages.spec.ts`), starting a shop now and finishing later, restoring it with its key, Home from every section (`e2e/later.spec.ts`), sending by itself after 3 s of quiet (`e2e/speech.spec.ts`), including the 13 for the Sarvam recording path (`e2e/speech.spec.ts`), 12 for the six languages (`e2e/languages.spec.ts`) and 4 for sending by WhatsApp (`e2e/send.spec.ts`): builds the app, serves it, and drives it in Chromium. Three of them (`e2e/web-chain.spec.ts`) run internet answers as a whole chain: the real page, the app's real server and the official SDK, with only the Anthropic API itself replaced by a stand-in (`e2e/fake-anthropic.mjs`). They also read what went over the wire and check that no customer name, amount, person or key is in it.

To test a running copy instead, for example the Docker container:

```bash
E2E_BASE_URL=http://localhost:8080 npm run e2e
```

On a machine without Playwright's browser, run `npx playwright install chromium` once.

### What was verified, and how

| # | Scenario | Verified by |
|---|----------|-------------|
| 1 | Log in as Rohan, start a conversation | Browser test |
| 2–3 | The exact LG question and its verified answer | Unit and browser tests |
| 4 | Vague question gets the clarification | Unit and browser tests |
| 5 | Unsupported fault goes to Rameshbhai (and a fridge fault to Mukeshbhai) | Unit and browser tests |
| 6–7 | Ustaad approves; the fix is available at once | Unit and browser tests |
| 8 | A rejected fix stays out of the knowledge base | Unit and browser tests |
| 9–10 | Job by one sentence, saved on "Yes" | Unit and browser tests |
| 11 | "haan" / "hmm" do not save | Unit and browser tests |
| 12 | "no" starts the correction flow | Unit and browser tests |
| 13 | Three-times-price check | Unit and browser tests |
| 14 | A taught word persists | Unit and browser tests (with a page reload) |
| 15 | Search a completed job in Records | Browser test |
| 16 | All four job outputs | Browser test (bill text, `wa.me` link, `upi://pay` link, warranty, skill line, diagnostic card) |
| 17 | Data survives a refresh | Browser test |
| 18 | No microphone permission | Browser test |
| 19 | No API keys | The container runs with none. The one optional key adds internet answers and nothing else depends on it |
| 20 | `docker compose up` on a clean checkout | Built and started here; the browser suite passes against the container |
| 21 | The speech provider processes microphone input | **Partly.** See below. |
| 22 | Hinglish, Hindi, Gujarati handling | Unit and browser tests (Roman, Devanagari and Gujarati script input) |
| 23 | Fallback when the provider is unavailable | Browser tests (API missing, service unreachable, engine silent, offline) |
| 24 | Real transcription is distinguished from samples | Browser test |
| 25 | No pending or rejected fix appears as verified | Unit and browser tests |
| 26 | Generated records agree with the job | Browser test |

Added after the first version, at the project owner's request:

| | What | Verified by |
|---|------|-------------|
| A | Login page: a name from a list, an Ustaad per machine that the technician can change, no password | Browser tests |
| B | The Ustaad varies by product: questions, new fixes and re-checks go to the Ustaad for that machine | Unit and browser tests |
| C | The owner's Setup page: add a technician and an Ustaad, change who covers a machine, remove a person; the last Ustaad cannot be lost; data from the first build keeps its people | Unit and browser tests |
| D | A lower speech guess is used only when it says the same thing in words the app knows; no real word is ever turned into "yes", no amount changed, no "nahi" dropped | Unit tests, and browser tests with a scripted engine |
| E | Internet answers: asked only when the shop has nothing; said and shown as from the internet, with sources; a back-and-forth; then the standard line; never verified | Unit tests; server tests through the official SDK against a stand-in API; browser tests, two of which run the whole chain against that stand-in. **Not against the live API.** See below. |
| F | With no key the app is unchanged, and says the feature is off | Unit, server and browser tests; the container was run with no key |

Added with the shop-configurable version, at the project owner's request (`e2e/shop.spec.ts`, all browser tests):

| | Scenario | What the test does |
|---|----------|--------------------|
| A | New shop | Onboards Shakti Electronics (owner Amit Patel, Electronics repair, Ustaad Imranbhai, technicians Nish and Arjun); checks the dashboard shows them, that no demo name, sample button or seeded record appears, that required fields are checked, and that a refresh opens the shop, not onboarding |
| B | Dynamic escalation | Nish asks about a Samsung TV: `Jo tareeke the, sab dekh liye. Ab Imranbhai ko bhej doon?`; Imranbhai sees `Nish ka sawaal: …`, answers, and Nish hears `… Imranbhai ka jawab: …`; Arjun asking next hears it too. A new fix from Nish waits for Imranbhai (Nish cannot approve it), is approved from the Records Portal, and becomes an answer once three verified jobs share it |
| C | Records Portal | Two jobs by two technicians; search, open a job (technician, amount), the technician's profile, pending approvals, Nish's own record (equipment, activity, nothing of Arjun's), finance totals |
| D | Shop separation | A second shop (Kaveri Auto Works, Automobile, Ustaad Gowda sir): none of the first shop's names, vehicle words understood, its own Ustaad in the escalation line, no jobs; back in the first shop its job is there and nothing of the second |
| E | Persistence and rename | Adds a technician in Settings, logs a job, reloads, renames the Ustaad: the new name is on the dashboard, in pending approvals and in the escalation line, and the old one is gone |
| F | Demo mode | Opens the demo from a device that also holds a real shop: the banner shows, the LG microwave question answers `LG ke aise 11 mein se 9 mein …`, seeded records carry a *Sample* chip, and resetting the demo leaves the real shop's job in place |

Added for the hackathon build (Prompt 4):

| What | Verified by |
|------|-------------|
| Technician → Ustaad → verified knowledge → another technician | Guided-story browser test (eleven acts, each ticked from the records); unit tests for the question, approval and answer reuse |
| Spoken commands, role rules, read-back before changes | `src/dialogue/commands.test.ts` (18 tests) and browser tests |
| Statistics consistent with the records, and following filters | `src/kb/stats.test.ts` (12 tests) |
| Answer provenance, evidence line, lifecycle, "no record" card | Unit and browser tests |
| Ustaad asks for more information; fix stays pending until decided | Unit and browser tests |
| Knowledge Map, owner impact, customers, sorting | Unit and browser tests |
| Demo data separate from real shops; demo reset never touches a real shop | `src/store/shops.test.ts`, `e2e/shop.spec.ts` scenario F |
| Phone and desktop layouts | Browser test at 390 px and 1366 px wide (side panel only on wide screens, no sideways scrolling); screenshots reviewed by hand |
| Voice with Sarvam credentials | **Not tested**: no key was available, and the browser recording path for Sarvam is paused |
| Voice without credentials (browser fallback) | Browser tests with a scripted engine; real-voice transcription not exercised in the build environment |
| `docker compose up` | Built from a clean export and run with no key; the browser suite passes against the container |

**About #21, honestly.** The build environment has no microphone and cannot reach Google's speech service, so a real voice was never transcribed during development. What was verified:

- With a real Chrome build, the app's adapter drives the real engine and reports its events correctly (it started, failed with "no microphone", and the app showed `Mic nahi mila. Likho ya button dabao.`).
- With a scripted engine standing in for the browser's, the whole microphone path is tested: live words in the box, the two-second send, the *Mic* label, Hindi-mode Devanagari being understood, empty results, and every error.

**Before a demo, tap Bolo once in Chrome on the device you will present from** and say the first sample line.

**About internet answers, honestly.** No Anthropic API key was available while this was built, so no real lookup was ever made: not one real search, not one real answer, and no real bill to read a cost from. What was verified is everything around that last hop. The request is built with the official SDK and type-checked against it. A stand-in API confirms what is sent (the model, the web search tool, the limits, the instructions) and that replies in the documented shape are read correctly, including pauses, refusals and every error. In a real browser, the page, the server and the SDK were run together against that stand-in, in the app's own build and in the Docker image. What is not known until someone runs it with a key: whether the live API accepts the request exactly as sent, how good the answers are for real faults in Hinglish and Hindi, how long a lookup takes, and what it costs.

**Before relying on it, set your key and ask one question the shop has no record of** (on fresh demo data, the sample `IFB microwave mein sparking`), then read the server log line for that lookup.

## Prompt 15: quicker sending and the internet act

- **Sends 1 second after the person stops talking**, not 3 *(later set back to 3 seconds at the project owner's request; see the latest section)*. The words still land on the send button with its own short wait, so they can be read and changed before they go; that is why the extra seconds were not needed. The countdown ring and its "Sending in 1 s" line count the new second. One trade-off to know: a pause longer than a second inside a sentence now sends what came before it, and the person taps the mic again to go on. The voice tests were changed to match: a 0.6 s breath keeps recording, a 1.5 s pause sends the first sentence.
- **The internet act (Act 13) says less.** It now reads: a smell from the fridge, nothing in the guide, so the app searches the web and says what to check; **if three answers do not fix it, the Ustaad**. It no longer explains how the answer is marked or where it came from, and the other acts (the two common causes, the IFB sparking act) no longer speak of a missing record. The app itself already tries three internet answers before offering the Ustaad, without saying how many it has tried.
- **"Later" on the amount question says "Later".** The button that leaves the amount for afterwards was showing as "Don't know", because it shared its signal with the "skip" answer. It now has its own, so it keeps its label in every language and still saves the job with the amount "not given".

## Prompt 16: Home, instant language, six fixes, photos

- **Why the app exists, said plainly.** The landing page now opens its case with *"Every call to the Ustaad fixes one job. Then the answer is gone."* (in each language), told like a short film: the demo shop's people drift past in slow crossfading close-ups behind the headline; a switch shows the same week twice as photo frames that slide in on their own (on the phone, tinted red: the answer helps one job, the Ustaad keeps stopping, the next technician calls again; with Voice Ustaad, in green: the answer stays on record, the Ustaad only sees new questions, the next technician gets it at once); then, with faces, what it means for the technician (fixes it himself and learns), the customer (the home is up and running sooner, with no repeat visits and money saved) and the shop (the Ustaad's time goes to the hard jobs, so it can take more customers). No figures are claimed. In the app, Home repeats it as *"Ek baar poochho, poori team ke kaam aaye"* with three counts from the shop's own records: questions answered from the records, the Ustaad's answers used again, and verified fixes kept. They start at zero in a fresh demo and rise as it is used. The customer card shows a homemaker, and the demo stories now include two of the demo shop's customers, Hema Shah (her LG microwave's HV diode, replaced the same day) and Meena Barot (her Whirlpool fridge's relay, replaced on the first visit, on Mukeshbhai's advice): jobs that are in the demo shop's records, told by fictional people with AI-generated portraits, labelled as such.
- **A Home tab, and a four-tab bar.** Home, Technician, Ustaad, Records (the owner also keeps a Shop tab). Home is the shop at a glance, like the front page of a service app: a greeting with the person's face and a big "say the problem" bar (it opens the conversation with the microphone on), short moving clips of the shop's machines that slide past on their own (a swipe takes over; a real clip in `src/assets/clips/<machine>.mp4` replaces the drawn one), what is waiting (questions with the Ustaad, open jobs, jobs done today), the machines as coloured tiles (a tap opens the conversation with the machine already typed), the team's faces, and a banner.
- **Faces.** Everyone in the demo shop (Rohan, Imran, Jignesh, Sunil, Rameshbhai, Mukeshbhai and Hasmukhbhai) has a portrait: AI-generated images of fictional people, made with OpenArt and captioned as such, shown in the header, on Home, in the people lists and in the landing page's demo stories. People in a real shop get a round initial in their role's colour. The founders, Nivedh Govil and Jivesh Govil, are shown with their own photos as close-ups. *(The "AI-generated" captions were later removed at the project owner's request.)*
- **A language change shows at once, everywhere.** Every reply is kept in all six languages: each step of the conversation is run once more per language on a private copy of the data, and the replies it produces are kept beside the original (text, spoken form, card and buttons). Changing the language in the ⋯ menu, in the middle of a job or of the demo, changes the whole conversation on screen at once, without asking again. A person who chose their own answer language keeps it. Internet answers stay in the language they were fetched in.
- **Six fixes before the Ustaad: three rounds of two.** Guided troubleshooting gives two causes, then (if they did not fix it) one question, then two more, then two more, and only then offers the Ustaad. The built-in guide now lists up to six causes per fault (general repair practice; two faults kept their three because there are no more real causes). Internet answers give exactly two new checks each time, three times, and never say how many there have been.
- **Swipe-through carousels on the landing page.** One carousel (swipe on a phone, arrows and dots on a computer, moving on its own until touched, still for people who ask for less motion) carries: *What Voice Ustaad does* (six photo cards: speak, answers from the shop's own work, fix it yourself first, the Ustaad approves, bills and accounts, your own language), *How to start* (three), *Who gains what* (technician, customer, shop), and the demo stories in two rows: four customers (Hema Shah's LG microwave, Harish Makwana's Blue Star AC, Meena Barot's Whirlpool fridge, Sunita Vaghela's LG washing machine: each a job in the demo shop's records) and the team. Every person shown is a fictional person of the demo shop with an AI-generated portrait, and the section says so. *You do not start from zero* is a dark band with machine drawings drifting behind it: the library's counts (machines, parts, brands, faults, troubleshooting steps, languages) as coloured cards that swipe, every machine the app knows sliding past as icon chips, and the guide's line (now: up to six causes, two at a time) beside a photo.
- **Error codes are understood.** "Daikin Inverter Window AC, U4 error code" (or "...mein U4 error aa raha hai") is read as the AC showing an error code: the code is said back ("Daikin AC, showing an error code (U4)") and shown on the guide card, and the guide offers its checks two at a time, as options (It worked / It did not work / Send to the Ustaad). What a code means depends on the brand and model, so the built-in guide does not claim it: its checks are the general ones an error code on an AC, fridge or washing machine leads to (supply voltage, connections, sensors, fans, the control board). With the internet key on, the search includes the brand, machine and code, which is where the exact meaning comes from; the code also goes to the Ustaad with the question. It works for every brand, machine and code shape: codes with digits anywhere (U4, E1, E-04, F03, CH05, 22E), codes of letters only next to "error" or "code" (AF, ACH, UE, dE, kept as the display shows them; typed or heard in small letters, such as "ach", they are read as ACH unless they are an everyday word such as "de" or "koi"), a number after "error code" (2), and hex codes (0x0007); model numbers (MS2049) and words such as "error de raha" are not taken for codes. A machine without its own error-code entry in the guide (a microwave, TV, RO, inverter, scooter, laptop and the rest, in whichever trade the shop is) gets the general checks: connections, fuse, sensor, control board.
- **An error-code chart: the meaning first, as the brand documents it.** For 87 codes the app says what the code means before anything else (the root cause, as a web search's first line would), then that code's own checks, two at a time: Daikin AC (U4, U0, U2, A1, A5, A6, AF, E1, E5, E6, E7, F3, H6, J3, L4, L5), LG AC (CH05, CH10, CH38, CH61, CH67 and the sensor and compressor groups), Samsung AC, IFB washing machine (ACH, ACL, door, unbalance, tap, drain, heater and more), LG washing machine (IE, OE, UE, dE, LE, PE, tE, FE, CE, AE), Samsung washing machine (4C, 5C, UE/UB, dC/dE, 3C, LC, OC, HC, 1C), Bosch washing machine (E16, E17, E18, E23, E19, E36, E60), LG fridge (dH, FF, CF, rS, FS, dS, CO, 22) and Samsung fridge, plus a few agreed Voltas, Blue Star and Carrier codes, and dE (door error) on any washing machine. Every entry names its source on the card (manufacturer pages first; the few third-party ones say so, and some come from the brand's pages outside India, so a model may differ). All of it is in six languages and works offline (`src/kb/errorCodes.ts`, `src/kb/errorCodesData.ts`). A code that is not in the chart goes to the internet search when it is on, which looks up brand, machine and code together and must say first what it means; offline, the app says plainly that the code is not in its chart, points to the model's manual or sticker, and gives the general checks.
- **Why not just search Google?** The *One call, one job* section adds three swipe-through cards: your shop's answer, not a general one (the shop's verified jobs and the Ustaad's approved fixes, with local parts and prices); at the machine, by voice, in your own language; and what is learned stays in the shop (every solved job in the records, with the bill and warranty, helping the next technician). It also says plainly that the app is for every repair shop, one technician or twenty.
- **More of the photos, in motion.** The login screen opens on a slow reel of the demo shop's people dissolving into one another, and the banner at the foot of Home is a swipe-through of the whole team and four customers, each named with their role (AI-generated images of fictional people, captioned so). Both are still for people who ask for less motion.
- **Real feedback from technicians.** Three working technicians (one who services IFB washing machines, two who service Daikin ACs) said the app would help because it works by voice: better than Google, where they have to type, and it saves them typing while they work. Their words are summarised, their names withheld at their request, and the cards are marked *Real feedback*, apart from the demo shop's fictional people. They appear after *Why not just search Google?* and at the top of the stories. Pictures beside them are illustrative AI images and say so (*not the technician's photo*); until those files are added, a machine icon is shown.
- **Eleven story acts.** Acts 1–3 (the problem, he asks, the shop answers) are one act; the plate act is now only "it worked saves the job by itself", which already shows the causes first; "the knowledge is kept" is part of "the whole team benefits". The WhatsApp bill and the account entry stay separate.
- **One type scale, small by default.** Every font size in the app is one of seven steps (now 12, 13.5, 15, 16.5, 19, 22.5, 28 px, one step bigger than the first 11 to 26), so text no longer jumps between sizes; *Small* is the default text size.

## Prompt 17: seven machines' replies, the bill by WhatsApp or email, contact, and a code review

- **Real replies for seven machines.** Under *What Voice Ustaad does*, a carousel shows a technician's line and the app's answer for seven machines: microwave, AC, fridge, washing machine, RO, fan and TV. Each answer is worked out on the page, at that moment, by the app's own engine on a fresh copy of the demo shop, and labelled with where it came from (the shop's verified jobs, or the general guide).
- **Inside the app.** A second carousel shows what the app makes from one finished job of the demo shop: the bill as the WhatsApp message (one tap sends it; with the shop's WhatsApp number connected the app sends it itself), the payment and warranty as they go into the account (the example's 3-month part warranty is marked as entered for the example), and the knowledge map (each machine's jobs, verified in green and waiting in yellow).
- **The bill by WhatsApp or email.** The bill sheet now has an **Email** button beside **Send on WhatsApp**: the phone's mail app opens with the bill as the subject and body (without WhatsApp's bold marks), and the customer's address is typed there. The landing page says it plainly: the bill is generated when the job is done, ready to send to the customer's WhatsApp or email. Nothing says a bill was sent unless a send went through.
- **The library counts include the error-code chart.** *You do not start from zero* now has a card for the 87 error codes (with their meanings) and counts the chart's checks in the troubleshooting steps; its guide line names the codes and brands too. All counts are worked out from the app's own data, never typed in.
- **The name is always Voice Ustaad.** It is a name, so it is never translated: in Hindi, Gujarati, Marathi and Kannada it is written in that script (वॉइस उस्ताद, વૉઇસ ઉસ્તાદ, व्हॉइस उस्ताद, ವಾಯ್ಸ್ ಉಸ್ತಾದ್), and in Hinglish and English as Voice Ustaad, in every line, the header, login and setup. The page also tells the browser not to machine-translate it (the app speaks six languages itself; a browser's translation turned "Ustaad" into "Master"), and not to darken it in a phone's forced dark mode, which turned the yellow buttons maroon.
- **Contact us, and the shop key at the foot.** The landing page ends with **Open a shop with its key** and then **Contact us**: 202 Gods Gift, Alkapuri, Vadodara, Gujarat 390007, India, and nivedhgovil@gmail.com (a mail link).
- **Fixes from a review of the whole code.** A conversation saved before an app update can no longer crash on its next line when the guide it was in has changed. An error code is no longer mistaken for a size, a voltage or a count ("7kg", "230v", "2nd"); the code next to "error" wins. A cause the technician already said was fine is not suggested again after the question. Each phone keeps one shop key even when it cannot store it, saves one at a time (a slow older save can no longer land after a newer one) and tries again after a failed save. On the server, a shop file it cannot read is an error, never "no shop" (so no new key can claim it), the temp file of each save has a name of its own (two containers on one folder no longer clash), and a save checks the key without re-reading the whole stored shop. Behind an HTTPS tunnel or proxy, `TRUST_PROXY=1` counts each phone on its own for the per-person limits instead of counting everyone as the proxy. A result that arrives after its shop was closed is dropped quietly instead of failing.

## Prompt 18: a voice that talks, every machine and brand, the customer's trust, +91

- **Replies are said, not read out.** A spoken layer turns each written reply into how a person would say it: an opener (*"Achha Rohan, suno."*), lists as *"pehli baat… doosri baat…"*, no brackets or "1)", and an invitation after a shop answer (*"Karke dekho, phir batana."*), in everyday Delhi Hindi, Gujarati, Marathi, Kannada and Indian English. With a Sarvam key, each language is spoken by Sarvam's natural voice for that language. Details: [Spoken replies](#spoken-replies-said-like-a-person-in-each-languages-own-voice).
- **Every machine in the home, every brand on it.** Under *You do not start from zero*, the 47 machines and 87 brands the app already knows are laid out the way a household thinks of them: kitchen (microwave, mixer, fridge…), cooling and air (AC, cooler, fan…), water (RO, geyser, pump, taps…), laundry and cleaning (washing machine, vacuum cleaner), TV and music (TV, sound system, set-top box), phones and computers, power and wiring (inverter, stabilizer, switchboard…), and vehicles, each group with its own colour, its machines as icons and its brands as name tags (Kent, Aquaguard, Livpure for water; Voltas, Daikin, Blue Star for cooling; and so on). It moves through the groups on its own until tapped; **All** shows the whole field. Everything is read from the built-in catalogue, and the page says brand names are there so the app recognises them, with no tie to any company.
- **The customer's trust, said plainly.** *Who gains what* has a fourth card, *Clear to the customer*: the fix comes from the shop's own past jobs, not a guess, and the bill names the part, the work, the price and the warranty; nothing hidden, so less to doubt. Harish Makwana's story (a fictional demo customer, labelled so) adds one line: the technician showed him on his phone what had fixed the same fault in this shop before, and the bill listed just that part. No figures and no promises are made about trust.
- **Phone numbers start with +91.** Every phone field (shop, Ustaad, people, the customer on the bill) shows **+91** already, so only the 10-digit number is typed; another country could be picked (since changed: +91 only, see the latest section). A number pasted in full (+91 98765 43210, 919876543210, 09876543210) is understood, and numbers are kept with their country code, so the bill's WhatsApp link always works.

## Prompt 19: a sound when it listens, and more accents understood

- **It sounds like it is listening.** Tapping **Bolo** plays two quick rising notes the moment the microphone is really on, and two falling notes when it stops listening (after the pause, or when **Ruko** is tapped), with a light buzz on phones that vibrate, as in WhatsApp's voice notes. The sounds are made in the browser (Web Audio, no sound files), soft and under a quarter of a second, and wait for the microphone to actually start, so a permission prompt or a failed start never plays them. **Menu → Voice status → Microphone sounds** turns them off (`src/voice/earcon.ts`).
- **The same language in different accents.** With a Sarvam key, Saaras listens in code-mix mode and, on **Mic: Auto**, detects the language of each recording, which covers regional accents of Hindi, Gujarati, Marathi, Kannada and Indian English. After that, every word goes through a phonetic key before it is matched (`src/nlu/normalize.ts`), which now also folds the regular habits of regional accents: **b for v** (Bengali, Odia, Bihari: "inbertar"), the **vowel before "st"/"sk"** (Hindi belt, Punjabi, Gujarati: "istabilizer", "ishtabilizer", "iskrew"), and **-or/-er endings** ("moter", "invertor"), on top of the ones it already had (ph/f, w/v, z/j, sh/s, dropped aspiration, long vowels). TV and AC are also known as the letters are said in different accents ("teevee", "tivi", "tibi"; "e si", "eyesee"). A word that is only close, not the same ("laptap"), is still asked about ("did you mean laptop?") rather than guessed. Tested with 23 accented lines (`src/nlu/accents.test.ts`).

## Prompt 20: only the solution is said; Karnataka and South Indian speech

- **The technician hears only the solution.** Replies no longer say where an answer came from: no *"Internet se mila"*, no *"Shop ka pakka anubhav"*, no *"searching the internet"* (now *"Ek pal, dekh raha hoon."*), and the line after saving a fix no longer says how it was solved. Each card keeps a small, silent source tag: an icon only, its words read by a screen reader and shown on hover or a long press, never written in the reply or spoken. The web card's note now only says whom to ask (*"Shak ho toh Rameshbhai se poochho."*), and the pages it used are folded away under a small link. The records and the Ustaad's review screens still keep exactly where each answer came from.
- **Bengaluru and the rest of Karnataka.** With the large user base in Bengaluru in mind, the app now understands (`src/nlu/southIndia.test.ts`, 28 lines):
  - **Bengaluru Kanglish**, in Roman letters or in Kannada script as Sarvam writes it: *"fridge cooling aagtilla"*, *"AC on aagtilla"*, *"washing machine spin aagtilla"*, *"fan sound bartide"*, *"AC inda neeru leak aagtide"*, *"geyser bisi neeru barta illa"*, *"ಫ್ರಿಜ್ ಕೂಲಿಂಗ್ ಆಗ್ತಿಲ್ಲ"*;
  - **written Kannada** as in Mysuru: *"ಫ್ರಿಜ್ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ"*, *"ಗೀಸರ್ ಬಿಸಿ ನೀರು ಬರುತ್ತಿಲ್ಲ"*;
  - **North Karnataka** (Dharwad, Hubballi, Belagavi): the *"-aakattilla"* negative (*"thanda aagakattilla"*, *"ಆಗಾಕತ್ತಿಲ್ಲ"*, *"ಬರಾಕತ್ತಿಲ್ಲ"*), *"ತಣ್ಣಗ"* without its final vowel, and the *"-kattaiti"* progressive;
  - **Mangaluru**: *"neeru leak untu"*;
  - **English as spoken across South India**: *"is not cooling only"*, *"is not coming on itself"*, *"is giving sound"*, *"hot water is not coming"*, *"fridj not kooling"*.
  A line that says the machine works (*"AC cooling aagta ide"*) is not read as a fault. With a Sarvam key, Kannada and Kanglish recordings are transcribed by Saaras in code-mix mode and, on **Mic: Auto**, the language is detected per recording.

## Prompt 21: plain enough for anyone, at any age

Written for 40 to 50-year-old shop owners, technicians, judges and investors seeing it for the first time. The default text size stays *Small*, as the project owner chose; the ⋯ menu still makes it larger.

- **The idea in thirty seconds.** Right under the opening, *"Teen kadam. Bas itna."* shows three big steps, each with a face and one plain sentence: the technician speaks at the machine in his own language, the app says what to do from what the shop's Ustaad fixed before (and says it aloud), and one line records the job with the bill ready for the customer. It ends on what each person gets: the owner sees every job, the Ustaad's time is saved, the customer's machine works sooner.
- **Every part of the page one tap away.** Buttons under the opening jump straight to *How it works, Why it matters, What it does, Stories, Price* and *Questions*.
- **Time to read.** Carousels never move on by themselves faster than one card in seven seconds, and after a tap or a swipe they wait twenty seconds before moving again.
- **Customers from across Gujarat.** The four customer stories are now from Ahmedabad (Hema Shah), Rajkot (Harish Makwana), Vadodara (Meena Barot) and Surat (Sunita Vaghela), still marked as fictional examples with AI-generated portraits.
- **In the app: how to use it, once.** The first time a technician opens Home, a card shows three steps with big icons: press the yellow Bolo button and say the machine and the problem; listen to and read the answer; when it is done, say one line ("diode badla, 350 rupaye") and the app does the rest. Closed once, it stays closed.

## Latest: short bullet answers, shop records first, conversation fixes

**What the technician sees and hears (30 Nov, the owner's instructions).**
- **Short lines, not paragraphs.** Every reply is shown one sentence per line, with each numbered check on a line of its own (`src/ui/readable.ts`). Only the screen changes; the words and what is spoken stay the same.
- **Internet answers are bullet checks**, at most 10 words each, such as *• Check the inlet valve filter for dirt* or *• Test the inlet valve coils with a meter*. They have no "if it is clogged, that is the likely cause", no closing sentence and no note on where they came from.
- **No site is ever named.** The model is told never to name a website, company, manual or forum. The server also removes any that slip through ("AppliancePartsPros says…", "according to IFB support,", "(x.com)"; `withoutSourceNames` in `server/assist.mjs`). The internet card no longer lists pages. It keeps its small globe tag and the "if in doubt, ask the Ustaad" note, and the pages stay with the case.
- **Every check is read aloud.** Replies used to be cut at five sentences, so the second check was often never spoken; the limit is now 10 sentences, 900 characters. The closing "Tell me if it works…" line is on screen with its buttons and not spoken. Speech is 10% faster by default (rate 1.19; Settings still offers 0.9 to 1.3).

**Where answers come from (replaces "the internet beside the shop's records" below).**
1. **The shop's own records first, alone.** No internet search runs beside a shop answer.
2. **The internet only when the records have nothing**, or once every recorded fix has been tried. It gives two checks a round, and each "it did not work" brings the next two.
3. **After three rounds, the Ustaad.** With no record and the internet off or failing, the guide's checks are the backup, also two a round.

**Conversation fixes.**
- **A part named as the fix is taken once.** "The IGBT fixed it", "I replaced the inductor coil", "fix the door handle" or "I did a reset" is saved; a part the app does not know is kept under the technician's own words.
  - Saying it while the amount is asked corrects the job just saved, keeping its bill number.
  - Bare filler words ("next", "yaas", "યશ") are never taken as parts.
  - A bare part of another machine (a "magnetron" for an RO) is not taken either.
- **"It worked" is understood wherever it is said:** after sending to the Ustaad, while the fault is still being asked, at the offer to send to the Ustaad, or during the checks. The app then asks what fixed it, or saves the job if the line says so. It never restarts the diagnosis or searches again.
- **New words understood:**
  - induction cooktop, IGBT, induction/inductor coil, reset;
  - a **door fault** (door not closing or opening, darwaza band nahi ho raha, handle broken) on washing machines, fridges and microwaves, with guide checks: door switch, hinge, gasket.
- **"Ask Henry Ford"** (the shop's Ustaad by name) sends the case to him, asking for the machine once if it is not known.
- **Receipts in plain words.** "Make the receipt", "create the bill", "receipt bana do" and "रसीद बना दो" show the bill of the job just done and how to send it. With a number, the existing confirm-and-WhatsApp flow runs. A send to the owner ("पावती मालकांना पाठवा") stays a send. Nothing is called sent without WhatsApp accepting it.
- **Order is kept.** A search or send result is applied only while its own request is still the one open. An answer that comes back after the technician has moved on is dropped, never shown after a newer reply.

**Tests.**
- `src/dialogue/conversation-fixes.test.ts` covers every reported case and variations across appliances, parts and languages. It also checks that no question is asked twice in a row.
- `e2e/conversation-fixes.spec.ts` runs the same flows in a browser.
- The six-language evaluation guards still hold.

## Latest: the internet beside the shop's records; every job to the owner and the Ustaad; delete a shop

**Where answers come from** (the owner's choices, 30 Nov; this replaces "records, then guide, then internet"):
- *(Replaced on 30 Nov: the shop's answer now stands alone, and the internet is asked only once the records have nothing left; see the section above.)* **The shop has records of the fault:** its answer comes first, with real counts ("LG ke aise 11 mein se 9 mein HV diode kharab nikla"). The internet was searched beside it, and its answer is added below. That card is marked *From the internet · not shop-verified* and lists its pages. "Kaam ban gaya" still saves the shop's fix. If the search fails, one line says why, and the shop's answer stands.
- **No record:** the internet only. The guide's checks are the backup, so the technician is never left with nothing. They come when the search fails (with the reason) or finds nothing, or when internet search is off or the phone is offline. Past them the Ustaad is offered, and the internet is not searched a second time.
- An error code in the app's chart is still answered from the chart at once.

**Every finished job goes to the records, the owner and the Ustaad.**
- It is saved in Records, as before.
- **The owner and that machine's Ustaad get it as news** (who did it, the machine, the work, the amount):
  - a *New jobs* list on the owner's portal and on the Ustaad's screen, with a count on their tab;
  - *Mark all seen* clears it.
  - Nothing asks for their approval; a fix is still trusted after it works on two jobs.
  - The technician who did the job, and an owner who did it himself, are not told about their own work.
  - Undo takes the news back.
- **The owner also gets it by WhatsApp**, sent automatically when WhatsApp is set up on the server. Each job in the owner's list shows what happened:
  - *Sent to you on WhatsApp*;
  - *Key not set (WHATSAPP_TOKEN)*;
  - *no number for you in Settings*;
  - *not sent*, with WhatsApp's reason.

  It is never called sent unless WhatsApp accepted it, and a retry never sends twice.

**Delete a shop.** Each shop under *Your shops on this phone* has *Delete shop*; a second tap confirms. The same is in Settings → Shops.
- It deletes the shop and its records on this phone and, if the server kept a copy, that copy too. The server only deletes with the shop's own key: `DELETE /api/shop`.
- If the server cannot be reached, nothing is deleted, so no copy is left behind with its key gone. The app says so.
- Deleting cannot be undone.

**"Are you talking about the wiring?" (fixed 30 Nov).** A technician in an electrical shop said: "the washing machine … I checked the magnetron, it was working … the HP diode is blown, what to do now". The app asked about the wiring. Three causes:
1. When no machine is found, the app looks for a word that sounds like one, and "it was *working*" sounds like "wiring". Everyday words (working, waiting, nothing, nahi, raha…) are now never taken for a machine, in any shop type.
2. A machine from outside the shop's trade (a washing machine in an electrical shop) was only looked for in finished-job lines. It is now also looked for in requests for help.
3. A magnetron and an HV diode are microwave parts, so the line mixes two machines (a slip of the tongue or of the speech engine). The app now asks: "Washing machine or microwave? The magnetron and HV diode are microwave parts." It then carries on, keeping what was already checked. It asks only about parts particular to one or two kinds of machine, and only parts said to be checked, faulty or changed. A filter, a wire or a capacitor, or a part named inside a fault ("display band hai"), never triggers it.

So none of this comes back, `src/dialogue/machineGuess.test.ts` checks every shop type and the reported line. The unit tests also now fail if the held-out evaluation set drops below 46 of 48: a first version of the fix asked "AC or RO?" about an AC filter, and this check caught it.

**Internet answers for electrical work (fixed 30 Nov).**
- *What was wrong:* with `INTERNET_ANSWERS_API_KEY` set, the model was told the technician is "inexperienced" and must hand any live-mains, high-voltage or gas work to the senior technician. So a fault like "the wiring is overheating and sparking" came back as *ask the Ustaad*, with no checks. Since earlier on 30 Nov, an "ask the Ustaad" answer also skipped the guide's checks, so the technician got nothing.
- *Now:*
  - The model is told technicians are trained and equipped (the owner's instruction). It gives the checks, mains work included, with isolating the power or discharging the capacitor as part of the step. It never advises bypassing a fuse or safety device, or working on a live circuit.
  - "Ask the Ustaad" is only for when the web's suggestions were already tried.
  - Any first search that gives no answer now leads to the guide's checks.
  - The guide has checks for house wiring that overheats or sparks.

**Also fixed:** after "Kaam ban gaya, kis cheez se kaam bana?", an answer that names a fault ("display band hai") is no longer saved as the repair. A search that fails on the server's side now comes back as an ordinary answer saying why (HTTP 200 with the reason), not as a 502, so a phone's browser console stays clean.

**Checks for this round (30 Nov):**
- Type check clean.
- 1,220 unit tests and 210 browser tests pass.
- Load test: 60,448 requests, 0 failed (60 MB before, 120 MB at peak).
- A fresh clone builds and starts with no `.env`, and the Docker image's files start the server.
- The six-language sweep is clean after the failed-search change above. That change was then rechecked with every unit test, the 31 internet browser tests and the sweep.

## Latest: repair help first, records that keep every job, the bill by WhatsApp with its real status

**What was wrong, and why**

| What happened | Root cause | Now |
|---|---|---|
| "Customer's TV was broken, I replaced the LCD display, ₹5,000, send the receipt to 98765 43210" skipped the TV job, was not saved, and sent an *earlier* job's bill | A line with a phone number and a send word went straight to "send the last bill", before the line was read as a job. The shop's word list also had no TV parts, so "LCD display" was unknown | The job in the line is read back and saved first, then *its* bill goes to that number. TV, mobile and computer parts said in any shop are understood |
| A bill number was read as the amount ("bill 98765 43210" as ₹98,765) | Every number in the line was a candidate amount | The phone number is taken out before the amount is read |
| "Microwave not heating, replaced the magnetron, still not working, what should I do?" became a bill | "Replaced" was taken as a finished job | A still-not-fixed line is a request for help; the parts in it are kept as already checked |
| No guide answer when internet search was on; "TV has no display" went straight to the Ustaad offer | With the internet on, the guide was skipped; a TV's "no display" was the microwave fault "display off", which has no TV checks | Records, then the guide, then the internet, then the Ustaad (below). A TV's "no display" is its "no picture" |
| "Delivered" could never be shown | The app had no way to hear from WhatsApp after it accepted a message | A signed webhook (below) |

**The order of help** (you chose it: *records, guide, internet, then the Ustaad*)
1. **The shop's own jobs.** For a fault the shop has fixed, the answer comes from its jobs with real counts ("LG ke aise 11 mein se 9 mein HV diode kharab nikla"). The card adds how many similar jobs there were and how many came back. "Have we seen this before?" ("pehle bhi aaya hai kya?") is answered from the jobs: how many, the fixes that ended them, how many customers came back, how many the Ustaad has not confirmed, or that there are none. Nothing is estimated.
2. **The guide's checks, at once.** Unconfirmed shop notes are marked as such.
3. **The internet, searched beside them.** It runs automatically, with no key (`server/websearch.mjs`), or through Claude if `INTERNET_ANSWERS_API_KEY` is set. Its answer is added below the checks. The card says *From the internet · not shop-verified* and lists its pages as links. Nothing from it becomes shop knowledge; that still needs the Ustaad, or two jobs. If the search fails, the app says why: the phone is offline, the server could not reach the search sites, they were too slow, there were too many searches, or search is switched off. The checks and the Ustaad stay.
4. **The Ustaad**, with the question, what was already checked, and what the internet said.

There is no "high voltage or gas: only with the Ustaad" line after any step: technicians know their trade. The machine's safety warning is given once, in the first repair answer of a conversation, and never again in it, for any machine.

**Understanding what is meant**
- Several things in one line are each handled: a past-case question with a new fault, or a job with a bill to send.
- "I checked the motor, but that didn't solve it", "already checked the power supply" and "not the bearing": those parts are ruled out and never suggested again. Each part is read as that machine's guide names it; a TV's "power supply" is its power board.
- "Explain the second possibility" gives that step on its own.
- A detail such as "the customer says it worked yesterday" is kept with the case, and the next check is said again.
- "What should I check before replacing the display?" lists the cheaper causes first, then that part's own check. It is never taken as a finished job.
- "Display nahi, backlight badli" corrects the part while the job is read back.
- "Pata nahi" to the fault goes by the likeliest fault; what was already checked is kept.

**Sales and repairs**
- "LCD display becha, 5000" is a sale: billed and counted in the accounts.
- A sale is never a repair and never shop knowledge.
- "Sold and replaced" in one line is a repair.

**The bill by WhatsApp, and its real status**
- The send is asked for, then confirmed with a "yes".
- The job card shows each stage, only as WhatsApp reported it: *bill made*, *going to WhatsApp*, *accepted by WhatsApp*, *sent*, *delivered*, *read*, *not delivered (with WhatsApp's reason)*, or *WhatsApp did not take it (with the reason)*.
- Delivered and read need the webhook: set `WHATSAPP_VERIFY_TOKEN` and `WHATSAPP_APP_SECRET`, and point Meta at `https://<your address>/api/whatsapp/webhook`. Every call is checked against the app secret.
- A customer who never wrote to the shop's number can only be reached with an approved template (`WHATSAPP_RECEIPT_TEMPLATE`). Without one, WhatsApp refuses, and the app says so and names the setting.
- With no WhatsApp key, the reply says *Key not set (WHATSAPP_TOKEN)* and offers a prefilled WhatsApp link. Nothing is ever called sent.
- No duplicates:
  - a repeated send of the same request (a double tap, a retry) is answered from the first, by its key, and sends nothing;
  - "send it to that number" again for a bill already sent asks before sending twice;
  - the same job said twice within 10 minutes is caught.

**Records.** Every job, sale and transaction is in Records (jobs, accounts, the technician's report), with the customer's number and its WhatsApp status. A failed send stays on the job. Storage is unchanged, as you chose: each real shop is kept on the phone and on the server, one file per shop on the volume.

**Understanding, measured** ([eval/RESULTS.md](eval/RESULTS.md), `npm run eval`). These sets score lines as text, through the real conversation engine, in all six languages. They do not measure speech to text itself, which needs recorded audio and a Sarvam key.
- **Main set** (96 lines): 69 of 96 before today's work, 96 of 96 after. This set was used to find and fix the misses, so its "after" score is not independent.
- **Held-out set** (48 lines, written afterwards and not used for fixes): 29 of 48 before, 46 of 48 after. The two misses are past-case questions.
- Part of the "before" gap is new features rather than better recognition: past-case questions and sales did not exist before.

**Tests for these scenarios** (`e2e/repair-workflow.spec.ts`, and the WhatsApp one in `e2e/send.spec.ts`), in a real browser against the real server:

| # | Scenario | Result |
|---|---|---|
| 1 | TV with a blank screen, asking for help | shop records first, then the guide's checks |
| 2 | Similar past cases exist | real counts and fixes, from the jobs |
| 3 | No shop record | the internet is searched beside the guide; answer with source links (stand-in web) |
| 4 | A check that already failed | ruled out, not suggested again |
| 5 | LCD replaced for ₹5,000 | saved; in Records with its status |
| 6 | Bill to a WhatsApp number | sent after "yes", to that number; "delivered" shown when the webhook reports it; a forged report refused (stand-in WhatsApp) |
| 7 | WhatsApp not set up | "Key not set", prefilled link, never "sent" |
| 8 | A part corrected | the read-back changes; the conversation carries on |
| 9 | A follow-up question | answered in the same case |
| 10 | The same job or send repeated | caught; nothing saved or sent twice |
| 11 | Search sites out of reach | says why; the checks and the Ustaad stay |
| 12 | A new shop with no records | "no record yet"; the guide still helps; Records empty |

These use stand-ins for the web and for WhatsApp. **No real WhatsApp message and no real web search were made in this sandbox:** it has no WhatsApp credentials and cannot reach DuckDuckGo or Bing. With real credentials, test with your own number first.

**Landing page.** *Your shops on this phone* now sits right under *Explore the demo shop yourself*.

**Checks for this round (30 Nov, full round):**
- Type check clean.
- All 1,210 unit tests and all 207 browser tests pass.
- Load test: 61,984 requests, 0 failed.
- Six-language sweep: no issues.
- A fresh clone builds and starts with no `.env`.
- The Docker image's files start the server.

**Fewer warnings, bigger text.**
- The safety warning is given once per conversation, never again for any machine.
- The guide no longer adds "high voltage or gas: only with the Ustaad".
- All text is 10% bigger.

**Landing page.**
- It opens in English on every phone, whatever the phone's language; any other language is one tap away. The page's language tag follows what is shown.
- The technicians' feedback pictures no longer say "Representative picture, not the technician's own photo".
- *Three steps. That is all.* is 10% bigger again.
- The safety and security note is set at the size of body text, no longer in 11 px print.

## Latest: internet search with no API; job lists; "what can you do"; dictation waits 3 s

**The internet is searched with no API and no key** (`server/websearch.mjs`). When the shop has no record of a fault, the server looks it up the way a person would:
1. It searches a public search page: DuckDuckGo, then DuckDuckGo Lite, then Bing if one fails or is blocked.
2. It opens the top three result pages.
3. It keeps the sentences that say what to check or do for this machine and fault.

The answer is those steps, numbered, with the pages as sources. Nothing is written by a model: every step is a sentence from a real page.

What it filters out:
- adverts, shopping and video sites, and "call us / buy now" lines;
- bare safety lines (the app always says the machine's own safety line first);
- parts the technician already checked.

How it stays robust:
- every request has a time limit, and so does the whole lookup (14 s);
- a failed or blocked search page falls back to the next one;
- unreadable result pages are skipped, and the search snippets are used instead;
- answers are cached for 6 hours;
- the existing per-person and daily limits apply;
- when nothing can be reached, the app says it could not search and goes on to the Ustaad.

As before, a web answer is never shop knowledge until a job proves it. `WEB_SEARCH=off` switches it off. With `INTERNET_ANSWERS_API_KEY` set, Claude writes the answers instead. Tests:
- `server/websearch.test.ts`: saved search and result pages; DuckDuckGo blocked, so Bing is used; pages unreadable, so snippets are used; nothing reachable; the cache.
- `e2e/web-keyless.spec.ts`: the real server searches a stand-in web (`e2e/fake-web.mjs`).

The live search engines could not be reached from the build machine (its network blocks them), so this has been tested against saved pages and the stand-in, not live.

**Fewer than five jobs are listed, not just counted.** "How many jobs this week" still gives the count. Under five, a second line lists each job: who, the machine, what was done, for whom and the amount, with the jobs as tappable rows.

**"What can you do?"** now explains each thing the app does, with something to say for each:
- fix a fault;
- log a job in one line;
- send the bill to a number;
- the Ustaad;
- shop questions;
- corrections;
- the six languages.

**Dictation waits 3 seconds, like the microphone.** Text from a phone keyboard's voice typing or Wispr Flow lands all at once. It now waits the same 3 seconds of quiet before sending (it used to wait 2). Typed text keeps the brief's 2 seconds.

## Latest: submission check (keys, .env.example, Docker), the bill to a number, help requests, the heading

**Submission check, done and tested on 30 Nov:**
1. **No real keys are committed.** The working tree and the whole git history were scanned for key patterns (Anthropic, OpenAI-style, Google, Meta, GitHub, private keys) and for any `.env` file. Nothing was found. The only env file ever tracked is `.env.example`. `.gitignore` and `.dockerignore` both exclude `.env` and `.env.*` (except `.env.example`).
2. **`.env.example` lists every variable the code reads** (39 entries), each with its default explained. The five secrets have clear placeholders, such as `INTERNET_ANSWERS_API_KEY=your-anthropic-api-key-here`. The server treats a placeholder exactly like an empty value (`server/env.mjs`), so copying `.env.example` to `.env` unchanged is safe. It also lists `BUILD_COMMIT` (the version shown in the app), the ignored `ANTHROPIC_API_KEY`, and the browser-test settings.
3. **`docker compose up` with no `.env` and no settings.** `docker-compose.yml` has no `env_file:` and reads every setting as `${NAME:-}`, so a missing `.env` cannot stop it. Tested for real in a fresh clone with an empty environment:
   - the image built;
   - `docker compose up` started the container, and Docker reported it **healthy**;
   - `/healthz` and the main page returned 200;
   - a real browser loaded the main screen with **no console errors** and answered a question.

   The same test with `.env.example` copied to `.env` gave the same result. (In this test machine the build reached npm through a proxy; on a normal network `docker compose up` needs nothing extra.)
4. **A missing key shows "Key not set", never an error.** With no key:
   - every key feature answers `{"message": "Key not set: INTERNET_ANSWERS_API_KEY"}` (or `SARVAM_API_KEY`, `WHATSAPP_TOKEN`, `STORIES_REVIEW_KEY`) instead of throwing;
   - the screens say "Key not set (NAME)" in all six languages, for internet search, WhatsApp sending and Sarvam speech;
   - the server's start-up log lists each optional feature as "Key not set".

   Tested on all six endpoints in the running container.

**The bill to a phone number.** After a job, saying "send to 9902359757", "bill 98765 43210 par bhejo" or "+91 99023 59757 pe bhejo" sends that job's bill to the number. With the WhatsApp key it asks yes or no first. Without it, it says "Key not set (WHATSAPP_TOKEN)" and gives a WhatsApp link already addressed to that number, with the bill filled in. The number is kept on the job as the customer's. A number is never taken as the amount, and "Shah ji ka phone aaya tha 98…" is not a send. Right after a job, a line the app cannot place now says what can be done next: send the bill by saying the number, or say the machine and fault for a new problem. It no longer replies "machine aur dikkat bolo".

**A request for help is understood as one.** For example: *"the microwave is broken, magnetron, the HV diode, the inductor, restarted, but it is still not working, what should I do"*. It used to loop on "What did you replace or repair?". Now:
- a line that says it is still not working, or asks "what should I do / ab kya karun", is never saved as a finished job;
- every part it names (magnetron, HV diode) counts as already checked, and stays so through any question asked first ("Is the display off, or…?");
- the next suggestions are other parts (the HV capacitor, the HV fuse);
- "HD diode", a common mishearing of HV diode, is understood;
- at "what fixed it?", "HV fuse bhi check karna" is something still to do, not the fix.

**"Voice Ustaad" is the main heading** of the landing page, in each language's own script, never translated. The promise ("Your shop's most senior Ustaad, in every technician's pocket.") sits under it.

Tests: `server/env.test.ts`, `src/dialogue/sendNumber.test.ts`, `src/dialogue/helpAsk.test.ts`.

## Latest: owner reports; a fix is trusted after it works on two jobs; the voice says what to do first

**Reports for the owner** (in the owner's portal, for today, this week, this month or all time). Every figure is counted from the shop's records in `src/kb/stats.ts`, the same place as every other number, so Records and the portal always agree.
- **Team report, one block per person:**
  - jobs done and the amount billed;
  - how many problems they sent to the Ustaad, and what share of their problems that was (questions ÷ jobs done plus questions still waiting);
  - jobs solved with the Ustaad's answer, and jobs solved without him (shop records, guide, internet);
  - the middle (median) time from asking to his answer, and from asking to the job being done;
  - the average rounds of back and forth per question (the question, plus each time it came back because the answer did not fix it or photos were needed).
- **The Ustaad's help, per Ustaad:** questions answered, the middle and the slowest time to answer, how many are waiting now, and how long the oldest has waited.
- **Help needed, week by week:** the last 8 weeks as bars ("asked / all problems"), with a plain verdict: going down (technicians solving more on their own), going up, about the same, or "not enough work yet". There is no verdict until each half of the period has at least five problems, so a handful of jobs never reads as a trend.

To measure the time from asking to fixed, a job solved with the Ustaad's answer now records which question it came from. The demo shop's sample history has no questions to the Ustaad, so its help figures start at zero and fill in as the demo is used; no sample numbers were made up for them.

**A fix is trusted after it works on two jobs** (the owner's choice). A fix that worked on one job, with its fault named, is a **trial**:
- it is saved and suggested, but not yet the shop's trusted knowledge;
- it is never in the Ustaad's queue;
- screens say "Worked on 1 job; trusted after 1 more".

When the same fix works on a second job for the same fault, it is trusted ("Worked on 2 jobs") with no approval needed.

Rameshbhai's queue holds only:
- unsolved questions;
- fixes sent back (customers came back, or by hand);
- fixes he asked more detail about;
- a fix logged with no fault named.

He can still reject or send back any fix from Records. "Undo" after a save also undoes the step it caused. The landing page, welcome line, setup summary and Knowledge Map texts say this, in all six languages.

**The voice says what to do first.** The first answer from the records used to say "LG ke aise 11 mein se 9 mein HV diode kharab nikla". It now says **"HV diode check karo. 11 mein se 9 baar wahi nikla."**: the action first, then how often it was the cause. The screen keeps the full finding. This uses a "said, not shown" mark (`sayOnly`), the counterpart of `screenOnly`. The friendly opener and closing line stay, as the owner chose.

## Latest: the voice gets to the point; every step says exactly what to check

**Said once, and only what is new.** The technician and the app both already know the machine and the fault, so the voice does not say them again. It also does not say lead-ins such as "Check these two first", "From your answer, check these next", "All right, one question to narrow it down" or "Tell me if it works; if it does not, say so". A step's label ("Inlet valve:") is not said before the step that names the part again. All of these stay on the screen. Only the spoken words change, through a small "shown, not said" mark in the reply templates (`screenOnly` in `src/i18n/format.ts`).

**No amount is spoken in front of the customer before the job is done.** The likely bill ("Bill lagbhag ₹350") and a part's price inside a tip ("₹40 ka diode") are shown on the screen but not spoken. Amounts are spoken once the job is resolved and being recorded.

**Every step says exactly what to check:**
- **Wires are named.** No guide step says just "wire" any more:
  - "power cord and plug" when nothing comes on;
  - "wire to the plate motor", "wire to the bulb", "wire to the sensor", "wire to the heating element" and so on;
  - "supply wiring and terminals" for tripping and shocks;
  - "wiring inside" for a burning smell;
  - "wire connectors on the PCB" for error codes.
- **A microwave's "thermostat"** is called what it is: the thermal cut-out, the small safety thermostat on the magnetron or cavity. A dead microwave is checked in this order: main fuse, door switches, power cord, thermal cut-out, PCB.
- **The vague error-code step is gone.** "If it still comes back, the indoor or outdoor PCB: with the Ustaad" is now a real check: is 230 V reaching the indoor and the outdoor PCB, and does each board's status LED blink? Look for a blown board fuse or burnt tracks, and repair or replace the dead board with the Ustaad. The washing-machine version checks the supply to the control board, the sensor's resistance against its rating, and the board for burnt tracks or a swollen capacitor.
- **Counts match.** "One more to check" when one step is left, not "Two more".

Tests: `src/dialogue/spoken.test.ts`.

**Internet search on the live site.** (Since changed: the internet is now searched with no key at all; see the latest section. `INTERNET_ANSWERS_API_KEY`, set on the host's Environment page, makes Claude write the answers instead.)

## Latest: corrections and new details change the advice

Before this, the app kept advising on what it first heard. Once an answer had been given, a correction or a new detail was ignored or misread:
- *"maine Samsung bola tha, LG nahi"* got "samajh nahi aayi".
- *"aur sparking bhi ho rahi hai"* got "Kaunsi machine hai?".
- *"RO nahi, geyser…"* and *"microwave nahi, fridge…"* went straight to "send it to the Ustaad?".
- *"actually paani aa raha hai par khara hai"* got "Yes ya no boliye".

**Now the app keeps a running case and looks up again on the whole case.** The case holds the machine, brand, faults, error code and parts already checked. Each new line is read clause by clause:
- **Taken back:** "RO nahi", "LG nahi", "not LG". The machine or brand is dropped.
- **Said instead:** "geyser mein…", "Samsung hai", "maine fridge bola tha". It replaces what was there.
- **Added:** "aur sparking bhi", "ice bhi jam rahi hai". The fault is added; the machine and brand are kept.
- **Corrected:** "actually…", "galat…". The fault replaces the old one.
- **Working:** "compressor chal raha hai", "fan bhi chal raha hai" (the fridge's fan, not a table fan). Those parts are ruled out.

The answer is then looked up again from the shop's records, the guide and the error-code chart, using the whole case. Both lines are kept as the statement, so an internet search or a question to the Ustaad gets the full picture too.

All of this is retrieval over the shop's own knowledge. It needs no key and no outside model. "Chalu nahi hua" and "phir bhi garam nahi" still mean "what was just tried did not work". This works wherever an answer is being worked on: after a shop answer, in the guide (including its yes/no question), after an internet answer, and at "send it to the Ustaad?". Tests: `src/dialogue/refine.test.ts`.

## Latest: the owner's portal, "not fixed yet" understood, +91 only, bigger text

**The owner's portal.** The shop's owner now has a portal of their own. They land on it at login, and it is their first tab (**Malik / Owner**, in place of Home). It is one page, in all six languages:
- **Period:** today, this week, this month or all time.
- **Money:** billed, received, still due, and jobs whose payment nobody noted.
- **Work:** jobs done, jobs open now, jobs approved by the Ustaad, customers served.
- **Needs you:** money owed, unnoted payments, fixes and questions waiting for the Ustaad, open jobs. Each one opens the Records section it counts.
- **The team:** one row per person, with jobs done, open and billed.
- **Latest jobs:** each opens its job card.
- **Shortcuts:** accounts, all jobs, technicians, customers, shop settings and the shop's Home.

Every number comes from the shop's records through the same counting code as Records (`src/kb/stats.ts`), so the two always agree; nothing is estimated. A technician or Ustaad has no owner tab, and the portal cannot be opened for them. Files: `src/ui/screens/OwnerScreen.tsx`, `src/i18n/owner.ts`; browser tests in `e2e/owner.spec.ts`.

**"Changed it, but the problem is still there" is never taken as solved.** This was reported from the RO guide. *"एडेप्टर चेंज किया है लेकिन तभी इशू आ रहा है"* ("changed the adapter, but the issue is still coming") was read as "adapter replaced", and the app asked *"Kitna paisa liya?"*. After that, *"abhi issue resolve hua hi nahi"* only repeated *"Paisa samajh nahi aaya"*. Now:
- **Understood:** "lekin tabhi / tab bhi", "issue aa raha hai", "resolve nahi hua", "abhi tak", "even after", "still not", "not yet resolved" (in Hinglish, Hindi script and English) all mean the fault is still there.
- **In the guide:** the part named is ruled out, and the guide goes on to its next question or causes.
- **At "Kitna paisa liya?":** such a line stops the bill. Nothing is saved, and the fault is looked at again with that part ruled out.
- **At the guide's yes/no question:** "still not working, what's the solution?" moves on to the next causes instead of repeating "Yes ya no boliye".

Tests are in `src/dialogue/guide.test.ts`.

**Phone numbers: +91 only.** No country code is asked for or picked. A fixed "+91" sits in front of the box, and only the 10-digit number is typed. A number pasted in full ("+91 98765 43210", "09876543210") keeps its ten digits. Numbers are stored with +91, so WhatsApp links work.

**The send flow understands the machine.** "Send the bill to the owner" in a shop whose type does not list the machine used to ask "Which machine was it?" again after the answer "microwave". It now reads that answer against the whole catalogue too. English "by replacing" counts as "replaced", and "create a bill… send it to the owner" leaves no unknown words behind.

**Text one step bigger** everywhere, about 7%, with the same proportions.

## Latest: a machine or part from outside the shop's trade is understood

Two loops reported from real use are fixed. Both came from an electronics shop: its word list holds computers, phones and TVs, not microwaves or high-voltage parts.
- *"I fixed a microwave by replacing the HP diode, the total bill was 350 rupees…"* kept asking **"Which machine was it?"**, and answering "microwave" asked again.
- After choosing *Desktop computer*, *"hv diode replace"* and *"I replace the HP diode"* kept asking **"What did you replace or repair?"**.

**What changed:**
- **A wider reading.** When the shop's own list finds no machine or part, the line is read again against every machine and part the app knows. That happens only where one is plainly wanted: the question just asked for it, or the line is a finished job (something was done, or money was named). An everyday line such as *"Shah ji ka phone aaya tha"* is still a phone call, not a mobile repair.
- **The shop learns the machine.** A machine found this way is added to the shop's own machines, so it is understood straight away the next time.
- **Parts follow their machines.** A machine a shop has added brings the parts of the trade it comes from (a microwave brings the appliance parts, such as the magnetron and the HV diode, even in an electronics shop).
- **"HP" read as "HV".** Speech engines often hear "HV" as "HP" or "HB". Right before a high-voltage part (diode, capacitor, fuse, transformer), "HP" is read as HV, not as the computer brand.
- **Tests.** `src/dialogue/otherTrade.test.ts` replays both reported conversations in an electronics shop. The shop-isolation tests still pass: an automobile shop still does not read "microwave" in passing talk.

## Latest: 3 seconds to pause, Bolo inside the box

- **3 seconds of quiet before sending**, as it was originally (it had been cut to 1 second). A technician can stop to look at the machine or think mid-sentence; speaking again restarts the wait, and the countdown ring shows the seconds left. Set in one place, `END_OF_SPEECH_MS` in `src/voice/stt/types.ts`, for both the browser's and Sarvam's listening.
- **The Bolo (speak) button is inside the box** where the words appear, and **Send is on the far right**, outside it: grey until there are words, then the brand yellow, with the countdown ring around it. The clear "×" stays inside the box, before Bolo.

## Latest: English first, no AI captions

- **The landing page opens in English** for a first visit (since 30 Nov, on every phone, whatever its language). Every other language is one tap away in the header, and a language once chosen is remembered. Inside the demo, each person still answers in their own language unless one is chosen for the phone.
- **No "AI-generated image" captions.** At the project owner's request, the pictures of the demo shop's people and customers no longer carry the caption *"AI-generated image of a fictional person"* (on the landing page, the login screen and Home), and their alternative text is just the person's name. The stories section still says its people are the demo shop's examples, not real customers. The three real technicians' cards keep a short note that the picture is a representative one, not the technician's own photo, without mentioning AI. Wherever this README below says a picture is *captioned* as AI-generated, that caption has since been removed.

## Full check against the day's requests

Every request of the working day was listed from the conversation and checked. `e2e/requirements.spec.ts` walks through them in a real browser, one test per request, each named with the time it was asked, so the check can be run again at any time:

```bash
npx playwright test e2e/requirements.spec.ts --trace off
```

Last full run (30 Nov, after the internet beside the shop's records, every job to the owner and the Ustaad, and deleting a shop): type check clean; **1,220 unit tests and 210 browser tests (26 of them the request checks, 14 the repair-workflow scenarios) all pass**; `npm run loadtest` (50 people at once for 60 s) made 60,448 requests with **0 failed**, the server stayed up (60 MB before, 120 MB at peak) and every saved shop was whole; the six-language quality sweep found no issues; a fresh clone builds and starts with no `.env` and no keys (`/healthz` 200); the Docker image's files start the server (`/healthz` 200).

**Quality sweep** (a phone-sized browser, all six languages, the landing page and every app screen and menu sheet): no untranslated text or raw text keys, no sideways scrolling, no broken images, no console errors, and no serious or critical accessibility problems by the axe WCAG 2 A/AA rules (the answer "Yes" button and one small label were darkened for contrast, and every swipe row can now be reached with the keyboard). **First load**, with a phone-speed processor: about 1.5 s on fast 4G and 3.7 s on slow 4G; the app's script is about 490 KB compressed, sent gzipped and cached for a year (the page itself is always checked, so a new version shows on the next load).

**Which version is this?** The foot of the landing page and the bottom of the ⋯ menu show the build: its commit and when it was built, in IST (India Standard Time). Set `BUILD_COMMIT` when building without git (as in Docker) to show the commit there too.

**Fixed in this check:** the Docker image copied the server's modules by name and missed `server/speak.mjs` (the spoken-replies module), so a fresh `docker compose up` would have stopped at start. The image now copies every server module, a unit test (`server/dockerfile.test.ts`) fails if any imported module would be missing, and the server was started from exactly the files the image holds.

**Safety and security note.** In very small print at the foot of the landing page and at the bottom of the ⋯ menu, in each language: the first repair answer gives the machine's safety warning, once; the shop's records stay on the phone and, when saved, on the app's own server, opened only with the shop key (only a scrambled form of the key is kept); API keys never reach the browser; the site blocks outside scripts and being embedded in other sites, limits repeated requests, and has no ads or trackers. A browser test checks the claims against what the server actually sends (Content-Security-Policy, X-Frame-Options) and that no outside script is loaded.

**Still open, said plainly:**
- **Not run against the real services** (no keys in the build environment): Sarvam listening and voices, internet answers, photo reading and WhatsApp sending are tested against stand-ins in each service's own format.
- **`docker compose up` itself** could not be run here (no Docker daemon); the same server and build were run directly with Node.
- **Two phones on one shop**: the last save wins on the server (see Known limitations).
- **Two tabs on one shop**: a lookup can run twice and a send can be shown as interrupted when it went through.
- **The next change of the data format** needs a migration written first, or shops already saved on phones would be hidden.
- **Machine clips on Home** are drawn, moving scenes; real video clips appear only when files are added to `src/assets/clips/`.
- **Accents and dialects** were checked with typed lines, not with real recordings; North Karnataka and Mangaluru forms in particular should be checked with technicians from there.

## Load and crash testing: 50 people at once

Two load tests come with the repository, both run against the real server with no API keys:

```bash
npm run loadtest
```

```bash
npm run loadtest:browsers
```

- **`npm run loadtest`** (`scripts/loadtest.mjs`): 50 people at once for 60 seconds, each from its own address (127.0.0.x, so the server's per-address limits apply per person, as with real phones). Each opens the app (page, script, style, settings), checks health, saves their shop (about 150 KB of records) and reads it back, and reads the stories list; ten of them save the same shop at the same moment. Last run on a 4-core machine: **65,608 requests, 0 failed, about 1,100 a second; median 42 ms, 99% under about 110 ms, worst 330 ms; the server stayed up, memory 59 MB before and 121 MB at peak; 41 shops saved, none broken, no half-written files.**
- **`npm run loadtest:browsers`** (`scripts/loadtest-browsers.mjs`): 50 separate browser sessions in one headless Chromium, all at once, each going through the core flow: landing page, demo shop, log in, ask a question and get the shop's answer, ask an error code and get its meaning, open Home and Records, change the language mid-job. Last run: **all 50 finished the whole flow, no page errors**. The slow step was opening the page (median about 8.5 s), because 50 full browsers shared 4 CPU cores on one machine; on a person's own phone that work is the phone's.

## Decisions where the brief pulled two ways

| Tension | Decision |
|---------|----------|
| "No API keys" and browser speech recognition, versus "choose the best provider, which may need a key" | **Zero-key only** for voice (chosen by the project owner). The provider layer is modular, so a keyed engine can be added later in one file. |
| "No API keys" and "never use general repair knowledge", versus the owner's later request: when the shop has no record, search the internet, talk it through, and only then ask the Ustaad | **Shop knowledge first, internet second, and never mixed** (chosen by the project owner). Internet answers are off unless the owner sets his own Anthropic key. They run only when the shop has nothing, are said and shown as "Internet se mila, shop ka pakka record nahi" with their sources, are never stored as a fix or counted, and end in the brief's own line. With no key the app is exactly the zero-key app. |
| "No login", versus the owner's later request for a login portal with names in a drop-down | A login page that is a name list, with **no password** (chosen by the project owner). It does not lock anything, so the brief's "do not make a hosted copy depend on a login wall" still holds: anyone can pick a name and use the app. |
| One Ustaad per technician, versus "the Ustaad varies by product" | **By machine** (chosen by the project owner). The owner says which Ustaad covers which machine; a technician sees that at login and can change it for himself. The brief's line keeps its wording and takes that Ustaad's name. |
| "A six-person shop", versus an example needing a second Ustaad | The demo shop has **seven** people: Mukeshbhai covers fridges (chosen by the project owner). The brief's fifteen microwave jobs, prices, tip, pending fix and open job are unchanged, and Rameshbhai's lines read exactly as written. |
| The concept note's "82% match", versus "answers as counts, never a bare score" | **Counts only** (chosen by the project owner). No percentage is shown or spoken anywhere. The card shows `9 of 11 LG jobs` with one dot per job. |
| The scripted warning "Plug nikaalo, capacitor discharge karo", versus "no hazardous instructions for inexperienced technicians" | The scripted warning is kept word for word and spoken first. The card adds "High voltage. Sirf trained technician kholein. Shak ho toh Rameshbhai se poochho." No procedures are given. |
| "The bill has a `upi://pay` link", versus "never invent a UPI ID" | The link appears when the shop's UPI ID is set (Shop settings or `SHOP_UPI_ID`). Until then the bill says so plainly. |
| "Rameshbhai speaks Hindi and Gujarati", versus his quoted lines being in Hinglish | He is seeded with Hinglish so the quoted lines appear exactly as written. One tap in his profile switches him to Hindi. |
| "Then any tip … saved on yes" | His "yes" approves the fix at once. A tip said afterwards is read back and saved on its own "yes", because whatever he approves is repeated to every junior with his authority. "Yes, HV fuse bhi check karna" in one breath approves the fix and reads the tip back the same way. |
| "Send any fix with two repeat visits back to Rameshbhai", versus what to say meanwhile | The fix goes to his queue and stays in answers with the caution spoken. Dropping it while he decides would make the app recommend the next part on fewer jobs, which is worse than the risk being guarded against. |
| "Counts only, no percentage", versus the concept note's own signal, "repeat visits per 100 jobs" | Answers and cards never show a rate. The Records screen shows the number of repeat visits first, and the per-100 figure beside it in the note's own words. |
| The brief's names, shop and machines, versus "these are examples, not the app's data" | The brief's shop is the **demo shop**, a separate, labelled slot with every scripted line intact. A real shop is set up by its owner and starts empty. The brief's escalation line keeps its wording with the shop's own Ustaad's name. |
| "A new shop has no invented fixes", versus "a fix is offered after it is approved" | A new shop's answers follow the brief's evidence rule unchanged: a fix is offered once three verified jobs share the machine and fault, and an Ustaad's answer to a question is offered at once. One approved job is in Verified knowledge straight away, but is not yet spoken as "x mein se y". |
| Records Portal "customers, transactions, warranty records, skill logs" as entities, versus one job record behind all four outputs | They are **views of the job**, not separate stores, so a bill, its hisaab entry and its skill line can never disagree. |
| Zero-key voice (chosen earlier), versus "browser speech should not be the only production engine" | **Sarvam Saaras v4 when the server has a key, the browser engine as the labelled fallback** (chosen by the project owner). The app still starts and works with no key. |
| "Process speech about two seconds after it stops", versus "do not send a transcript before it can be reviewed" | **Review with a short countdown** (chosen by the project owner): three seconds of quiet end the recording (it was two, then one, and is three again at the owner's request), the words then wait four seconds on screen, touching them stops the countdown, and an unsure transcript never sends by itself. Typed text keeps the brief's two seconds. |
| The brief's "Awaaz saaf nahi aayi. Phone paas laakar dobara bolo." for any line with no machine or symptom, versus "never say bring the phone closer merely because transcription failed" | **The brief's line only after a measured weak level** (chosen by the project owner). Every other cause has its own message. |
| "Start nahi ho raha" | Not treated as "completely dead": the display may be showing the time. The app asks the machine's either-or question instead of assuming. |
| "Each sample returns its quoted reply", versus "every count comes from real records" | Counts are always real. On fresh or reset data every sample returns its quoted reply; after you save a job, the count moves on. |
| "A job with neither machine nor symptom gets 'Awaaz saaf nahi aayi'", versus a clear line such as "HV diode badla, 350 rupaye" | Followed literally: without a machine or a symptom, nothing is guessed from the open job. Said right after an answer, the same line works, because the machine and fault were already given. |

## Known limitations

- **The data is per browser.** Following the brief, everything is in localStorage. Two phones do not share a shop record; two tabs in one browser do. That includes the people: a technician Hasmukhbhai adds on his phone is on that phone's login page, not on anyone else's. A shared backend is the obvious next step and would not change the engine.
- **The login is not security.** It is a list of names with no password, because the brief rules out a login wall. Anyone holding the phone can be anyone, the owner included. It decides whose jobs and questions these are; it protects nothing.
- **Internet answers have never met the real API.** They were built and tested without a key ([details](#what-was-verified-and-how)). Treat the first real lookup as the test.
- **Internet answers are only as good as the web.** They are pages found by a search and summarised by a language model. They can be wrong, out of date, or about a different model of the same machine. The app says where each one came from and never treats it as the shop's knowledge, but it cannot check it.
- **A keyed server is open to whoever can reach it.** There are no accounts, so the lookup route cannot tell a technician from a stranger. It accepts requests only from the app's own pages and is rate-limited, with a daily ceiling; that bounds the cost, it does not stop the use. It does not check which address the browser used to reach it, so a hostile website that manages to point its own name at the shop's server could spend lookups too, within the same limits.
- **Data from an earlier version becomes the demo shop.** If this browser already holds records from an earlier build, they are kept as the demo shop and the device opens on the welcome page. Nobody is added to them unless they are still the untouched demo, and everyone keeps the Ustaad they had. For the seven-person demo with Mukeshbhai, use **Demo data reset** or a fresh browser profile.
- **Internet answers need this app's server.** They work with Docker and `npm start`. On a plain static host, or under `npm run dev`, the app runs without them.
- **The phrase list is experimental.** Offering the shop's words to the speech engine depends on a part of the Web Speech API that not every browser has, and its effect was not measured.
- **The Bolo button.** Without a Sarvam key it depends on the browser (see [the limits above](#limits-stated-plainly)). With one, the recording path is tested against a stand-in, not against Sarvam itself. Real-voice transcription was not exercised with either engine in the build environment.
- **Internet search has not met the real API** in this build (no key was available); it is tested against a stand-in in the API's own format.
- **Shop keys are the only lock.** Anyone holding a shop's key can open that shop on the server; it is shown only in Settings, to whoever can open Settings on a device that has the shop. There are no accounts, by the brief's rule against a login wall.
- **WhatsApp sending has not met the real API**, and free-form messages reach only someone who wrote to the shop's number in the last 24 hours (templates are not used). Delivery is not tracked.
- **Gujarati, Marathi and Kannada** were written for this build and await review by native-speaking technicians. Spoken replies in them need a voice for that language on the phone.
- **The parser and the commands are rule-based.** They know the words in their lists and the shop's own list. A sentence that names no machine or fault gets "I heard …, but couldn't tell the machine or the fault", with the words shown to correct, and the shop can teach new words. Commands work only in the phrasings their grammar knows (examples in [Key features](#who-it-is-for-and-what-it-does)). This is a deliberate trade: nothing in the shop's own path can invent a fix.
- **The troubleshooting guide is general, not measured.** Its causes are in the order common repair guides give them; it holds no counts and is not this shop's experience. It covers 88 faults on 13 machines, plus 87 error codes from 8 brands; other faults and trades go from the shop's records straight to the Ustaad.
- **Photo reading has not met the real API**, and only reads what a photo shows; it cannot measure, test or see inside a part. Photos are kept with the question on the device and the shop's server copy, like the rest of the shop's records; to stay within the browser's few megabytes, only the six newest questions keep theirs.
- **Two phones on one shop: the last save wins.** Each phone saves its whole copy of the shop and does not fetch the other's changes while open. With two phones logging jobs at the same time, the server copy is whichever saved last; opening the shop again with its key brings back that copy only. One phone per shop, or one at a time, is safe. Merging two phones' changes is the next step for server storage.
- **Stories are reviewed with a key and curl.** There is no review screen yet.
- **After a shop answer, "nahi bana" is not understood as a follow-up.** Say what was checked ("diode theek hai") and the app moves to the next recorded fix. Only after an internet answer does a bare "nahi bana" or "samajh nahi aaya" lead to the Ustaad.
- **Trade word lists are a starting point.** Appliance repair is the deepest (it carries the brief's scripted lines). The other shop types have their main equipment, parts, brands and common faults, written for this build and not tested with real shops. Words a trade uses that are missing can be taught (**Naya shabd: … matlab …**) or added in Settings; machine-specific either-or questions exist only for appliances, and other machines show the fault buttons instead.
- **One Ustaad is set in onboarding.** A second Ustaad, and which machines each covers, are added in Settings.
- **The job has no model field.** The Records Portal shows "model not recorded" rather than guess one.
- **Repeat visits are recorded by hand.** Someone opens the earlier job in Records and taps "+". The app does not yet recognise a returning customer by itself.
- **One fix per job.** "HV diode aur fuse badla" is read back with one of the two; say "no" and correct the part, or log the second fix as its own line.
- **English "no" negates only in set phrases** ("no cooling", "no display", "no power" and the like), because in Gujarati "fan no avaj" means "the fan's noise". "Not" and "nahi" negate anywhere.
- **The demo shop's records are illustrative.** The brief fixes fifteen microwave jobs, two part prices, the usual diode bill, one tip, one pending fix and one open job; those are seeded exactly. The other twenty-five jobs and eight part prices were written to make up the forty and are not a real shop's history. No tip beyond the brief's is seeded in Rameshbhai's name. All names, Mukeshbhai's included, are examples.
- **An Ustaad logs jobs as himself only by switching person.** The Ustaad screen is for reviewing; the Technician screen belongs to technicians and the owner.
- **`upi://` links are not tappable inside WhatsApp on every phone.** The UPI ID is also in the bill as text.
- **Open jobs come from the seed.** There is no screen yet for the owner to assign a new visit, so a real shop has none; jobs logged without a matching open job are saved without a customer name, which can be added on the bill.
- **The answer log starts with this build.** "Answered from shop knowledge" and "sent to the Ustaad" are counted from the first question asked after updating; the impact panel says from when.
- **The guided story is for the demo shop only** and resets it when started. It uses the demo's people (Rohan, Rameshbhai, Imran).
- **Removing a shop is final.** There is no export yet; a shop removed from a device, or a browser whose site data is cleared, loses its records.

## Data handling and privacy

- **Where data lives.** Each shop's records are in its own slot in the browser's localStorage on that device, and each **real** shop is also saved on the app's own server (one file per shop in `SHOP_DATA_DIR`, a Docker volume) so it survives a cleared browser and opens on another phone with its **shop key** (`<shop id>.<secret>`, made on the device, shown to the owner in Settings with a copy button and the save status). The server stores only a hash of the secret, set by the first save; every later read or save needs the same key. The demo shop is never sent. There are no accounts and no logs of what was said. Shops on one device never see each other's records. `SHOP_STORAGE=off` turns server saving off.
- **What leaves the device.** Without keys: only what the browser's own speech recognition sends to its vendor (Chrome sends audio to Google). With `SARVAM_API_KEY`: each recording and the shop's speech terms, and the words of each spoken reply, from the app's server to Sarvam. With `INTERNET_ANSWERS_API_KEY`: the machine, the fault and what was said about it, to Anthropic; no customer, amount, person or key (checked by a browser test that reads what went over the wire). With `INTERNET_ANSWERS_API_KEY`, after an Ustaad answer that did not work and only when the technician taps "Photo bhej di": up to three photos he took, shrunk on the phone, with the machine, fault, the Ustaad's answer and what he said, to Anthropic; nothing is logged. With `STORIES_REVIEW_KEY`: a story someone chose to send and agreed to show, kept on the app's own server. With `WHATSAPP_TOKEN`: only a record someone said "yes" to sending (the bill text and the recipient's number), from the app's server to Meta's WhatsApp Cloud API. The server logs only why a send failed, never who it was for or what it said.
- **Keys** stay on the server and are never sent to the page or committed. `.env.example` holds only empty placeholders.
- **No invented records.** Statistics, customers and answers are computed from the shop's own records; sample data exists only in the demo shop and is labelled. Transcripts are never made up: the raw text from the engine is kept beside any correction.
- **Changes need a "yes".** Saving a job, recording a payment, completing a job, approving or rejecting a fix, saving a tip, an answer or a word.
- **Safety.** Repair answers put the machine's safety line first (unplug, discharge the capacitor, high voltage); the app gives no procedures beyond the shop's own approved fixes and tells juniors to ask the Ustaad when in doubt.

## Starting now, finishing setup later

Shop setup no longer has to be finished in one go. On any step, **Start now, fill in the rest later** opens the real shop with only the owner's name: no shop name, Ustaad or technician is made up, and a shop without a name gets none on its bills or header ("Shop name not added yet"). **Save and finish later** keeps everything typed so far on the device, and the landing page offers **Continue setting up your shop** with what was entered. In the shop, Settings shows **Finish setting up your shop** with only what is still missing (shop name, city, type, an Ustaad, a technician), each with a button to the place to fill it in; what is saved is never asked again, the list disappears once nothing is missing, and the shop's details can be saved one at a time. With no Ustaad yet, a question that needs one says so. Tested in `e2e/later.spec.ts`, including a reload, clearing the browser and reopening the shop with its key, and that the demo shop never reaches the server.

## Founders

The landing page introduces **Nivedh Govil** and **Jivesh Govil**, co-founders of Voice Ustaad. Only public, verifiable facts are used. Nivedh's come from his public GitHub profile (github.com/NivedhGovil, which owns this repository and links to nivedhgovil.vercel.app): a student, writer and researcher interested in history, culture and mathematics, who builds hands-on technology projects (a 3D-printed robotic arm, an ESP32 synthesizer, Python tools for graphs and statistics) and started Voice Ustaad. His personal site could not be opened from the build environment, so nothing from it is quoted. Jivesh's biography is the text the project owner supplied for him: a strategist, researcher and mentor whose work bridges global operations, engineering and management, who drives large-scale business transformation and regularly mentors youth. Both founders are shown with photos they provided, as close-ups.

## Wispr Flow

Voice Ustaad works with Wispr Flow today as a **dictation source**, with nothing to install in the app: the text box is always ready, so holding the Flow hotkey (or using the Flow keyboard on a phone) types straight into it, and the line is labelled **Dictation**. It is a good target because it reads Roman Hinglish and Devanagari alike and sends without a button.

Wispr also documents a transcription API (REST and WebSocket, at api-docs.wisprflow.ai). Its documentation could not be reached from the build environment, so this build does not integrate it and makes no claim about its access terms, languages or price. If it fits, it would be one more `SttProvider` next to Sarvam (`src/voice/stt/`), with no change elsewhere. The product's centre is not the speech engine but the shop's verified knowledge, and it stays useful without Wispr Flow.

## Future improvements

- A shared backend so several phones in one shop share one record (the engine is already separate from storage).
- Measure word and character error rates on real workshop recordings in Hindi, Gujarati, Marathi, Kannada and Hinglish, with a real Sarvam key.
- WhatsApp message templates (for owners outside the 24-hour window) and delivery webhooks.
- Native-speaker review of the Gujarati, Marathi and Kannada text.
- Assigning open visits to technicians, and recognising a returning customer automatically.
- More than one fix per job; a model field on jobs.
- Export and backup of a shop's records.
- Deeper word lists for the non-appliance trades, built with real shops.

## Licence

MIT. See [LICENSE](LICENSE).
