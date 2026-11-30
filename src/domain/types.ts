/**
 * Shared domain types for Voice Ustaad.
 *
 * Everything the app knows lives in one `DB` object that is persisted to
 * localStorage. Business logic (parsing, matching, dialogue) is written as
 * pure functions over this object so it can be tested without a browser.
 */

/** Reply / interface language chosen once per person. */
/** The three languages the app was first written in; every other language is translated from them. */
export type BaseLang = 'hinglish' | 'hi' | 'en';
/** Gujarati, Marathi, Kannada: full translations in src/i18n/locales. */
export type ExtraLang = 'gu' | 'mr' | 'kn';
export type Lang = BaseLang | ExtraLang;
export const EXTRA_LANGS: readonly ExtraLang[] = ['gu', 'mr', 'kn'];
export const isExtraLang = (lang: Lang): lang is ExtraLang => lang === 'gu' || lang === 'mr' || lang === 'kn';

export type Role = 'technician' | 'ustaad' | 'owner';

/**
 * How a line of input reached the app. Shown next to every user message so a
 * demo sample is never mistaken for a real transcription.
 *  - mic:       browser speech recognition (real microphone input)
 *  - dictation: text that landed in the box in one burst (Wispr Flow, keyboard mic, paste)
 *  - typed:     keystrokes
 *  - sample:    a demo sample button
 *  - tap:       a tap on an answer button
 *  - seed:      shipped demo data
 */
export type InputSource = 'mic' | 'dictation' | 'typed' | 'sample' | 'tap' | 'seed';

/** What the microphone level showed for a recording (see voice/audio/analyse.ts). */
export type AudioVerdict = 'ok' | 'weak' | 'noisy' | 'no-speech' | 'silent' | 'too-short';

/**
 * What a speech engine returned for a line, kept beside what was finally sent.
 * The raw transcript is never overwritten: corrections live in `shown` and in
 * the message text.
 */
export interface Heard {
  /** Provider id: "sarvam" or "browser-speech". */
  engine: string;
  engineLabel?: string;
  model?: string;
  /** Exactly what the engine returned. */
  raw: string;
  /** The text first shown for review: the raw text with the shop's known corrections. */
  shown: string;
  /** The person changed the words before sending. */
  edited?: boolean;
  /** Measured from the microphone, when the app could measure it. Absent means "not measured", never "fine". */
  audio?: AudioVerdict;
  level?: { speechDb: number | null; noiseDb: number; activeMs: number };
  /** The engine's own confidence, only when it gave one. */
  confidence?: number;
  /** The language the engine reported. */
  language?: string;
  /** Transcription time, for a recorded engine. */
  ms?: number;
  /** The recording reached the length limit and was stopped there. */
  cut?: boolean;
}

export type MachineId = string;
export type BrandId = string;
export type PartId = string;
export type SymptomId = string;

/** `sell`: a part sold over the counter. A sale is a transaction, never a repair or shop knowledge. */
export type FixAction = 'replace' | 'repair' | 'clean' | 'refill' | 'sell';

/** A fix is "what was done to which part", stored as `${action}:${part}`. */
export type FixKey = string;

/** Text that is either the same in every language or has one variant per language. */
export type LocalText = string | (Record<BaseLang, string> & Partial<Record<ExtraLang, string>>);

export interface User {
  id: string;
  name: string;
  role: Role;
  lang: Lang;
  /** What the shop calls this person's job: "Senior technician", "Apprentice", "Head mechanic". Free text. */
  designation?: string;
  /** How long they have done this work, as the shop recorded it. Optional. */
  experience?: string;
  /** Contact number, if the shop chose to keep one. Optional. */
  phone?: string;
  createdAt?: number;
  /** The Ustaad this person turns to for a machine that has no Ustaad of its own. */
  ustaadId?: string;
  /**
   * This person's own choice of Ustaad for a machine, made at login. It wins
   * over the shop's list, so only choices that differ from that list are kept.
   */
  ustaadByMachine?: Record<MachineId, string>;
  /** Optional override for the microphone language (BCP-47), e.g. "gu-IN". */
  micLang?: string;
  /**
   * The language this person is answered, spoken to and listened to in, when it differs from the
   * app's language (an English screen, Gujarati replies). Unset: the same as the app.
   */
  answerLang?: Lang;
  /** False once someone has left the shop: their history stays, but they are not offered at login. */
  active?: boolean;
}

