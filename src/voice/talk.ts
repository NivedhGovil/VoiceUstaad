import type { Card, Lang, Message } from '../domain/types';
import { speakableSentences } from './tts/browserTts';

/**
 * Turns a reply written for the screen into how a person would say it out
 * loud: a short opener ("Achha Rohan, suno."), lists said as "pehli baat…
 * doosri baat…", no brackets, slashes or "1)", ranges said as words, and a
 * friendly close after an answer ("Karke dekho, phir batana.").
 *
 * Only the spoken words change; the screen keeps the written reply. Nothing
 * is added that changes the advice: the openers and closers are fixed,
 * harmless phrases, chosen by the message so the same reply always sounds the
 * same, and different replies do not all start alike.
 */

/** Which spoken form: Hindi or Hinglish in Devanagari, Hinglish in Latin letters, or a language's own script. */
export type TalkForm = 'deva' | 'latin' | 'en' | 'gu' | 'mr' | 'kn';

interface Phrases {
  /** Openers before an answer. `{name}` is the person's name; the second set is for when no name is used. */
  open: { named: string[]; plain: string[] };
  /** Said after an answer from the shop's records, inviting a reply. */
  close: string;
  /** How the steps of a list are said. */
  ordinals: string[];
  /** "1–5" said as "1 se 5". */
  range: string;
  /** "fan/motor" said as "fan ya motor". */
  or: string;
}

/*
 * Hindi is everyday Delhi speech ("achha, suno", "haan ji, dekho", "chalo"),
 * Gujarati, Marathi and Kannada the shop-floor forms of each, and English the
 * way it is spoken in Indian workshops. No first-person verb is used, so the
 * lines fit a male or a female voice alike.
 */
const PHRASES: Record<TalkForm, Phrases> = {
  deva: {
    open: { named: ['अच्छा {name}, सुनो।', 'हाँ {name}, देखो।', 'ठीक है {name}, सुनो।'], plain: ['अच्छा, सुनो।', 'हाँ जी, देखो।', 'चलो, देखते हैं।'] },
    close: 'करके देखो, फिर बताना।',
    ordinals: ['पहली बात,', 'दूसरी बात,', 'तीसरी बात,'],
    range: ' से ',
    or: ' या ',
  },
  latin: {
    open: { named: ['Achha {name}, suno.', 'Haan {name}, dekho.', 'Theek hai {name}, suno.'], plain: ['Achha, suno.', 'Haan ji, dekho.', 'Chalo, dekhte hain.'] },
    close: 'Karke dekho, phir batana.',
    ordinals: ['Pehli baat,', 'Doosri baat,', 'Teesri baat,'],
    range: ' se ',
    or: ' ya ',
  },
  en: {
    open: { named: ['Okay {name}, listen.', 'Right {name}, here it is.', 'Alright {name}, see.'], plain: ['Okay, listen.', 'Right, here it is.', 'Alright, see.'] },
    close: 'Try it and tell me how it goes.',
    ordinals: ['First,', 'Second,', 'Third,'],
    range: ' to ',
    or: ' or ',
  },
  gu: {
    open: { named: ['સારું {name}, સાંભળો.', 'હા {name}, જુઓ.', 'ચાલો {name}, જોઈએ.'], plain: ['સારું, સાંભળો.', 'હા, જુઓ.', 'ચાલો, જોઈએ.'] },
    close: 'કરી જુઓ, પછી કહેજો.',
    ordinals: ['પહેલી વાત,', 'બીજી વાત,', 'ત્રીજી વાત,'],
    range: ' થી ',
    or: ' અથવા ',
  },
  mr: {
    open: { named: ['बरं {name}, ऐका.', 'हां {name}, बघा.', 'चला {name}, बघूया.'], plain: ['बरं, ऐका.', 'हां, बघा.', 'चला, बघूया.'] },
    close: 'करून बघा, मग सांगा.',
    ordinals: ['पहिली गोष्ट,', 'दुसरी गोष्ट,', 'तिसरी गोष्ट,'],
    range: ' ते ',
    or: ' किंवा ',
  },
  kn: {
    open: { named: ['ಸರಿ {name}, ಕೇಳಿ.', 'ಹಾಂ {name}, ನೋಡಿ.', 'ಬನ್ನಿ {name}, ನೋಡೋಣ.'], plain: ['ಸರಿ, ಕೇಳಿ.', 'ಹಾಂ, ನೋಡಿ.', 'ಬನ್ನಿ, ನೋಡೋಣ.'] },
    close: 'ಮಾಡಿ ನೋಡಿ, ಆಮೇಲೆ ಹೇಳಿ.',
    ordinals: ['ಮೊದಲನೆಯದು,', 'ಎರಡನೆಯದು,', 'ಮೂರನೆಯದು,'],
    range: ' ರಿಂದ ',
    or: ' ಅಥವಾ ',
  },
};

