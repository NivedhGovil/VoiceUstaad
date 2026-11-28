import type { Choice, DB, FixRecord, Question, TechPending, Turn, UstaadPending } from '../domain/types';
import { findFixRecord, jobsOfFix, repeatVisitsOfFix, ustaadQueue, type QueueItem } from '../kb/kb';
import { parse, type Parsed } from '../nlu/parse';
import {
  learnWord, M, nameOf, newId, openCtx, parsedFromPayload, pushUser, reply, say, word, yesNoChoices,
  type Ctx,
} from './core';

/**
 * The Ustaad's side of the conversation.
 *
 * Only what is new reaches him: fixes nobody has approved for that fault, and
 * questions the shop's records could not answer. He says "yes" or "no"; a tip
 * or an answer is read back and saved only on "yes", because whatever he
 * approves is repeated to every junior with his authority.
 */

type AnyPending = UstaadPending | Extract<TechPending, { kind: 'confirm_word' }> | null;

const nextChoice = (ctx: Ctx): Choice[] => [{ label: word('next', ctx.lang), payload: { kind: 'next' }, tone: 'plain' }];

/** Keep what was said, minus trailing punctuation, so it reads well inside "Tip: …". */
const tidy = (text: string): string => text.trim().replace(/[\s.,;:!?।]+$/u, '');

/**
 * Called when the Ustaad opens his screen, and whenever the queue changes:
 * make sure the oldest waiting item is in front of him.
 */
export function ustaadEnter(source: DB, userId: string, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  if (!ctx) return source;
  const pending = ctx.convo.pending as AnyPending;
  if (pending && !isStale(ctx.db, pending)) return source;
  if (!ustaadQueue(ctx.db, userId).length) {
    if (!pending) return source;
    ctx.convo.pending = null;
    return ctx.db;
  }
  presentNext(ctx);
  return ctx.db;
}

/** The item on screen was decided elsewhere (another tab or device). */
function isStale(db: DB, pending: NonNullable<AnyPending>): boolean {
  if (pending.kind === 'review_fix') return db.fixes.find((f) => f.id === pending.fixRecordId)?.status !== 'pending';
  if (pending.kind === 'answer_question' || pending.kind === 'answer_confirm') {
    return db.questions.find((q) => q.id === pending.questionId)?.status !== 'pending';
  }
  return false;
}

export function ustaadTurn(source: DB, turn: Turn): DB {
  const ctx = openCtx(source, turn);
  if (!ctx) return source;
  const parsed = turn.payload ? parsedFromPayload(turn.payload, turn.text) : parse(turn.text, ctx.lex, { skipUnsure: true });
  pushUser(ctx, null);

  const pending = ctx.convo.pending as AnyPending;
  if (pending && isStale(ctx.db, pending)) {
    presentNext(ctx);
    return ctx.db;
  }
  switch (pending?.kind) {
    case 'review_fix':
      onReviewFix(ctx, pending, parsed);
      break;
    case 'tip_window':
      onTipWindow(ctx, pending, parsed);
      break;
    case 'tip_confirm':
      onTipConfirm(ctx, pending, parsed);
      break;
    case 'answer_question':
      onAnswerQuestion(ctx, pending, parsed);
      break;
    case 'answer_confirm':
      onAnswerConfirm(ctx, pending, parsed);
      break;
    case 'confirm_word':
      onConfirmWord(ctx, pending, parsed);
      break;
    default:
      onIdle(ctx, parsed);
  }
  return ctx.db;
}

/* ------------------------------------------------------------------ */
/* Queue                                                               */
/* ------------------------------------------------------------------ */

function presentNext(ctx: Ctx, skipId?: string): void {
  const queue = ustaadQueue(ctx.db, ctx.user.id);
  const rest = queue.filter((item) => idOf(item) !== skipId);
  const next = rest[0] ?? queue[0];
  if (!next) {
    ctx.convo.pending = null;
    say(ctx, M.queueEmpty, { tone: 'info' });
    return;
  }
  if (next.kind === 'fix') presentFix(ctx, next.record);
  else presentQuestion(ctx, next.question);
}