/**
 * Something a shop added to its own word list of equipment, parts, brands
 * or faults: "Gear slip" in a bike garage, "Inverter battery" in an
 * electrical shop. Only this shop sees it.
 */
export interface CatalogItem {
  id: string;
  /** As the shop writes it. Used in replies in every language. */
  name: string;
  /** Other ways it is said or spelt. */
  words: string[];
  addedBy?: string;
  addedAt?: number;
}

export interface ShopCatalog {
  machines?: CatalogItem[];
  parts?: CatalogItem[];
  brands?: CatalogItem[];
  faults?: CatalogItem[];
}

export type CurrencyCode = 'INR' | 'NPR' | 'BDT' | 'LKR' | 'AED' | 'USD';

export interface Shop {
  /** Unique on this device; also the name of its storage slot. */
  id?: string;
  /** The demonstration shop with its sample records. Never a real shop. */
  demo?: boolean;
  name: string;
  /** City or town. */
  city: string;
  /** Area or address line, optional. */
  location?: string;
  /** Shop type: one of the packs in src/lexicon/packs ("appliance", "automobile", …, "other"). */
  trade: string;
  /** For shop type "other", the shop's own name for its trade. */
  tradeName?: string;
  /** What the shop does, in its own words. Optional. */
  services?: string;
  phone?: string;
  /** The shop's language: the default for new people. */
  lang?: Lang;
  currency?: CurrencyCode;
  /** Built-in equipment this shop repairs. Undefined: everything its shop type lists. */
  equipment?: string[];
  /** What the shop added itself. */
  catalog?: ShopCatalog;
  createdAt?: number;
  /**
   * The owner started using the app before filling in everything (shop name,
   * city, Ustaad, technicians). Settings lists what is still missing; nothing
   * missing is made up. Cleared once the details are in.
   */
  setupIncomplete?: boolean;
  /** UPI ID (VPA) the shop is paid on. Never invented: empty until someone sets it. */
  upiId?: string;
  /** Payee name shown in the customer's UPI app. */
  upiName?: string;
  /**
   * Which Ustaad covers which machine, set by the owner. The Ustaad varies by
   * product: one person knows microwaves, another knows fridges.
   */
  ustaadByMachine?: Record<MachineId, string>;
  /**
   * Terms the speech engine should listen for: component names, brands,
   * abbreviations, local words. Added by the owner or an Ustaad. They bias
   * recognition (Sarvam "keyterms"); they never change what was heard.
   */
  speechTerms?: SpeechTerm[];
}

export interface SpeechTerm {
  id: string;
  term: string;
  addedBy?: string;
  addedAt: number;
}

export interface Customer {
  /** Family name, e.g. "Shah". */
  name: string;
  title?: 'Mr' | 'Mrs' | 'Ms';
  /** Digits only, with country code, e.g. "919876543210". Optional. */
  phone?: string;
  area?: string;
}

/** What is known when a problem is solved, before it is saved. */
export interface SolvedInfo {
  machine: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  /** The fixes that were suggested; one of them is what worked. */
  fixes: FixKey[];
  /** `self`: he found it himself (after asking the Ustaad, or with nothing on screen). */
  with: 'shop' | 'guide' | 'web' | 'ustaad' | 'self';
  statement?: string;
  questionId?: string;
}

