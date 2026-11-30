import type {
  Choice, DB, Diagnosis, FixKey, FixRecord, Job, JobDraft, Payload, Question, QuerySlots, SolvedInfo, TechPending, Turn, WebResult,
  WebSource, WebTurn,
  SendDraft,
} from '../domain/types';
import { capitalize, fixDone, isFault, isSale, makeFmt, rupees, splitFix } from '../i18n/format';
import {
  diagnose, findFixRecord, nextFix, recheckOfJobs, reviewerOfFix, sharesSymptoms, ustaadIdFor, usualBill, verifiedJobs,
  withRuledOut,
} from '../kb/kb';
import { catalogueTradeId, getMachine, tradeOf } from '../lexicon';
import { buildLexicon } from '../nlu/lexindex';
import { ASK_MORE } from '../lexicon/common';
import { tokenize, words } from '../nlu/normalize';
import { parse, type Parsed } from '../nlu/parse';
import {
  clarifyChoices, isStaleTap, learnWord, M, machineChoices, nameOf, newId, nextSeq, openCtx, parsedFromPayload,
  logAnswer, per, pushUser, repeat, reply, say, sayUnclear, symptomChoices, ustaadFor, word, yesNoChoices, type Ctx,
} from './core';
import { askDrumFault, askDrumPart, readDrum, readDrumVague } from './drum';
import { GUESS, guessFault, guessMachine } from './guess';
import { onAfterAnswer, PHOTO, workedChoices } from './photos';
import { SOLVED, SOLVED_HOW, SOLVED_LABEL } from './solved';
import { CHAT, detectChat, type ChatIntent } from './chat';
import { findCode } from '../kb/errorCodes';
import { GUIDE, machinesWithPart } from '../kb/guide';
import { errorCodeIn, firstRound, GUIDE_MSG, guideFor, guideSteps, machineSafety, probeText, SEARCH_WHY, shopLeads, type Step } from './guide';
import { announceJob, withdrawJob } from './jobFeed';
import { hasContent, partFromAnswer } from './learnPart';
import { asksBeforeReplacing, asksPast, checkedFixes, PAST_MSG, pastCases, saysChecked, stepLine, stepRef } from './followup';
import { detectSend, detectSendToNumber, onConfirmSend, onSendWhichJob, sayStillSending, sayWhatNext, startSend, startSendToNumber, whatsappNumber, withoutPhone, asksForBill, showLastBill } from './send';
import { answerCommand, askToConfirm, commandCancelled, detectCommand, paymentSaved, refuseCommand } from './commands';

/**
 * The technician's side of the conversation.
 *
 * One line in, one short reply out. Looking something up is always free;
 * anything that saves (a job, a word, a question to the Ustaad) waits for
 * the one confirm word, "yes".
 */

/** Largest bill the app will accept without asking again. */
const MAX_AMOUNT = 500_000;
/** A second identical job inside this window is treated as a double submission. */
const DUPLICATE_WINDOW_MS = 10 * 60_000;
/** How many internet answers one fault gets before the question goes to the Ustaad. */
/** After this many internet answers on one fault without a fix, the Ustaad is the next step. */
export const MAX_WEB_ANSWERS = 3;


const CONFIRM_KINDS = new Set(['confirm_guess', 'confirm_send', 'confirm_word', 'confirm_escalate', 'confirm_job', 'confirm_duplicate', 'confirm_amount']);
const SLOT_KINDS = new Set(['clarify_symptom', 'ask_machine', 'job_missing', 'fix_field']);

const unique = <T,>(items: T[]): T[] => Array.from(new Set(items));
const pad = (n: number, width = 4) => String(n).padStart(width, '0');

export function technicianTurn(source: DB, turn: Turn): DB {
  const ctx = openCtx(source, turn);
  if (!ctx) return source;
  if (isStaleTap(ctx.convo, turn)) return source;
  const pending = ctx.convo.pending as TechPending | null;

  const parsed = turn.payload
    ? parsedFromPayload(turn.payload, turn.text)
    : parse(turn.text, ctx.lex, {
        allowBareAmount: wantsAmount(pending),
        skipUnsure: !!pending && CONFIRM_KINDS.has(pending.kind),
        machineHint: machineInPlay(pending),
        expect: expects(pending),
      });
  if (!turn.payload && !(pending && CONFIRM_KINDS.has(pending.kind))) widenReading(ctx, turn.text, parsed, pending);
  // "Ask Henry Ford", "Rameshbhai ko bhejo": the shop's Ustaad by name is "send it to the Ustaad".
  if (!turn.payload && !parsed.toUstaad && namesUstaad(ctx, turn.text)) parsed.toUstaad = true;
  pushUser(ctx, parsed);

  // "Rehne do" by voice or by tap: leave the open question. Nothing is saved.
  if (turn.payload?.kind === 'cancel' || (parsed.cancel && pending)) {
    const wasJob = !!pending && 'draft' in pending;
    ctx.convo.pending = null;
    say(ctx, wasJob ? M.jobNotSaved : M.cancelled, { tone: 'info' });
    return ctx.db;
  }
  // "Send to 98765 43210", "bill is number par bhejo": the bill of the job just done goes to that
  // number, whatever was being asked (a number is never taken as an amount here).
  if (!turn.payload && !(pending && (CONFIRM_KINDS.has(pending.kind) || pending.kind === 'sending' || 'draft' in pending))) {
    const number = detectSendToNumber(ctx, parsed);
    if (number) {
      // "TV ka LCD display badla, 5000, receipt 98765 43210 pe bhejo": the job in this line is
      // recorded first (read back, "yes"), and its own bill goes to that number. Never the
      // bill of an earlier job.
      if (isJobLine(parsed) || parsed.fix || sale(parsed)) {
        // The amount is read from the line without the number ("bill 98765 43210" is not ₹98,765).
        const rest = parse(withoutPhone(turn.text), ctx.lex, { skipUnsure: true });
        parsed.amount = rest.amount;
        startJob(ctx, parsed, { toNumber: whatsappNumber(number, ctx.db) as string, receipt: true });
        return ctx.db;
      }
      startSendToNumber(ctx, number);
      return ctx.db;
    }
    // "Make the receipt", "bill bana do": the bill of the job just done, never "what did you repair?".
    if (asksForBill(turn.text) && !isJobLine(parsed) && !parsed.machine && !parsed.symptoms.length) {
      heard(ctx);
      showLastBill(ctx);
      return ctx.db;
    }
  }
  // "Have we seen this before?": what the shop's own jobs say, with real counts. A line that
  // also names a new case goes on to be answered as usual.
  if (!turn.payload && !(pending && CONFIRM_KINDS.has(pending.kind) && pending.kind !== 'confirm_escalate') && asksPast(turn.text) && answerPast(ctx, parsed, pending)) return ctx.db;
  // "What should I check before replacing the display?": the cheaper causes first, then that part.
  if (!turn.payload && asksBeforeReplacing(turn.text) && answerBeforeReplacing(ctx, parsed, pending)) return ctx.db;
  // A correction or a new detail about the case being worked on ("LG nahi, Samsung hai",
  // "aur sparking bhi ho rahi hai", "RO nahi, geyser"): the whole case is looked up again.
  if (!turn.payload && refineCase(ctx, parsed, pending)) return ctx.db;
  route(ctx, parsed);
  return ctx.db;
}

const ASK_VERB = /\b(ask|send|tell|call|forward|refer|pass|poochh?o?|puchh?o?|pucho|bhejo|bhej|batao|bulao)\w*|पूछ|भेज|બતાવ|પૂછ|मोकल|विचार|ಕೇಳ|ಕಳುಹಿಸ/i;

/** "Ask Henry Ford", "Rameshbhai se poochho": an Ustaad of this shop named with a word for asking or sending. */
function namesUstaad(ctx: Ctx, text: string): boolean {
  if (!ASK_VERB.test(text)) return false;
  const said = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')} `;
  return ctx.db.users.some((u) => {
    if (u.role !== 'ustaad' || u.active === false) return false;
    const full = u.name.toLowerCase().trim();
    const first = full.split(/\s+/)[0];
    return said.includes(` ${full} `) || (first.length >= 3 && said.includes(` ${first} `));
  });
}

/**
 * The case he is on, for "it worked" or "send it to the Ustaad" said with nothing on screen: the
 * answer last given (shop, guide or internet), or else the question he last sent the Ustaad.
 */
function recentCase(ctx: Ctx): { query: QuerySlots; statement: string; ruledOut: FixKey[]; with: SolvedInfo['with']; questionId?: string } | undefined {
  const last = ctx.convo.lastDiagnosis;
  if (last && ctx.now - last.at <= WEB_CARRY_MS) {
    return { query: { machine: last.machine, brand: last.brand, symptoms: [...last.symptoms] }, statement: last.statement ?? '', ruledOut: [...last.ruledOut], with: last.fromWeb ? 'web' : last.fromGuide ? 'guide' : 'shop' };
  }
  const asked = ctx.db.questions
    .filter((q) => q.askedBy === ctx.user.id && ctx.now - q.askedAt <= 12 * 60 * 60_000)
    .sort((a, b) => b.askedAt - a.askedAt)[0];
  if (!asked) return undefined;
  return { query: { machine: asked.machine, brand: asked.brand, symptoms: [...asked.symptoms] }, statement: asked.statement ?? '', ruledOut: [...(asked.ruledOut ?? [])], with: asked.answer ? 'ustaad' : 'self', questionId: asked.answer ? asked.id : undefined };
}

/** Ask only for the machine, remembering what he asked for, done as soon as it is known. */
function askMachineThen(ctx: Ctx, then: 'ustaad' | 'solved', parsed: Parsed): void {
  heard(ctx);
  ctx.convo.pending = { kind: 'ask_machine', query: { symptoms: [...parsed.symptoms] }, statement: ctx.turn.text.trim(), then };
  const choices = machineChoices(ctx, openJobOf(ctx)?.machine);
  if (then === 'ustaad') {
    const ustaad = ustaadFor(ctx.db, ctx.user, undefined);
    reply(ctx, PAST_MSG.machineForUstaad, { ustaad: ustaad?.name ?? per((lang) => USTAAD_WORD[lang]) }, { tone: 'question', choices });
  } else say(ctx, PAST_MSG.machineForRecord, { tone: 'question', choices });
}

/**
 * A shop's own word list covers the machines and parts of its shop type. When
 * a line names a machine or a part the app knows from elsewhere (a TV shop
 * that also repairs a microwave; "HV diode" said in an electronics shop), it is
 * read again against everything the app knows, and what was missing is taken
 * from that reading. A machine found that way is added to the shop's own list,
 * so it is understood from then on. Without this, "Which machine was it?" or
 * "What did you replace?" would be asked again and again.
 */
function widenReading(ctx: Ctx, text: string, parsed: Parsed, pending: TechPending | null): void {
  // Only where a machine or part is plainly wanted: the question just asked for
  // it, or the line is a finished job (something was done, or money was named).
  // Elsewhere "Shah ji ka phone aaya" is a phone call, not a mobile repair.
  const asked = expects(pending);
  const jobLine = !pending && (!!parsed.doneAction || parsed.amount !== undefined);
  // A repair question is plainly about a machine too: "the washing machine is still broken, what do I do?"
  // "The inductor is not working": a word the shop's list does not know, said to be broken, may be a machine it does.
  const helpLine = !pending && (parsed.still || ASKS_HELP.test(text) || parsed.symptoms.some(isFault) || (parsed.negWord && parsed.unknown.length > 0));
  const needsMachine = !parsed.machine && (asked === 'machine' || jobLine || helpLine);
  const needsPart = !parsed.fix && !parsed.parts.length && (asked === 'part' || jobLine);
  if (!needsMachine && !needsPart) return;
  const wide = parse(text, buildLexicon(catalogueTradeId(), ctx.db.words), {
    allowBareAmount: wantsAmount(pending),
    skipUnsure: true,
    machineHint: machineInPlay(pending),
    expect: expects(pending),
  });
  if (needsMachine && wide.machine) {
    parsed.machine = wide.machine;
    const shop = ctx.db.shop;
    const own = shop.equipment ?? tradeOf(shop).machines.filter((m) => !m.custom).map((m) => m.id);
    if (!own.includes(wide.machine)) {
      shop.equipment = [...own, wide.machine];
      ctx.lex = buildLexicon(tradeOf(shop).id, ctx.db.words);
    }
    if (!parsed.symptoms.length && wide.symptoms.length) parsed.symptoms = [...wide.symptoms];
  }
  if (needsPart && (wide.fix || wide.parts.length)) {
    parsed.fix = wide.fix;
    parsed.parts = [...wide.parts];
    if (!parsed.doneAction && wide.doneAction) parsed.doneAction = wide.doneAction;
    // "HP diode": the "HP" was the part's name (HV), not the computer brand.
    if (parsed.brand && !wide.brand) parsed.brand = undefined;
  }
  // Words the shop's list did not know but the wider reading did are no longer unknown.
  if ((needsMachine && wide.machine) || (needsPart && (wide.fix || wide.parts.length))) parsed.unknown = [...wide.unknown];
  if (parsed.amount === undefined && wide.amount !== undefined) parsed.amount = wide.amount;
}

/*
 * The case in hand, kept up to date (retrieval on the whole case, not the first line).
 *
 * After an answer, people correct what was heard or add to it: "LG nahi, Samsung hai",
 * "maine fridge bola tha", "aur sparking bhi ho rahi hai", "actually paani aa raha hai par
 * khara hai", "compressor chal raha hai". Each such line is merged into the case (a
 * correction replaces, an addition adds, a part said to be working is ruled out) and the
 * answer is retrieved again from the shop's records, the guide and the error-code chart
 * for the whole case. The internet, when it is asked, gets the whole case too.
 */
interface Case {
  query: QuerySlots;
  statement: string;
  ruledOut: FixKey[];
}

/** Where an answer is being worked on, and so where a correction can arrive. */
const CASE_KINDS = new Set(['guide', 'web_followup', 'confirm_escalate', 'diag_check']);

function caseInPlay(ctx: Ctx, pending: TechPending | null): Case | null {
  if (pending && CASE_KINDS.has(pending.kind) && 'query' in pending && pending.query.machine) {
    return { query: pending.query, statement: pending.statement, ruledOut: 'ruledOut' in pending ? [...pending.ruledOut] : [] };
  }
  const last = ctx.convo.lastDiagnosis;
  if ((!pending || pending.kind === 'diag_check') && last) {
    return { query: { machine: last.machine, brand: last.brand, symptoms: [...last.symptoms] }, statement: last.statement ?? '', ruledOut: [...last.ruledOut] };
  }
  return null;
}

/** "Bhi", "aur", "also": something more, on top of what was said. */
const ADDS = /(^|\s)(bhi|bi|aur|or bhi|also|too|plus|saath mein|sath mein|भी|और|પણ|ಕೂಡ|ಸಹ)(?=\s|$|[,.!?])/i;
/** "Actually", "galat", "maine … bola tha": what was said before was wrong. */
const CORRECTS = /(^|\s)(galat|actually|asal mein|darasal|correction|sorry|maine|mene|i said|i meant|गलत|ग़लत|असल में|दरअसल|मैंने)(?=\s|$|[,.!?])/i;
/** "Compressor chal raha hai": the part runs, so it is not the cause. */
const RUNS = /(chal raha|chal rahi|chal rahe|chalu hai|chaalu hai|working|is running|runs fine|kaam kar raha|kaam kar rahi|चल रहा|चल रही|चालू है|ಓಡುತ್ತಿದೆ)/i;
/** Machines whose name is also a part of a bigger machine: "fan chal raha hai" in a fridge. */
const MACHINE_AS_PART: Record<string, string> = { fan: 'fan_motor' };

/** The line in pieces, each read on its own: "RO nahi | geyser mein paani garam nahi". */
function clausesOf(text: string): string[] {
  return text
    .split(/[,;.!?|।]+|\s+(?:par|pr|lekin|magar|but|balki|instead|actually|पर|लेकिन|मगर|बल्कि)\s+/i)
    .flatMap((piece) => piece.split(/(?<=(?:^|\s)(?:nahi|nahin|nai|नहीं|नही))\s+/i))
    .map((piece) => piece.trim())
    .filter(Boolean);
}

