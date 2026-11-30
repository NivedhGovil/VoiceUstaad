import { expect, type Page } from '@playwright/test';

export const Q1 = 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.';
export const A1 =
  'LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.';
export const JOB = 'LG microwave, heating issue, HV diode badla, 350 rupaye.';
export const JOB_CONFIRM = 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?';

/**
 * The original scenarios run in the demonstration shop. A device with no shop
 * open shows the welcome page first; this opens the demo from there.
 */
export async function enterDemo(page: Page): Promise<void> {
  const welcome = page.getByTestId('welcome');
  await expect(welcome.or(page.getByTestId('login-screen'))).toBeVisible();
  if (await welcome.isVisible()) await page.getByTestId('welcome-demo').click();
}

/** The login portal: pick a role, pick a name from the list, start. There is no password. */
export async function login(page: Page, userId: string, role: 'technician' | 'ustaad' | 'owner' = 'technician'): Promise<void> {
  await enterDemo(page);
  await expect(page.getByTestId('login-screen')).toBeVisible();
  // The portal starts on whoever was last in on this phone, so the role is always chosen.
  await page.getByTestId(`login-role-${role}`).click();
  await page.getByTestId('login-name').selectOption(userId);
  await page.getByTestId('login-start').click();
  await expect(page.getByTestId('login-screen')).toBeHidden();
}

/** Open the app and log in as Rohan, the junior technician. */
export async function open(page: Page): Promise<void> {
  await page.goto('./');
  await login(page, 'u_rohan');
  await expect(page.getByTestId('screen-technician')).toBeVisible();
}

/** Put a line in the one text box and send it at once. */
export async function say(page: Page, text: string): Promise<void> {
  const box = page.getByTestId('composer-input');
  await box.fill(text);
  await box.press('Enter');
}