export interface Job {
  id: string;
  /** Bill number, assigned when the job is completed. */
  billNo?: string;
  status: 'open' | 'done';
  technicianId: string;
  /** Each time the record was sent, and WhatsApp accepted it. */
  sent?: Array<{
    to: string;
    by: string;
    at: number;
    channel: 'whatsapp';
    messages: number;
    /** WhatsApp's message ids, to follow what happened to them. */
    ids?: string[];
    /**
     * Where the message is, as WhatsApp reported it: accepted (taken for delivery), sent (left
     * WhatsApp's servers), delivered (on the phone), read, or failed. Only a webhook can report
     * the last four; without one the send stays "accepted".
     */
    status?: DeliveryStatus;
    /** When WhatsApp last reported. */
    statusAt?: number;
    /** WhatsApp's reason, when it failed after accepting. */
    error?: string;
  }>;
  /** A send WhatsApp refused, kept on the job so its records show the failure. */
  sendFailed?: { to: string; at: number; reason: string };
  customer?: Customer;
  machine?: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  fix?: FixKey;
  part?: PartId;
  amount?: number;
  /** undefined = not recorded, 0 = explicitly no warranty. */
  warrantyMonths?: number;
  /** How the customer paid, if someone recorded it. */
  payment?: 'cash' | 'upi' | 'due';
  /** The technician's own words. */
  statement?: string;
  source: InputSource;
  openedAt: number;
  doneAt?: number;
  /** The piece of shop knowledge this job counts towards (set when completed). */
  fixRecordId?: string;
  /** Times the customer came back within 30 days for the same fault. */
  repeatVisits?: number;
  /** Saved by itself when the technician said it worked: where the answer that fixed it came from. */
  solvedWith?: 'shop' | 'guide' | 'web' | 'ustaad' | 'self';
  /**
   * Words in the job the app did not know ("door handle", or a line it could not follow), kept as
   * said. The job is saved and closed; the words wait for the Ustaad to add to the shop's words.
   * The technician is not asked again.
   */
  review?: { words: string; status: 'open' | 'done' };
  /** The question to the Ustaad whose answer solved it, for the time from asking to done. */
  questionId?: string;
}

export type DeliveryStatus = 'accepted' | 'sent' | 'delivered' | 'read' | 'failed';

export type FixStatus = 'approved' | 'pending' | 'rejected';

export interface Tip {
  text: LocalText;
  by: string;
  at: number;
}

/**
 * One unit of shop knowledge: "for this fault on this machine, this fix".
 * Only `approved` records (and the jobs linked to them) are ever used to answer.
 */
export interface FixRecord {
  id: string;
  machine: MachineId;
  /** Brand of the job that first reported it (for display only). */
  brand?: BrandId;
  symptoms: SymptomId[];
  fix: FixKey;
  status: FixStatus;
  /** seed = shipped demo data, job = a technician logged it, answer = from the Ustaad's reply. */
  origin: 'seed' | 'job' | 'answer';
  submittedBy?: string;
  submittedAt: number;
  /** The technician's own words when it was first logged. */
  statement?: string;
  decidedBy?: string;
  decidedAt?: number;
  tip?: Tip;
  /**
   * Set while the Ustaad is asked to look again at a fix he already decided:
   * customers came back, or someone sent it back by hand. While it waits it
   * is pending, so it does not count as verified.
   */
  recheck?: { reason: 'repeat_visits' | 'manual'; repeatVisits: number; at: number; by?: string };
  /**
   * The Ustaad asked the technician for more detail before deciding. While no
   * reply has come the fix waits with the technician, not in the Ustaad's queue;
   * it stays pending and never counts as verified.
   */
  infoRequest?: { text: string; by: string; at: number; reply?: { text: string; at: number } };
  /**
   * Trusted because it worked on the jobs (two, for the same fault): shop knowledge
   * without waiting in the Ustaad's queue. He can still reject it or send it back
   * from Records; customers coming back sends it back too.
   */
  trusted?: 'worked';
  /**
   * Worked on one job, with its fault named: suggested, but not yet the shop's
   * trusted knowledge, and not in the Ustaad's queue. When the same fix works on
   * a second job for the same fault it is trusted (status approved, trusted: 'worked').
   */
  trial?: true;
  /** Repeat visits the Ustaad's last decision already took into account. */
  reviewedRepeatVisits?: number;
}