function refineCase(ctx: Ctx, parsed: Parsed, pending: TechPending | null): boolean {
  const c = caseInPlay(ctx, pending);
  if (!c?.query.machine) return false;
  if (isJobLine(parsed) || parsed.worked || parsed.toUstaad || parsed.cancel || parsed.newWord || parsed.empty) return false;
  const text = ctx.turn.text.trim();
  const was = c.query;

  // Names said and names taken back, clause by clause.
  const deniedMachines = new Set<string>();
  const deniedBrands = new Set<string>();
  let machine: string | undefined;
  let brand: string | undefined;
  const okParts: string[] = [];
  for (const clause of clausesOf(text)) {
    const p = parse(clause, ctx.lex, { skipUnsure: true, machineHint: was.machine });
    const named = !!p.machine || !!p.brand;
    const runs = RUNS.test(clause) && !p.symptoms.some(isFault);
    // "Compressor chal raha hai", "fan bhi chal raha hai" (the fridge's fan): ruled out.
    if (runs) {
      const asPart = p.machine && p.machine !== was.machine ? MACHINE_AS_PART[p.machine] : undefined;
      okParts.push(...p.parts, ...(asPart ? [asPart] : []));
      if (asPart || p.parts.length) continue;
    }
    if (p.negated && named && !p.symptoms.length) {
      if (p.machine) deniedMachines.add(p.machine);
      if (p.brand) deniedBrands.add(p.brand);
      continue;
    }
    if (p.machine && !deniedMachines.has(p.machine)) machine ??= p.machine;
    if (p.brand && !deniedBrands.has(p.brand)) brand ??= p.brand;
  }
  // Nothing new in the line: the step in hand reads it as usual.
  const newMachine = !!machine && machine !== was.machine;
  const nextMachine = machine ?? (deniedMachines.has(was.machine as string) ? undefined : was.machine);
  // The faults, read with the machine now in hand.
  const lineFaults = parse(text, ctx.lex, { skipUnsure: true, machineHint: nextMachine }).symptoms;
  const newFaults = lineFaults.filter((s) => isFault(s) && !was.symptoms.includes(s));
  const newBrand = !!brand && brand !== was.brand;
  const brandDenied = !!was.brand && deniedBrands.has(was.brand);
  const freshOk = okParts.filter((part) => !c.ruledOut.some((key) => splitFix(key).part === part));
  if (!newMachine && !newBrand && !brandDenied && !newFaults.length && !freshOk.length && !deniedMachines.size) return false;
  // "Chalu nahi hua", "phir bhi garam nahi ho raha": about what was just tried, not a new fault.
  const onlyFaults = !newMachine && !newBrand && !brandDenied && !freshOk.length && !deniedMachines.size;
  if (onlyFaults && (parsed.bare || parsed.still || parsed.no)) return false;
  if (!nextMachine) {
    // "RO nahi hai": the machine was wrong and no other was said. Ask which, keeping the faults.
    ctx.convo.pending = null;
    ask(ctx, { machine: undefined, brand: brand, symptoms: lineFaults.length ? lineFaults : [...was.symptoms] }, [], text);
    return true;
  }
  const sameMachine = nextMachine === was.machine;
  const adds = ADDS.test(text) && !CORRECTS.test(text);
  const symptoms = !lineFaults.length ? [...was.symptoms] : sameMachine && adds ? unique([...was.symptoms, ...lineFaults]) : [...lineFaults];
  const query: QuerySlots = {
    machine: nextMachine,
    brand: brand ?? (sameMachine && !brandDenied ? was.brand : undefined),
    symptoms,
  };
  const ruled = sameMachine ? unique([...c.ruledOut.map((key) => splitFix(key).part), ...okParts]) : okParts;
  ctx.convo.pending = null;
  ask(ctx, query, ruled, sameMachine && c.statement ? `${c.statement}. ${text}` : text);
  return true;
}

/** The machine a slot-filling question is about, so its answer is read in that light. */
function machineInPlay(pending: TechPending | null): string | undefined {
  if (!pending) return undefined;
  if (pending.kind === 'clarify_symptom') return pending.query.machine;
  if ('draft' in pending) return pending.draft.machine;
  return undefined;
}

/** What the open question is asking for, so a near-miss word there is worth a "… bola?". */
function expects(pending: TechPending | null): 'part' | 'machine' | undefined {
  if (!pending) return undefined;
  if (pending.kind === 'ask_machine' || pending.kind === 'send_which_job') return 'machine';
  if (pending.kind === 'solved_which') return 'part';
  if (pending.kind !== 'fix_field' && pending.kind !== 'job_missing') return undefined;
  if (pending.field === 'part' || pending.field === 'fix') return 'part';
  return pending.field === 'machine' ? 'machine' : undefined;
}

function wantsAmount(pending: TechPending | null): boolean {
  if (!pending) return false;
  if (pending.kind === 'confirm_amount' || pending.kind === 'solved_amount') return true;
  return (pending.kind === 'fix_field' || pending.kind === 'job_missing') && pending.field === 'amount';
}

function route(ctx: Ctx, parsed: Parsed): void {
  const pending = ctx.convo.pending as TechPending | null;
  if (pending && SLOT_KINDS.has(pending.kind) && parsed.unsure) {
    startUnsure(ctx, parsed.unsure, pending);
    return;
  }
  switch (pending?.kind) {
    case 'confirm_word':
      return onConfirmWord(ctx, pending, parsed);
    case 'confirm_command':
      return onConfirmCommand(ctx, pending, parsed);
    case 'send_which_job':
      if (onSendWhichJob(ctx, pending, parsed)) return;
      // Something else entirely: leave the send and take the line as it is.
      if (parsed.symptoms.length || isJobLine(parsed) || detectSend(ctx, parsed)) {
        ctx.convo.pending = null;
        return fresh(ctx, parsed);
      }
      return startSend(ctx, pending.send);
    case 'confirm_send': {
      const outcome = onConfirmSend(ctx, pending, parsed);
      if (outcome === 'cancelled') return commandCancelled(ctx);
      if (outcome === 'asked') say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
      return;
    }
    case 'sending':
      return sayStillSending(ctx);
    case 'info_reply':
      return onInfoReply(ctx, pending, parsed);
    case 'info_reply_confirm':
      return onInfoReplyConfirm(ctx, pending, parsed);
    case 'confirm_escalate':
      return onConfirmEscalate(ctx, pending, parsed);
    case 'confirm_job':
      return onConfirmJob(ctx, pending, parsed);
    case 'confirm_duplicate':
      return onConfirmDuplicate(ctx, pending, parsed);
    case 'confirm_amount':
      return onConfirmAmount(ctx, pending, parsed);
    case 'fix_what':
      return onFixWhat(ctx, pending, parsed);
    case 'fix_field':
      return onJobField(ctx, pending.draft, pending.field === 'part' ? 'fix' : pending.field, parsed, true);
    case 'job_missing':
      return onJobField(ctx, pending.draft, pending.field, parsed, false);
    case 'clarify_symptom':
      return onClarify(ctx, pending, parsed);
    case 'confirm_guess':
      return onConfirmGuess(ctx, pending, parsed);
    case 'guide':
      return onGuide(ctx, pending, parsed);
    case 'after_answer': {
      const outcome = onAfterAnswer(ctx, pending, parsed);
      if (outcome === 'other') return fresh(ctx, parsed);
      if (outcome === 'worked') return solvedByAnswer(ctx, pending.questionId);
      return;
    }
    case 'diag_check':
      return onDiagCheck(ctx, pending, parsed);
    case 'solved_which':
      return onSolvedWhich(ctx, pending, parsed);
    case 'solved_amount':
      return onSolvedAmount(ctx, pending, parsed);
    case 'photo_check':
      say(ctx, PHOTO.stillWaiting, { tone: 'info' });
      return;
    case 'ask_machine':
      return onAskMachine(ctx, pending, parsed);
    case 'web_followup':
      return onWebFollowup(ctx, pending, parsed);
    case 'web_lookup':
      return onWebWaiting(ctx, pending, parsed);
    default:
      return fresh(ctx, parsed);
  }
}

/** The technician's reply to the Ustaad's question about their fix. */
function onInfoReply(ctx: Ctx, pending: Extract<TechPending, { kind: 'info_reply' }>, parsed: Parsed): void {
  const record = ctx.db.fixes.find((f) => f.id === pending.fixRecordId);
  const text = ctx.turn.text.trim().replace(/\s+/g, ' ');
  if (!record || parsed.cancel) {
    ctx.convo.pending = null;
    commandCancelled(ctx);
    return;
  }
  if (parsed.empty || !text) {
    sayUnclear(ctx);
    return;
  }
  ctx.convo.pending = { kind: 'info_reply_confirm', fixRecordId: record.id, text };
  reply(ctx, M.infoReplyConfirm, { ustaad: nameOf(ctx.db, record.infoRequest?.by), text }, { tone: 'question', choices: yesNoChoices() });
}