/** The spoken form for a language and the script its text is in. */
export function talkForm(lang: Lang, script: 'native' | 'latin'): TalkForm {
  if (lang === 'en') return 'en';
  if (lang === 'gu' || lang === 'mr' || lang === 'kn') return lang;
  return script === 'latin' ? 'latin' : 'deva';
}

/** A small, stable number from the message id: the same reply always sounds the same. */
function seedOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/** The first name, as people call each other ("Rohan", "Rameshbhai"). */
const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Written-only marks said as words, or left out. */
export function spokenShape(text: string, form: TalkForm): string {
  const p = PHRASES[form];
  let n = 0;
  return (
    text
      // Asides in brackets are for reading, not for saying.
      .replace(/\s*\([^()]*\)/g, '')
      // "1) Reset: …  2) …" said as "Pehli baat, reset, …  Doosri baat, …".
      .replace(/(^|[.।:]\s*|\s)([1-9])\)\s*/gu, (_m, before: string) => {
        // "…dekho: 1) …" becomes two sentences: "…dekho. Pehli baat, …".
        const lead = before.includes(':') ? (form === 'deva' ? '।' : '.') : before.trim() || (before ? ' ' : '');
        return `${lead}${lead.trim() ? ' ' : ''}${p.ordinals[n++] ?? ''} `.replace(/^ {2,}/, ' ');
      })
      // "1–5 minute" said as "1 se 5 minute".
      .replace(/(\d)\s*[–—-]\s*(\d)/g, `$1${p.range}$2`)
      // "fan/motor" said as "fan ya motor" (not inside numbers like 1/2).
      .replace(/(\p{L})\s*\/\s*(\p{L})/gu, `$1${p.or}$2`)
      // A label's colon and a semicolon are a pause.
      .replace(/\s*:\s+/g, ', ')
      .replace(/\s*;\s*/g, '. ')
      .replace(/\s+([,.।])/gu, '$1')
      .replace(/,\s*,/g, ',')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

export interface TalkOptions {
  /** The person being spoken to; used now and then, as people do. */
  name?: string;
}

/**
 * The words to say for one reply, in one spoken form. `text` is the reply's
 * spoken text in that form's script (Message.say, or the written text).
 */
export function talk(message: Pick<Message, 'id' | 'tone' | 'card'>, text: string, form: TalkForm, options: TalkOptions = {}): string {
  const p = PHRASES[form];
  // The reply is kept short first (the whole of it is on screen), so the opener and the close always fit.
  const body = speakableSentences(spokenShape(text, form)).join(' ');
  if (!body) return body;
  const seed = seedOf(message.id);
  const answer = message.tone === 'answer';
  const parts: string[] = [];
  if (answer) {
    const name = firstName(options.name);
    // The name about one reply in three, as people do; not every time.
    const useName = name && seed % 3 === 0;
    const list = useName ? p.open.named : p.open.plain;
    parts.push(list[seed % list.length].replace('{name}', name));
  }
  parts.push(body);
  if (answer && closes(message.card) && !/[?？]\s*$/.test(body)) parts.push(p.close);
  return parts.join(' ');
}

/** An answer from the shop's records ends with an invitation to try it and say how it went. */
const closes = (card?: Card) => card?.type === 'diagnosis';