/** Tap a demo sample button. The row starts folded away, so it is opened first. */
export async function sample(page: Page, text: string): Promise<void> {
  const toggle = page.locator('.samples__toggle');
  if ((await toggle.count()) && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
  await page.locator('.sample', { hasText: text }).first().click();
}

/** Tap one of the big answer buttons. */
export async function answer(page: Page, label: string): Promise<void> {
  await page.getByTestId('answers').getByRole('button', { name: label, exact: true }).click();
}

export const replies = (page: Page) => page.getByTestId('reply-text');

/**
 * What the microphone heard is shown for review before it is sent. Wait for
 * it, then tap "Send now", as a person who has read the words would.
 */
export async function sendHeard(page: Page, value?: string | RegExp): Promise<void> {
  const box = page.getByTestId('composer-input');
  await expect(box).toHaveAttribute('data-review', /.+/, { timeout: 8000 });
  if (value !== undefined) await expect(box).toHaveValue(value);
  await page.getByTestId('send-now').click();
}

/** The end of a guided-troubleshooting round, in every language: "…; na bane toh bolo." */
const GUIDE_ROUND = /(na bane toh bolo|न बने तो बोलो|if it does not, say so|ન થાય તો બોલો|नाही झाले तर बोला|ಆಗದಿದ್ದರೆ ತಿಳಿಸಿ)\.?।?$/;
const GUIDE_PROBE = /^(Theek hai, ek sawaal|ठीक है, एक सवाल|All right, one question|બરાબર, એક સવાલ|ठीक आहे, एका प्रश्न|ಸರಿ, ಒಂದು ಪ್ರಶ್ನೆ)/;
/** The offer to ask the Ustaad, in every language. */
const USTAAD_OFFER = /(ko bhej doon\?|को भेज दूँ\?|Shall I send it to .+ now\?|ને મોકલું\?|यांच्याकडे पाठवू का\?|ಅವರಿಗೆ ಕಳಿಸಲೇ\?)$/;

/**
 * Walk a conversation through guided troubleshooting, as a technician whose
 * checks did not fix it: "did not work", "No" to the question, "did not work".
 * A conversation that is not in the guide is left as it is.
 */
export async function throughGuide(page: Page): Promise<void> {
  // The reply to the line just sent may still be on its way: wait briefly for a guide round.
  await expect(replies(page).last()).toHaveText(new RegExp(`${GUIDE_ROUND.source}|${GUIDE_PROBE.source}`), { timeout: 3000 }).catch(() => undefined);
  for (let i = 0; i < 5; i++) {
    const last = replies(page).last();
    if (!(await last.count())) return;
    const text = (await last.innerText()).trim();
    if (GUIDE_PROBE.test(text)) await page.getByTestId('answers').getByRole('button').nth(1).click();
    else if (GUIDE_ROUND.test(text)) await page.getByTestId('answers').getByRole('button').nth(1).click();
    else return;
    await expect(replies(page).last()).not.toHaveText(text);
  }
}

export async function expectReply(page: Page, text: string | RegExp): Promise<void> {
  // Before the offer to ask the Ustaad come up to three rounds of guided troubleshooting: tests
  // written for the offer walk through them first (the guide has its own tests).
  if (typeof text === 'string' ? USTAAD_OFFER.test(text) : USTAAD_OFFER.test(text.source.replace(/\\/g, ''))) {
    const already = typeof text === 'string' && (await replies(page).last().innerText().catch(() => '')).trim() === text;
    if (!already) await throughGuide(page);
  }
  await expect(replies(page).last()).toHaveText(text);
}

export async function switchTo(page: Page, userId: string): Promise<void> {
  await page.getByTestId('user-chip').click();
  await page.getByTestId(`user-${userId}`).click();
  await expect(page.getByTestId('users-sheet')).toBeHidden();
}

export async function openMenu(page: Page, item: 'demo' | 'profile' | 'shop' | 'voice' | 'reset'): Promise<void> {
  await page.getByTestId('menu-button').click();
  await page.getByTestId(`menu-${item}`).click();
}

/**
 * Replace the browser's speech recognition with a scripted one, so the
 * microphone path can be tested the same way on every machine. The real
 * engine needs a real microphone and the browser vendor's speech service.
 */
export async function fakeMic(
  page: Page,
  script: {
    error?: string;
    /** `alternatives` are the engine's other guesses for the same words, in its own order of preference. */
    steps?: Array<{ text: string; alternatives?: string[]; final?: boolean; delay?: number }>;
    /** How the engine treats a phrase list: takes it, or refuses it the way an older engine does. */
    phrases?: 'accept' | 'refuse';
  },
): Promise<void> {
  await page.addInitScript((s) => {
    const w = window as unknown as Record<string, unknown>;
    w.__micStarts = [];
    w.__micPhrases = [];
    if (s.phrases) {
      w.SpeechRecognitionPhrase = class {
        constructor(
          public phrase: string,
          public boost = 1,
        ) {}
      };
    }
    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      phrases: Array<{ phrase: string }> = [];
      onstart: (() => void) | null = null;
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      private stopped = false;
      start() {
        (w.__micStarts as string[]).push(this.lang);
        (w.__micPhrases as string[][]).push(this.phrases.map((p) => p.phrase));
        window.setTimeout(() => {
          if (s.phrases === 'refuse' && this.phrases.length) {
            this.onerror?.({ error: 'phrases-not-supported' });
            this.onend?.();
            return;
          }
          this.onstart?.();
          if (s.error) {
            this.onerror?.({ error: s.error });
            this.onend?.();
            return;
          }
          const steps = s.steps ?? [];
          // Stretches of speech the engine has finished with stay in the list, as they do in a real engine.
          const finished: Array<Record<string, unknown>> = [];
          let i = 0;
          const next = () => {
            if (this.stopped) return;
            if (i >= steps.length) {
              if (!this.continuous) this.onend?.();
              return;
            }
            const step = steps[i++];
            // The engine gives as many guesses as it was asked for, and no more.
            const guesses = [step.text, ...(step.alternatives ?? [])].slice(0, Math.max(1, this.maxAlternatives));
            const result: Record<string, unknown> = { isFinal: !!step.final, length: guesses.length };
            guesses.forEach((transcript, index) => (result[index] = { transcript }));
            const results: Record<string | number, unknown> = { length: finished.length + 1 };
            [...finished, result].forEach((entry, index) => (results[index] = entry));
            if (step.final) finished.push(result);
            this.onresult?.({ resultIndex: finished.length ? finished.length - 1 : 0, results });
            window.setTimeout(next, step.delay ?? 120);
          };
          next();
        }, 20);
      }
      stop() {
        this.stopped = true;
        window.setTimeout(() => this.onend?.(), 10);
      }
      abort() {
        this.stopped = true;
        window.setTimeout(() => this.onend?.(), 10);
      }
    }
    w.SpeechRecognition = FakeRecognition;
    w.webkitSpeechRecognition = FakeRecognition;
  }, script);
}

/** Record what the app asks the browser to speak, instead of playing audio. */
export async function captureSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const spoken: Array<{ text: string; lang: string; rate: number }> = [];
    w.__spoken = spoken;
    const voices = [
      { name: 'Test Hindi', lang: 'hi-IN', default: false, localService: true, voiceURI: 'hi' },
      { name: 'Test English', lang: 'en-IN', default: true, localService: true, voiceURI: 'en' },
    ];
    // Plain stand-in, so a test voice object can be assigned to `voice`.
    w.SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: { text: string; lang: string; rate: number; onstart?: () => void; onend?: () => void }) => {
          spoken.push({ text: u.text, lang: u.lang, rate: u.rate });
          window.setTimeout(() => {
            u.onstart?.();
            window.setTimeout(() => u.onend?.(), 30);
          }, 5);
        },
        cancel: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      },
    });
  });
}

export const spokenLines = (page: Page): Promise<Array<{ text: string; lang: string; rate: number }>> =>
  page.evaluate(() => (window as unknown as { __spoken: Array<{ text: string; lang: string; rate: number }> }).__spoken);