const idOf = (item: QueueItem): string => (item.kind === 'fix' ? item.record.id : item.question.id);

function presentFix(ctx: Ctx, record: FixRecord): void {
  ctx.convo.pending = { kind: 'review_fix', fixRecordId: record.id };
  if (record.recheck) {
    // A decided fix usually covers jobs on several brands; name the brand only when there is just one.
    const brands = new Set(jobsOfFix(ctx.db, record.id).map((job) => job.brand));
    const brand = brands.size === 1 ? [...brands][0] : undefined;
    reply(
      ctx,
      M.recheckFix,
      { machine: record.machine, brand, symptoms: record.symptoms, fix: record.fix, repeatVisits: record.recheck.repeatVisits },
      { tone: 'question', choices: yesNoChoices(), card: { type: 'review_fix', fixRecordId: record.id } },
    );
    return;
  }
  reply(
    ctx,
    M.reviewFix,
    { tech: nameOf(ctx.db, record.submittedBy), machine: record.machine, brand: record.brand, symptoms: record.symptoms, fix: record.fix },
    { tone: 'question', choices: yesNoChoices(), card: { type: 'review_fix', fixRecordId: record.id } },
  );
}

function presentQuestion(ctx: Ctx, question: Question): void {
  ctx.convo.pending = { kind: 'answer_question', questionId: question.id };
  reply(
    ctx,
    M.reviewQuestion,
    { tech: nameOf(ctx.db, question.askedBy), machine: question.machine, brand: question.brand, symptoms: question.symptoms, ruledOut: question.ruledOut ?? [] },
    { tone: 'question', card: { type: 'review_question', questionId: question.id } },
  );
}

function notify(ctx: Ctx, to: string | undefined, kind: 'answer' | 'fix_approved' | 'fix_rejected', ref: { questionId?: string; fixRecordId?: string }): void {
  if (!to || to === ctx.user.id) return;
  ctx.db.notices.push({ id: newId(ctx.db, 'notice', 'N', 3), to, at: ctx.now, kind, delivered: false, ...ref });
}

/* ------------------------------------------------------------------ */
/* New fixes                                                           */
/* ------------------------------------------------------------------ */