function onInfoReplyConfirm(ctx: Ctx, pending: Extract<TechPending, { kind: 'info_reply_confirm' }>, parsed: Parsed): void {
  const record = ctx.db.fixes.find((f) => f.id === pending.fixRecordId);
  if (!record?.infoRequest) {
    ctx.convo.pending = null;
    commandCancelled(ctx);
    return;
  }
  if (parsed.yes) {
    record.infoRequest.reply = { text: pending.text, at: ctx.now };
    ctx.convo.pending = null;
    reply(ctx, M.infoReplySent, { ustaad: nameOf(ctx.db, record.infoRequest.by) }, { tone: 'success', card: { type: 'fix_decided', fixRecordId: record.id } });
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = { kind: 'info_reply', fixRecordId: record.id };
    say(ctx, M.infoReplyAgain, { tone: 'question' });
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

/** A spoken command: refuse, read a change back, or answer from the records. */
function runCommand(ctx: Ctx, command: NonNullable<ReturnType<typeof detectCommand>>): void {
  if (typeof command === 'string') return refuseCommand(ctx, command);
  if (command.kind === 'complete_job' || command.kind === 'record_payment') return askToConfirm(ctx, command);
  answerCommand(ctx, command);
}

/** "Yes" to a change asked for by voice. Anything else changes nothing. */
function onConfirmCommand(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_command' }>, parsed: Parsed): void {
  const job = ctx.db.jobs.find((j) => j.id === pending.command.jobId);
  if (parsed.no || !job) {
    ctx.convo.pending = null;
    commandCancelled(ctx);
    return;
  }
  if (!parsed.yes) {
    say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
    return;
  }
  ctx.convo.pending = null;
  if (pending.command.kind === 'record_payment') {
    job.payment = pending.command.mode;
    paymentSaved(ctx, job);
    return;
  }
  // Completing a job means saying what was done: the usual job flow asks for
  // the fix and the amount, reads the whole job back, and saves it on "yes".
  continueJob(ctx, {
    technicianId: ctx.user.id,
    openJobId: job.id,
    customer: job.customer,
    machine: job.machine,
    brand: job.brand,
    symptoms: [...job.symptoms],
    statement: ctx.turn.text.trim(),
    source: ctx.turn.source,
  });
}

/**
 * "Diode badal diya phir bhi garam nahi ho raha": a part was tried and the
 * fault is still there. That is a part ruled out, not a finished job.
 */
const triedInVain = (p: Parsed): string[] =>
  // Every part named in a "still not working" line was tried or checked: "magnetron, HV diode badla, phir bhi nahi chala".
  p.still && p.amount === undefined ? unique([...(p.fix ? [p.fix.part] : []), ...p.parts]) : [];

/** "What should I do?", "ab kya karun?": asking for help, not reporting a finished job. */
const ASKS_HELP = /\bwhat (should|do|can) i do\b|\bwhat (is|'s) the (solution|fix|problem)\b|\bwhat next\b|\bhow (do|can|should) i (fix|repair)\b|\b(ab|aage|to|toh) kya kar(u|un|oon|en)\b|\bkya karu(n)?\b|\bkya solution\b|\bsolution kya\b|\bab kya\b|क्या करूँ|अब क्या/i;

/**
 * "LCD display becha, 5000": a part sold over the counter. When the same line also says the
 * machine was repaired with it ("replaced", "fixed"), it is a repair, not a sale.
 */
const REPAIRED = /\b(replaced|repaired|fixed|changed|installed|fitted|badla|badli|badal diya|theek kiya|theek kar diya|repair kiya|lagaya|lagayi)\b|बदला|बदली|ठीक किया|रिपेयर किया|બદલ્યો|બદલ્યું|बदलला|ಬದಲಾಯಿಸಿದೆ/i;
const sale = (p: Parsed): boolean => p.fix?.action === 'sell' && !REPAIRED.test(p.raw);
/** The repair in a line that said both "sold" and "replaced": the part was fitted. */
function repairNotSale(p: Parsed): void {
  if (p.fix?.action === 'sell' && REPAIRED.test(p.raw)) p.fix = { action: 'replace', part: p.fix.part, key: `replace:${p.fix.part}` };
}

/** "Pata nahi", "don't know", "not sure". */
const DONT_KNOW = /\b(pata nahi|patha nahi|maloom nahi|malum nahi|don'?t know|do not know|not sure|no idea|kya pata)\b|पता नहीं|मालूम नहीं|ખબર નથી|माहीत नाही|ಗೊತ್ತಿಲ್ಲ/i;

/** A finished repair or a bill: "HV diode badla, 350 rupaye". */
const isJobLine = (p: Parsed): boolean =>
  !triedInVain(p).length &&
  // "What should I check before replacing it?" is a question, not a finished job.
  !asksBeforeReplacing(p.raw) &&
  !(p.amount === undefined && ASKS_HELP.test(p.raw)) &&
  (!!p.fix || !!p.doneAction || (p.amount !== undefined && (p.parts.length > 0 || !!p.machine)));

function fresh(ctx: Ctx, parsed: Parsed): void {
  if (parsed.empty) return noiseReply(ctx);
  if (parsed.newWord) return startNewWord(ctx, parsed.newWord);
  if (parsed.unsure) return startUnsure(ctx, parsed.unsure, null);
  // "Namaste", "thank you", "tum kya kar sakte ho", "ab kya karun": conversation, answered as such.
  const chat = !parsed.machine && !parsed.symptoms.length && !parsed.fix && !parsed.parts.length && parsed.amount === undefined ? detectChat(ctx.turn.text) : null;
  if (chat) return chatReply(ctx, chat);
  const last = ctx.convo.lastDiagnosis;
  // "Dono theek hain": the two fixes just named were both checked and found fine.
  if (last && parsed.both && parsed.approves && !parsed.negated && !parsed.parts.length && !parsed.machine && !parsed.symptoms.length) {
    const remaining = knownFixes(ctx.db, last).filter((fix) => !last.ruledOut.includes(fix));
    if (remaining.length >= 2) return onPartStatus(ctx, remaining.slice(0, 2).map((fix) => splitFix(fix).part));
  }
  // An internet conversation that was set aside (a word was taught, "ho gaya" was said too
  // soon) is picked up where it was: "nahi bana" still leads to the Ustaad, and what was
  // checked still goes back to the same search.
  const web = webLast(ctx);
  if (web && !isJobLine(parsed)) {
    if (parsed.worked) {
      heard(ctx);
      return solved(ctx, { machine: web.machine, brand: web.brand, symptoms: [...web.symptoms], fixes: [], with: 'web', statement: web.statement });
    }
    if (continuesWeb(parsed, web)) {
      const pending: Extract<TechPending, { kind: 'web_followup' }> = {
        kind: 'web_followup',
        query: { machine: web.machine, brand: web.brand, symptoms: [...web.symptoms] },
        statement: web.statement ?? '',
        ruledOut: [...web.ruledOut],
        turns: [...(web.webTurns ?? [])],
        sources: [...(web.webSources ?? [])],
      };
      ctx.convo.pending = pending;
      return onWebFollowup(ctx, pending, parsed);
    }
  }
  if (parsed.yes || parsed.no || parsed.soft) {
    say(ctx, M.nothingPending, { tone: 'info' });
    return;
  }
  // "Mere khule job dikhao", "is mahine kitne job hue", "is job ko complete mark karo".
  // "Wo record aur receipt malik ko bhejo". With a repair in the same line, the job is saved first.
  const send = detectSend(ctx, parsed);
  if (send) return isJobLine(parsed) || parsed.fix ? startJob(ctx, parsed, send) : startSend(ctx, send);
  // "Drum not working, changed the drum loop": a fault at the drum, but which, and what part?
  const drum = readDrum(parsed);
  if (drum?.kind === 'part') {
    return askDrumPart(ctx, drum.said, {
      technicianId: ctx.user.id,
      machine: parsed.machine ?? 'washing_machine',
      brand: parsed.brand,
      symptoms: parsed.symptoms.filter((s) => s !== 'not_spinning' || !readDrumVague(parsed)),
      amount: parsed.amount,
      warrantyMonths: parsed.warrantyMonths,
      statement: ctx.turn.text.trim(),
      source: ctx.turn.source,
    });
  }
  if (drum?.kind === 'fault') return askDrumFault(ctx, ctx.turn.text.trim());
  const command = detectCommand(ctx, parsed);
  if (command) return runCommand(ctx, command);
  // "Send it to the Ustaad" / "ask Henry Ford" / "it worked", with nothing open: the case in hand,
  // or, with none, the machine is asked once and what he asked for is then done.
  if (!parsed.machine && !isJobLine(parsed) && ((parsed.toUstaad && !parsed.negated) || parsed.worked)) {
    const inHand = recentCase(ctx);
    if (parsed.toUstaad && !parsed.negated) {
      if (inHand?.query.machine) {
        heard(ctx);
        return offerEscalation(ctx, inHand.query, inHand.ruledOut, inHand.statement, undefined, true);
      }
      return askMachineThen(ctx, 'ustaad', parsed);
    }
    if (inHand?.query.machine) {
      heard(ctx);
      return solved(ctx, { machine: inHand.query.machine, brand: inHand.query.brand, symptoms: [...inHand.query.symptoms], fixes: [], with: inHand.with, statement: inHand.statement, ...(inHand.questionId ? { questionId: inHand.questionId } : {}) });
    }
    return askMachineThen(ctx, 'solved', parsed);
  }
  if (isJobLine(parsed)) return startJob(ctx, parsed);

  const tried = triedInVain(parsed);
  const hasQuery = !!parsed.machine || parsed.symptoms.length > 0;
  const okParts = unique([...parsed.partStatus.filter((s) => s.ok).map((s) => s.part), ...tried]);
  // A follow-up to the answer just given: the same machine and fault, with a part's state reported.
  const followsUp =
    !!last &&
    (parsed.partStatus.length > 0 || tried.length > 0) &&
    (!parsed.machine || parsed.machine === last.machine) &&
    (!parsed.brand || parsed.brand === last.brand) &&
    (!parsed.symptoms.length || sharesSymptoms(parsed.symptoms, last.symptoms));
  if (followsUp) return onPartStatus(ctx, okParts);
  // Neither a machine nor a symptom: treat it as noise.
  if (!hasQuery) return notUnderstood(ctx, parsed);

  ask(ctx, { machine: parsed.machine, brand: parsed.brand, symptoms: parsed.symptoms }, okParts, ctx.turn.text.trim());
}

/** "Ustaad" in each language's own script. */
const USTAAD_WORD = { hinglish: 'Ustaad', hi: 'उस्ताद', en: 'Ustaad', gu: 'ઉસ્તાદ', mr: 'उस्ताद', kn: 'ಉಸ್ತಾದ್' } as const;
/** The machine's Ustaad by name, or "the Ustaad" in his language. */
const ustaadNameFor = (ctx: Ctx, machine?: string) => ustaadFor(ctx.db, ctx.user, machine)?.name ?? per((lang) => USTAAD_WORD[lang]);

function chatReply(ctx: Ctx, intent: ChatIntent): void {
  heard(ctx);
  const ustaad = ustaadFor(ctx.db, ctx.user, ctx.convo.lastDiagnosis?.machine)?.name ?? per((lang) => USTAAD_WORD[lang]);
  const after = !!ctx.convo.lastDiagnosis && ctx.now - ctx.convo.lastDiagnosis.at < 6 * 60 * 60_000;
  reply(ctx, CHAT[intent], { name: ctx.user.name, ustaad, after }, { tone: 'info' });
}

/* ------------------------------------------------------------------ */
/* Noise                                                               */
/* ------------------------------------------------------------------ */

const openJobOf = (ctx: Ctx): Job | undefined =>
  ctx.db.jobs.find((j) => j.status === 'open' && j.technicianId === ctx.user.id);

/** After two failed tries the screen switches to tap buttons: machine, then symptom. */
function noiseReply(ctx: Ctx, keep?: { machine?: string; choices?: Choice[] }): void {
  ctx.convo.noiseTries += 1;
  if (ctx.convo.noiseTries < 2) {
    sayUnclear(ctx, { choices: keep?.choices });
    return;
  }
  ctx.convo.tapMode = true;
  if (keep?.machine) {
    const pending = ctx.convo.pending as TechPending | null;
    if (pending?.kind === 'clarify_symptom') pending.full = true;
    reply(ctx, M.askSymptom, { machine: keep.machine }, { tone: 'question', choices: symptomChoices(ctx, keep.machine) });
    return;
  }
  const pending = ctx.convo.pending as TechPending | null;
  if (!pending || pending.kind !== 'ask_machine') {
    ctx.convo.pending = { kind: 'ask_machine', query: { symptoms: [] }, statement: '' };
  }
  say(ctx, M.tapInstead, { tone: 'warning', choices: machineChoices(ctx, openJobOf(ctx)?.machine) });
}

const heard = (ctx: Ctx): void => {
  ctx.convo.noiseTries = 0;
};

/* ------------------------------------------------------------------ */
/* Questions                                                           */
/* ------------------------------------------------------------------ */

function ask(ctx: Ctx, queryIn: QuerySlots, okPartsIn: string[], statement: string): void {
  heard(ctx);
  // "Washing machine… magnetron… HV diode": the parts belong to another machine (a slip of the
  // tongue, or of the speech engine). Ask which machine, rather than go on with the wrong one.
  if (queryIn.machine && !queryIn.confirmedMachine && askWhichMachine(ctx, queryIn, okPartsIn, statement)) return;
  // What was already checked stays with the case through any question asked first.
  const okParts = unique([...okPartsIn, ...(queryIn.checked ?? [])]);
  const query: QuerySlots = okParts.length ? { ...queryIn, checked: okParts } : { ...queryIn };
  if (!query.machine) {
    ctx.convo.pending = { kind: 'ask_machine', query, statement };
    say(ctx, M.askMachine, { tone: 'question', choices: machineChoices(ctx, openJobOf(ctx)?.machine) });
    return;
  }
  // No symptom named ("Microwave nahi chal raha"): ask the machine's either-or question first.
  if (!query.symptoms.some(isFault)) {
    // Without an either-or question for this equipment, its faults are offered as buttons.
    const full = ctx.convo.tapMode || !getMachine(query.machine)?.clarify;
    ctx.convo.pending = { kind: 'clarify_symptom', query, statement, full };
    if (full) {
      reply(ctx, M.askSymptom, { machine: query.machine }, { tone: 'question', choices: symptomChoices(ctx, query.machine) });
    } else {
      reply(ctx, M.clarify, { machine: query.machine }, { tone: 'question', choices: clarifyChoices(ctx, query.machine) });
    }
    return;
  }
  // The same fault named another way for this machine ("TV has no display" is its "no picture").
  query.symptoms = sameFaultFor(query.machine, query.symptoms);
  let d = diagnose(ctx.db, query, [], ctx.now);
  const ruledOut = knownFixes(ctx.db, d).filter((fix) => okParts.includes(splitFix(fix).part));
  if (ruledOut.length) d = diagnose(ctx.db, query, ruledOut, ctx.now);
  // Parts said to be checked that the shop has no record on still count as checked: the guide
  // and the internet do not suggest them again.
  const other = okParts.filter((part) => !d.ruledOut.some((key) => splitFix(key).part === part)).map((part) => `replace:${part}`);
  if (other.length) d.ruledOut = [...d.ruledOut, ...other];
  d.statement = statement;
  present(ctx, d, 'first');
}

/**
 * "Have we seen this before?" about the case named in the line or the one in hand. Says what
 * the shop's finished jobs show (counts, the fixes that ended them, how many came back, how
 * many the Ustaad has not confirmed), or that there are none. True when the line is done with;
 * false when it also names a new case, which is then answered as usual.
 */
function answerPast(ctx: Ctx, parsed: Parsed, pending: TechPending | null): boolean {
  const inPlay = caseInPlay(ctx, pending)?.query ?? (ctx.convo.lastDiagnosis ? { machine: ctx.convo.lastDiagnosis.machine, brand: ctx.convo.lastDiagnosis.brand, symptoms: ctx.convo.lastDiagnosis.symptoms } : undefined);
  const newCase = !!parsed.machine && (!inPlay || parsed.machine !== inPlay.machine || (parsed.symptoms.some(isFault) && !sharesSymptoms(parsed.symptoms, inPlay.symptoms)));
  const machine = parsed.machine ?? inPlay?.machine;
  const symptoms = sameFaultFor(machine ?? '', newCase || !inPlay ? parsed.symptoms : inPlay.symptoms.length ? inPlay.symptoms : parsed.symptoms);
  if (!machine || !symptoms.some(isFault)) return false;
  const brand = newCase ? parsed.brand : parsed.brand ?? inPlay?.brand;
  heard(ctx);
  const past = pastCases(ctx.db, machine, symptoms, brand);
  // Too few of this brand: say what the shop has on this machine instead.
  const wide = past.total || !brand ? past : pastCases(ctx.db, machine, symptoms);
  // When the case carries on where it was, its buttons stay.
  const open = ctx.convo.pending as TechPending | null;
  const keeps = !newCase && !!inPlay && (open?.kind === 'guide' || open?.kind === 'diag_check' || open?.kind === 'web_followup');
  const choices = keeps ? (open?.kind === 'diag_check' ? workedChoices(ctx) : webChoices(ctx, ustaadFor(ctx.db, ctx.user, machine)?.name)) : undefined;
  reply(ctx, wide.total ? PAST_MSG.summary : PAST_MSG.none, { machine, brand: wide === past ? brand : undefined, symptoms, past: wide }, { tone: 'info', ...(choices ? { choices } : {}) }).about = 'past_cases';
  return !newCase && !!inPlay;
}

/**
 * "What should I check before replacing the display?": from the guide for the case in hand,
 * the causes ahead of that part that are not ruled out, then that part's own check.
 */
function answerBeforeReplacing(ctx: Ctx, parsed: Parsed, pending: TechPending | null): boolean {
  const inPlay = caseInPlay(ctx, pending);
  // A part from another trade ("display" in an appliance shop) is read against everything the app knows.
  const wide = parsed.parts.length || parsed.fix ? parsed : parse(ctx.turn.text, buildLexicon(catalogueTradeId(), ctx.db.words), { skipUnsure: true });
  const machine = parsed.machine ?? wide.machine ?? inPlay?.query.machine;
  const part = wide.parts[0] ?? wide.fix?.part ?? wide.advice?.part;
  if (!machine || !part) return false;
  const brand = parsed.brand ?? inPlay?.query.brand;
  // The fault in hand first; the one in this line ("the display is damaged") if that has no guide entry.
  const tries = [inPlay?.query.symptoms ?? [], wide.symptoms].filter((s) => s.some(isFault)).map((s) => sameFaultFor(machine, s));
  const symptoms = tries.find((s) => guideFor(machine, s, { brand })) ?? [];
  const entry = guideFor(machine, symptoms, { brand })?.entry;
  const at = entry?.causes.findIndex((c) => c.part === part) ?? -1;
  if (!entry || at < 0) return false;
  const ruled = (inPlay?.ruledOut ?? []).map((key) => splitFix(key).part);
  const order = [...entry.causes.map((_, i) => i).filter((i) => i < at && !ruled.includes(entry.causes[i].part ?? '')).slice(0, 3), at];
  const steps = guideSteps(entry, [], ctx.lang, order);
  heard(ctx);
  const ustaad = ustaadFor(ctx.db, ctx.user, machine);
  reply(ctx, PAST_MSG.beforeReplacing, { part, steps: stepLine(steps) }, {
    tone: 'answer',
    card: { type: 'guide', machine, symptoms: [...symptoms], round: 1, steps },
    choices: webChoices(ctx, ustaad?.name),
  });
  return true;
}

/** One part, named differently by machine: a TV's "power supply" is its power board, a router's is its adapter. */
const SAME_PART: string[][] = [['adapter', 'power_board', 'charger']];

/** Faults that are one and the same on some machines: a TV's "no display" is its "no picture". */
const SAME_FAULT: Record<string, string> = { display_off: 'no_picture', no_picture: 'display_off' };
function sameFaultFor(machine: string, symptoms: string[]): string[] {
  return symptoms.map((s) => {
    const other = SAME_FAULT[s];
    return other && !guideFor(machine, [s]) && guideFor(machine, [other]) ? other : s;
  });
}

/** True when it asked: the parts said all belong to one other machine, and none to the one named. */
function askWhichMachine(ctx: Ctx, query: QuerySlots, okParts: string[], statement: string): boolean {
  const named = query.machine as string;
  // Only a machine the guide knows can be said not to use a part.
  if (!Object.keys(GUIDE).some((key) => key.startsWith(`${named}:`))) return false;
  // The parts in his words, read against every machine the app knows (an electrical shop's own
  // words do not include a microwave's magnetron).
  const wide = parse(statement, buildLexicon(catalogueTradeId(), ctx.db.words), { skipUnsure: true });
  // Only parts said to be checked, faulty or changed: a part named inside a fault ("display band hai") is not one.
  const checkedWords = /\b(check|checked|checking|test|tested|blown|burnt|burned|faulty|damaged|kharab|jal gay[ai]|replaced|changed|badl[ai])\b/i;
  const said = [...(wide.fix ? [wide.fix.part] : []), ...wide.partStatus.map((s) => s.part), ...(checkedWords.test(statement) ? wide.parts : [])];
  // Only parts particular to one or two kinds of machine (a magnetron, an HV diode); a filter, a wire,
  // a fuse or a capacitor is in many, and says nothing about which machine it is.
  const parts = unique([...okParts, ...(query.checked ?? []), ...said]).filter((part) => {
    const machines = machinesWithPart(part).length;
    return machines > 0 && machines <= 2;
  });
  if (!parts.length || parts.some((part) => machinesWithPart(part).includes(named))) return false;
  const others = parts.map((part) => machinesWithPart(part));
  const other = others[0].find((m) => others.every((list) => list.includes(m)));
  if (!other) return false;
  ctx.convo.pending = { kind: 'ask_machine', query: { ...query, machine: undefined, checked: parts, confirmedMachine: true }, statement };
  const machineChoice = (id: string): Choice => ({ label: per((lang) => capitalize(makeFmt(lang, 'show').machine(id))), payload: { kind: 'machine', id }, tone: 'plain' });
  reply(ctx, GUIDE_MSG.whichMachine, { said: named, other, parts: per((lang) => parts.map((part) => makeFmt(lang, 'show').part(part)).join(lang === 'en' ? ' and ' : ', ')), many: parts.length > 1 }, {
    tone: 'question',
    choices: [machineChoice(other), machineChoice(named)],
  });
  return true;
}

/** The fix Rameshbhai's stored answer names for this fault, when it names one. */
function answerFixOf(db: DB, d: Diagnosis): FixKey | undefined {
  const question = d.answerQuestionId ? db.questions.find((q) => q.id === d.answerQuestionId) : undefined;
  const recordId = question?.answer?.fixRecordId;
  return recordId ? db.fixes.find((f) => f.id === recordId)?.fix : undefined;
}

/** Every fix the shop can offer for this diagnosis: from its jobs, then from his answer. */
function knownFixes(db: DB, d: Diagnosis): FixKey[] {
  const answerFix = answerFixOf(db, d);
  return unique([...d.fixes.map((f) => f.fix), ...(answerFix ? [answerFix] : [])]);
}

/** Said with any fix that is back with the Ustaad for another look. */
function recheckNote(db: DB, jobIds: string[]): { repeatVisits: number; ustaad: string } | undefined {
  const record = recheckOfJobs(db, jobIds);
  if (!record?.recheck) return undefined;
  return { repeatVisits: record.recheck.repeatVisits, ustaad: nameOf(db, reviewerOfFix(db, record)) };
}

function present(ctx: Ctx, d: Diagnosis, mode: 'first' | 'next'): void {
  const { db, convo } = ctx;
  const fix = nextFix(d);
  convo.noiseTries = 0;
  convo.tapMode = false;

  if (d.group && fix) {
    convo.lastDiagnosis = d;
    // "Kaam ban gaya" saves the job; "Nahi bana" moves on to the next recorded fix. The shop's own
    // records come first, alone: the internet is asked only once they have nothing left (the
    // owner's instruction), in offerEscalation.
    convo.pending = { kind: 'diag_check', fix: fix.fix, with: 'shop' };
    const card = { type: 'diagnosis', diagnosis: d } as const;
    const choices = workedChoices(ctx);
    const recheck = recheckNote(db, fix.jobIds);
    if (mode === 'first') logAnswer(ctx, d.machine, d.symptoms, 'shop');
    if (mode === 'next') {
      reply(ctx, M.nextFix, { fix: fix.fix, count: fix.count, total: d.total, recheck }, { tone: 'answer', card, choices });
    } else {
      reply(
        ctx,
        M.diagnosis,
        {
          machine: d.machine,
          brand: d.brand,
          symptoms: d.symptoms,
          group: d.group,
          total: d.total,
          count: fix.count,
          fix: fix.fix,
          tip: db.fixes.find((f) => f.id === d.tipFixRecordId)?.tip?.text,
          bill: d.usualBill,
          recheck,
        },
        { tone: 'answer', card, choices },
      );
    }
    return;
  }

  // Rameshbhai's own reply for this fault is the next thing the shop knows, whether
  // the technician has just asked or has just ruled the recorded fixes out. It is
  // not repeated once the part it names has been checked too.
  const answered = d.answerQuestionId ? db.questions.find((q) => q.id === d.answerQuestionId) : undefined;
  const answerFix = answerFixOf(db, d);
  if (answered?.answer && !(answerFix && d.ruledOut.includes(answerFix))) {
    convo.lastDiagnosis = d;
    convo.pending = { kind: 'diag_check', fix: answerFix, with: 'ustaad' };
    logAnswer(ctx, d.machine, d.symptoms, 'ustaad');
    reply(
      ctx,
      M.ustaadAnswer,
      { machine: d.machine, brand: d.brand, symptoms: d.symptoms, ustaad: nameOf(db, answered.answer.by), answer: answered.answer.text },
      { tone: 'answer', card: { type: 'diagnosis', diagnosis: d }, choices: workedChoices(ctx) },
    );
    return;
  }

  offerEscalation(ctx, { machine: d.machine, brand: d.brand, symptoms: d.symptoms }, d.ruledOut, d.statement ?? '');
}

/**
 * Nothing verified to say. Where internet answers are switched on, look
 * there first. Otherwise, or once that has been tried, admit it, offer to
 * ask the Ustaad, and say what not to do meanwhile.
 *
 * `web` is set when the internet was already tried for this fault: what it
 * said goes to the Ustaad with the question, and it is not tried again.
 */
function offerEscalation(ctx: Ctx, query: QuerySlots, ruledOut: FixKey[], statement: string, web?: { text: string }, guided = false): void {
  const { db, convo, user } = ctx;
  // The Ustaad varies by product: a fridge question goes to the fridge Ustaad.
  const ustaad = ustaadFor(db, user, query.machine);
  const already = waitingQuestion(db, query);
  // Without the internet, the shop's unconfirmed records and the guide's common causes come
  // first: up to three rounds of two before the Ustaad is asked.
  // An error code the app's chart knows is answered from the chart even with the internet on: it is
  // instant, works offline and names its source. Any other code goes to the internet when it is on.
  const knownCode = !!query.machine && query.symptoms.includes('error_code') && !!findCode(query.machine, query.brand, errorCodeIn(statement) ?? '');
  // No record in the shop: the internet only (the owner's choice). The guide's checks are the backup:
  // with the internet off or the phone offline, or when the search fails or finds nothing (in
  // technicianWebResult). An error code the app's chart knows is answered from the chart.
  if (!web && !guided && !already && (!ctx.turn.web || knownCode) && startGuide(ctx, query, ruledOut, statement)) return;
  if (ctx.turn.web && !web && !already) {
    startWebLookup(ctx, query, ruledOut, statement, [], []);
    return;
  }
  if (!ustaad) {
    convo.pending = null;
    say(ctx, M.noRecordNoUstaad, { tone: 'warning' });
    return;
  }
  if (already) {
    convo.pending = null;
    reply(ctx, M.alreadySent, { ustaad: nameOf(db, already.ustaadId) || ustaad.name }, { tone: 'warning', card: { type: 'escalated', questionId: already.id } });
    return;
  }
  convo.pending = { kind: 'confirm_escalate', query, statement, ruledOut, web: web?.text ? web : undefined };
  // Counted once: when the guide started, or here when there was none.
  if (!web && !guided) logAnswer(ctx, query.machine, query.symptoms, 'none');
  reply(ctx, M.noRecord, { ustaad: ustaad.name }, {
    tone: 'question',
    choices: yesNoChoices(),
    card: query.machine ? { type: 'no_record', machine: query.machine, symptoms: [...query.symptoms], webOff: web ? undefined : ctx.turn.webOff } : undefined,
  });
}

/** A question on this fault that is already with an Ustaad. */
const waitingQuestion = (db: DB, query: QuerySlots): Question | undefined =>
  db.questions.find(
    (q) =>
      q.status === 'pending' &&
      q.machine === query.machine &&
      (q.brand ?? '') === (query.brand ?? '') &&
      sharesSymptoms(query.symptoms, q.symptoms),
  );

/* ------------------------------------------------------------------ */
/* The internet, when the shop has no record                           */
/* ------------------------------------------------------------------ */

/** An internet answer's checks, for the card's tiles: its bullet lines, or else its sentences (at most four). */
function checksOf(text: string): string[] {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const bullets = lines.filter((line) => /^[•\-*]\s*/.test(line)).map((line) => line.replace(/^[•\-*]\s*/, ''));
  const items = bullets.length ? bullets : lines.length > 1 ? lines : text.split(/(?<=[.?!।])\s+/u);
  return items.map((item) => item.trim()).filter((item) => /[\p{L}\p{N}]/u.test(item)).slice(0, 4);
}

/** How long an internet answer stays "the fault in hand": long enough for one visit, not for the next customer. */
const WEB_CARRY_MS = 3 * 60 * 60 * 1000;

/** The internet answer this conversation last had, while it is still about the job in hand. */
function webLast(ctx: Ctx): Diagnosis | null {
  const last = ctx.convo.lastDiagnosis;
  return last?.fromWeb && ctx.now - last.at <= WEB_CARRY_MS ? last : null;
}

const MORE_CUES = new Set(ASK_MORE.flatMap((word) => tokenize(word).map((token) => token.norm)));

/** "Aur batao", "ab kya dekhun", "wo bhi dekh liya": a line that asks for more. */
const asksMore = (parsed: Parsed): boolean => parsed.tokens.some((token) => MORE_CUES.has(token.norm));

/** Is this line about the fault the internet was last asked about, rather than something new? */
function continuesWeb(parsed: Parsed, last: Diagnosis): boolean {
  if (parsed.machine && parsed.machine !== last.machine) return false;
  if (parsed.brand && last.brand && parsed.brand !== last.brand) return false;
  if (parsed.symptoms.some(isFault) && !sharesSymptoms(parsed.symptoms, last.symptoms)) return false;
  if (parsed.yes || parsed.no) return false;
  if (parsed.toUstaad) return true;
  // "Nahi bana", "samajh nahi aaya". A lone "nahi" answers nothing when nothing was asked.
  if (parsed.negated && parsed.bare) return parsed.tokens.filter((token) => token.norm !== ',').length >= 2;
  if (parsed.soft || parsed.bare) return false;
  return parsed.about;
}

/**
 * Say that the shop has nothing and that the internet is being searched.
 * The search itself happens outside this engine (it needs the network); its
 * answer comes back through `technicianWebResult`.
 */
function startWebLookup(ctx: Ctx, query: QuerySlots, ruledOut: FixKey[], statement: string, turns: WebTurn[], sources: WebSource[]): void {
  heard(ctx);
  ctx.convo.tapMode = false;
  // The time is part of the id, so a lookup started after a demo reset can never be taken for an earlier one.
  const id = `web-${ctx.now.toString(36)}-${nextSeq(ctx.db, 'web')}`;
  ctx.convo.pending = { kind: 'web_lookup', id, query, statement, ruledOut, turns, sources };
  say(ctx, turns.length ? M.webSearchingMore : M.webSearching, { tone: 'info' });
}

const webAnswers = (turns: WebTurn[]): number => turns.filter((turn) => turn.role === 'assistant').length;
const lastWebAnswer = (turns: WebTurn[]): string => [...turns].reverse().find((turn) => turn.role === 'assistant')?.text ?? '';

function webChoices(_ctx: Ctx, ustaadName: string | undefined): Choice[] {
  const label = {
    worked: { hinglish: 'Kaam ban gaya', hi: 'काम बन गया', en: 'It worked', gu: 'કામ થઈ ગયું', mr: 'काम झाले', kn: 'ಕೆಲಸ ಆಯಿತು' },
    failed: { hinglish: 'Nahi bana', hi: 'नहीं बना', en: 'It did not work', gu: 'ન થયું', mr: 'झाले नाही', kn: 'ಆಗಲಿಲ್ಲ' },
    send: {
      hinglish: `${ustaadName} ko bhejo`, hi: `${ustaadName} को भेजो`, en: `Send to ${ustaadName}`,
      gu: `${ustaadName} ને મોકલો`, mr: `${ustaadName} यांना पाठवा`, kn: `${ustaadName} ಅವರಿಗೆ ಕಳುಹಿಸಿ`,
    },
  };
  const choices: Choice[] = [
    { label: per((lang) => label.worked[lang]), payload: { kind: 'web_worked' }, tone: 'yes' },
    { label: per((lang) => label.failed[lang]), payload: { kind: 'web_failed' }, tone: 'no' },
  ];
  if (ustaadName) choices.push({ label: per((lang) => label.send[lang]), payload: { kind: 'escalate' }, tone: 'plain' });
  return choices;
}

/**
 * The internet answered (or could not). Called by the app once the search
 * returns. An answer for a lookup that is no longer open is dropped.
 *
 * Whatever comes back is said as "from the internet, not the shop's
 * confirmed record". Nothing here is stored as a fix or counted as verified.
 */
export function technicianWebResult(source: DB, userId: string, lookupId: string, result: WebResult, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  const pending = ctx?.convo.pending as TechPending | null | undefined;
  if (ctx && pending?.kind === 'guide' && pending.research?.id === lookupId && pending.research.state === 'searching') return researchResult(ctx, pending, result, now);
  if (ctx && pending?.kind === 'diag_check' && pending.research?.id === lookupId && pending.research.state === 'searching') return recordsResearchResult(ctx, pending, result);
  if (!ctx || pending?.kind !== 'web_lookup' || pending.id !== lookupId) return source;
  const { query, statement, ruledOut, turns } = pending;
  const machine = query.machine ?? '';

  if (result.status === 'found' && result.text.trim()) {
    const answer = result.text.trim();
    const sources = result.sources.length ? result.sources : pending.sources;
    const ustaad = ustaadFor(ctx.db, ctx.user, machine);
    const said: WebTurn[] = [...turns, { role: 'assistant', text: answer }];
    ctx.convo.pending = { kind: 'web_followup', query, statement, ruledOut, turns: said, sources };
    // Kept so a job logged next knows which machine and fault it was about, and so the
    // conversation can be picked up again if something else comes in between.
    ctx.convo.lastDiagnosis = {
      machine, brand: query.brand, symptoms: [...query.symptoms], group: null, total: 0, fixes: [], ruledOut: [...ruledOut], statement,
      fromWeb: true, webTurns: [...said], webSources: [...sources], at: now,
    };
    if (webAnswers(turns) === 0) logAnswer(ctx, machine, query.symptoms, 'internet');
    // After the last internet answer that does not work, the Ustaad is offered. The technician is
    // not told how many searches were made: the app keeps that count to itself.
    reply(
      ctx,
      M.webAnswer,
      // With the machine or fault not placed, the opening line naming them is left out.
      { machine, brand: query.brand, symptoms: query.symptoms, text: answer, first: webAnswers(turns) === 0 && !!machine && query.symptoms.length > 0, ustaad: ustaad?.name },
      { tone: 'web', card: { type: 'web_answer', machine, brand: query.brand, symptoms: [...query.symptoms], sources, checks: checksOf(answer) }, choices: webChoices(ctx, ustaad?.name) },
    );
    return ctx.db;
  }

  // Nothing usable: say so in one line, then the standard offer to send it to the Ustaad.
  if (result.status === 'error') {
    // Why it failed, in plain words (offline, the search sites not reached, too many searches).
    const why = result.reason && result.reason !== 'error' ? result.reason : undefined;
    if (why) reply(ctx, GUIDE_MSG.searchFailed, { why: per((lang) => SEARCH_WHY[why][lang]) }, { tone: 'info' });
    else say(ctx, M.webFailed, { tone: 'info' });
  } else say(ctx, result.status === 'ask_ustaad' ? M.webNeedsUstaad : M.webNothing, { tone: 'info' });
  // The first search gave nothing: the guide's checks are the backup, so he is never left with nothing.
  if (!turns.length && startGuide(ctx, query, ruledOut, statement, false, true)) return ctx.db;
  offerEscalation(ctx, query, ruledOut, statement, { text: lastWebAnswer(turns) });
  return ctx.db;
}

/**
 * The internet's answer to a search made beside the shop's own answer: added below it, tagged as
 * the internet's (not shop-verified), with its sources. The shop's answer and its buttons stay.
 */
function recordsResearchResult(ctx: Ctx, pending: Extract<TechPending, { kind: 'diag_check' }>, result: WebResult): DB {
  const d = ctx.convo.lastDiagnosis;
  const found = result.status === 'found' && !!result.text.trim();
  ctx.convo.pending = { ...pending, research: { id: pending.research?.id ?? '', state: found ? 'found' : 'failed' } };
  if (!d) return ctx.db;
  if (found) {
    logAnswer(ctx, d.machine, d.symptoms, 'internet');
    reply(ctx, M.webAnswer, { machine: d.machine, brand: d.brand, symptoms: d.symptoms, text: result.text.trim(), first: false }, {
      tone: 'web',
      card: { type: 'web_answer', machine: d.machine, brand: d.brand, symptoms: [...d.symptoms], sources: [...result.sources], checks: checksOf(result.text) },
      choices: workedChoices(ctx),
    });
    return ctx.db;
  }
  // Nothing from the internet: the shop's answer stands; one line says why, nothing more.
  const reason = result.status === 'not_found' || result.status === 'declined' ? 'not_found' : result.reason ?? 'error';
  reply(ctx, GUIDE_MSG.searchFailed, { why: per((lang) => SEARCH_WHY[reason]?.[lang] ?? SEARCH_WHY.error[lang]) }, { tone: 'info', choices: workedChoices(ctx) });
  return ctx.db;
}

/**
 * The internet's answer to a search made beside the guide's checks. It is added below them,
 * marked as the internet's and with its sources; the guide's questions carry on as they were.
 * A failed search says why, in one line, and leaves the checks and the Ustaad.
 */
function researchResult(ctx: Ctx, pending: Extract<TechPending, { kind: 'guide' }>, result: WebResult, now: number): DB {
  const research = pending.research as NonNullable<typeof pending.research>;
  const { query, statement, ruledOut } = pending;
  const machine = query.machine ?? '';
  const ustaad = ustaadFor(ctx.db, ctx.user, machine);
  if (result.status === 'found' && result.text.trim()) {
    const answer = result.text.trim();
    const turns: WebTurn[] = [{ role: 'assistant', text: answer }];
    ctx.convo.pending = { ...pending, research: { ...research, state: 'found', turns, sources: [...result.sources] } };
    // Kept for what comes next ("aur batao", a job logged next) as the guide's case.
    ctx.convo.lastDiagnosis = {
      machine, brand: query.brand, symptoms: [...query.symptoms], group: null, total: 0, fixes: [], ruledOut: [...ruledOut], statement, at: now, fromGuide: true,
      webTurns: [...turns], webSources: [...result.sources],
    };
    logAnswer(ctx, machine, query.symptoms, 'internet');
    // The answer and the usual closing line ("na bane toh bolo, Rameshbhai ko bhej dunga").
    reply(ctx, M.webAnswer, { machine, brand: query.brand, symptoms: query.symptoms, text: answer, first: false, ustaad: ustaad?.name }, {
      tone: 'web',
      card: { type: 'web_answer', machine, brand: query.brand, symptoms: [...query.symptoms], sources: [...result.sources], checks: checksOf(answer) },
      choices: webChoices(ctx, ustaad?.name),
    });
    return ctx.db;
  }
  ctx.convo.pending = { ...pending, research: { ...research, state: 'failed' } };
  const reason = result.status === 'not_found' || result.status === 'declined' ? 'not_found' : result.reason ?? 'error';
  reply(ctx, GUIDE_MSG.researchFailed, { why: per((lang) => SEARCH_WHY[reason]?.[lang] ?? SEARCH_WHY.error[lang]), ustaad: ustaad?.name ?? per((lang) => USTAAD_WORD[lang]) }, { tone: 'info', choices: webChoices(ctx, ustaad?.name) });
  return ctx.db;
}

/**
 * While the internet is being searched. Only something new takes over: a
 * different question, a job, a word to teach. "Theek hai", "haan" or a cough
 * does not cancel the search; the answer is still on its way.
 */
function onWebWaiting(ctx: Ctx, pending: Extract<TechPending, { kind: 'web_lookup' }>, parsed: Parsed): void {
  const { query, statement, ruledOut, turns } = pending;
  // "Rameshbhai ko bhejo": he would rather not wait. The search is dropped and the standard offer follows.
  if (ctx.turn.payload?.kind === 'escalate' || (parsed.toUstaad && !parsed.negated)) {
    heard(ctx);
    return offerEscalation(ctx, query, ruledOut, statement, { text: lastWebAnswer(turns) });
  }
  const otherMachine = !!parsed.machine && parsed.machine !== query.machine;
  const otherFault = parsed.symptoms.some(isFault) && !sharesSymptoms(parsed.symptoms, query.symptoms);
  const somethingNew = !parsed.empty && (!!parsed.newWord || !!parsed.unsure || isJobLine(parsed) || otherMachine || otherFault);
  if (!somethingNew) {
    say(ctx, M.webStillSearching, { tone: 'info' });
    return;
  }
  // The late answer, when it comes, is for a lookup that is no longer open, and is dropped.
  ctx.convo.pending = null;
  return fresh(ctx, parsed);
}

/** After an internet answer: it worked, it did not, there is more to ask, or it goes to the Ustaad. */
/* ------------------------------------------------------------------ */
/* Guided troubleshooting (dialogue/guide.ts)                          */
/* ------------------------------------------------------------------ */

/** Round one: the shop's own unconfirmed records, then the guide's two commonest causes. False when there is nothing to offer. */
function startGuide(ctx: Ctx, query: QuerySlots, ruledOut: FixKey[], statement: string, research = false, afterSearch = false): boolean {
  const machine = query.machine;
  if (!machine || !query.symptoms.length) return false;
  // An error code said with the fault ("U4") is read back; a known one brings its meaning and its own checks.
  const code = query.symptoms.includes('error_code') ? errorCodeIn(statement) : undefined;
  const found = guideFor(machine, query.symptoms, { brand: query.brand, code });
  const leads = shopLeads(ctx.db, ctx.user, machine, query.symptoms, ruledOut, ctx.lang);
  if (!found && !leads.length) return false;
  const entry = found?.entry;
  // A known code's meaning, in each language, said first.
  const meaning = entry?.meaning ? per((lang) => entry.meaning?.[lang] ?? entry.meaning?.en ?? '') : undefined;
  const checked = ruledOut.map((key) => splitFix(key).part);
  const { steps, shown } = firstRound(entry, leads, ctx.lang, checked);
  // Every cause in the guide already checked, and nothing in the shop's records: nothing left to suggest.
  if (!steps.length) return false;
  heard(ctx);
  ctx.convo.pending = {
    kind: 'guide', query, statement, ruledOut, round: 1, stage: 'result', shown, current: stepFixes(steps),
    ...(research ? { research: { id: `web-${ctx.now.toString(36)}-${nextSeq(ctx.db, 'web')}`, state: 'searching' as const, turns: [], sources: [] } } : {}),
    // The guide as the backup to a search that gave nothing: past it, the internet is not asked again.
    ...(afterSearch ? { research: { id: '', state: 'failed' as const, turns: [], sources: [] } } : {}),
  };
  ctx.convo.lastDiagnosis = { machine, brand: query.brand, symptoms: [...query.symptoms], group: null, total: 0, fixes: [], ruledOut: [...ruledOut], statement, at: ctx.now, fromGuide: true };
  logAnswer(ctx, machine, query.symptoms, 'none');
  const ustaad = ustaadFor(ctx.db, ctx.user, machine);
  reply(
    ctx,
    GUIDE_MSG.first,
    { machine, brand: query.brand ?? (meaning ? entry?.brand : undefined), symptoms: query.symptoms, safety: machineSafety(machine, ctx.lang), steps, expert: steps.some((s) => s.expert), code, meaning },
    {
      tone: 'answer',
      card: { type: 'guide', machine, symptoms: [...query.symptoms], round: 1, steps, ...(code ? { code } : {}), ...(meaning ? { meaning, source: entry?.source } : {}) },
      choices: webChoices(ctx, ustaad?.name),
    },
  );
  if (research) say(ctx, GUIDE_MSG.researching, { tone: 'info' });
  return true;
}

function onGuide(ctx: Ctx, pending: Extract<TechPending, { kind: 'guide' }>, parsed: Parsed): void {
  const { query, statement } = pending;
  const machine = query.machine as string;
  const tapped = ctx.turn.payload?.kind;
  const found = guideFor(machine, query.symptoms, { brand: query.brand, code: query.symptoms.includes('error_code') ? errorCodeIn(statement) : undefined });
  const entry = found?.entry;
  const ustaad = ustaadFor(ctx.db, ctx.user, machine);
  // What the guide suggested goes to the Ustaad as already checked.
  const tried = unique([...pending.ruledOut, ...(entry ? pending.shown.map((i) => entry.causes[i]?.part).filter(Boolean).map((part) => `replace:${part}`) : [])]) as FixKey[];
  // What the internet said beside the guide goes to the Ustaad with the question; it is not searched again.
  const researched = pending.research && pending.research.state !== 'searching' ? { text: lastWebAnswer(pending.research.turns) } : undefined;
  const toUstaad = () => offerEscalation(ctx, query, tried, statement, researched, true);

  if (tapped === 'escalate' || parsed.toUstaad) {
    heard(ctx);
    return toUstaad();
  }
  // "I fixed the door handle": a part the guide does not list, said as done. The job is saved for
  // this machine; it is not taken as one more check.
  if (!tapped && !parsed.worked && !parsed.fix && !parsed.parts.length && DONE_VERB.test(ctx.turn.text) && doneWhileAsking(ctx, query, statement, parsed, 'guide')) return;
  if (pending.stage === 'probe') {
    // "Pata nahi", tapped or said: no answer to go on.
    // "Abhi bhi kaam nahi kar raha, solution kya hai?" answers nothing either: move on to the next causes.
    const skip = tapped === 'skip' || parsed.still || /\b(pata nahi|patha nahi|maloom nahi|malum nahi|don't know|dont know|not sure)\b/i.test(ctx.turn.text);
    if (!parsed.yes && !parsed.no && !skip) {
      if (parsed.machine && parsed.machine !== machine) return fresh(ctx, parsed);
      const probeChoices: Choice[] = [...yesNoChoices(), { label: per((lang) => word('skip', lang)), payload: { kind: 'skip' }, tone: 'plain' }];
      // "The customer says it worked yesterday": kept with the case, and the question asked again.
      if (!parsed.soft && !parsed.bare && !parsed.empty && ctx.turn.text.trim().split(/\s+/).length >= 3 && entry) {
        heard(ctx);
        const said = ctx.turn.text.trim();
        ctx.convo.pending = { ...pending, statement: pending.statement.includes(said) ? pending.statement : `${pending.statement} — ${said}` };
        reply(ctx, PAST_MSG.noted, { next: probeText(entry, ctx.lang) }, { tone: 'question', choices: probeChoices });
        return;
      }
      say(ctx, M.yesOrNo, { tone: 'question', choices: probeChoices });
      return;
    }
    // The answer points at one cause; it comes first, then any cause not yet shown.
    const checked = pending.ruledOut.map((key) => splitFix(key).part);
    const all = entry ? entry.causes.map((_, i) => i).filter((i) => !checked.includes(entry.causes[i].part ?? '')) : [];
    const pointed = entry?.probe && !skip ? (parsed.yes ? entry.probe.yes : entry.probe.no) : undefined;
    // A cause he already said was checked and fine is not suggested again, even if the answer points at it.
    const pick = pointed !== undefined && all.includes(pointed) ? pointed : undefined;
    const order = unique([...(pick !== undefined ? [pick] : []), ...all.filter((i) => !pending.shown.includes(i))]).slice(0, 2);
    if (!order.length) {
      return toUstaad();
    }
    const steps = guideSteps(entry, [], ctx.lang, order);
    ctx.convo.pending = { ...pending, round: 2, stage: 'result', shown: unique([...pending.shown, ...order]), current: stepFixes(steps) };
    reply(ctx, GUIDE_MSG.second, { steps, expert: steps.some((s) => s.expert) }, {
      tone: 'answer',
      card: { type: 'guide', machine, symptoms: [...query.symptoms], round: 2, steps },
      choices: webChoices(ctx, ustaad?.name),
    });
    return;
  }
  // Fixed: done here, and the job is logged as usual.
  if (tapped === 'web_worked' || parsed.worked || (parsed.yes && !parsed.negated)) {
    ctx.convo.pending = null;
    heard(ctx);
    return solved(ctx, { machine, brand: query.brand, symptoms: [...query.symptoms], fixes: [...(pending.current ?? [])], with: 'guide', statement });
  }
  // A repair said in full ("coupler badla, 200 rupaye") is the job.
  if (isJobLine(parsed)) return startJob(ctx, parsed);
  // "Explain the second possibility": that step again, on its own.
  const ref = !parsed.yes && !parsed.no && !tapped ? stepRef(ctx.turn.text) : undefined;
  const shownSteps = lastGuideSteps(ctx);
  if (ref && shownSteps[ref - 1]) {
    heard(ctx);
    reply(ctx, PAST_MSG.explain, { n: ref, text: shownSteps[ref - 1].text.replace(/\.?$/, '.') }, { tone: 'answer', choices: webChoices(ctx, ustaad?.name) });
    return;
  }
  // "I already checked the power supply", "motor dekh liya, phir bhi": those parts are ruled out.
  // "Not the bearing": that part is not it.
  const checking = saysChecked(ctx.turn.text) || parsed.still;
  const partsIn = (p: Parsed) => unique([...p.parts, ...(p.fix ? [p.fix.part] : [])]);
  // A part is read as this machine's guide knows it: "power supply" on a TV is its power board,
  // even in a shop whose own words take it for an adapter.
  const ofMachine = (parts: string[]) => (entry ? parts.filter((part) => entry.causes.some((c) => c.part === part)) : parts);
  let looked = checking || (parsed.negWord && parsed.parts.length > 0 && !parsed.symptoms.some(isFault)) ? partsIn(parsed) : [];
  if (checking && looked.length && !ofMachine(looked).length) {
    // The same part under this machine's name for it.
    const named = ofMachine(looked.flatMap((part) => SAME_PART.find((group) => group.includes(part)) ?? []));
    if (named.length) looked = named;
  }
  if (checking && !looked.length) looked = ofMachine(partsIn(parse(ctx.turn.text, buildLexicon(catalogueTradeId(), ctx.db.words), { skipUnsure: true, machineHint: machine })));
  const failed = tapped === 'web_failed' || parsed.no || parsed.still || looked.length > 0 || (parsed.negated && (parsed.bare || !parsed.symptoms.length)) || parsed.partStatus.length > 0;
  if (failed) {
    heard(ctx);
    // "Adapter badla lekin abhi bhi wahi problem": the adapter is ruled out from here on.
    if (parsed.fix && !pending.ruledOut.includes(parsed.fix.key)) pending = { ...pending, ruledOut: [...pending.ruledOut, parsed.fix.key] };
    const newlyChecked = checkedFixes(looked).filter((key) => !pending.ruledOut.some((r) => splitFix(r).part === splitFix(key).part));
    if (newlyChecked.length) pending = { ...pending, ruledOut: [...pending.ruledOut, ...newlyChecked] };
    if (pending.round === 1 && entry?.probe) {
      ctx.convo.pending = { ...pending, stage: 'probe' };
      reply(ctx, GUIDE_MSG.probe, { question: probeText(entry, ctx.lang) }, {
        tone: 'question',
        choices: [...yesNoChoices(), { label: per((lang) => word('skip', lang)), payload: { kind: 'skip' }, tone: 'plain' }],
      });
      return;
    }
    // The next two causes not yet tried: round three, or round two for an error code (its
    // meaning already narrows it down, so there is no question). Three rounds of two, then the Ustaad.
    if ((pending.round === 2 || (pending.round === 1 && !entry?.probe)) && entry) {
      const round = (pending.round + 1) as 2 | 3;
      const checked = pending.ruledOut.map((key) => splitFix(key).part);
      const next = entry.causes.map((_, i) => i).filter((i) => !pending.shown.includes(i) && !checked.includes(entry.causes[i].part ?? '')).slice(0, 2);
      if (next.length) {
        const steps = guideSteps(entry, [], ctx.lang, next);
        ctx.convo.pending = { ...pending, round, stage: 'result', shown: unique([...pending.shown, ...next]), current: stepFixes(steps) };
        reply(ctx, GUIDE_MSG.third, { steps, expert: steps.some((s) => s.expert) }, {
          tone: 'answer',
          card: { type: 'guide', machine, symptoms: [...query.symptoms], round, steps },
          choices: webChoices(ctx, ustaad?.name),
        });
        return;
      }
    }
    return toUstaad();
  }
  // Another machine or fault: a new question.
  if ((parsed.machine && parsed.machine !== machine) || (parsed.symptoms.some(isFault) && !sharesSymptoms(parsed.symptoms, query.symptoms))) {
    ctx.convo.pending = null;
    return fresh(ctx, parsed);
  }
  heard(ctx);
  // "The customer says it worked yesterday": a detail about the case. It is kept with the case (it
  // goes to the internet and the Ustaad with it), and the next check is said again.
  if (!parsed.soft && !parsed.bare && !parsed.empty && ctx.turn.text.trim().split(/\s+/).length >= 3) {
    const said = ctx.turn.text.trim();
    ctx.convo.pending = { ...pending, statement: pending.statement.includes(said) ? pending.statement : `${pending.statement} — ${said}` };
    reply(ctx, PAST_MSG.noted, { next: shownSteps.length ? stepLine(shownSteps) : undefined }, { tone: 'info', choices: webChoices(ctx, ustaad?.name) });
    return;
  }
  say(ctx, M.webAck, { tone: 'info', choices: webChoices(ctx, ustaad?.name) });
}

/** The steps of the guide card last shown in this conversation. */
function lastGuideSteps(ctx: Ctx): Step[] {
  for (let i = ctx.convo.messages.length - 1; i >= 0; i--) {
    const card = ctx.convo.messages[i].card;
    if (card?.type === 'guide') return card.steps;
  }
  return [];
}

function onWebFollowup(ctx: Ctx, pending: Extract<TechPending, { kind: 'web_followup' }>, parsed: Parsed): void {
  const { query, statement, ruledOut, turns, sources } = pending;
  const tapped = ctx.turn.payload?.kind;
  const ustaad = ustaadFor(ctx.db, ctx.user, query.machine);
  const handOver = () => offerEscalation(ctx, query, ruledOut, statement, { text: lastWebAnswer(turns) });
  // Not understood: say so and keep the three buttons. They are the way on, so the
  // follow-up is never swapped for the machine picker, however often this happens.
  const again = (): void => {
    sayUnclear(ctx, { choices: webChoices(ctx, ustaad?.name) });
  };

  if (parsed.empty) return again();
  if (parsed.newWord) return startNewWord(ctx, parsed.newWord);
  // "I fixed the door handle" after an internet answer: done, and saved; never "what did you replace?".
  if (!tapped && !parsed.worked && !parsed.fix && !parsed.parts.length && DONE_VERB.test(ctx.turn.text) && doneWhileAsking(ctx, query, statement, parsed, 'web')) return;
  if (isJobLine(parsed)) return startJob(ctx, parsed);
  // A different machine or a different fault is a new question. A line of small
  // words ("chalu nahi hua", "theek ho gaya") is about what was just tried.
  const sameMachine = !parsed.machine || parsed.machine === query.machine;
  const sameFault = parsed.bare || !parsed.symptoms.some(isFault) || sharesSymptoms(parsed.symptoms, query.symptoms);
  if (!sameMachine || !sameFault) {
    ctx.convo.pending = null;
    // The new question is asked in its own right, not as more of this conversation.
    ctx.convo.lastDiagnosis = null;
    return fresh(ctx, parsed);
  }

  if (tapped === 'web_worked' || parsed.yes || parsed.worked) {
    heard(ctx);
    ctx.convo.pending = null;
    return solved(ctx, { machine: query.machine as string, brand: query.brand, symptoms: [...query.symptoms], fixes: [], with: 'web', statement });
  }
  // "Abhi mat bhejo": he would rather keep trying.
  if (!tapped && parsed.toUstaad && parsed.negated) {
    heard(ctx);
    say(ctx, M.webAck, { tone: 'info', choices: webChoices(ctx, ustaad?.name) });
    return;
  }
  // "Rameshbhai ko bhejo": the standard offer, which still takes a "yes".
  if (tapped === 'escalate' || parsed.toUstaad) {
    heard(ctx);
    return handOver();
  }
  // "Nahi bana": the internet tries again; after three answers that did not work, the Ustaad.
  if (tapped === 'web_failed' || parsed.no || (parsed.negated && parsed.bare)) {
    heard(ctx);
    if (!ctx.turn.web || webAnswers(turns) >= MAX_WEB_ANSWERS || waitingQuestion(ctx.db, query)) return handOver();
    const said = ctx.turn.text.trim() || 'It did not work.';
    return startWebLookup(ctx, query, ruledOut, statement, [...turns, { role: 'technician', text: `${said} (that did not fix it)` }], sources);
  }
  // "Theek hai", "haan": heard, go and try it.
  if (parsed.soft) {
    heard(ctx);
    say(ctx, M.webAck, { tone: 'info', choices: webChoices(ctx, ustaad?.name) });
    return;
  }
  // Only what is about the repair goes back to the internet: what was checked, what
  // happened, a question. A stray line ("customer aa gaya", a phone number, noise) does not.
  // "Ho gaya kya?" asks nothing about the repair either.
  if (!parsed.about && (parsed.saidDone || !asksMore(parsed))) return again();
  // Once the question is with the Ustaad, or the internet has had its turns, it is his.
  if (!ctx.turn.web || webAnswers(turns) >= MAX_WEB_ANSWERS || waitingQuestion(ctx.db, query)) return handOver();
  heard(ctx);
  const okParts = parsed.partStatus.filter((status) => status.ok).map((status) => `replace:${status.part}`);
  startWebLookup(ctx, query, unique([...ruledOut, ...okParts]), statement, [...turns, { role: 'technician', text: ctx.turn.text.trim() }], sources);
}

function onConfirmEscalate(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_escalate' }>, parsed: Parsed): void {
  const { db, convo, user } = ctx;
  // "It worked", "fixed the door handle": nothing to send; the job is saved instead.
  if (!parsed.yes && !parsed.no && doneWhileAsking(ctx, pending.query, pending.statement, parsed)) return;
  if (parsed.yes) {
    const ustaad = ustaadFor(db, user, pending.query.machine);
    if (!ustaad) {
      convo.pending = null;
      say(ctx, M.noRecordNoUstaad, { tone: 'warning' });
      return;
    }
    const question: Question = {
      id: newId(db, 'question', 'Q', 3),
      askedBy: user.id,
      askedAt: ctx.now,
      ustaadId: ustaad.id,
      machine: pending.query.machine as string,
      brand: pending.query.brand,
      symptoms: [...pending.query.symptoms],
      ruledOut: [...pending.ruledOut],
      statement: pending.statement,
      ...(pending.web?.text ? { web: { text: pending.web.text } } : {}),
      status: 'pending',
    };
    db.questions.push(question);
    convo.pending = null;
    say(ctx, M.sent, { tone: 'success', card: { type: 'escalated', questionId: question.id } });
  } else if (parsed.no) {
    convo.pending = null;
    say(ctx, M.notSent, { tone: 'info' });
  } else {
    say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
  }
}

/** "Diode theek hai." → move to the next fix the shop has seen. `ok` lists the parts found fine. */
function onPartStatus(ctx: Ctx, ok: string[]): void {
  const d0 = ctx.convo.lastDiagnosis as Diagnosis;
  if (!ok.length) {
    heard(ctx);
    say(ctx, M.partFaultyAck, { tone: 'info' });
    return;
  }
  const newly = knownFixes(ctx.db, d0).filter((fix) => ok.includes(splitFix(fix).part) && !d0.ruledOut.includes(fix));
  if (!newly.length && !nextFix(d0)) {
    // Every recorded fix was already ruled out and this part is not one the shop
    // has anything on: saying the same answer again would go round in a circle.
    heard(ctx);
    offerEscalation(ctx, { machine: d0.machine, brand: d0.brand, symptoms: d0.symptoms }, d0.ruledOut, d0.statement ?? '');
    return;
  }
  present(ctx, withRuledOut(ctx.db, d0, [...d0.ruledOut, ...newly], ctx.now), 'next');
}

function onClarify(ctx: Ctx, pending: Extract<TechPending, { kind: 'clarify_symptom' }>, parsed: Parsed): void {
  const machine = pending.query.machine as string;
  if (ctx.turn.payload?.kind === 'more_symptoms' || (parsed.other && !parsed.symptoms.length)) {
    pending.full = true;
    reply(ctx, M.askSymptom, { machine }, { tone: 'question', choices: symptomChoices(ctx, machine) });
    return;
  }
  if (parsed.newWord) return startNewWord(ctx, parsed.newWord);
  if (doneWhileAsking(ctx, pending.query, pending.statement, parsed)) return;
  // A job line about this machine ("fixed the door handle, 300") is this machine's job: never "which machine?".
  if (isJobLine(parsed) && !parsed.machine) parsed.machine = machine;
  if (isJobLine(parsed)) return startJob(ctx, parsed);
  // "Send it to the Ustaad", tapped or said: the offer, with nothing looked up first.
  if (ctx.turn.payload?.kind === 'escalate' || (parsed.toUstaad && !parsed.negated)) {
    return offerEscalation(ctx, { ...pending.query, symptoms: [] }, [], pending.statement, { text: '' });
  }

  const sameMachine = !parsed.machine || parsed.machine === machine;
  const merged: QuerySlots = {
    machine: parsed.machine ?? machine,
    brand: parsed.brand ?? (sameMachine ? pending.query.brand : undefined),
    symptoms: sameMachine ? unique([...pending.query.symptoms, ...parsed.symptoms]) : [...parsed.symptoms],
  };
  const choices = pending.full ? symptomChoices(ctx, machine) : clarifyChoices(ctx, machine);
  if (merged.symptoms.some(isFault)) {
    const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
    ask(ctx, merged, pending.query.checked ?? [], statement || pending.statement);
    return;
  }
  if (parsed.symptoms.length || (parsed.machine && !sameMachine)) {
    // Something was understood but it is still not a fault: ask again.
    pending.query = merged;
    ask(ctx, merged, pending.query.checked ?? [], pending.statement);
    return;
  }
  // The machine is known; the fault is not. Guess the likeliest fault and ask; the second
  // time round, stop asking and look it up (or offer the Ustaad).
  void choices;
  const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
  // What was already checked stays with the case through the guess.
  const query: QuerySlots = { machine, brand: merged.brand, symptoms: [], ...(pending.query.checked?.length ? { checked: [...pending.query.checked] } : {}) };
  const tries = (pending.tries ?? 0) + 1;
  if (tries >= 2) return confused(ctx, query, statement);
  const guess = guessFault(ctx.db, machine);
  if (!guess) return confused(ctx, query, statement);
  ctx.convo.pending = { kind: 'confirm_guess', query, guess: { symptoms: guess.symptoms }, statement, tries };
  reply(ctx, GUESS.fault, { machine, symptoms: guess.symptoms, fromShop: guess.fromShop }, {
    tone: 'question',
    choices: [...yesNoChoices(), ...symptomChoices(ctx, machine)],
  });
}

/**
 * Nothing in the line named a machine or a fault. The first time, guess the
 * machine from a word that sounds like one and ask; with no guess, ask for the
 * machine. The second time, search the internet with what was said, if it is on.
 */
function notUnderstood(ctx: Ctx, parsed: Parsed): void {
  const statement = ctx.turn.text.trim();
  const hasWords = !parsed.bare && words(parsed.tokens).length >= 2;
  // Second time with real words and the internet on: search with what was said.
  if (ctx.convo.noiseTries >= 1 && hasWords && ctx.turn.web) return confused(ctx, { symptoms: [] }, statement);
  const guess = guessMachine(parsed, ctx.lex.tradeId);
  if (guess) {
    ctx.convo.noiseTries += 1;
    heard(ctx);
    ctx.convo.pending = { kind: 'confirm_guess', query: { symptoms: [] }, guess: { machine: guess, symptoms: [] }, statement, tries: ctx.convo.noiseTries };
    reply(ctx, GUESS.machine, { machine: guess }, { tone: 'question', choices: [...yesNoChoices(), ...machineChoices(ctx, guess).slice(1)] });
    return;
  }
  // Just after a job: say what can be done next (send the bill, or a new problem), not "machine and fault?".
  if (sayWhatNext(ctx)) return;
  noiseReply(ctx, { choices: machineChoices(ctx, openJobOf(ctx)?.machine) });
}

/** A guess read back: "yes" takes it, a fault or machine said instead is taken, "no" counts as not understood. */
function onConfirmGuess(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_guess' }>, parsed: Parsed): void {
  const query: QuerySlots = { ...pending.query, symptoms: [...pending.query.symptoms] };
  if (doneWhileAsking(ctx, query, pending.statement, parsed)) return;
  // "Pata nahi", "don't know": go by the likeliest fault rather than ask again.
  if (parsed.yes || (DONT_KNOW.test(ctx.turn.text) && pending.guess.symptoms.length)) {
    ctx.convo.noiseTries = 0;
    const next: QuerySlots = {
      machine: pending.guess.machine ?? query.machine,
      brand: query.brand,
      symptoms: unique([...query.symptoms, ...pending.guess.symptoms]),
    };
    return ask(ctx, next, pending.query.checked ?? [], pending.statement);
  }
  // A machine or a fault said, or tapped, in answer: that is the answer.
  if (parsed.machine || parsed.symptoms.length) {
    ctx.convo.noiseTries = 0;
    const machine = parsed.machine ?? pending.guess.machine ?? query.machine;
    const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
    return ask(ctx, { machine, brand: parsed.brand ?? query.brand, symptoms: unique([...query.symptoms, ...parsed.symptoms]) }, pending.query.checked ?? [], statement);
  }
  const tries = pending.tries + 1;
  if (tries >= 2 || !parsed.no) return confused(ctx, query, pending.statement);
  // "No" to a machine guess: which machine, then?
  ctx.convo.pending = { kind: 'ask_machine', query, statement: pending.statement, tries };
  say(ctx, M.askMachine, { tone: 'question', choices: machineChoices(ctx) });
}

/**
 * Asked twice and still not sure. With internet answers on, look it up with
 * what is known and what was said, and advise from that; two internet answers
 * that do not help lead to the Ustaad. With them off, say so and offer the Ustaad.
 */
function confused(ctx: Ctx, query: QuerySlots, statement: string): void {
  if (ctx.turn.web && !waitingQuestion(ctx.db, query)) {
    ctx.convo.noiseTries = 0;
    ctx.convo.tapMode = false;
    say(ctx, GUESS.searching, { tone: 'info' });
    startWebLookup(ctx, query, [], statement, [], []);
    return;
  }
  // Internet answers off: the buttons, as before. With the machine known, its faults; else the machines.
  if (query.machine) {
    ctx.convo.tapMode = true;
    ctx.convo.pending = { kind: 'clarify_symptom', query: { ...query, symptoms: [] }, statement, full: true, tries: 2 };
    say(ctx, GUESS.stuck, { tone: 'info' });
    reply(ctx, M.askSymptom, { machine: query.machine }, { tone: 'question', choices: [...symptomChoices(ctx, query.machine), ...ustaadChoice(ctx, query)] });
    return;
  }
  ctx.convo.noiseTries = Math.max(ctx.convo.noiseTries, 1);
  noiseReply(ctx, { choices: machineChoices(ctx) });
}

/** "Send to the Ustaad" as a button, when there is an Ustaad for this machine. */
function ustaadChoice(ctx: Ctx, query: QuerySlots): Choice[] {
  const ustaad = ustaadFor(ctx.db, ctx.user, query.machine);
  if (!ustaad) return [];
  const label = { hinglish: `${ustaad.name} ko bhejo`, hi: `${ustaad.name} को भेजो`, en: `Send to ${ustaad.name}`, gu: `${ustaad.name} ને મોકલો`, mr: `${ustaad.name} यांना पाठवा`, kn: `${ustaad.name} ಅವರಿಗೆ ಕಳುಹಿಸಿ` };
  return [{ label: per((lang) => label[lang]), payload: { kind: 'escalate' }, tone: 'plain' }];
}

function onAskMachine(ctx: Ctx, pending: Extract<TechPending, { kind: 'ask_machine' }>, parsed: Parsed): void {
  if (parsed.newWord) return startNewWord(ctx, parsed.newWord);
  if (isJobLine(parsed)) return startJob(ctx, parsed);
  const symptoms = unique([...pending.query.symptoms, ...parsed.symptoms]);
  // While the machine is asked: "send it to the Ustaad" or "it worked" is remembered, and done
  // once the machine is known; the question is not simply repeated as if nothing was said.
  if (!parsed.machine && ((ctx.turn.payload?.kind === 'escalate' || (parsed.toUstaad && !parsed.negated)) || parsed.worked)) {
    const then = parsed.worked ? 'solved' : 'ustaad';
    ctx.convo.pending = { ...pending, query: { ...pending.query, symptoms }, then };
    heard(ctx);
    const choices = machineChoices(ctx, openJobOf(ctx)?.machine);
    if (then === 'ustaad') reply(ctx, PAST_MSG.machineForUstaad, { ustaad: ustaadFor(ctx.db, ctx.user, undefined)?.name ?? per((lang) => USTAAD_WORD[lang]) }, { tone: 'question', choices });
    else say(ctx, PAST_MSG.machineForRecord, { tone: 'question', choices });
    return;
  }
  if (parsed.machine && pending.then) {
    heard(ctx);
    const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
    const query: QuerySlots = { machine: parsed.machine, brand: parsed.brand ?? pending.query.brand, symptoms };
    if (pending.then === 'ustaad') return offerEscalation(ctx, query, [], statement, undefined, true);
    return solved(ctx, { machine: parsed.machine, brand: query.brand, symptoms, fixes: [], with: 'self', statement });
  }
  if (parsed.machine) {
    const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
    ask(ctx, { machine: parsed.machine, brand: parsed.brand ?? pending.query.brand, symptoms, ...(pending.query.confirmedMachine ? { confirmedMachine: true } : {}) }, pending.query.checked ?? [], statement);
    return;
  }
  const choices = machineChoices(ctx, openJobOf(ctx)?.machine);
  if (parsed.symptoms.length) {
    heard(ctx);
    pending.query.symptoms = symptoms;
    say(ctx, M.askMachine, { tone: 'question', choices });
    return;
  }
  // A second time with no machine: stop asking, and look it up with what was said.
  const tries = (pending.tries ?? 0) + 1;
  if (tries >= 2 && words(parsed.tokens).length >= 1) {
    const statement = [pending.statement, ctx.turn.payload ? '' : ctx.turn.text.trim()].filter(Boolean).join(' — ');
    return confused(ctx, { ...pending.query, symptoms }, statement);
  }
  pending.tries = tries;
  // The fault is known: ask only for the machine, never "could not tell the machine or the fault".
  if (pending.query.symptoms.length) {
    heard(ctx);
    say(ctx, M.askMachine, { tone: 'question', choices });
    return;
  }
  noiseReply(ctx, { choices });
}

/* ------------------------------------------------------------------ */
/* Shop vocabulary                                                     */
/* ------------------------------------------------------------------ */

function startNewWord(ctx: Ctx, newWord: NonNullable<Parsed['newWord']>): void {
  heard(ctx);
  if (newWord.known) {
    // "Naya shabd: diode matlab magnetron" must not quietly rewire a word everyone relies on.
    ctx.convo.pending = null;
    reply(ctx, M.wordKnown, { phrase: newWord.phrase }, { tone: 'warning' });
    return;
  }
  if (!newWord.target) {
    ctx.convo.pending = null;
    reply(ctx, M.wordUnknownTarget, { targetText: newWord.targetText }, { tone: 'warning' });
    return;
  }
  ctx.convo.pending = { kind: 'confirm_word', phrase: newWord.phrase, target: newWord.target, origin: 'taught' };
  reply(
    ctx,
    M.wordConfirm,
    { phrase: newWord.phrase, kind: newWord.target.kind, id: newWord.target.id },
    { tone: 'question', choices: yesNoChoices() },
  );
}

/** "Magnetron bola?" — asked once; after "yes" the shop's list remembers the word. */
function startUnsure(ctx: Ctx, unsure: NonNullable<Parsed['unsure']>, returnTo: TechPending | null): void {
  heard(ctx);
  const phrase = unsure.said.toLowerCase();
  ctx.convo.pending = {
    kind: 'confirm_word',
    phrase,
    target: unsure.target,
    origin: 'confirmed',
    resume: { text: ctx.turn.text, source: ctx.turn.source },
    returnTo,
  };
  reply(ctx, M.unsureWord, { phrase, kind: unsure.target.kind, id: unsure.target.id }, { tone: 'question', choices: yesNoChoices() });
}

function onConfirmWord(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_word' }>, parsed: Parsed): void {
  if (!parsed.yes && !parsed.no) {
    say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
    return;
  }
  ctx.convo.pending = pending.returnTo ?? null;
  if (parsed.yes) {
    const learned = learnWord(ctx, pending.phrase, pending.target, pending.origin);
    reply(
      ctx,
      M.wordSaved,
      { phrase: learned.phrase, kind: learned.target.kind, id: learned.target.id },
      { tone: 'success', card: { type: 'word', wordId: learned.id } },
    );
  } else {
    say(ctx, M.wordNotSaved, { tone: 'info' });
  }
  // Carry on with the line that was interrupted, so nothing is said twice.
  if (pending.resume) {
    const again = parse(pending.resume.text, ctx.lex, {
      allowBareAmount: wantsAmount(ctx.convo.pending as TechPending | null),
      skipUnsure: !parsed.yes,
      machineHint: machineInPlay(ctx.convo.pending as TechPending | null),
    });
    ctx.turn = { ...ctx.turn, text: pending.resume.text, source: pending.resume.source, payload: undefined };
    route(ctx, again);
  }
}

/* ------------------------------------------------------------------ */
/* Logging a job                                                       */
/* ------------------------------------------------------------------ */

function startJob(ctx: Ctx, parsed: Parsed, sendAfter?: SendDraft): void {
  repairNotSale(parsed);
  // An internet answer is "the job in hand" for a few hours, not for the next customer's machine.
  const last = ctx.convo.lastDiagnosis?.fromWeb ? webLast(ctx) : ctx.convo.lastDiagnosis;
  const draft: JobDraft = {
    technicianId: ctx.user.id,
    machine: parsed.machine,
    brand: parsed.brand,
    symptoms: [...parsed.symptoms],
    fix: parsed.fix?.key,
    part: parsed.fix?.part,
    amount: parsed.amount,
    warrantyMonths: parsed.warrantyMonths,
    statement: ctx.turn.text.trim(),
    source: ctx.turn.source,
    sendAfter,
  };
  // Never ask twice: reuse what was already said in this conversation.
  const sameJob =
    !!last && (!draft.machine || draft.machine === last.machine) && (!draft.brand || !last.brand || draft.brand === last.brand);
  if (last && sameJob) {
    draft.machine ??= last.machine;
    draft.brand ??= last.brand;
    // The fault is carried over only when this job follows that answer: same
    // machine and one of the fixes it listed. Otherwise it may be a different
    // fault on a similar machine, and the app asks rather than assumes.
    const followsAnswer = !draft.fix || !!last.fromWeb || !!last.fromGuide || last.fixes.some((ranked) => ranked.fix === draft.fix);
    if (!draft.symptoms.length && followsAnswer) draft.symptoms = [...last.symptoms];
  }
  // Something done or charged is a job even without the machine: ask for the machine and keep the rest.
  if (!draft.machine && !draft.symptoms.length && !draft.fix && !parsed.doneAction && draft.amount === undefined) return noiseReply(ctx);
  if (!draft.fix && parsed.doneAction && parsed.parts.length) {
    draft.part = parsed.parts[0];
    draft.fix = `${parsed.doneAction}:${draft.part}`;
  }
  continueJob(ctx, draft);
}

function attachOpenJob(ctx: Ctx, draft: JobDraft): void {
  const open = ctx.db.jobs.find(
    (j) =>
      j.status === 'open' &&
      j.technicianId === ctx.user.id &&
      j.machine === draft.machine &&
      (!draft.brand || !j.brand || j.brand === draft.brand),
  );
  draft.openJobId = open?.id;
  draft.customer = open?.customer;
  if (open?.brand && !draft.brand) draft.brand = open.brand;
}

function fixChoices(ctx: Ctx, draft: JobDraft): Choice[] {
  const counts = new Map<FixKey, number>();
  for (const job of verifiedJobs(ctx.db)) {
    if (job.machine === draft.machine && job.fix) counts.set(job.fix, (counts.get(job.fix) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key]) => ({ label: per((lang) => capitalize(fixDone(makeFmt(lang, 'show'), key))), payload: { kind: 'fix', key } as Payload, tone: 'plain' }));
}

function amountChoices(ctx: Ctx, draft: JobDraft): Choice[] {
  const usual = usualBill(ctx.db, draft.machine, draft.fix);
  return usual ? [{ label: rupees(usual), payload: { kind: 'amount', value: usual }, tone: 'plain' }] : [];
}

type JobField = 'machine' | 'fix' | 'amount' | 'symptom';

function askField(ctx: Ctx, draft: JobDraft, field: JobField, correcting: boolean): void {
  if (correcting && field !== 'symptom') {
    ctx.convo.pending = { kind: 'fix_field', draft, field: field === 'fix' ? 'part' : field };
  } else {
    ctx.convo.pending = { kind: 'job_missing', draft, field };
  }
  if (field === 'machine') {
    say(ctx, M.askJobMachine, { tone: 'question', choices: machineChoices(ctx, openJobOf(ctx)?.machine) });
  } else if (field === 'fix') {
    say(ctx, M.askJobFix, { tone: 'question', choices: fixChoices(ctx, draft) });
  } else if (field === 'amount') {
    say(ctx, M.askJobAmount, { tone: 'question', choices: amountChoices(ctx, draft) });
  } else {
    say(ctx, M.askJobSymptom, { tone: 'question', choices: symptomChoices(ctx, draft.machine as string, true) });
  }
}

/** Ask one thing at a time for whatever is still missing, then read the job back. */
function continueJob(ctx: Ctx, draft: JobDraft): void {
  const { db, convo } = ctx;
  convo.noiseTries = 0;
  convo.tapMode = false;

  if (!draft.machine) return askField(ctx, draft, 'machine', false);
  if (!draft.fix) return askField(ctx, draft, 'fix', false);
  if (draft.amount === undefined) return askField(ctx, draft, 'amount', false);
  // Zero is allowed: a job done free of charge is still a job.
  if (!(draft.amount >= 0) || draft.amount > MAX_AMOUNT) {
    draft.amount = undefined;
    convo.pending = { kind: 'job_missing', draft, field: 'amount' };
    say(ctx, M.amountInvalid, { tone: 'warning', choices: amountChoices(ctx, draft) });
    return;
  }
  attachOpenJob(ctx, draft);
  // A part sold over the counter has no fault to name.
  // A part sold over the counter has no fault to name; a bill he asked to send is not held up by the optional question.
  if (!draft.symptoms.length && !draft.symptomAsked && !isSale(draft.fix) && !draft.sendAfter) return askField(ctx, draft, 'symptom', false);

  // An amount over three times the usual bill gets a "this or that?" question.
  const usual = usualBill(db, draft.machine, draft.fix);
  if (usual && draft.amount > 3 * usual && !draft.amountChecked) {
    convo.pending = { kind: 'confirm_amount', draft, said: draft.amount, usual };
    reply(
      ctx,
      M.amountCheck,
      { said: draft.amount, usual },
      {
        tone: 'question',
        choices: [
          { label: rupees(draft.amount), payload: { kind: 'amount', value: draft.amount }, tone: 'plain' },
          { label: rupees(usual), payload: { kind: 'amount', value: usual }, tone: 'plain' },
        ],
      },
    );
    return;
  }

  const duplicate = db.jobs.find(
    (j) =>
      j.status === 'done' &&
      j.technicianId === draft.technicianId &&
      j.machine === draft.machine &&
      (j.brand ?? '') === (draft.brand ?? '') &&
      j.fix === draft.fix &&
      j.amount === draft.amount &&
      ctx.now - (j.doneAt ?? 0) < DUPLICATE_WINDOW_MS,
  );
  if (duplicate && !draft.duplicateChecked) {
    convo.pending = { kind: 'confirm_duplicate', draft, duplicateOf: duplicate.id };
    say(ctx, M.duplicateJob, { tone: 'question', choices: yesNoChoices(), card: { type: 'job_draft', draft } });
    return;
  }

  convo.pending = { kind: 'confirm_job', draft };
  reply(
    ctx,
    M.jobConfirm,
    {
      customer: draft.customer, machine: draft.machine, brand: draft.brand, fix: draft.fix, amount: draft.amount,
      warrantyMonths: draft.warrantyMonths,
    },
    { tone: 'question', choices: yesNoChoices(), card: { type: 'job_draft', draft } },
  );
}

function fieldChoices(_ctx: Ctx): Choice[] {
  return (['machine', 'part', 'amount'] as const).map((field) => ({
    label: per((lang) => word(field, lang)),
    payload: { kind: 'field', field },
    tone: 'plain',
  }));
}

/** Apply a correction that was said outright ("400 rupaye", "magnetron"). */
function applyCorrection(draft: JobDraft, parsed: Parsed): boolean {
  let changed = false;
  if (parsed.amount !== undefined) {
    draft.amount = parsed.amount;
    draft.amountChecked = false;
    changed = true;
  }
  if (parsed.fix) {
    draft.fix = parsed.fix.key;
    draft.part = parsed.fix.part;
    draft.amountChecked = false;
    changed = true;
  } else if (parsed.parts.length && !parsed.negated && !parsed.unknown.length) {
    // A part named on its own. "Magnetron nahi, diode" is not clear enough to act on.
    const action = draft.fix ? splitFix(draft.fix).action : 'replace';
    draft.part = parsed.parts[0];
    draft.fix = `${action}:${draft.part}`;
    draft.amountChecked = false;
    changed = true;
  }
  if (parsed.warrantyMonths !== undefined) {
    draft.warrantyMonths = parsed.warrantyMonths;
    changed = true;
  } else if (parsed.noWarranty && draft.warrantyMonths !== undefined) {
    draft.warrantyMonths = undefined;
    changed = true;
  }
  if (parsed.machine) {
    draft.machine = parsed.machine;
    if (parsed.brand) draft.brand = parsed.brand;
    changed = true;
  } else if (parsed.brand) {
    draft.brand = parsed.brand;
    changed = true;
  }
  return changed;
}

function onConfirmJob(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_job' }>, parsed: Parsed): void {
  // Only "yes" saves. "haan" or "hmm" gets the question again.
  if (parsed.yes) {
    saveJob(ctx, pending.draft);
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = { kind: 'fix_what', draft: pending.draft };
    say(ctx, M.whatIsWrong, { tone: 'question', choices: fieldChoices(ctx) });
    return;
  }
  if (parsed.leading === 'no') {
    // "No, 400 rupaye": fix only the wrong part and read it back.
    const rest = parse(parsed.rest, ctx.lex, { allowBareAmount: true, skipUnsure: true });
    if (applyCorrection(pending.draft, rest)) return continueJob(ctx, pending.draft);
    ctx.convo.pending = { kind: 'fix_what', draft: pending.draft };
    say(ctx, M.whatIsWrong, { tone: 'question', choices: fieldChoices(ctx) });
    return;
  }
  // "Display nahi, backlight badli", "not the display, the backlight": what comes after the "not"
  // replaces what was read back. Read against everything the app knows, so any trade's part counts.
  const swap = ctx.turn.text.match(/^(.*?)(?:^|\s)(nahi|nahin|not|नहीं|नाही|નહીં|ಅಲ್ಲ)(?=[\s,.]|$)[\s,.]+(.+)$/i);
  const wideLex = buildLexicon(catalogueTradeId(), ctx.db.words);
  if (swap && swap[3].trim()) {
    const rest = parse(swap[3], wideLex, { allowBareAmount: true, skipUnsure: true, machineHint: pending.draft.machine });
    if (applyCorrection(pending.draft, rest)) {
      heard(ctx);
      return continueJob(ctx, pending.draft);
    }
  }
  // "5500 tha", "backlight badli thi": a new amount or repair said on its own.
  if (!parsed.negated && (parsed.fix || parsed.amount !== undefined) && applyCorrection(pending.draft, parsed)) {
    heard(ctx);
    return continueJob(ctx, pending.draft);
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

function onFixWhat(ctx: Ctx, pending: Extract<TechPending, { kind: 'fix_what' }>, parsed: Parsed): void {
  // "Sab theek hai", "kuch galat nahi hai", or a stray "yes" after an accidental "no":
  // nothing is wrong after all. The job is read back again; saving still takes its own "yes".
  const nothingWrong =
    parsed.yes ||
    (parsed.soft && parsed.approves && !parsed.negWord && !parsed.saysWrong) ||
    (parsed.soft && parsed.saysWrong && parsed.negWord);
  if (nothingWrong) return continueJob(ctx, pending.draft);
  // A fault described here is a new question, not a correction: the job is left as it is.
  const newQuestion = parsed.symptoms.length > 0 && !parsed.fix && parsed.amount === undefined && !parsed.field;
  if (!newQuestion && applyCorrection(pending.draft, parsed)) return continueJob(ctx, pending.draft);
  if (parsed.field) return askField(ctx, pending.draft, parsed.field === 'part' ? 'fix' : parsed.field, true);
  say(ctx, M.whatIsWrong, { tone: 'question', choices: fieldChoices(ctx) });
}

function onJobField(ctx: Ctx, draft: JobDraft, field: JobField, parsed: Parsed, correcting: boolean): void {
  if (field === 'machine') {
    if (!parsed.machine) return askField(ctx, draft, field, correcting);
    draft.machine = parsed.machine;
    if (parsed.brand) draft.brand = parsed.brand;
  } else if (field === 'fix') {
    // "Diode badla", or the short answer "diode change".
    const named = parsed.fix ?? (parsed.adviceNegated ? undefined : parsed.advice);
    if (named) {
      draft.fix = named.key;
      draft.part = named.part;
    } else if (parsed.parts.length && !parsed.negated && !parsed.unknown.length) {
      // A part named on its own is taken as replaced, and read back. "Diode nahi badla"
      // and "capacitor discharge kiya" are not: the app asks again rather than guess.
      const action = draft.fix ? splitFix(draft.fix).action : parsed.doneAction ?? 'replace';
      draft.part = parsed.parts[0];
      draft.fix = `${action}:${draft.part}`;
    } else {
      // Any part, known in another trade or not known at all ("IGBT", "inductor coil"): taken as
      // said, never asked for again. A "not this one" line is not an answer.
      // Asked twice already: his words are kept as they are (up to eight), never asked a third time.
      const tries = (draft.fixTries ?? 0) + 1;
      const notAnAnswer = parsed.negated || parsed.still || parsed.empty || parsed.parts.length;
      const learned = notAnAnswer ? undefined : partFromAnswer(ctx, ctx.turn.text, parsed, tries >= 2 ? 8 : 4);
      if (!learned) {
        draft.fixTries = tries;
        return askField(ctx, draft, field, correcting);
      }
      draft.part = learned.part;
      draft.fix = `${learned.action}:${learned.part}`;
      if (learned.added) draft.reviewWords = learned.words;
    }
    draft.amountChecked = false;
  } else if (field === 'amount') {
    // An amount, or a number and nothing else. "Bata do" and "ek minute" are not answers.
    const value = parsed.amount ?? parsed.bareNumber;
    // "Abhi issue resolve hua hi nahi", "still not working": the repair did not work, so there is
    // no bill to ask about. The job is not saved; what was tried counts as ruled out, and the
    // fault is looked at again.
    if (value === undefined && parsed.still) return notFixedAfterAll(ctx, draft, parsed);
    if (value === undefined) {
      ctx.convo.pending = correcting ? { kind: 'fix_field', draft, field: 'amount' } : { kind: 'job_missing', draft, field: 'amount' };
      say(ctx, M.amountInvalid, { tone: 'warning', choices: amountChoices(ctx, draft) });
      return;
    }
    draft.amount = value;
    draft.amountChecked = false;
  } else {
    if (parsed.symptoms.length) draft.symptoms = [...parsed.symptoms];
    draft.symptomAsked = true;
  }
  continueJob(ctx, draft);
}

/** The repair being logged did not cure the fault after all: back to finding the cause, with the fix tried ruled out. */
function notFixedAfterAll(ctx: Ctx, draft: JobDraft, parsed: Parsed): void {
  ctx.convo.pending = null;
  heard(ctx);
  const tried = parsed.fix ?? (draft.fix ? { ...splitFix(draft.fix), key: draft.fix } : undefined);
  const again: Parsed = {
    ...parsed,
    machine: parsed.machine ?? draft.machine,
    brand: parsed.brand ?? draft.brand,
    symptoms: parsed.symptoms.length ? parsed.symptoms : [...draft.symptoms],
    fix: tried as Parsed['fix'],
    still: true,
    doneAction: undefined,
  };
  fresh(ctx, again);
}

function onConfirmAmount(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_amount' }>, parsed: Parsed): void {
  const value = parsed.amount ?? parsed.bareNumber;
  if (value !== undefined && value >= 0) {
    pending.draft.amount = value;
    pending.draft.amountChecked = true;
    return continueJob(ctx, pending.draft);
  }
  reply(
    ctx,
    M.amountCheck,
    { said: pending.said, usual: pending.usual },
    {
      tone: 'question',
      choices: [
        { label: rupees(pending.said), payload: { kind: 'amount', value: pending.said }, tone: 'plain' },
        { label: rupees(pending.usual), payload: { kind: 'amount', value: pending.usual }, tone: 'plain' },
      ],
    },
  );
}

function onConfirmDuplicate(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_duplicate' }>, parsed: Parsed): void {
  if (parsed.yes) {
    pending.draft.duplicateChecked = true;
    saveJob(ctx, pending.draft);
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = null;
    say(ctx, M.jobNotSaved, { tone: 'info' });
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

/**
 * Save the confirmed job. The technician's part ends here with a bill in
 * hand; nothing waits for the Ustaad. A fix he already approved for this
 * fault counts as verified at once; a new fix is stored as pending.
 */
function saveJob(ctx: Ctx, draft: JobDraft, quiet = false): Job {
  const { db, user, convo, now } = ctx;
  const machine = draft.machine as string;
  const fix = draft.fix as FixKey;

  // A sale is a transaction: it is billed and counted in the accounts, never shop knowledge.
  let record = isSale(fix) ? undefined : findFixRecord(db, machine, draft.symptoms, fix);
  let createdFixRecordId: string | undefined;
  if (!record && !isSale(fix)) {
    // An Ustaad's own work on a machine he covers needs nobody else's yes.
    const byUstaad = user.role === 'ustaad' && ustaadIdFor(db, user.id, machine) === user.id;
    // A fix that worked on a job with its fault named is a trial: suggested, and not in the
    // Ustaad's queue. It is trusted when it works on a second job for the same fault (below).
    // Without a fault it vouches for nothing yet: the Ustaad says what it fixed.
    const named = draft.symptoms.some(isFault);
    const created: FixRecord = {
      id: newId(db, 'fix', 'F', 3),
      machine,
      brand: draft.brand,
      symptoms: [...draft.symptoms],
      fix,
      status: byUstaad ? 'approved' : 'pending',
      origin: 'job',
      submittedBy: user.id,
      submittedAt: now,
      statement: draft.statement,
      ...(byUstaad ? { decidedBy: user.id, decidedAt: now } : named ? { trial: true as const } : {}),
    };
    db.fixes.push(created);
    record = created;
    createdFixRecordId = created.id;
  }
  // The same fix working on a second job for this fault makes it the shop's trusted knowledge,
  // with no approval needed. One sent back (customers came back) or that the Ustaad asked
  // about stays with him.
  let fixBefore: FixRecord | undefined;
  const earlierJobs = record ? db.jobs.filter((j) => j.status === 'done' && j.fixRecordId === record?.id && j.id !== draft.openJobId).length : 0;
  if (record && record.status === 'pending' && !record.recheck && !record.infoRequest && draft.symptoms.some(isFault) && earlierJobs >= 1) {
    fixBefore = structuredClone(record);
    Object.assign(record, { status: 'approved', trusted: 'worked', decidedAt: now });
    delete record.trial;
  }

  const open = draft.openJobId ? db.jobs.find((j) => j.id === draft.openJobId && j.status === 'open') : undefined;
  const previous = open ? structuredClone(open) : undefined;
  let job: Job;
  if (open) {
    job = open;
  } else {
    job = { id: newId(db, 'job', 'J'), status: 'open', technicianId: user.id, symptoms: [], source: draft.source, openedAt: now };
    db.jobs.push(job);
  }
  Object.assign(job, {
    status: 'done',
    billNo: `VU-${pad(nextSeq(db, 'bill'))}`,
    machine,
    brand: draft.brand,
    symptoms: [...draft.symptoms],
    fix,
    part: draft.part ?? splitFix(fix).part,
    amount: draft.amount,
    warrantyMonths: draft.warrantyMonths,
    statement: draft.statement,
    source: draft.source,
    doneAt: now,
    fixRecordId: record?.id,
    customer: draft.customer ?? job.customer,
    ...(draft.reviewWords ? { review: { words: draft.reviewWords, status: 'open' as const } } : {}),
  } satisfies Partial<Job>);

  convo.pending = null;
  convo.lastDiagnosis = null;
  convo.lastSave = { jobId: job.id, previous, createdFixRecordId, ...(fixBefore ? { fixBefore } : {}), at: now };
  // Every finished job: in the records (above), and to the owner and the Ustaad.
  announceJob(ctx, job);
  if (!quiet && draft.reviewWords) {
    reply(ctx, SOLVED.savedReview, { words: draft.reviewWords, ustaad: ustaadNameFor(ctx, machine), amount: draft.amount !== undefined ? rupees(draft.amount) : undefined }, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
  } else if (!quiet) say(ctx, M.jobDone, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
  if (draft.sendAfter?.toNumber) startSendToNumber(ctx, draft.sendAfter.toNumber, job);
  else if (draft.sendAfter) startSend(ctx, { ...draft.sendAfter, jobId: job.id });
  return job;
}

/* ------------------------------------------------------------------ */
/* Solved: the record is saved by itself                               */
/* ------------------------------------------------------------------ */

const stepFixes = (steps: Array<{ fix?: FixKey }>): FixKey[] => unique(steps.map((s) => s.fix).filter((fix): fix is FixKey => !!fix));

/** "Kaam ban gaya": save it, asking first which fix it was if more than one was suggested. */
function solved(ctx: Ctx, info: SolvedInfo): void {
  const fixes = unique(info.fixes);
  if (fixes.length === 1) return recordSolved(ctx, { ...info, fixes }, fixes[0]);
  askWhichFix(ctx, { ...info, fixes });
}

function askWhichFix(ctx: Ctx, info: SolvedInfo): void {
  // Nothing was named (an internet answer): the shop's usual fixes for this machine.
  const offered = info.fixes.length ? info.fixes : fixChoices(ctx, { technicianId: ctx.user.id, machine: info.machine, symptoms: info.symptoms, source: ctx.turn.source, statement: '' }).map((c) => (c.payload as { key: FixKey }).key).slice(0, 4);
  ctx.convo.pending = { kind: 'solved_which', solved: info };
  say(ctx, SOLVED.which, {
    tone: 'question',
    choices: [
      ...offered.map((key): Choice => ({ label: per((lang) => capitalize(fixDone(makeFmt(lang, 'show'), key))), payload: { kind: 'fix', key }, tone: 'plain' })),
      { label: per((lang) => SOLVED_LABEL.other[lang]), payload: { kind: 'solved_other' }, tone: 'plain' },
      { label: per((lang) => SOLVED_LABEL.noFix[lang]), payload: { kind: 'solved_nofix' }, tone: 'plain' },
    ],
  });
}

/** Words for something still to do ("check karna", "dekhna hai", "ab kya karun"), not something done. */
const TO_DO = /\b(check|test|dekh|jaanch|jaanch)\s*(karna|karni|karne|karo|karenge|karunga|karungi|lena|lo|na)\b|\bdekhna\b|\bdekho\b|\bdekhun\b|kya kar(u|un|oon)\b|\baur batao\b|\bab kya\b|\b(need|have) to check\b|\bshould i\b|\bwhat (do|should) i\b|चेक करना|देखना|क्या करूँ/i;

function onSolvedWhich(ctx: Ctx, pending: Extract<TechPending, { kind: 'solved_which' }>, parsed: Parsed): void {
  const payload = ctx.turn.payload;
  if (payload?.kind === 'fix') return recordSolved(ctx, pending.solved, payload.key);
  if (payload?.kind === 'solved_nofix') return recordSolved(ctx, pending.solved);
  if (payload?.kind === 'solved_other') {
    ctx.convo.pending = { ...pending, saying: true };
    say(ctx, SOLVED.sayWhich, { tone: 'question' });
    return;
  }
  // "Coupler badla" answers the question. A full job line, with a machine or an amount, is a job in
  // its own right and is read back for a "yes" as usual.
  const fullLine = isJobLine(parsed) && !!parsed.machine;
  // "Mica sheet theek hai", "phir bhi nahi chala": that is not what fixed it; the line is taken as it is.
  // "HV fuse bhi check karna", "ab kya dekhun": something still to do, not what fixed it.
  const stillToDo = !parsed.fix && !parsed.doneAction && TO_DO.test(ctx.turn.text);
  // "Display band hai": a fault, with a part's name in it, not what fixed it.
  const aFault = parsed.symptoms.some(isFault) && !parsed.fix && !parsed.doneAction;
  const notAFix = parsed.partStatus.length > 0 || parsed.still || parsed.negated || stillToDo || aFault;
  if (notAFix) {
    ctx.convo.pending = null;
    return fresh(ctx, parsed);
  }
  let fix = parsed.fix?.key ?? (parsed.parts.length ? `${parsed.doneAction ?? 'replace'}:${parsed.parts[0]}` : undefined);
  // "The IGBT fixed it", "the resetting actually worked": the part or the action, known in any
  // trade or kept as said. A line about a new machine or fault is not an answer here.
  let review: string | undefined;
  if (!fix && !fullLine && !parsed.machine && !parsed.symptoms.some(isFault)) {
    const learned = partFromAnswer(ctx, ctx.turn.text, parsed);
    if (learned) fix = `${learned.action}:${learned.part}`;
    if (learned?.added) review = learned.words;
  }
  if (fix && splitFix(fix).part === 'reset') fix = 'repair:reset';
  // A bare "magnetron" for an RO: a part of another machine, said with no "replaced" or "fixed",
  // is not taken as what fixed this one. Said plainly ("I replaced the inductor coil"), it is.
  if (fix && !fullLine && !parsed.doneAction && !DONE_VERB.test(ctx.turn.text) && !partFitsMachine(ctx, splitFix(fix).part, pending.solved.machine)) fix = undefined;
  const amount = parsed.amount !== undefined && parsed.amount > 0 && parsed.amount <= MAX_AMOUNT ? parsed.amount : undefined;
  if (fix && !fullLine) return recordSolved(ctx, pending.solved, fix, amount, review);
  // Not followed, but it did work: never argued. Asked once more at most ("say what you did");
  // the second time, the job is saved with his words as they are, and they go to the Ustaad.
  const unclear = !fullLine && !parsed.machine && !parsed.symptoms.some(isFault) && !parsed.toUstaad && !parsed.cancel && hasContent(ctx.turn.text);
  if (unclear) {
    heard(ctx);
    if (!pending.saying) {
      ctx.convo.pending = { ...pending, saying: true };
      say(ctx, SOLVED.sayWhich, { tone: 'question', choices: [{ label: per((lang) => SOLVED_LABEL.noFix[lang]), payload: { kind: 'solved_nofix' }, tone: 'plain' }] });
      return;
    }
    return recordSolved(ctx, pending.solved, undefined, amount, ctx.turn.text.trim().slice(0, 80));
  }
  if (pending.saying && !parsed.machine && !parsed.symptoms.length) {
    sayUnclear(ctx, {});
    return;
  }
  // Something else entirely: the record is not saved, and the line is taken as it is.
  ctx.convo.pending = null;
  return fresh(ctx, parsed);
}

/** Save the solved job at once, then ask the amount. */
function recordSolved(ctx: Ctx, info: SolvedInfo, fix?: FixKey, amount?: number, reviewWords?: string): void {
  const draft: JobDraft = {
    ...(reviewWords ? { reviewWords } : {}),
    technicianId: ctx.user.id,
    machine: info.machine,
    brand: info.brand,
    symptoms: [...info.symptoms],
    fix,
    part: fix ? splitFix(fix).part : undefined,
    amount,
    statement: info.statement || ctx.turn.text.trim(),
    source: ctx.turn.source,
  };
  attachOpenJob(ctx, draft);
  let job: Job;
  if (fix) {
    job = saveJob(ctx, draft, true);
  } else {
    // No part named: the job is on record without one, and counts towards no fix.
    const { db, now } = ctx;
    const open = draft.openJobId ? db.jobs.find((j) => j.id === draft.openJobId && j.status === 'open') : undefined;
    const previous = open ? structuredClone(open) : undefined;
    job = open ?? { id: newId(db, 'job', 'J'), status: 'open', technicianId: ctx.user.id, symptoms: [], source: draft.source, openedAt: now };
    if (!open) db.jobs.push(job);
    Object.assign(job, {
      status: 'done',
      billNo: `VU-${pad(nextSeq(db, 'bill'))}`,
      machine: draft.machine,
      brand: draft.brand,
      symptoms: [...draft.symptoms],
      amount: draft.amount,
      statement: draft.statement,
      source: draft.source,
      doneAt: now,
      customer: draft.customer ?? job.customer,
      ...(reviewWords ? { review: { words: reviewWords, status: 'open' as const } } : {}),
    } satisfies Partial<Job>);
    ctx.convo.lastDiagnosis = null;
    ctx.convo.lastSave = { jobId: job.id, previous, at: now };
  }
  job.solvedWith = info.with;
  if (info.questionId) job.questionId = info.questionId;
  announceJob(ctx, job);
  if (reviewWords) {
    // His words go to the Ustaad as they are; the amount is the only thing still asked.
    ctx.convo.pending = amount !== undefined ? null : { kind: 'solved_amount', jobId: job.id, solved: { ...info, fixes: fix ? [fix] : [] } };
    reply(ctx, SOLVED.savedReview, { words: reviewWords, ustaad: ustaadNameFor(ctx, info.machine), amount: amount !== undefined ? rupees(amount) : undefined }, {
      tone: 'success',
      card: { type: 'job_done', jobId: job.id },
      choices: amount !== undefined ? undefined : [...amountChoices(ctx, draft), { label: per((lang) => SOLVED_LABEL.later[lang]), payload: { kind: 'later' }, tone: 'plain' }],
    });
    return;
  }
  if (amount !== undefined) {
    ctx.convo.pending = null;
    reply(ctx, SOLVED.savedAll, { how: per((lang) => SOLVED_HOW[info.with][lang]), amount: rupees(amount) }, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
    return;
  }
  ctx.convo.pending = { kind: 'solved_amount', jobId: job.id, solved: { ...info, fixes: fix ? [fix] : [] } };
  reply(ctx, SOLVED.saved, { how: per((lang) => SOLVED_HOW[info.with][lang]) }, {
    tone: 'success',
    card: { type: 'job_done', jobId: job.id },
    choices: [...amountChoices(ctx, draft), { label: per((lang) => SOLVED_LABEL.later[lang]), payload: { kind: 'later' }, tone: 'plain' }],
  });
}

function onSolvedAmount(ctx: Ctx, pending: Extract<TechPending, { kind: 'solved_amount' }>, parsed: Parsed): void {
  const job = ctx.db.jobs.find((j) => j.id === pending.jobId);
  // Only a bare amount ("350", "teen sau pachaas") answers it; a job line is a new job.
  const bare = !parsed.machine && !parsed.fix && !parsed.parts.length && !parsed.symptoms.length;
  const value = ctx.turn.payload?.kind === 'amount' ? ctx.turn.payload.value : bare ? parsed.amount : undefined;
  if (job && value !== undefined && value > 0 && value <= MAX_AMOUNT) {
    job.amount = value;
    ctx.convo.pending = null;
    reply(ctx, SOLVED.amountSaved, { amount: rupees(value) }, { tone: 'success', card: { type: 'job_done', jobId: job.id } });
    return;
  }
  if (ctx.turn.payload?.kind === 'later' || ctx.turn.payload?.kind === 'skip' || parsed.no || parsed.soft || /\b(baad mein|baad me|later|abhi nahi)\b/i.test(ctx.turn.text)) {
    ctx.convo.pending = null;
    say(ctx, SOLVED.amountLater, { tone: 'info' });
    return;
  }
  // "I replaced the inductor coil", "IGBT badla tha, 1200": the part that really fixed the job
  // just saved. The same job is saved again with it, never taken as a new job with no machine.
  const saysDone = !!parsed.fix || !!parsed.doneAction || DONE_VERB.test(ctx.turn.text);
  const learnt: { review?: string } = {};
  const fix = !ctx.turn.payload && job && pending.solved && saysDone ? correctedFix(ctx, parsed, job.machine, learnt) : undefined;
  const billNo = job?.billNo;
  if (fix && pending.solved && takeBackSave(ctx)) {
    const amount = parsed.amount !== undefined && parsed.amount > 0 && parsed.amount <= MAX_AMOUNT ? parsed.amount : undefined;
    heard(ctx);
    recordSolved(ctx, { ...pending.solved, fixes: [fix] }, fix, amount, learnt.review);
    // The same job keeps its bill number; the number just taken for it is given back.
    const again = ctx.db.jobs.find((j) => j.id === ctx.convo.lastSave?.jobId);
    if (again && billNo && again.billNo && again.billNo !== billNo && ctx.db.seq.bill === Number(again.billNo.replace(/\D/g, ''))) {
      again.billNo = billNo;
      ctx.db.seq.bill -= 1;
    }
    return;
  }
  ctx.convo.pending = null;
  return fresh(ctx, parsed);
}

/**
 * Whether a part can belong to this machine: a part the guide knows only on other machines (a
 * magnetron on an RO) does not, unless this shop has already done that job on this machine.
 * Parts the guide does not place, and machines it has no checks for, always fit.
 */
function partFitsMachine(ctx: Ctx, part: string, machine: string): boolean {
  const on = machinesWithPart(part);
  if (!on.length || on.includes(machine) || !Object.keys(GUIDE).some((key) => key.startsWith(`${machine}:`))) return true;
  return ctx.db.jobs.some((j) => j.machine === machine && (j.part === part || (j.fix && splitFix(j.fix).part === part)));
}

/** Words that say a job was done: "fixed", "replaced", "badla", "theek kiya". A bare "fix" may be a question, so it is not one. */
const DONE_VERB = /\b(fixed|repaired|replaced|changed|swapped|tightened|adjusted|reset|badla|badli|badle|badal diya|theek kiya|theek kar diya|sahi kiya|lagaya|lagayi)\b|बदल|ठीक किया|ठीक कर दिया|बदलला|ಬದಲಾಯಿಸ/i;

/**
 * "It worked", "I fixed the door handle", said while the app is still asking what the fault is:
 * the job is done. It is saved for this machine (then the amount is asked), never taken as a
 * fault to guess at, and the same question is not asked again.
 */
function doneWhileAsking(ctx: Ctx, query: QuerySlots, statement: string, parsed: Parsed, withWho: SolvedInfo['with'] = 'self'): boolean {
  const machine = query.machine;
  if (ctx.turn.payload || !machine || (parsed.machine && parsed.machine !== machine) || parsed.symptoms.some(isFault)) return false;
  if (parsed.negated || parsed.still || parsed.toUstaad || parsed.yes || parsed.no) return false;
  const info: SolvedInfo = { machine, brand: parsed.brand ?? query.brand, symptoms: [...query.symptoms], fixes: [], with: withWho, statement: statement || ctx.turn.text.trim() };
  if (parsed.worked && !parsed.fix && !parsed.parts.length) {
    heard(ctx);
    solved(ctx, info);
    return true;
  }
  // A job line with a part the app knows ("fuse badla, 250") is read back for a "yes" as usual.
  if (parsed.fix || parsed.parts.length || (!parsed.doneAction && !DONE_VERB.test(ctx.turn.text))) return false;
  const learnt: { review?: string } = {};
  const fix = correctedFix(ctx, parsed, machine, learnt);
  if (!fix && (parsed.partStatus.length || TO_DO.test(ctx.turn.text))) return false;
  const amount = parsed.amount !== undefined && parsed.amount > 0 && parsed.amount <= MAX_AMOUNT ? parsed.amount : undefined;
  heard(ctx);
  // Said as done but not followed at all: saved as it is, his words to the Ustaad.
  if (!fix && !hasContent(ctx.turn.text)) return false;
  if (!fix) recordSolved(ctx, info, undefined, amount, ctx.turn.text.trim().slice(0, 80));
  else recordSolved(ctx, { ...info, fixes: [fix] }, fix, amount, learnt.review);
  return true;
}

/** The part or action said as what fixed a job on `machine`; nothing for a new machine, a fault or a check still to do. */
function correctedFix(ctx: Ctx, parsed: Parsed, machine: string | undefined, out: { review?: string } = {}): FixKey | undefined {
  if ((parsed.machine && parsed.machine !== machine) || parsed.symptoms.some(isFault)) return undefined;
  if (parsed.partStatus.length || parsed.still || parsed.negated || parsed.yes || parsed.no) return undefined;
  if (!parsed.fix && !parsed.doneAction && TO_DO.test(ctx.turn.text)) return undefined;
  let fix: FixKey | undefined = parsed.fix?.key ?? (parsed.parts.length ? `${parsed.doneAction ?? 'replace'}:${parsed.parts[0]}` : undefined);
  // A word the app does not know is taken as a part only when it is said as done ("I replaced the
  // inductor coil"), never a bare word ("next") said where an amount was asked.
  if (!fix && !parsed.machine && (parsed.doneAction || DONE_VERB.test(ctx.turn.text))) {
    const learned = partFromAnswer(ctx, ctx.turn.text, parsed);
    if (learned) fix = `${learned.action}:${learned.part}`;
    // A new word: kept as he said it, and sent to the Ustaad to check.
    if (learned?.added) out.review = learned.words;
  }
  return fix && splitFix(fix).part === 'reset' ? 'repair:reset' : fix;
}

/** After a shop answer: it worked, it did not, or something else was said. */
function onDiagCheck(ctx: Ctx, pending: Extract<TechPending, { kind: 'diag_check' }>, parsed: Parsed): void {
  const tapped = ctx.turn.payload?.kind;
  const d = ctx.convo.lastDiagnosis;
  ctx.convo.pending = null;
  if (!d) return fresh(ctx, parsed);
  if (!isJobLine(parsed) && (tapped === 'web_worked' || parsed.worked)) {
    heard(ctx);
    return solved(ctx, { machine: d.machine, brand: d.brand, symptoms: [...d.symptoms], fixes: pending.fix ? [pending.fix] : [], with: pending.with, statement: d.statement });
  }
  if (tapped === 'web_failed' || (!isJobLine(parsed) && !parsed.machine && (parsed.still || (parsed.negated && parsed.bare)))) {
    heard(ctx);
    if (pending.fix) return onPartStatus(ctx, [splitFix(pending.fix).part]);
    return offerEscalation(ctx, { machine: d.machine, brand: d.brand, symptoms: d.symptoms }, d.ruledOut, d.statement ?? '');
  }
  return fresh(ctx, parsed);
}

/** The Ustaad's answer fixed it. */
function solvedByAnswer(ctx: Ctx, questionId: string): void {
  const q = ctx.db.questions.find((item) => item.id === questionId);
  if (!q?.machine) return;
  const record = q.answer?.fixRecordId ? ctx.db.fixes.find((r) => r.id === q.answer?.fixRecordId) : undefined;
  solved(ctx, { machine: q.machine, brand: q.brand, symptoms: [...q.symptoms], fixes: record ? [record.fix] : [], with: 'ustaad', statement: q.statement, questionId: q.id });
}

/** Undo the last save in one step. */
export function undoLastJob(source: DB, userId: string, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  if (!ctx || !takeBackSave(ctx)) return source;
  ctx.convo.pending = null;
  say(ctx, M.undone, { tone: 'info' });
  return ctx.db;
}

/** Take back the last save: the job, the fix record it made, and its news. False when there is none. */
function takeBackSave(ctx: Ctx): boolean {
  const save = ctx.convo.lastSave;
  if (!save) return false;
  const { db, convo } = ctx;
  const index = db.jobs.findIndex((j) => j.id === save.jobId);
  if (index >= 0) {
    if (save.previous) db.jobs[index] = save.previous;
    else db.jobs.splice(index, 1);
  }
  if (save.createdFixRecordId) {
    const stillUsed = db.jobs.some((j) => j.fixRecordId === save.createdFixRecordId);
    const at = db.fixes.findIndex((f) => f.id === save.createdFixRecordId);
    if (!stillUsed && at >= 0 && (db.fixes[at].status === 'pending' || db.fixes[at].trusted === 'worked')) db.fixes.splice(at, 1);
  }
  // A waiting fix this save trusted goes back to waiting.
  if (save.fixBefore) {
    const at = db.fixes.findIndex((f) => f.id === save.fixBefore?.id);
    if (at >= 0 && db.fixes[at].trusted === 'worked') db.fixes[at] = save.fixBefore;
  }
  // Taken back: so is its news to the owner and the Ustaad, and any WhatsApp not yet sent.
  if (!save.previous || save.previous.status !== 'done') withdrawJob(db, save.jobId);
  convo.lastSave = null;
  return true;
}

/**
 * Called when a technician opens their screen: anything the Ustaad decided
 * or answered while they were away is spoken and shown.
 */
export function technicianEnter(source: DB, userId: string, now: number): DB {
  if (!source.notices.some((n) => n.to === userId && !n.delivered)) return source;
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  if (!ctx) return source;
  const { db } = ctx;
  const mine = db.notices.filter((n) => n.to === userId && !n.delivered).sort((a, b) => a.at - b.at);
  // A question that is open when the news arrives is asked again afterwards, so
  // its buttons are still the newest thing on screen and the last thing heard.
  const lastLine = ctx.convo.messages[ctx.convo.messages.length - 1];
  const openQuestion = ctx.convo.pending && lastLine?.from === 'app' ? lastLine : undefined;
  const before = ctx.convo.messages.length;
  for (const notice of mine) {
    // A question from the Ustaad needs the technician's reply next, so it waits
    // while another question is open on their screen.
    if (notice.kind === 'info_requested' && ctx.convo.pending) continue;
    notice.delivered = true;
    if (notice.kind === 'info_requested') {
      const asked = db.fixes.find((f) => f.id === notice.fixRecordId);
      if (!asked?.infoRequest || asked.infoRequest.reply || asked.status !== 'pending') continue;
      ctx.convo.pending = { kind: 'info_reply', fixRecordId: asked.id };
      reply(
        ctx,
        M.infoRequested,
        { ustaad: nameOf(db, asked.infoRequest.by), machine: asked.machine, brand: asked.brand, fix: asked.fix, text: asked.infoRequest.text },
        { tone: 'question', card: { type: 'fix_decided', fixRecordId: asked.id } },
      );
      continue;
    }
    if (notice.kind === 'answer') {
      const q = db.questions.find((item) => item.id === notice.questionId);
      if (!q?.answer) continue;
      // With nothing else open, the answer asks whether it fixed it: if not, photos and back to the Ustaad.
      const askWorked = !ctx.convo.pending;
      reply(
        ctx,
        M.ustaadAnswer,
        { machine: q.machine, brand: q.brand, symptoms: q.symptoms, ustaad: nameOf(db, q.answer.by), answer: q.answer.text, prefix: true },
        { tone: 'answer', card: { type: 'ustaad_answer', questionId: q.id }, choices: askWorked ? workedChoices(ctx) : undefined },
      );
      if (askWorked) ctx.convo.pending = { kind: 'after_answer', questionId: q.id };
      continue;
    }
    const record = db.fixes.find((f) => f.id === notice.fixRecordId);
    if (!record) continue;
    const ustaad = nameOf(db, record.decidedBy);
    if (notice.kind === 'fix_approved') {
      reply(
        ctx,
        M.fixApprovedNotice,
        { ustaad, machine: record.machine, brand: record.brand, fix: record.fix, tip: record.tip?.text },
        { tone: 'success', card: { type: 'fix_decided', fixRecordId: record.id } },
      );
    } else {
      reply(
        ctx,
        M.fixRejectedNotice,
        { ustaad, machine: record.machine, brand: record.brand, fix: record.fix },
        { tone: 'warning', card: { type: 'fix_decided', fixRecordId: record.id } },
      );
    }
  }
  if (openQuestion && ctx.convo.messages.length > before) repeat(ctx, openQuestion);
  return db;
}
