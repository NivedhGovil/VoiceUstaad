# Voice Ustaad

**Turning field fixes into shared intelligence.**

A junior technician asks about a fault aloud, hears the fix *his own shop* has verified, and logs the job in one sentence. Approved fixes, tips and learned words stay with the shop.

Built for the Wispr Flow × Scaler hackathon. The demo shop is a seven-person appliance repair shop in Vadodara: the owner, two Ustaads and four technicians.

```bash
docker compose up
```

Then open **http://localhost:8080** and choose a name on the login page. No `.env` file, no API keys and no passwords are needed.

One feature is optional and off until you switch it on: with your own Anthropic API key, a fault the shop has no record of is looked up on the internet before it is offered to the Ustaad. See [Internet answers](#internet-answers-optional).

---

## Contents

1. [The problem](#the-problem)
2. [See it in one minute](#see-it-in-one-minute)
3. [What it does](#what-it-does)
4. [How the voice works](#how-the-voice-works)
5. [How an answer is produced](#how-an-answer-is-produced)
6. [Internet answers (optional)](#internet-answers-optional)
7. [Run it](#run-it)
8. [Environment variables](#environment-variables)
9. [Architecture](#architecture)
10. [Third-party dependencies](#third-party-dependencies)
11. [Testing](#testing)
12. [Decisions where the brief pulled two ways](#decisions-where-the-brief-pulled-two-ways)
13. [Known limitations](#known-limitations)

---

## The problem

Rohan, 22, four months into the job, is kneeling in a kitchen in Vasna Bhayli with a dead LG microwave open in front of him. His Ustaad, Rameshbhai, is behind a chiller in Makarpura and cannot pick up the phone. Rohan guesses: an ₹1,800 magnetron. The real fault was a ₹40 diode. The customer will not pay twice, the shop eats the loss, and Rameshbhai's twenty years of instinct stay in his head.

A general AI assistant would hand Rohan a textbook list of five possible faults. It does not know what *this shop* has found on *this machine*.

Voice Ustaad answers from the shop's own verified jobs, as counts:

> **"LG ke aise 11 mein se 9 mein HV diode kharab nikla."**

and when the shop has no record it says so, asks the Ustaad for that machine, and tells Rohan not to change a part until the answer comes.

Speaking is not a feature here; it is the only way in. Greasy hands, a multimeter in one hand, live wiring nearby, and a head full of Hinglish rather than drop-down menus.

## See it in one minute

Open the app. The login page asks who you are: leave **Technician** selected, choose **Rohan** from the list and tap **Shuru karo**. Under his name the page shows which Ustaad he turns to for each machine (Mukeshbhai for fridges, Rameshbhai for everything else); leave those as they are.

You are now Rohan, on the Technician screen. Every scripted line has a **sample button** (the row above the text box, and **Menu → Demo guide**). A sample is always labelled *Sample*, so it is never mistaken for real speech.

| # | Who | Say (or tap the sample) | The app replies |
|---|-----|-------------------------|-----------------|
| 1 | Rohan | `LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.` | `LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.` |
| 2 | Rohan | `Diode theek hai.` | `Toh magnetron check karo. 11 mein se 2 baar wahi nikla.` |
| 3 | Rohan | `Microwave nahi chal raha` | `Display band hai, ya light chalu hai par garam nahi ho raha?` |
| 4 | Rohan | `IFB microwave mein sparking` | `Iska pakka record nahi hai. Rameshbhai ko bhejoon?` |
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
| Noise twice (`khrrr… shhh…`) | `Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.` then tap buttons: machine, symptom. |

**Counts are real.** After you save the job in step 7, step 1 honestly answers "12 mein se 10". **Menu → Demo data reset** restores the script and returns you to the login page.

**The Ustaad varies by product.** Ask `Samsung fridge se awaaz aa rahi hai` and the line becomes `Iska pakka record nahi hai. Mukeshbhai ko bhejoon?`; the question lands in Mukeshbhai's queue, not Rameshbhai's.

**The owner's page.** Log out (tap the name at the top, then **Logout**), choose **Owner** and **Hasmukhbhai**. A fourth tab, **Setup**, lets him add a technician or an Ustaad and say which Ustaad covers which machine. The new name is on the login page at once.

The table above is the app as it starts, with no key. With [internet answers](#internet-answers-optional) switched on, step 4 first says `Shop ke record mein iska pakka jawab nahi hai. Internet par dhoondh raha hoon.` and the line in step 4 follows only if the internet does not help.

## What it does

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

**Records screen**

- Every job, searchable (spelling and script do not matter: `phuse` finds fuse jobs) and filterable by machine, brand, person, status and date.
- Fixes (approved, pending, rejected), questions, hisaab and warranty entries, each technician's skill log, and the shop's own word list.
- The pilot's own measures, recorded by the product: jobs logged by voice, and repeat visits (the count, with the rate per 100 jobs that the concept note names as its main signal). A repeat visit is recorded on the job it follows (open the job in Records).

**One spoken job, four outputs** (all four are views of the same job record, so they cannot disagree)

1. **WhatsApp bill** with a `wa.me` link, and a `upi://pay` link when the shop has set its UPI ID.
2. **Hisaab & warranty entry.** Payment mode and warranty are recorded only when someone says or taps them.
3. **Skill log line** for the technician, marked verified or awaiting approval.
4. **Diagnostic card** with the fix, the evidence count and the tip; copy or share.

**Setup screen (the owner)**

- Hasmukhbhai adds a newly empanelled technician (name, language) or Ustaad (name, language, the machines he will cover). They are on the login page at once.
- One list says which Ustaad covers which machine. Questions and new fixes follow it; a technician can still choose differently for himself at login.
- A person can be edited or removed. Someone removed is no longer offered at login; their past jobs and approvals stay, and the machines an Ustaad covered pass to another Ustaad, as does a machine unticked on his card. Waiting questions and waiting fixes move with the machine. The shop always keeps its owner, at least one Ustaad and at least one technician: the last of either cannot be removed or turned into the other.

**Who a question goes to.** For a given machine: the technician's own choice at login, else the shop's list, else his general Ustaad, else any Ustaad. Every line that names an Ustaad uses that name: `Iska pakka record nahi hai. Mukeshbhai ko bhejoon?`

**People and languages.** Each person has a name, a language (Hinglish, Hindi or English) and, for technicians, an Ustaad per machine; interface, replies, warnings and questions follow that language. Gujarati phrases are understood inside mixed speech.

## How the voice works

### The stack

| Job | What is used | API key |
|-----|--------------|---------|
| **Dictation into the text box** | **Wispr Flow**, or any keyboard microphone. The text box is always ready, so hold the Flow hotkey (or use the Flow keyboard on a phone) and talk. The line is sent two seconds after the text lands. | None in this app |
| **The Bolo button (speech to text)** | The browser's own speech recognition, the **Web Speech API** (`SpeechRecognition`). Hindi mode (`hi-IN`) for Hinglish and Hindi, `en-IN` for English, `gu-IN` for Gujarati; one tap on the **Mic** chip beside the button changes it. The app asks the engine for several guesses and keeps the one its word lists understand ([below](#what-the-app-does-to-hear-better)). | None |
| **Spoken replies (text to speech)** | The browser's own voices, the **Web Speech API** (`speechSynthesis`). A Hindi voice for Hinglish and Hindi, an English voice for English. | None |
| **Understanding** | A rule-based parser in this repository (`src/nlu`). No language model. | None |
| **Internet answers** (optional, off by default) | Claude (`claude-opus-5-5`) with its web search tool, through the Anthropic API, called from this app's own server. Used only when the shop has no record. See [Internet answers](#internet-answers-optional). | Your own Anthropic key, only if you want this |

The app does not embed Wispr Flow and makes no calls to it. Wispr Flow is a dictation tool that types into whatever text field has focus; Voice Ustaad is built to be a good target for it (an always-ready box, no send button to press, tolerant of Roman-script Hinglish *and* Devanagari).

### Why this stack

The brief asks for an app that keeps data in localStorage and uses no API keys, and that starts with `docker compose up` and nothing else. The hackathon partner is a dictation tool that already handles Hinglish. That makes the practical choice: **be the best possible target for dictation, and ship a zero-key microphone for everyone who does not have it.**

Voice still needs no key. The one keyed service the project owner later asked for does a different job, internet answers, and the app is the same without it.

Options weighed (facts gathered on 28 November 2026; prices and model names change, so follow the links):

| Option | Hindi / Gujarati / Hinglish | Needs a key | Cost | Verdict |
|--------|-----------------------------|-------------|------|---------|
| **Web Speech API** (browser) | Chrome sends audio to Google's speech service; `hi-IN`, `gu-IN`, `en-IN` are accepted language tags in practice, though no official list is published. One language per session; Hindi mode returns English words mixed in. | No | Free | **Chosen.** Zero key, zero install, streams words as they are heard. |
| **Wispr Flow** dictation | Hinglish is a manual language option; Hindi auto-detected; 100+ languages ([docs](https://docs.wisprflow.ai/articles/3191899797-use-flow-with-multiple-languages)). macOS, Windows, iPhone, Android ([devices](https://docs.wisprflow.ai/articles/1036674442-supported-devices-and-system-requirements)). | Not in this app (the user has their own install) | Free tier with a weekly word cap; Pro from ₹320/month in India ([pricing](https://wisprflow.ai/india)) | **Supported as an input path.** Its developer API is limited to partners ([docs](https://api-docs.wisprflow.ai/quickstart)), so there is nothing to integrate against. |
| Sarvam AI (`saaras:v4`) | 23 Indian languages incl. Hindi and Gujarati, with a code-mix mode ([docs](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe)) | Yes | ₹0.49/min; ₹100 signup credit ([pricing](https://docs.sarvam.ai/api/getting-started/pricing)) | Best fit *if* a key were allowed. The natural next provider. |
| Deepgram Nova-3 | `language=multi` covers Hindi and Gujarati with code-switching ([docs](https://developers.deepgram.com/docs/models-languages-overview)) | Yes | from $0.0048/min; $200 credit ([pricing](https://deepgram.com/pricing)) | Good, but a key. |
| OpenAI speech-to-text | Hindi and Gujarati supported; Hinglish quality not published | Yes | from $0.003/min ([pricing](https://developers.openai.com/api/docs/pricing)); the current models are scheduled to shut down on 26 Feb 2027 ([deprecations](https://developers.openai.com/api/docs/deprecations)) | A key, and a moving target. |
| Google Cloud Speech-to-Text v2 | `chirp_3` lists `hi-IN`, `gu-IN`, `en-IN` ([languages](https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages)) | Yes (service account) | $0.016/min ([pricing](https://cloud.google.com/speech-to-text/pricing)) | Heaviest setup. |
| Bhashini | Indian languages; access after registration and approval ([onboarding](https://bhashini.gitbook.io/bhashini-apis/pre-requisites-and-onboarding)) | Yes | Free tier described as proof-of-concept only | Approval wait; not practical for a hackathon. |
| Self-hosted Whisper | Multilingual; `small` is 466 MiB and took 1m42s for 13 minutes of audio on a desktop CPU ([benchmark](https://github.com/SYSTRAN/faster-whisper#benchmark)) | No | Free | Too slow and too large for `docker compose up` on a judge's laptop. |
| Whisper in the browser | Quantised `tiny` 41 MB, `base` 77 MB, `small` 249 MB ([source](https://github.com/xenova/whisper-web/blob/main/src/components/AudioManager.tsx)) | No | Free | Too heavy for a phone on mobile data; small models are weak on Hinglish. |

### What the app does to hear better

The browser's engine cannot be retrained, so the app works on what it returns. All of this is free and needs no key.

- **Several guesses, not one, and only to add understanding.** The engine is asked for up to five guesses for each stretch of speech (`maxAlternatives`). A first guess made entirely of words the app knows is left alone. A lower guess replaces it only when it says the same thing with fewer unknown words: every name, number and "nahi" the first guess had must still be there, in the same order. So `algae microwave garam nahin ho raha` becomes `LG microwave garam nahi ho raha`, and at "Kitna paisa liya?" `dinner so pachas` becomes `teen sau pachaas`; but `paanch sau` is never swapped for `pump sau`, `HV diode nahi badla` never loses its "nahi", and when two lower guesses disagree (`LG…` and `IFB…`) the first one stays.
- **"Yes" is recovered only from a sound-alike that stands alone.** A recogniser in Hindi mode sometimes writes a spoken "yes" as `यश` or `s`. At a "Yes ya no?" question that is read as "yes" only when all of this holds: it is the whole of what was said; it is a known sound-alike that is on none of the app's lists and is not the name of anyone in the shop or of a customer; and the engine itself offers a plain "yes" lower down, and no "no". A real word is never turned into "yes", whatever the engine lists under it: not `ruko`, not `ye`, not `haan`, not an amount, not a part.
- **Broken words are put back together.** Engines split, join and spell out trade words: `micro wave`, `washingmachine`, `L G`, `h v diode`. Before anything is matched these are rejoined or split, and only when the result is a name already on the shop's lists. Nothing is guessed: `megnet ron` is still not "magnetron", and gets the "Magnetron bola?" question.
- **The shop's words are offered to the engine.** Where an engine accepts a phrase list (`SpeechRecognition.phrases`, an experimental part of the Web Speech API: [MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/phrases), [Chrome's intent to ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/FAoeEf5hcTg)), the machines, brands, parts and taught words are passed to it. An engine that refuses the list is restarted without it, so nothing breaks either way.
- **One tap changes the listening language.** The **Mic** chip beside the Bolo button cycles Hindi, English and Gujarati, for the moment a customer's phrase is being heard in the wrong language.

### Limits of the chosen stack, stated plainly

- **Browser support for the Bolo button.** Chrome on desktop and Android; Safari 14.1+ on Mac and iPhone (needs Siri enabled); Edge follows Chrome. Firefox desktop 160+ has an on-device engine only. Firefox on Android and Brave do not work ([compat data](https://github.com/mdn/browser-compat-data/blob/main/api/SpeechRecognition.json)). The app detects this and says so.
- **It needs a network.** Chrome's default engine uploads audio to Google's servers ([source](https://github.com/chromium/chromium/blob/main/content/browser/speech/network_speech_recognition_engine_impl.cc)). Offline, the Bolo button is disabled and the tap buttons take over. The app does not claim offline speech.
- **It needs a secure page.** Microphones are only offered on `https://` or `http://localhost` ([spec](https://webaudio.github.io/web-speech-api/)). `http://<your-laptop-IP>:8080` opened from a phone will not get a microphone; see [On a phone](#on-a-phone).
- **Custom vocabulary is a hint at best.** The phrase list is experimental and not every engine takes it, so "megnetron" may still come back misspelt. That is what choosing among guesses, word repair and the shop word list are for. Whether a given browser acts on the list could not be measured in the build environment.
- **Spoken replies depend on the device's voices.** Desktop Chrome ships a Hindi network voice; Android uses the device's text-to-speech engine. If a device has no Hindi voice, an English voice reads the Roman-script form and a banner says so. If a browser cannot speak at all, replies are still on screen.
- **Dependency risk.** The Web Speech API is a browser feature run by the browser vendor, with no service-level agreement. If it stops working, nothing breaks except the Bolo button: dictation, typing and tap buttons need no speech service.

### What happens when voice fails

| Failure | What the person hears or sees | Fallback |
|---------|-------------------------------|----------|
| Noise, or nothing with a machine or symptom in it | `Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.` | After two tries: tap buttons (machine, then symptom) |
| Nothing heard at all | The same line; it counts as a try | Same |
| Microphone permission refused | `Mic ki ijazat nahi mili. Browser mein mic allow karo, ya yahan likho, ya button dabao.` | Type, dictate, tap |
| Browser has no speech recognition | `Is browser mein bolkar likhna nahi chalta. Chrome kholo, ya Wispr Flow / keyboard ke mic se bolo, ya likho.` | Type, dictate, tap |
| Speech service unreachable | `Speech service tak nahi pahunch paya. Internet dekho, ya likho, ya button dabao.` | Type, dictate, tap |
| The engine never responds | After 5 seconds: `Mic chalu nahi hua. Likho ya button dabao.` | Type, dictate, tap |
| Offline | A banner; the Bolo button is disabled | Tap buttons; the shop record is on the device |
| Accent: a word close to a known name | `Magnetron bola?` | After "yes" the shop list remembers it |
| A misheard amount | `₹3,500 ya ₹350?` | Tap or say the right one |
| A misheard "yes" | Only the word "yes" saves, in every language | `Yes ya no boliye.` |

A failed voice request never creates a job. A job is saved only after it has been read back and answered with "yes", and the last save can be undone in one tap.

### Real speech versus samples

Every line shows how it arrived: **Mic** (browser speech recognition), **Dictation** (Wispr Flow, a keyboard mic, or paste: text that landed in one burst), **Likha** (typed), **Button** (tapped), or **Sample** (a demo button). The app has no mock transcription mode and never shows prepared text as if it had been heard.

## How an answer is produced

From the shop's records, Voice Ustaad **never makes up a fix and never uses general repair knowledge.** There is no language model in this path. A shop answer can come from exactly two places, both of which you can open and read:

1. **Verified jobs**, as counts. A job is verified only while the fix it used is approved by the Ustaad.
2. **The Ustaad's own replies** to earlier questions.

The matching rule (`src/kb/kb.ts`), as specified:

1. Take verified jobs on the same machine that **share two symptoms** with the question, or **one if either side names only one**.
2. Use the **most specific group that has three**: the same brand, else the whole machine.
3. **Group by fix, count, and name the group.** "LG ke aise 11 mein se 9 mein HV diode kharab nikla."

If there is no group of three and no reply from the Ustaad, the app says only `Iska pakka record nahi hai. Rameshbhai ko bhejoon?`, naming the Ustaad for that machine.

**One optional step can come before that line.** If the owner has switched on [internet answers](#internet-answers-optional), the app first looks on the web, says plainly that what it found is from the internet and not the shop's record, and falls back to the same line when that does not help. It is the only place a language model is used, it runs only when the shop has nothing, and nothing it says is ever counted as verified. With no key set, which is how the app starts, this step does not exist.

One deliberate tightening, always in the safe direction: at least one of the shared symptoms must be a *fault*. Two jobs that only share "light chalu hai" are not the same fault.

Other safeguards:

- The machine's **safety warning is spoken before any guidance**, and shown first on the card. Machines with high voltage inside also show "Sirf trained technician kholein. Shak ho toh Rameshbhai se poochho.", naming that machine's Ustaad. Warnings are short reminders; the app gives no step-by-step procedures for charged components.
- Every card says: "Ye pichhle kaam ka record hai, guarantee nahi."
- Pending and rejected fixes are stored but are structurally excluded from counts: verification is derived from the fix record's status, not copied onto jobs.
- **The main risk is that the app repeats what was done, not what worked.** A job counts when it is logged, not when the machine stays fixed. So repeat visits are counted against each fix, and a fix with two goes back to the Ustaad. Until he decides, the fix is still named with its counts and the caution is spoken with it; hiding it would only push the next fix, often the costlier part, to the front on a handful of jobs.
- **A fix is approved for a fault, not for a machine.** A job logged with no fault recorded is never vouched for by a fix approved for a known fault, and a fix approved without a fault never vouches for one. "Capacitor badla" approved for one complaint does not make "capacitor badla" for sparking verified.
- **Only the word saves, and it is matched by spelling.** The name "Yash" is not "yes". A yes that is taken back in the same breath ("yes nahi", "yes, galat hai") is not a yes. Everything "yes" will save is in the read-back, including a warranty if one was said.
- **A late tap answers nothing.** Each button belongs to the question it was shown with; a double tap, or a tap from a tab that fell behind, is dropped instead of answering the next question.
- A word that is already on the built-in list cannot be re-taught with a new meaning ("Naya shabd: diode matlab magnetron" is refused).
- A negated answer from the Ustaad ("Magnetron mat badlo…") is kept as his words and never becomes a fix.
- Anything not said stays empty: no invented customer, price, warranty or UPI ID.

### How speech becomes structure

`src/nlu` turns one line into machine, brand, symptoms, fix, part and amount:

- **Normalise before matching.** Devanagari and Gujarati script are transliterated; spellings are folded phonetically (`phuse` → fuse, `woltage` → voltage, `theek`/`thik`, `awaaz`/`awaj`). Words of three letters or fewer are matched by spelling only, so "ise" is never heard as "ice".
- **Symptoms are concepts plus polarity**, not phrases. "garam" + a negation attached to it = *not heating*, whether the negation is `nahi`, `nathi` or `not`. A negation is attached to its concept before any keyword is read, so "garam ho raha hai" is not a fault and "light nahi jal rahi" is not "light on".
- **Number words become numbers**: `teen sau pachaas`, `saade teen sau`, `साढ़े तीन सौ`, `three fifty`, `3 sau 50` are all 350, and `24 sau` is 2,400. Answering "Kitna paisa liya?", only a number counts: "bata do" and "ek minute" are asked again.
- **A part's state is read across the pause.** "Diode theek hai", "diode toh theek hai", "diode check kiya, theek hai" and "diode aur magnetron dono theek hain" all rule the part out. "Diode badal diya phir bhi garam nahi ho raha" is a part ruled out, not a finished job.
- **Word lists per trade and language** live in `src/lexicon`, with common mispronunciations. The shop's own list is checked first and can be taught by voice.

## Internet answers (optional)

Off by default. The project owner asked for this after the first version: when the shop has no record, look on the internet, talk it through, and only then fall back to the Ustaad. It needs the owner's own Anthropic API key. Without a key the app behaves exactly as described everywhere else in this README.

### When it is used

Only when all of these are true:

- the shop has nothing for the fault: no group of three verified jobs and no reply from the Ustaad, or every fix on record for it has already been checked and ruled out;
- no question about the same fault is already waiting with the Ustaad;
- the server has a key and the device is online.

A fault the shop knows never goes to the internet.

### What the technician hears

| Step | Says or taps | The app replies |
|------|--------------|-----------------|
| 1 | `IFB microwave mein sparking` | `Shop ke record mein iska pakka jawab nahi hai. Internet par dhoondh raha hoon.` |
| 2 | (the search returns) | `IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Internet se mila, shop ka pakka record nahi: …the answer… Kaam bane toh batao. Na bane toh bolo, Rameshbhai ko bhej dunga.` with three buttons: **Kaam ban gaya**, **Nahi bana**, **Rameshbhai ko bhejo** |
| 3 | `Mica sheet theek hai, ab kya dekhun?` | `Internet par aur dekh raha hoon.` then a second answer, marked the same way |
| 4a | `Kaam ban gaya` | `Badhiya. Kaam poora ho jaaye toh ek line mein bolo: machine, kya badla, kitna paisa.` |
| 4b | `Nahi bana`, `samajh nahi aaya` or `Rameshbhai ko bhejo` | `Iska pakka record nahi hai. Rameshbhai ko bhejoon?` |
| 5 | `Yes` | `Bhej diya. Jawab aane tak part mat badlo.` |

- The card under an internet answer looks different from a shop answer on purpose: a chip reading **Internet se · pakka record nahi**, the safety warning, up to three links to the pages the answer came from, no counts and no "verified".
- What the technician says about the repair goes back to the search with the conversation so far, for up to three internet answers per fault: a part, what he checked, what he sees, or a question such as `aur batao` or `kaise check karun`. A stray remark (`customer aa gaya`, a phone number, noise) starts no search: it gets `Awaaz saaf nahi aayi. Phone paas laakar dobara bolo.` and the three buttons stay, however often it happens.
- While the search is out, `theek hai`, `haan` or a cough does not cancel it (`Abhi internet par dhoondh raha hoon. Ek pal ruko.`); only a new question, a job or `Rameshbhai ko bhejo` takes over. A reload asks the search again. An answer that comes back while the technician is on Records or logged out is held, and spoken when he is back on his screen, warning first.
- The standard line also follows when the search finds nothing (`Internet par bhi pakka jawab nahi mila.`), fails (`Internet se jawab nahi aa paya.`), or says the job needs a senior hand (`Internet ke hisaab se ye Ustaad ke saath karne ka kaam hai.`).
- The question still goes to the Ustaad only on "yes". It arrives with what the internet suggested, under **Internet ne ye bataya tha**, so he can see what was tried.

### What it never does

- **It is never shop knowledge.** An internet answer is not stored as a fix, is not counted in any "11 mein se 9", and is never shown as verified. If it works and the technician logs the job, the fix waits for the Ustaad's approval like any other new fix.
- **It never answers from memory.** Every answer, follow-ups included, must come with a page from a search made in that same turn; one without is dropped and treated as "nothing found". Only pages the search actually returned can be shown as sources.
- **It does not replace the warning.** The machine's safety warning is spoken first, as always. The model is told the technician is inexperienced, told not to give step-by-step instructions for live mains, high-voltage parts, refrigerant or bypassing a safety device, and told to hand such work to the Ustaad.
- **It can still be wrong.** These are web pages, read by a language model. That is why every such reply says where it came from and why the Ustaad stays one sentence away.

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

The microphone needs `https://`. `http://localhost` is fine on the machine running Docker, but a phone opening `http://192.168.x.x:8080` will get no microphone (typing, dictation and tap buttons still work). To use the Bolo button on a phone, put the app behind HTTPS: any static host works, because `dist/` is a plain static site with relative paths, or use an HTTPS tunnel to port 8080.

### Building behind a corporate proxy

If your network inspects TLS, pass its CA certificate as a build secret; the Dockerfile uses it only for `npm ci`:

```bash
docker build --secret id=npm_ca,src=/path/to/ca.crt -t voice-ustaad .
```

## Environment variables

**None are required.** `docker compose up` works with no `.env` file. Exactly one variable is a secret, and it is optional: the key for [internet answers](#internet-answers-optional). Every variable is listed in [`.env.example`](.env.example) with an empty placeholder; no real key is in this repository.

| Variable | Default | What it does |
|----------|---------|--------------|
| `PORT` | `8080` | Port on your computer. |
| `SHOP_NAME` | `Demo Appliance Repair` | Shop name in the header and on bills. |
| `SHOP_UPI_ID` | *(empty)* | The shop's own UPI ID for the `upi://pay` link on bills. **Empty means bills say "UPI ID set nahi hai" and no payment link is made.** The app never invents one. An invalid value is ignored with a warning in the server log. |
| `SHOP_UPI_NAME` | the shop name | Name shown in the customer's UPI app. |
| `INTERNET_ANSWERS_API_KEY` | *(empty: feature off)* | **Secret.** Your own Anthropic API key. Set it to switch on internet answers. It stays on the server and is never sent to the browser. |
| `INTERNET_ANSWERS_MODEL` | `claude-opus-5-5` | Model used for internet answers. A model that does not accept the newer request fields is asked again in a plainer form, and the server log says so. |
| `INTERNET_ANSWERS_EFFORT` | `low` | How hard the model works on a lookup: `low`, `medium`, `high`, `xhigh` or `max`. Low is quickest; a technician is waiting. |
| `INTERNET_ANSWERS_MAX_SEARCHES` | `3` | Most web searches for one question (1 to 10). |
| `INTERNET_ANSWERS_DAILY_LIMIT` | `300` | Most lookups in a day from everyone together: a ceiling on the bill. |
| `INTERNET_ANSWERS_BASE_URL` | `https://api.anthropic.com` | Only if your organisation reaches the Anthropic API through its own gateway. |

The three shop settings can also be set per device in **Menu → Shop settings**; those win over the server's.

There is no "voice API key not set" message because there is no voice API key to set. **Menu → Voice status** shows, for this browser, whether speech recognition and spoken replies are available, which voices were found, and whether internet answers are on (**Band hai: server par key nahi lagi** when no key is set).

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
  lexicon/               Built-in word lists per trade and language
    appliance/           machines, brands, parts, symptoms, concepts, actions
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
  store/                 localStorage persistence, seed data, optional server settings
  app/actions.ts         Everything the interface can do: log in, send a line, add a person
  voice/
    stt/types.ts         Speech-to-text provider interface
    stt/browserSpeech.ts Web Speech API adapter
    stt/registry.ts      The list of providers and microphone languages
    rerank.ts            Chooses among the engine's guesses
    phrases.ts           The shop's words, offered to engines that take a phrase list
    tts/browserTts.ts    speechSynthesis
    useComposer.ts       The one input: mic, dictation, typing, samples; 2-second send
    useSpeaker.ts        Speaks each new reply once
  ui/                    React components, cards and sheets
    screens/             Login, Technician, Ustaad, Records, Setup
server/
  serve.mjs              Serves the built app (+ /config.js, /healthz, POST /api/assist)
  assist.mjs             Internet answers: the request to Claude, and reading the reply
e2e/                     Browser tests
```

**Swapping the speech engine.** The app talks to speech recognition only through `SttProvider` (`src/voice/stt/types.ts`). To add an engine, implement that interface in one file and add it to the list in `registry.ts`. Nothing else changes.

**Adding a trade.** A trade is a word list: machines, brands, parts, symptoms and their spellings. Add a folder next to `src/lexicon/appliance` and register it in `src/lexicon/index.ts`.

**Data.** One JSON object in `localStorage` (`voice-ustaad:db:v1`): people, who covers which machine, jobs, fixes, questions, words and conversations. Two tabs stay in step, so you can keep Rohan in one window and Rameshbhai in another. A service worker caches the app shell so the app opens without a signal; shop data never passes through it. The server stores nothing.

**What leaves the device.** Nothing, with one exception you switch on yourself: an [internet lookup](#what-leaves-the-device) sends the machine, the fault and what was said about it. Speech recognition is the browser's own feature and sends audio to the browser vendor, as described [above](#limits-of-the-chosen-stack-stated-plainly).

**Stack.** TypeScript, React 19, Vite 8. Tests with Vitest and Playwright. The container is `node:22-alpine` running a small Node server. The server has one runtime dependency, the Anthropic SDK, and loads it only when a key is set.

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
| `@fontsource-variable/anek-latin`, `-devanagari`, `-gujarati` | The Anek type family, bundled so the three scripts match | OFL-1.1 |
| `@anthropic-ai/sdk` | On the server only: the call to Claude for internet answers. Loaded only when a key is set | Apache-2.0 |

**Development only:** `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test`, type packages.

## Testing

```bash
npm test
```

437 unit and acceptance tests (Vitest). They include every quoted line in the brief, asserted word for word against the seeded shop, in Hinglish, Hindi and English.

Two independent reviews shaped them. The first, of the conversation logic, found twenty ways the app could save, approve or say something nobody meant; each is fixed and has its test in `src/dialogue/hardening.test.ts` (107 tests). The second, of the login page, Ustaads by product, the speech changes and internet answers, found a dozen more, among them a speech guess that could become "yes" and a demo step that could speak as the wrong person; those fixes are tested in `src/voice/rerank.test.ts`, `src/app/people.test.ts`, `src/dialogue/web.test.ts` and `server/assist.test.ts`.

`hardening.test.ts` also runs two 1,500-turn random conversations and checks that nothing is saved, approved, rejected, learned or sent on any line that is not a plain "yes" or "no". The second runs with internet answers switched on, between all seven people, with the internet returning good answers, nothing, errors, and text written to look like an approval; it also checks that nothing the internet said became a fix, a tip, an answer or a word, and that every question reached the Ustaad for its machine.

The rest cover who a question goes to (`routing.test.ts`), the owner's changes and data saved by the first build (`people.test.ts`), choosing among the speech engine's guesses and repairing broken words (`rerank.test.ts`), the internet conversation (`web.test.ts`), and the server's side of it (`server/assist.test.ts`). The server tests use the official Anthropic SDK against a small stand-in for the Anthropic API that speaks the same streaming protocol, so the request the app really sends and the reply it really reads are both checked without a key or a network.

```bash
npm run e2e
```

68 browser tests (Playwright): builds the app, serves it, and drives it in Chromium. Three of them (`e2e/web-chain.spec.ts`) run internet answers as a whole chain: the real page, the app's real server and the official SDK, with only the Anthropic API itself replaced by a stand-in (`e2e/fake-anthropic.mjs`). They also read what went over the wire and check that no customer name, amount, person or key is in it.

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

**About #21, honestly.** The build environment has no microphone and cannot reach Google's speech service, so a real voice was never transcribed during development. What was verified:

- With a real Chrome build, the app's adapter drives the real engine and reports its events correctly (it started, failed with "no microphone", and the app showed `Mic nahi mila. Likho ya button dabao.`).
- With a scripted engine standing in for the browser's, the whole microphone path is tested: live words in the box, the two-second send, the *Mic* label, Hindi-mode Devanagari being understood, empty results, and every error.

**Before a demo, tap Bolo once in Chrome on the device you will present from** and say the first sample line.

**About internet answers, honestly.** No Anthropic API key was available while this was built, so no real lookup was ever made: not one real search, not one real answer, and no real bill to read a cost from. What was verified is everything around that last hop. The request is built with the official SDK and type-checked against it. A stand-in API confirms what is sent (the model, the web search tool, the limits, the instructions) and that replies in the documented shape are read correctly, including pauses, refusals and every error. In a real browser, the page, the server and the SDK were run together against that stand-in, in the app's own build and in the Docker image. What is not known until someone runs it with a key: whether the live API accepts the request exactly as sent, how good the answers are for real faults in Hinglish and Hindi, how long a lookup takes, and what it costs.

**Before relying on it, set your key and ask one question the shop has no record of** (on fresh demo data, the sample `IFB microwave mein sparking`), then read the server log line for that lookup.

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
| "Start nahi ho raha" | Not treated as "completely dead": the display may be showing the time. The app asks the machine's either-or question instead of assuming. |
| "Each sample returns its quoted reply", versus "every count comes from real records" | Counts are always real. On fresh or reset data every sample returns its quoted reply; after you save a job, the count moves on. |
| "A job with neither machine nor symptom gets 'Awaaz saaf nahi aayi'", versus a clear line such as "HV diode badla, 350 rupaye" | Followed literally: without a machine or a symptom, nothing is guessed from the open job. Said right after an answer, the same line works, because the machine and fault were already given. |

## Known limitations

- **The data is per browser.** Following the brief, everything is in localStorage. Two phones do not share a shop record; two tabs in one browser do. That includes the people: a technician Hasmukhbhai adds on his phone is on that phone's login page, not on anyone else's. A shared backend is the obvious next step and would not change the engine.
- **The login is not security.** It is a list of names with no password, because the brief rules out a login wall. Anyone holding the phone can be anyone, the owner included. It decides whose jobs and questions these are; it protects nothing.
- **Internet answers have never met the real API.** They were built and tested without a key ([details](#what-was-verified-and-how)). Treat the first real lookup as the test.
- **Internet answers are only as good as the web.** They are pages found by a search and summarised by a language model. They can be wrong, out of date, or about a different model of the same machine. The app says where each one came from and never treats it as the shop's knowledge, but it cannot check it.
- **A keyed server is open to whoever can reach it.** There are no accounts, so the lookup route cannot tell a technician from a stranger. It accepts requests only from the app's own pages and is rate-limited, with a daily ceiling; that bounds the cost, it does not stop the use. It does not check which address the browser used to reach it, so a hostile website that manages to point its own name at the shop's server could spend lookups too, within the same limits.
- **Data from an earlier version is kept as it was.** If this browser already holds a shop from the first build, nobody is added to it unless it is still the untouched demo, and everyone keeps the Ustaad they had. For the seven-person demo with Mukeshbhai, use **Menu → Demo data reset** or a fresh browser profile.
- **Internet answers need this app's server.** They work with Docker and `npm start`. On a plain static host, or under `npm run dev`, the app runs without them.
- **The phrase list is experimental.** Offering the shop's words to the speech engine depends on a part of the Web Speech API that not every browser has, and its effect was not measured.
- **The Bolo button depends on the browser.** See [the limits above](#limits-of-the-chosen-stack-stated-plainly). Real-voice transcription was not exercised in the build environment.
- **The parser is rule-based.** It knows the words in its lists and the shop's own list. A sentence built entirely from unknown words gets "Awaaz saaf nahi aayi", and the shop can teach the words. This is a deliberate trade: nothing in the shop's own path can invent a fix.
- **After a shop answer, "nahi bana" is not understood as a follow-up.** Say what was checked ("diode theek hai") and the app moves to the next recorded fix. Only after an internet answer does a bare "nahi bana" or "samajh nahi aaya" lead to the Ustaad.
- **One trade ships:** appliance repair, ten machines. Auto garages and machine shops need their own word lists.
- **Repeat visits are recorded by hand.** Someone opens the earlier job in Records and taps "+". The app does not yet recognise a returning customer by itself.
- **One fix per job.** "HV diode aur fuse badla" is read back with one of the two; say "no" and correct the part, or log the second fix as its own line.
- **English "no" negates only in set phrases** ("no cooling", "no display", "no power" and the like), because in Gujarati "fan no avaj" means "the fan's noise". "Not" and "nahi" negate anywhere.
- **The demo shop's records are illustrative.** The brief fixes fifteen microwave jobs, two part prices, the usual diode bill, one tip, one pending fix and one open job; those are seeded exactly. The other twenty-five jobs and eight part prices were written to make up the forty and are not a real shop's history. No tip beyond the brief's is seeded in Rameshbhai's name. All names, Mukeshbhai's included, are examples.
- **An Ustaad logs jobs as himself only by switching person.** The Ustaad screen is for reviewing; the Technician screen belongs to technicians and the owner.
- **`upi://` links are not tappable inside WhatsApp on every phone.** The UPI ID is also in the bill as text.
- **Open jobs come from the seed.** There is no screen yet for the owner to assign a new visit; jobs logged without a matching open job are saved without a customer name, which can be added on the bill.

## Licence

MIT. See [LICENSE](LICENSE).