export interface Question {
  id: string;
  askedBy: string;
  askedAt: number;
  ustaadId: string;
  machine: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  /** Fixes the technician had already ruled out when asking. */
  ruledOut?: FixKey[];
  statement: string;
  /** What the internet suggested before the question was sent, so the Ustaad can see what was tried. */
  web?: { text: string };
  /** Photos the technician took of the machine (JPEG data URLs, at most three). */
  photos?: string[];
  /** The Ustaad's answer did not fix it: the question came back, with what is known now. */
  followUps?: Array<{ at: number; kind: 'not_fixed' | 'photo_check'; text: string; answer?: string }>;
  status: 'pending' | 'answered';
  answer?: {
    text: string;
    by: string;
    at: number;
    /** Set when the answer names a clear fix that was added to the knowledge base. */
    fixRecordId?: string;
  };
}

export type WordTargetKind = 'machine' | 'brand' | 'part' | 'symptom';

export interface LearnedWord {
  id: string;
  /** The word as it was said or typed. */
  phrase: string;
  /** Normalised key used for matching. */
  key: string;
  target: { kind: WordTargetKind; id: string };
  /** taught = "Naya shabd: …", confirmed = answered "yes" to "… bola?". */
  origin: 'taught' | 'confirmed' | 'manual';
  addedBy: string;
  addedAt: number;
}

/** A finished job, told to the owner and to the machine's Ustaad (news, not a request for approval). */
export interface JobNotice {
  id: string;
  jobId: string;
  /** Who it is for: an owner or the Ustaad. */
  to: string;
  at: number;
  seen: boolean;
}

/**
 * The job record by WhatsApp to the owner, sent by itself when a job is done. `status` is what
 * happened: queued (waiting to go), accepted (WhatsApp took it), failed (with WhatsApp's reason),
 * not_set_up (Key not set: WHATSAPP_TOKEN), no_phone (the owner has no number).
 */
export interface OwnerSend {
  id: string;
  jobId: string;
  to: string;
  at: number;
  status: 'queued' | 'accepted' | 'failed' | 'not_set_up' | 'no_phone';
  reason?: string;
  request?: SendRequest;
  /** Unique to this send: a retry never sends it twice. */
  key: string;
}

