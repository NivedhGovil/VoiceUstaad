# Voice Ustaad

**Turning field fixes into shared intelligence.**

A junior technician asks about a fault aloud, hears the fix *his own shop* has verified, and logs the job in one sentence. Approved fixes, tips and learned words stay with the shop.

Built for the Wispr Flow × Scaler hackathon. The first shop is a six-person appliance repair shop in Vadodara.

```bash
docker compose up
```

Then open **http://localhost:8080**. No `.env` file, no API keys, no login.

---

## Contents

1. [The problem](#the-problem)
2. [See it in one minute](#see-it-in-one-minute)
3. [What it does](#what-it-does)
4. [How the voice works](#how-the-voice-works)
5. [How an answer is produced](#how-an-answer-is-produced)
6. [Run it](#run-it)
7. [Environment variables](#environment-variables)
8. [Architecture](#architecture)
9. [Third-party dependencies](#third-party-dependencies)
10. [Testing](#testing)
11. [Decisions where the brief pulled two ways](#decisions-where-the-brief-pulled-two-ways)
12. [Known limitations](#known-limitations)

---

## The problem

Rohan, 22, four months into the job, is kneeling in a kitchen in Vasna Bhayli with a dead LG microwave open in front of him. His Ustaad, Rameshbhai, is behind a chiller in Makarpura and cannot pick up the phone. Rohan guesses: an ₹1,800 magnetron. The real fault was a ₹40 diode. The customer will not pay twice, the shop eats the loss, and Rameshbhai's twenty years of instinct stay in his head.

A general AI assistant would hand Rohan a textbook list of five possible faults. It does not know what *this shop* has found on *this machine*.

Voice Ustaad answers from the shop's own verified jobs, as counts:

> **"LG ke aise 11 mein se 9 mein HV diode kharab nikla."**

and when the shop has no record it says so, asks Rameshbhai, and tells Rohan not to change a part until the answer comes.

Speaking is not a feature here; it is the only way in. Greasy hands, a multimeter in one hand, live wiring nearby, and a head full of Hinglish rather than drop-down menus.

## See it in one minute

Open the app. You are Rohan, on the Technician screen. Every scripted line has a **sample button** (the row above the text box, and **Menu → Demo guide**). A sample is always labelled *Sample*, so it is never mistaken for real speech.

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

**Counts are real.** After you save the job in step 7, step 1 honestly answers "12 mein se 10". **Menu → Demo data reset** restores the script.

## What it does

**Technician screen**

- One big **Bolo** button, live transcription, and a status line that always says whether the app is listening, about to send, working, or speaking.
- Every reply is spoken *and* shown. Every question has big tap buttons for its valid answers.
- An answer card under each reply: the safety warning first, the fix to check first, the count (`9 of 11 LG jobs`) with one dot per job, Rameshbhai's tip, the usual bill, and **"Kyun? 11 job dekho"**, which lists the eleven job records the count comes from.
- Under each thing you say, **Samjha** chips show what was understood: machine, brand, symptoms, fix, amount.
- One sentence logs a job. Missing pieces are asked for one at a time; nothing already said is asked twice.

**Ustaad screen**

- Only what is new reaches Rameshbhai: fixes nobody has approved for that fault, and questions the records could not answer. Each is read out with the technician's original words.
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

**People and languages.** A user switcher with no passwords. Each person sets a name, language (Hinglish, Hindi or English) and Ustaad once; interface, replies, warnings and questions follow that language. Gujarati phrases are understood inside mixed speech.

## How the voice works

### The stack

| Job | What is used | API key |
|-----|--------------|---------|
| **Dictation into the text box** | **Wispr Flow**, or any keyboard microphone. The text box is always ready, so hold the Flow hotkey (or use the Flow keyboard on a phone) and talk. The line is sent two seconds after the text lands. | None in this app |
| **The Bolo button (speech to text)** | The browser's own speech recognition, the **Web Speech API** (`SpeechRecognition`). Hindi mode (`hi-IN`) for Hinglish and Hindi, `en-IN` for English, `gu-IN` selectable in the profile. | None |
| **Spoken replies (text to speech)** | The browser's own voices, the **Web Speech API** (`speechSynthesis`). A Hindi voice for Hinglish and Hindi, an English voice for English. | None |
| **Understanding** | A rule-based parser in this repository (`src/nlu`). No language model. | None |

The app does not embed Wispr Flow and makes no calls to it. Wispr Flow is a dictation tool that types into whatever text field has focus; Voice Ustaad is built to be a good target for it (an always-ready box, no send button to press, tolerant of Roman-script Hinglish *and* Devanagari).

### Why this stack

The brief asks for an app that keeps data in localStorage and uses no API keys, and that starts with `docker compose up` and nothing else. The hackathon partner is a dictation tool that already handles Hinglish. That makes the practical choice: **be the best possible target for dictation, and ship a zero-key microphone for everyone who does not have it.**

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

### Limits of the chosen stack, stated plainly

- **Browser support for the Bolo button.** Chrome on desktop and Android; Safari 14.1+ on Mac and iPhone (needs Siri enabled); Edge follows Chrome. Firefox desktop 160+ has an on-device engine only. Firefox on Android and Brave do not work ([compat data](https://github.com/mdn/browser-compat-data/blob/main/api/SpeechRecognition.json)). The app detects this and says so.
- **It needs a network.** Chrome's default engine uploads audio to Google's servers ([source](https://github.com/chromium/chromium/blob/main/content/browser/speech/network_speech_recognition_engine_impl.cc)). Offline, the Bolo button is disabled and the tap buttons take over. The app does not claim offline speech.
- **It needs a secure page.** Microphones are only offered on `https://` or `http://localhost` ([spec](https://webaudio.github.io/web-speech-api/)). `http://<your-laptop-IP>:8080` opened from a phone will not get a microphone; see [On a phone](#on-a-phone).
- **No custom vocabulary** on the cloud path, so "megnetron" may come back misspelt. That is what the shop word list is for.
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

Voice Ustaad **never makes up a fix and never uses general repair knowledge.** There is no language model in the answer path. An answer can come from exactly two places, both of which you can open and read:

1. **Verified jobs**, as counts. A job is verified only while the fix it used is approved by the Ustaad.
2. **The Ustaad's own replies** to earlier questions.

The matching rule (`src/kb/kb.ts`), as specified:

1. Take verified jobs on the same machine that **share two symptoms** with the question, or **one if either side names only one**.
2. Use the **most specific group that has three**: the same brand, else the whole machine.
3. **Group by fix, count, and name the group.** "LG ke aise 11 mein se 9 mein HV diode kharab nikla."

If there is no group of three and no reply from the Ustaad, the app says only `Iska pakka record nahi hai. Rameshbhai ko bhejoon?`

One deliberate tightening, always in the safe direction: at least one of the shared symptoms must be a *fault*. Two jobs that only share "light chalu hai" are not the same fault.

Other safeguards:

- The machine's **safety warning is spoken before any guidance**, and shown first on the card. Machines with high voltage inside also show "Sirf trained technician kholein. Shak ho toh Rameshbhai se poochho." Warnings are short reminders; the app gives no step-by-step procedures for charged components.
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

### On a phone

The microphone needs `https://`. `http://localhost` is fine on the machine running Docker, but a phone opening `http://192.168.x.x:8080` will get no microphone (typing, dictation and tap buttons still work). To use the Bolo button on a phone, put the app behind HTTPS: any static host works, because `dist/` is a plain static site with relative paths, or use an HTTPS tunnel to port 8080.

### Building behind a corporate proxy

If your network inspects TLS, pass its CA certificate as a build secret; the Dockerfile uses it only for `npm ci`:

```bash
docker build --secret id=npm_ca,src=/path/to/ca.crt -t voice-ustaad .
```

## Environment variables

**None are required.** There are no secrets and no API keys anywhere in this project. `docker compose up` works with no `.env` file. All settings are optional and non-secret; see [`.env.example`](.env.example).

| Variable | Default | What it does |
|----------|---------|--------------|
| `PORT` | `8080` | Port on your computer. |
| `SHOP_NAME` | `Demo Appliance Repair` | Shop name in the header and on bills. |
| `SHOP_UPI_ID` | *(empty)* | The shop's own UPI ID for the `upi://pay` link on bills. **Empty means bills say "UPI ID set nahi hai" and no payment link is made.** The app never invents one. An invalid value is ignored with a warning in the server log. |
| `SHOP_UPI_NAME` | the shop name | Name shown in the customer's UPI app. |

The same three shop settings can also be set per device in **Menu → Shop settings**; those win over the server's.

There is no "voice API key not set" message because there is no voice API key to set. **Menu → Voice status** shows, for this browser, whether speech recognition and spoken replies are available and which voices were found.

## Architecture

```
            speech                    text                 structure                 knowledge
 Wispr Flow / keyboard mic ─┐
 Bolo (Web Speech API) ─────┼─► one text box ─► parser (src/nlu) ─► dialogue engine ─► shop record
 typing / sample / tap ─────┘   sends after 2 s    + word lists       (src/dialogue)     (src/kb)
                                                                           │                 │
                                    spoken + shown reply ◄── templates ◄───┘                 │
                                    (src/i18n, src/voice/tts)                                │
                                                                                             ▼
                                          one job record ─► bill · hisaab · skill log · diagnostic card
                                                                    (src/jobs/outputs.ts)
```

Everything below the text box is **pure functions over one data object**, with no browser APIs, which is why the acceptance tests can assert every quoted reply without a browser.

```
src/
  domain/types.ts        Data model: jobs, fix records, questions, words, conversations
  lexicon/               Built-in word lists per trade and language
    appliance/           machines, brands, parts, symptoms, concepts, actions
    common.ts            negations, the confirm word, money and duration words
    numbers.ts           number words in Hinglish, Hindi, English
  nlu/                   Speech-to-structure
    translit.ts          Devanagari / Gujarati → Roman
    normalize.ts         tokens and phonetic folding
    numbers.ts           "saade teen sau" → 350
    lexindex.ts          longest-phrase lookup; shop words win
    parse.ts             machine, brand, symptoms, fix, part, amount; "… bola?" check
  kb/kb.ts               Matching rule, verification, the Ustaad's queue
  dialogue/
    technician.ts        Ask, clarify, escalate, log a job, corrections, word learning
    ustaad.ts            Approve, reject, tip, answer
    samples.ts           One sample line per spoken line in the brief
  i18n/                  Replies and interface text in Hinglish, Hindi, English;
                         shown form and spoken form of every reply
  jobs/outputs.ts        The four outputs, as views of one job record
  store/                 localStorage persistence, seed data, optional server settings
  voice/
    stt/types.ts         Speech-to-text provider interface
    stt/browserSpeech.ts Web Speech API adapter
    stt/registry.ts      The list of providers
    tts/browserTts.ts    speechSynthesis
    useComposer.ts       The one input: mic, dictation, typing, samples; 2-second send
    useSpeaker.ts        Speaks each new reply once
  ui/                    React components, cards, sheets and the three screens
server/serve.mjs         Zero-dependency static server (+ /config.js, /healthz)
e2e/                     Browser tests
```

**Swapping the speech engine.** The app talks to speech recognition only through `SttProvider` (`src/voice/stt/types.ts`). To add an engine, implement that interface in one file and add it to the list in `registry.ts`. Nothing else changes.

**Adding a trade.** A trade is a word list: machines, brands, parts, symptoms and their spellings. Add a folder next to `src/lexicon/appliance` and register it in `src/lexicon/index.ts`.

**Data.** One JSON object in `localStorage` (`voice-ustaad:db:v1`). Two tabs stay in step, so you can keep Rohan in one window and Rameshbhai in another. A service worker caches the app shell so the app opens without a signal; shop data never passes through it.

**Stack.** TypeScript, React 19, Vite 8. Tests with Vitest and Playwright. The container is `node:22-alpine` running a small static server with no dependencies.

## Third-party dependencies

**Runtime services**

| Service | Role | Key | Cost | Risk | Fallback |
|---------|------|-----|------|------|----------|
| Browser Web Speech API: `SpeechRecognition` | The Bolo button | None | Free | Run by the browser vendor; no SLA; not in every browser; needs a network in Chrome | Dictation, typing, tap buttons |
| Browser Web Speech API: `speechSynthesis` | Spoken replies | None | Free | Voices vary by device | Replies are always on screen |
| Wispr Flow (optional, the user's own) | Dictation into the text box | None in this app | Free tier / Pro | A separate product on the user's device | The Bolo button, typing |
| WhatsApp `wa.me` link | Sending the bill | None | Free | Opens WhatsApp only if installed | Copy the bill text |
| `upi://pay` link | Payment | None | Free | Needs a UPI app; not clickable inside a WhatsApp message on every phone | The UPI ID is shown in the bill |

No other network calls are made. There is no analytics, no font CDN and no backend.

**Packages in the app**

| Package | Role | Licence |
|---------|------|---------|
| `react`, `react-dom` | Interface | MIT |
| `@fontsource-variable/anek-latin`, `-devanagari`, `-gujarati` | The Anek type family, bundled so the three scripts match | OFL-1.1 |

**Development only:** `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test`, type packages.

## Testing

```bash
npm test
```

248 unit and acceptance tests (Vitest). They include every quoted line in the brief, asserted word for word against the seeded shop, in Hinglish, Hindi and English.

106 of them are in `src/dialogue/hardening.test.ts`. An independent review of the conversation logic found twenty ways the app could save, approve or say something nobody meant; each is fixed and has its test there. The same file runs a 1,500-turn random conversation between five people and checks that nothing is saved, approved, rejected, learned or sent on any line that is not a plain "yes" or "no".

```bash
npm run e2e
```

38 browser tests (Playwright): builds the app, serves it, and drives it in Chromium. To test a running copy instead, for example the Docker container:

```bash
E2E_BASE_URL=http://localhost:8080 npm run e2e
```

On a machine without Playwright's browser, run `npx playwright install chromium` once.

### What was verified, and how

| # | Scenario | Verified by |
|---|----------|-------------|
| 1 | Switch to Rohan, start a conversation | Browser test |
| 2–3 | The exact LG question and its verified answer | Unit and browser tests |
| 4 | Vague question gets the clarification | Unit and browser tests |
| 5 | Unsupported fault goes to Rameshbhai | Unit and browser tests |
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
| 19 | No API keys | The container runs with none; there are none to set |
| 20 | `docker compose up` on a clean checkout | Built and started here; the browser suite passes against the container |
| 21 | The speech provider processes microphone input | **Partly.** See below. |
| 22 | Hinglish, Hindi, Gujarati handling | Unit and browser tests (Roman, Devanagari and Gujarati script input) |
| 23 | Fallback when the provider is unavailable | Browser tests (API missing, service unreachable, engine silent, offline) |
| 24 | Real transcription is distinguished from samples | Browser test |
| 25 | No pending or rejected fix appears as verified | Unit and browser tests |
| 26 | Generated records agree with the job | Browser test |

**About #21, honestly.** The build environment has no microphone and cannot reach Google's speech service, so a real voice was never transcribed during development. What was verified:

- With a real Chrome build, the app's adapter drives the real engine and reports its events correctly (it started, failed with "no microphone", and the app showed `Mic nahi mila. Likho ya button dabao.`).
- With a scripted engine standing in for the browser's, the whole microphone path is tested: live words in the box, the two-second send, the *Mic* label, Hindi-mode Devanagari being understood, empty results, and every error.

**Before a demo, tap Bolo once in Chrome on the device you will present from** and say the first sample line.

## Decisions where the brief pulled two ways

| Tension | Decision |
|---------|----------|
| "No API keys" and browser speech recognition, versus "choose the best provider, which may need a key" | **Zero-key only** (chosen by the project owner). The provider layer is modular, so a keyed engine can be added later in one file. |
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

- **The data is per browser.** Following the brief, everything is in localStorage. Two phones do not share a shop record; two tabs in one browser do. A shared backend is the obvious next step and would not change the engine.
- **The Bolo button depends on the browser.** See [the limits above](#limits-of-the-chosen-stack-stated-plainly). Real-voice transcription was not exercised in the build environment.
- **The parser is rule-based.** It knows the words in its lists and the shop's own list. A sentence built entirely from unknown words gets "Awaaz saaf nahi aayi", and the shop can teach the words. This is a deliberate trade: nothing in the path can invent a fix.
- **One trade ships:** appliance repair, ten machines. Auto garages and machine shops need their own word lists.
- **Repeat visits are recorded by hand.** Someone opens the earlier job in Records and taps "+". The app does not yet recognise a returning customer by itself.
- **One fix per job.** "HV diode aur fuse badla" is read back with one of the two; say "no" and correct the part, or log the second fix as its own line.
- **English "no" negates only in set phrases** ("no cooling", "no display", "no power" and the like), because in Gujarati "fan no avaj" means "the fan's noise". "Not" and "nahi" negate anywhere.
- **The demo shop's records are illustrative.** The brief fixes fifteen microwave jobs, two part prices, the usual diode bill, one tip, one pending fix and one open job; those are seeded exactly. The other twenty-five jobs and eight part prices were written to make up the forty and are not a real shop's history. No tip beyond the brief's is seeded in Rameshbhai's name.
- **An Ustaad logs jobs as himself only by switching person.** The Ustaad screen is for reviewing; the Technician screen belongs to technicians and the owner.
- **`upi://` links are not tappable inside WhatsApp on every phone.** The UPI ID is also in the bill as text.
- **Open jobs come from the seed.** There is no screen yet for the owner to assign a new visit; jobs logged without a matching open job are saved without a customer name, which can be added on the bill.

## Licence

MIT. See [LICENSE](LICENSE).