function onReviewFix(ctx: Ctx, pending: Extract<UstaadPending, { kind: 'review_fix' }>, parsed: Parsed): void {
  const record = ctx.db.fixes.find((f) => f.id === pending.fixRecordId) as FixRecord;
  const verdict = parsed.yes ? 'yes' : parsed.no ? 'no' : parsed.leading;

  // A re-check is settled by this decision; the repeat visits behind it are now accounted for.
  const wasRecheck = !!record.recheck;
  if (verdict === 'yes' || verdict === 'no') {
    record.reviewedRepeatVisits = repeatVisitsOfFix(ctx.db, record.id);
    delete record.recheck;
  }

  if (verdict === 'yes') {
    // Approved fixes are available to every technician from this moment.
    record.status = 'approved';
    record.decidedBy = ctx.user.id;
    record.decidedAt = ctx.now;
    if (!wasRecheck) notify(ctx, record.submittedBy, 'fix_approved', { fixRecordId: record.id });
    const tip = parsed.leading ? tidy(parsed.rest) : '';
    if (tip) {
      // "Yes, HV fuse bhi check karna": the tip came with the yes.
      record.tip = { text: tip, by: ctx.user.id, at: ctx.now };
      say(ctx, M.confirmed, { tone: 'success', card: { type: 'fix_decided', fixRecordId: record.id } });
      presentNext(ctx);
      return;
    }
    ctx.convo.pending = { kind: 'tip_window', fixRecordId: record.id };
    say(ctx, M.confirmed, { tone: 'success', card: { type: 'fix_decided', fixRecordId: record.id }, choices: nextChoice(ctx) });
    return;
  }
  if (verdict === 'no') {
    // A rejected fix stays on record as rejected and never reaches an answer.
    record.status = 'rejected';
    record.decidedBy = ctx.user.id;
    record.decidedAt = ctx.now;
    if (!wasRecheck) notify(ctx, record.submittedBy, 'fix_rejected', { fixRecordId: record.id });
    say(ctx, M.fixRejected, { tone: 'info', card: { type: 'fix_decided', fixRecordId: record.id } });
    presentNext(ctx);
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

function onTipWindow(ctx: Ctx, pending: Extract<UstaadPending, { kind: 'tip_window' }>, parsed: Parsed): void {
  // "Next", "no", "nahi": no tip for this one.
  if (ctx.turn.payload?.kind === 'next' || parsed.next || parsed.no || parsed.yes || parsed.soft || parsed.leading === 'no') {
    presentNext(ctx);
    return;
  }
  const text = tidy(ctx.turn.text);
  if (parsed.empty || !text) {
    say(ctx, M.noise, { tone: 'warning', choices: nextChoice(ctx) });
    return;
  }
  ctx.convo.pending = { kind: 'tip_confirm', fixRecordId: pending.fixRecordId, text };
  reply(ctx, M.tipConfirm, { text }, { tone: 'question', choices: yesNoChoices() });
}

function onTipConfirm(ctx: Ctx, pending: Extract<UstaadPending, { kind: 'tip_confirm' }>, parsed: Parsed): void {
  if (parsed.yes) {
    const record = ctx.db.fixes.find((f) => f.id === pending.fixRecordId);
    if (record) record.tip = { text: pending.text, by: ctx.user.id, at: ctx.now };
    say(ctx, M.confirmed, { tone: 'success', card: { type: 'fix_decided', fixRecordId: pending.fixRecordId } });
    presentNext(ctx);
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = { kind: 'tip_window', fixRecordId: pending.fixRecordId };
    say(ctx, M.tipRetry, { tone: 'info', choices: nextChoice(ctx) });
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

/* ------------------------------------------------------------------ */
/* Questions from technicians                                          */
/* ------------------------------------------------------------------ */

function onAnswerQuestion(ctx: Ctx, pending: Extract<UstaadPending, { kind: 'answer_question' }>, parsed: Parsed): void {
  if (ctx.turn.payload?.kind === 'next' || parsed.next) {
    presentNext(ctx, pending.questionId);
    return;
  }
  const text = tidy(ctx.turn.text);
  if (parsed.empty || !text) {
    say(ctx, M.noise, { tone: 'warning' });
    return;
  }
  if (parsed.yes || parsed.no || parsed.soft) {
    // A bare yes / no is not an answer: read the question again.
    const question = ctx.db.questions.find((q) => q.id === pending.questionId) as Question;
    presentQuestion(ctx, question);
    return;
  }
  // A clear "replace this part" becomes shop knowledge; anything negated or vague stays as words only.
  const fix = parsed.advice && !parsed.adviceNegated ? parsed.advice.key : undefined;
  ctx.convo.pending = { kind: 'answer_confirm', questionId: pending.questionId, text, fix };
  reply(ctx, M.answerConfirm, { text }, { tone: 'question', choices: yesNoChoices() });
}

function onAnswerConfirm(ctx: Ctx, pending: Extract<UstaadPending, { kind: 'answer_confirm' }>, parsed: Parsed): void {
  const { db, user, now } = ctx;
  if (parsed.yes) {
    const question = db.questions.find((q) => q.id === pending.questionId) as Question;
    question.status = 'answered';
    question.answer = { text: pending.text, by: user.id, at: now };
    if (pending.fix) {
      // The fix he named is approved for this fault, so a job logged with it counts at once.
      const existing = findFixRecord(db, question.machine, question.symptoms, pending.fix);
      if (existing) {
        if (existing.status === 'pending') {
          existing.status = 'approved';
          existing.decidedBy = user.id;
          existing.decidedAt = now;
        }
        if (existing.status === 'approved') question.answer.fixRecordId = existing.id;
      } else {
        const record: FixRecord = {
          id: newId(db, 'fix', 'F', 3),
          machine: question.machine,
          brand: question.brand,
          symptoms: [...question.symptoms],
          fix: pending.fix,
          status: 'approved',
          origin: 'answer',
          submittedBy: user.id,
          submittedAt: now,
          statement: pending.text,
          decidedBy: user.id,
          decidedAt: now,
          tip: { text: pending.text, by: user.id, at: now },
        };
        db.fixes.push(record);
        question.answer.fixRecordId = record.id;
      }
    }
    notify(ctx, question.askedBy, 'answer', { questionId: question.id });
    reply(ctx, M.answerSaved, { tech: nameOf(db, question.askedBy) }, { tone: 'success', card: { type: 'review_question', questionId: question.id } });
    presentNext(ctx);
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = { kind: 'answer_question', questionId: pending.questionId };
    say(ctx, M.answerRetry, { tone: 'info' });
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

/* ------------------------------------------------------------------ */
/* Idle: teaching a word works for everyone                            */
/* ------------------------------------------------------------------ */

function onIdle(ctx: Ctx, parsed: Parsed): void {
  if (parsed.newWord) {
    if (parsed.newWord.known) {
      reply(ctx, M.wordKnown, { phrase: parsed.newWord.phrase }, { tone: 'warning' });
      return;
    }
    if (!parsed.newWord.target) {
      reply(ctx, M.wordUnknownTarget, { targetText: parsed.newWord.targetText }, { tone: 'warning' });
      return;
    }
    ctx.convo.pending = { kind: 'confirm_word', phrase: parsed.newWord.phrase, target: parsed.newWord.target, origin: 'taught' };
    reply(
      ctx,
      M.wordConfirm,
      { phrase: parsed.newWord.phrase, kind: parsed.newWord.target.kind, id: parsed.newWord.target.id },
      { tone: 'question', choices: yesNoChoices() },
    );
    return;
  }
  if (ustaadQueue(ctx.db, ctx.user.id).length) {
    presentNext(ctx);
    return;
  }
  say(ctx, M.queueEmpty, { tone: 'info' });
}

function onConfirmWord(ctx: Ctx, pending: Extract<TechPending, { kind: 'confirm_word' }>, parsed: Parsed): void {
  if (parsed.yes) {
    const learned = learnWord(ctx, pending.phrase, pending.target, pending.origin);
    ctx.convo.pending = null;
    reply(
      ctx,
      M.wordSaved,
      { phrase: learned.phrase, kind: learned.target.kind, id: learned.target.id },
      { tone: 'success', card: { type: 'word', wordId: learned.id } },
    );
    if (ustaadQueue(ctx.db, ctx.user.id).length) presentNext(ctx);
    return;
  }
  if (parsed.no) {
    ctx.convo.pending = null;
    say(ctx, M.wordNotSaved, { tone: 'info' });
    if (ustaadQueue(ctx.db, ctx.user.id).length) presentNext(ctx);
    return;
  }
  say(ctx, M.yesOrNo, { tone: 'question', choices: yesNoChoices() });
}

/** Jump straight to one waiting item (a tap on the queue). */
export function ustaadOpen(source: DB, userId: string, itemId: string, now: number): DB {
  const ctx = openCtx(source, { userId, text: '', source: 'tap', now });
  if (!ctx) return source;
  const item = ustaadQueue(ctx.db, userId).find((entry) => idOf(entry) === itemId);
  if (!item) return source;
  const pending = ctx.convo.pending as AnyPending;
  const current =
    pending?.kind === 'review_fix' ? pending.fixRecordId : pending?.kind === 'answer_question' ? pending.questionId : undefined;
  if (current === itemId) return source;
  if (item.kind === 'fix') presentFix(ctx, item.record);
  else presentQuestion(ctx, item.question);
  return ctx.db;
}