export interface Notice {
  id: string;
  to: string;
  at: number;
  kind: 'answer' | 'fix_approved' | 'fix_rejected' | 'info_requested';
  questionId?: string;
  fixRecordId?: string;
  delivered: boolean;
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

export interface Understood {
  machine?: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  fix?: FixKey;
  part?: PartId;
  amount?: number;
  warrantyMonths?: number;
}

export interface QuerySlots {
  machine?: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  /** Parts already checked or tried without luck ("magnetron, HV diode… still not working"), kept while a question is asked. */
  checked?: string[];
  /** The machine was asked about and settled: the parts are not questioned again. */
  confirmedMachine?: boolean;
}

export interface RankedFix {
  fix: FixKey;
  count: number;
  jobIds: string[];
}

/** What the app found when it answered. Kept with the message so history stays truthful. */
export interface Diagnosis {
  machine: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  /** Which group of jobs the counts come from. */
  group: { kind: 'brand' | 'machine'; id: string } | null;
  total: number;
  fixes: RankedFix[];
  ruledOut: FixKey[];
  /** Usual bill for the first fix, from the same jobs. */
  usualBill?: number;
  /** Fix record that carries the Ustaad's tip for the first fix. */
  tipFixRecordId?: string;
  /** An Ustaad reply that covers this fault, if any. */
  answerQuestionId?: string;
  /** The technician's own words, kept so a later question to the Ustaad can quote them. */
  statement?: string;
  /** The last thing said on this fault came from the internet, not from the shop's records. */
  fromWeb?: boolean;
  /** Came from guided troubleshooting: a job logged next carries this machine and fault. */
  fromGuide?: boolean;
  /** That internet conversation so far, so it can be picked up again where it was left. */
  webTurns?: WebTurn[];
  webSources?: WebSource[];
  at: number;
}

/** A page an internet answer came from. */
export interface WebSource {
  title: string;
  url: string;
}

/** One line of the back-and-forth after an internet answer. */
export interface WebTurn {
  role: 'technician' | 'assistant';
  text: string;
}

/**
 * What came back from the internet for a fault the shop has no record of.
 * It is shown and spoken as "from the internet", never stored as a fix and
 * never counted as verified.
 */
export interface WebResult {
  status: 'found' | 'not_found' | 'ask_ustaad' | 'declined' | 'error';
  text: string;
  sources: WebSource[];
  /** Why a search failed, when known: said to the technician in plain words. */
  reason?: 'offline' | 'timeout' | 'unreachable' | 'busy' | 'not_set_up' | 'error';
}

export interface JobDraft {
  technicianId: string;
  openJobId?: string;
  customer?: Customer;
  machine?: MachineId;
  brand?: BrandId;
  symptoms: SymptomId[];
  fix?: FixKey;
  part?: PartId;
  amount?: number;
  warrantyMonths?: number;
  statement: string;
  source: InputSource;
  /** The "₹3,500 ya ₹350?" check has been answered. */
  amountChecked?: boolean;
  /** The duplicate warning has been answered. */
  duplicateChecked?: boolean;
  /** The optional "what was the fault?" question has been asked. */
  symptomAsked?: boolean;
  /** "...aur receipt malik ko bhejo": once saved, offer to send it. */
  sendAfter?: SendDraft;
  /** Words the app did not know, kept for the Ustaad to add (Job.review). */
  reviewWords?: string;
  /** How many times "what did you replace?" was asked: after two, his words are kept as they are. */
  fixTries?: number;
}

/** "Send that record to the owner with the receipt", as far as it is known. */
export interface SendDraft {
  /** The person it goes to. */
  to?: string;
  /** Or a phone number said in the line ("send to 98765 43210"): the customer's bill goes there. Digits with the country code. */
  toNumber?: string;
  jobId?: string;
  amount?: number;
  machine?: MachineId;
  brand?: BrandId;
  receipt: boolean;
}

/** What goes to the server's /api/send. */
export interface SendRequest {
  /** Digits with the country code. */
  to: string;
  text: string;
  receipt: { filename: string; body: string; caption: string };
  /** The bill's parts, for an approved WhatsApp template ({{1}} the job, {{2}} the amount, {{3}} the bill number). */
  fields?: { summary: string; amount: string; billNo: string };
}

export type SendResult =
  | { status: 'ok'; messageIds: string[] }
  | { status: 'error'; reason: 'interrupted' | 'not_set_up' | 'key_rejected' | 'window_closed' | 'template_rejected' | 'bad_recipient' | 'busy' | 'unreachable' | 'error'; sent: number };

/** A tap button. The payload is handled exactly like the matching spoken answer. */
export type Payload =
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'machine'; id: MachineId }
  | { kind: 'symptoms'; ids: SymptomId[] }
  | { kind: 'more_symptoms' }
  | { kind: 'field'; field: 'machine' | 'part' | 'amount' }
  | { kind: 'amount'; value: number }
  | { kind: 'part'; id: PartId }
  | { kind: 'fix'; key: FixKey }
  | { kind: 'skip' }
  | { kind: 'next' }
  /** Photos are on the question card: send it back to the Ustaad with them. */
  | { kind: 'photos_added' }
  | { kind: 'cancel' }
  /** After an internet answer: it worked, it did not, or send it to the Ustaad now. */
  | { kind: 'web_worked' }
  | { kind: 'web_failed' }
  /** It worked, but none of the suggested fixes was it: say what was done. */
  | { kind: 'solved_other' }
  /** It worked: save the record without a part. */
  | { kind: 'solved_nofix' }
  /** The amount will be added later. */
  | { kind: 'later' }
  | { kind: 'escalate' }
  /** The Ustaad wants more detail before deciding on a fix. */
  | { kind: 'ask_info' };

export interface Choice {
  label: string;
  payload: Payload;
  tone?: 'yes' | 'no' | 'plain';
}

export type Card =
  | { type: 'diagnosis'; diagnosis: Diagnosis }
  | { type: 'job_draft'; draft: JobDraft }
  | { type: 'job_done'; jobId: string }
  | { type: 'escalated'; questionId: string }
  | { type: 'ustaad_answer'; questionId: string }
  | { type: 'word'; wordId: string }
  | { type: 'review_fix'; fixRecordId: string }
  | { type: 'review_question'; questionId: string }
  | { type: 'fix_decided'; fixRecordId: string }
  | { type: 'web_answer'; machine: MachineId; brand?: BrandId; symptoms: SymptomId[]; sources: WebSource[]; /** The answer's checks, one per tile, in order. */ checks?: string[] }
  /** The shop has no verified answer for this fault. */
  | { type: 'no_record'; machine: MachineId; symptoms: SymptomId[]; webOff?: 'not_set_up' | 'offline' }
  /** Guided troubleshooting: the shop's unconfirmed records and the guide's common causes, never shown as the shop's record. */
  | { type: 'guide'; machine: MachineId; symptoms: SymptomId[]; code?: string; meaning?: string; source?: string; round: 1 | 2 | 3; steps: Array<{ source: 'shop' | 'history' | 'guide' | 'code'; text: string; expert?: boolean }> }
  /** What a spoken command found, taken from the records when it was asked. */
  /** A record sent, or about to be sent, to someone in the shop. `share` is a wa.me link for sending it by hand. */
  | { type: 'send'; jobId: string; to: string; toNumber?: string; status: 'confirm' | 'sending' | 'sent' | 'failed' | 'not_set_up' | 'no_phone'; text: string; share?: string }
  | { type: 'results'; rows: ResultRow[]; open?: { section: 'jobs' | 'knowledge' | 'approvals' | 'technicians' | 'finance' | 'customers'; query?: string } };

export type ResultRow =
  | { kind: 'job'; jobId: string }
  | { kind: 'fault'; machine: MachineId; symptom: SymptomId; count: number; verified: number }
  | { kind: 'person'; userId: string; done: number; verified: number }
  | { kind: 'fix'; fixRecordId: string }
  | { kind: 'question'; questionId: string };

/** Period a spoken question is about. */
export type CommandPeriod = 'today' | 'week' | 'month' | 'all';

/**
 * A spoken command: something to show or count, or a change to make. Changes
 * are read back and done only on "yes".
 */
export type Command =
  | { kind: 'my_open_jobs' }
  | { kind: 'previous_repairs'; machine?: MachineId; brand?: BrandId; symptoms: SymptomId[] }
  | { kind: 'common_fault'; machine?: MachineId; brand?: BrandId }
  | { kind: 'count_jobs'; period: CommandPeriod; userId?: string }
  | { kind: 'top_technician'; period: CommandPeriod }
  | { kind: 'pending_payments' }
  | { kind: 'pending_approvals' }
  | { kind: 'fix_status' }
  | { kind: 'complete_job'; jobId: string }
  | { kind: 'record_payment'; jobId: string; mode: 'cash' | 'upi' | 'due' };

/** `web` marks a reply that came from the internet rather than the shop's own records. */
export type Tone = 'answer' | 'question' | 'success' | 'warning' | 'info' | 'web';

export interface Message {
  id: string;
  at: number;
  from: 'user' | 'app';
  /** The safety warning was already given for this machine, so this reply and its card leave it out. */
  noSafety?: boolean;
  /** What is shown. */
  text: string;
  /**
   * What is spoken, written the way people say it (numbers and amounts as
   * words). `hi` is Devanagari for a Hindi voice, `en` is Latin script for an
   * English voice.
   */
  say?: { hi: string; en: string };
  source?: InputSource;
  /** For a spoken line: the engine's raw transcript and what was measured. */
  heard?: Heard;
  understood?: Understood;
  tone?: Tone;
  card?: Card;
  /** What kind of answer this is, where the words alone do not show it: the shop's past cases. */
  about?: 'past_cases';
  /** Tap buttons for the valid answers. Only live on the newest message. */
  choices?: Choice[];
  /**
   * An app reply in each of the six languages (shown and spoken, its card and
   * button labels where they differ), so a language change shows at once.
   */
  alt?: Partial<Record<Lang, { text: string; say?: { hi: string; en: string }; card?: Card; labels?: string[] }>>;
}

export type TechPending =
  | { kind: 'clarify_symptom'; query: QuerySlots; statement: string; full?: boolean; tries?: number }
  /** `then`: what he asked for, done once the machine is known (send to the Ustaad, or record that it worked). */
  | { kind: 'ask_machine'; query: QuerySlots; statement: string; tries?: number; then?: 'ustaad' | 'solved' }
  /** Not sure what was meant: a guess (a machine, or a fault for the machine) read back for a "yes". */
  | { kind: 'confirm_guess'; query: QuerySlots; guess: { machine?: MachineId; symptoms: SymptomId[] }; statement: string; tries: number }
  | {
      kind: 'confirm_escalate';
      query: QuerySlots;
      statement: string;
      ruledOut: FixKey[];
      /** Set when the internet was tried first; passed on to the Ustaad with the question. */
      web?: { text: string };
    }
  /** Waiting for the internet. `id` ties the answer to this lookup, so a late one is dropped. */
  | { kind: 'web_lookup'; id: string; query: QuerySlots; statement: string; ruledOut: FixKey[]; turns: WebTurn[]; sources: WebSource[] }
  /** An internet answer was given: did it work, is there more to ask, or should it go to the Ustaad? */
  | { kind: 'web_followup'; query: QuerySlots; statement: string; ruledOut: FixKey[]; turns: WebTurn[]; sources: WebSource[] }
  | { kind: 'confirm_job'; draft: JobDraft }
  | { kind: 'fix_what'; draft: JobDraft }
  | { kind: 'fix_field'; draft: JobDraft; field: 'machine' | 'part' | 'amount' }
  | { kind: 'job_missing'; draft: JobDraft; field: 'machine' | 'fix' | 'amount' | 'symptom' }
  | { kind: 'confirm_amount'; draft: JobDraft; said: number; usual: number }
  | { kind: 'confirm_duplicate'; draft: JobDraft; duplicateOf: string }
  /** The Ustaad asked about a fix; the technician's reply is awaited, then read back. */
  | { kind: 'info_reply'; fixRecordId: string }
  | { kind: 'info_reply_confirm'; fixRecordId: string; text: string }
  /**
   * Guided troubleshooting before the Ustaad: round 1 shows the commonest causes, then one
   * question (stage "probe"), then round 2, then round 3: two fixes at a time, six at most.
   * `shown` are the guide's causes already given.
   */
  | {
      kind: 'guide';
      query: QuerySlots;
      statement: string;
      ruledOut: FixKey[];
      round: 1 | 2 | 3;
      stage: 'result' | 'probe';
      shown: number[];
      current?: FixKey[];
      /** The internet searched beside the guide's checks: its answer is added, never taken as the shop's record. */
      research?: { id: string; state: 'searching' | 'found' | 'failed'; turns: WebTurn[]; sources: WebSource[] };
    }
  /** The Ustaad's answer has arrived: did it fix it? `needPhotos` once photos have been asked for. */
  | { kind: 'after_answer'; questionId: string; needPhotos?: boolean }
  /** A shop answer was given: did it fix it? `fix` is the fix it named. */
  /** `research`: the internet, searched beside the shop's answer; its answer is added below it. */
  | { kind: 'diag_check'; fix?: FixKey; with: 'shop' | 'ustaad'; research?: { id: string; state: 'searching' | 'found' | 'failed' } }
  /** It worked: which of the suggested fixes was it? `saying` once "something else" was tapped. */
  | { kind: 'solved_which'; solved: SolvedInfo; saying?: boolean }
  /** The solved job is saved: how much was charged? */
  /** `solved`: what was saved, so a correction of the part ('no, I replaced the coil') can save it again. */
  | { kind: 'solved_amount'; jobId: string; solved?: SolvedInfo }
  /** The photos are being looked at (/api/photos). `id` ties the answer to this check. */
  | { kind: 'photo_check'; id: string; questionId: string }
  /** "Send that record to the owner": which job is it? */
  | { kind: 'send_which_job'; send: SendDraft }
  /** The record to send, read back and waiting for "yes". */
  | { kind: 'confirm_send'; send: SendDraft }
  /** On its way to WhatsApp. `id` ties the answer to this send. */
  /** `key` is unique to this send (its job and when it was asked for): a retry of it sends nothing twice, a new send is never taken for an old one. */
  | { kind: 'sending'; id: string; key?: string; send: SendDraft; request: SendRequest }
  /** A change asked for by voice, read back and waiting for "yes". */
  | { kind: 'confirm_command'; command: Extract<Command, { kind: 'complete_job' | 'record_payment' }> }
  | {
      kind: 'confirm_word';
      phrase: string;
      target: { kind: WordTargetKind; id: string };
      origin: 'taught' | 'confirmed';
      /** The original line to continue with once the word is settled. */
      resume?: { text: string; source: InputSource };
      /** The question that was open when the word came up. */
      returnTo?: TechPending | null;
    };

export type UstaadPending =
  | { kind: 'review_fix'; fixRecordId: string }
  | { kind: 'tip_window'; fixRecordId: string }
  | { kind: 'tip_confirm'; fixRecordId: string; text: string }
  | { kind: 'answer_question'; questionId: string }
  | { kind: 'answer_confirm'; questionId: string; text: string; fix?: FixKey }
  | { kind: 'ask_info'; fixRecordId: string }
  | { kind: 'ask_info_confirm'; fixRecordId: string; text: string };

export interface Conversation {
  messages: Message[];
  pending: TechPending | UstaadPending | null;
  lastDiagnosis: Diagnosis | null;
  /** Failed attempts in a row; two switches the screen to tap buttons. */
  noiseTries: number;
  tapMode: boolean;
  /** What the last "yes" saved, so it can be undone in one step. */
  lastSave?: LastSave | null;
  /** When each machine's safety warning was last given in this conversation: it is said once, not every reply. */
  safetySaid?: Record<string, number>;
}

export interface LastSave {
  jobId: string;
  /** The open job as it was before it was completed, if there was one. */
  previous?: Job;
  /** A knowledge record that was created by this save. */
  createdFixRecordId?: string;
  /** A waiting knowledge record this save trusted because the fix worked, as it was before. */
  fixBefore?: FixRecord;
  at: number;
}

export interface DB {
  version: number;
  seededAt: number;
  shop: Shop;
  users: User[];
  currentUserId: string;
  /** Last person who used the Technician screen, so one tap returns there. */
  lastTechnicianId: string;
  /** Last Ustaad whose screen was open, for the same reason. */
  lastUstaadId?: string;
  jobs: Job[];
  fixes: FixRecord[];
  questions: Question[];
  words: LearnedWord[];
  /** Part price list in rupees. */
  prices: Record<PartId, number>;
  notices: Notice[];
  /** Every finished job, told to the owner and the Ustaad. Older shops have none yet. */
  jobNotices?: JobNotice[];
  /** Job records going to the owner by WhatsApp. */
  outbox?: OwnerSend[];
  convos: Record<string, Conversation>;
  seq: Record<string, number>;
  /**
   * One entry each time a technician asked about a fault and the app answered:
   * from the shop's verified jobs, from the Ustaad's reply, from the internet,
   * or with "no record". Kept apart from the conversations (which keep only
   * their last messages) so the shop's figures are exact. Absent in data saved
   * before it existed: the figures then start from the first answer after.
   */
  answers?: AnswerEvent[];
}

export interface AnswerEvent {
  at: number;
  userId: string;
  machine: MachineId;
  symptoms: SymptomId[];
  source: 'shop' | 'ustaad' | 'internet' | 'none';
}

export interface Turn {
  userId: string;
  text: string;
  source: InputSource;
  payload?: Payload;
  /** For speech: what the engine returned and what the microphone level showed. */
  heard?: Heard;
  /** Internet answers are switched on and the device is online, so a fault with no record may be looked up. */
  web?: boolean;
  /** The server can send WhatsApp messages (WhatsApp Cloud API keys are set). */
  messaging?: boolean;
  /** Why the internet cannot be searched now, when it cannot. */
  webOff?: 'not_set_up' | 'offline';
  /** The server can look at photos (it has the key for internet answers) and the device is online. */
  photos?: boolean;
  /**
   * For a tap: the message whose button was pressed. A tap on a question that
   * is no longer the one in front of the person (a double tap, a stale tab)
   * is ignored instead of answering whatever came next.
   */
  replyTo?: string;
  now: number;
}

/** What the server made of the photos (/api/photos). */
export type PhotoResult = { status: 'ok'; text: string } | { status: 'error' };
