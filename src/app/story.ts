import { useSyncExternalStore } from 'react';
import { line, type LineKey } from '../dialogue/samples';
import type { DB, Lang } from '../domain/types';
import { IDS } from '../store/seed';
import { getPrefs } from '../store/prefs';
import { goScreen, resetDemoData, switchUser } from './actions';
import { openSheet, requestRecords, requestSample, seenSince, type SheetState } from './uiState';

/**
 * The guided story for the demo shop. The first eight acts:
 *
 *  1. the problem: a junior and a machine he cannot fix
 *  2. he asks by voice
 *  3. the shop's verified jobs answer, with where the answer came from
 *  4. a fault the shop has never recorded goes to the Ustaad
 *  5. the Ustaad approves a proposed fix and answers the question
 *  6. that knowledge is now the shop's
 *  7. another technician gets it later
 *  8. the job is finished by voice, and the record is made
 *
 * Then what the app does around a job:
 *
 *  9. the bill goes to the customer on WhatsApp
 * 10. how it was paid, and the part's warranty, go in the account
 * 11. a fault the shop has no record of: the two common causes first
 * 12. "it worked" puts the solved job in the records by itself
 * 13. when nobody knows: the internet (or, without its key, a plain note)
 * 14. the Ustaad looks over his technicians
 * 15. the language, text size and font, in the ⋯ menu
 *
 * Every step is the real app: a tap here only switches person, opens a
 * screen, or sends a sample line, which the conversation labels as a sample.
 * Whether an act is done is read from the records, never assumed; the person
 * can also speak or type the line themselves.
 */

export type Act =
  | 'problem' | 'ask' | 'answer' | 'gap' | 'review' | 'preserved' | 'reuse' | 'complete'
  | 'bill' | 'hisaab' | 'guided' | 'solved' | 'internet' | 'team' | 'settings';
export const ACTS: Act[] = [
  'problem', 'ask', 'answer', 'gap', 'review', 'preserved', 'reuse', 'complete',
  'bill', 'hisaab', 'guided', 'solved', 'internet', 'team', 'settings',
];

interface StoryState {
  act: number;
  /** Records made before this moment do not count towards an act. */
  since: number;
}

let story: StoryState | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startStory(fresh = true): void {
  if (fresh) resetDemoData();
  story = { act: 0, since: Date.now() };
  switchUser(IDS.rohan);
  goScreen('technician');
  emit();
}
export function stopStory(): void {
  story = null;
  emit();
}
export function goAct(act: number): void {
  if (!story) return;
  story = { ...story, act: Math.max(0, Math.min(ACTS.length, act)) };
  emit();
}
export const useStory = (): StoryState | null =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => story,
    () => story,
  );

/* ------------------------------------------------------------------ */
/* What the records say                                                */
/* ------------------------------------------------------------------ */

const after = (db: DB, userId: string, since: number) => (db.convos[userId]?.messages ?? []).filter((m) => m.at >= since);

/** The two items the Ustaad decides in act 5: the seeded proposed fix, and the question from act 4. */
const seededFix = (db: DB) => db.fixes.find((f) => f.origin === 'job' && f.submittedBy === IDS.rohan && f.machine === 'microwave' && f.fix === 'replace:hv_capacitor');
const sparkQuestion = (db: DB, since: number) =>
  db.questions.find((q) => q.askedBy === IDS.rohan && q.askedAt >= since && q.machine === 'microwave' && q.symptoms.includes('sparking'));

export function actDone(db: DB, act: Act, since: number): boolean {
  switch (act) {
    case 'problem':
      return db.currentUserId === IDS.rohan;
    case 'ask':
    case 'answer':
      return after(db, IDS.rohan, since).some((m) => m.card?.type === 'diagnosis' && m.card.diagnosis.machine === 'microwave' && !!m.card.diagnosis.group);
    case 'gap':
      return !!sparkQuestion(db, since);
    case 'review': {
      const fix = seededFix(db);
      return !!fix && fix.status !== 'pending' && sparkQuestion(db, since)?.status === 'answered';
    }
    case 'preserved':
      return getPrefs().screen === 'records' || actDone(db, 'reuse', since);
    case 'reuse':
      return after(db, IDS.imran, since).some((m) => m.card?.type === 'diagnosis' && !!m.card.diagnosis.answerQuestionId);
    case 'complete':
      return db.jobs.some((j) => j.status === 'done' && j.technicianId === IDS.rohan && (j.doneAt ?? 0) >= since && j.fix === 'replace:hv_diode');
    case 'bill':
      return seenSince('sheet:bill', since);
    case 'hisaab':
      return recentJobs(db, since).some((j) => j.payment !== undefined);
    case 'guided':
      return after(db, IDS.rohan, since).some((m) => m.card?.type === 'guide');
    case 'solved':
      return recentJobs(db, since).some((j) => !!j.solvedWith);
    case 'internet':
      return Object.values(db.convos).some((c) => c.messages.some((m) => m.at >= since && (m.card?.type === 'web_answer' || m.card?.type === 'no_record')));
    case 'team':
      return seenSince('records:technicians', since);
    case 'settings':
      return seenSince('sheet:lang', since) || seenSince('sheet:display', since);
  }
}

/** Jobs finished since the story started, newest first. */
const recentJobs = (db: DB, since: number) => db.jobs.filter((j) => j.status === 'done' && (j.doneAt ?? 0) >= since).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

/* ------------------------------------------------------------------ */
/* The next visible move in an act                                     */
/* ------------------------------------------------------------------ */

export type Move =
  | { kind: 'switch'; userId: string; name: string }
  | { kind: 'say'; text: string }
  | { kind: 'records'; section?: string }
  /** Open a sheet in the real app: the bill, the account entry, the language or text settings. */
  | { kind: 'sheet'; sheet: Exclude<SheetState, null>; what: 'bill' | 'hisaab' | 'lang' };

/** "It did not work", in the chosen language: a guided-troubleshooting round that did not fix it. */
const NOT_FIXED: Record<Lang, string> = { hinglish: 'Nahi bana', hi: 'नहीं बना', en: 'It did not work', gu: 'નથી થયું', mr: 'झाले नाही', kn: 'ಆಗಲಿಲ್ಲ' };

export function nextMove(db: DB, act: Act, since: number, lang: Lang): Move | null {
  if (actDone(db, act, since)) return null;
  const say = (key: LineKey): Move => ({ kind: 'say', text: line(key, lang) });
  const as = (id: string): Move | null => (db.currentUserId === id ? null : { kind: 'switch', userId: id, name: db.users.find((u) => u.id === id)?.name ?? '' });
  const pending = (id: string) => (db.convos[id]?.pending as { kind?: string } | null)?.kind;
  switch (act) {
    case 'problem':
      return as(IDS.rohan);
    case 'ask':
    case 'answer':
      return as(IDS.rohan) ?? say('ask');
    case 'gap':
      if (as(IDS.rohan)) return as(IDS.rohan);
      // No record: two rounds of guided troubleshooting that do not fix it, then the offer to ask the Ustaad.
      if (pending(IDS.rohan) === 'guide') {
        const stage = (db.convos[IDS.rohan]?.pending as { stage?: string } | null)?.stage;
        return { kind: 'say', text: stage === 'probe' ? 'No' : NOT_FIXED[lang] };
      }
      return pending(IDS.rohan) === 'confirm_escalate' ? { kind: 'say', text: 'Yes' } : say('sparking');
    case 'review': {
      if (as(IDS.ramesh)) return as(IDS.ramesh);
      const p = pending(IDS.ramesh);
      if (p === 'review_fix' || p === 'answer_confirm' || p === 'tip_confirm') return { kind: 'say', text: 'Yes' };
      if (p === 'tip_window') return say('next');
      if (p === 'answer_question') return say('answer');
      return null;
    }
    case 'preserved':
      return { kind: 'records' };
    case 'reuse':
      return as(IDS.imran) ?? say('sparking');
    case 'complete':
      if (as(IDS.rohan)) return as(IDS.rohan);
      return pending(IDS.rohan) === 'confirm_job' ? { kind: 'say', text: 'Yes' } : say('job');
    case 'bill':
    case 'hisaab': {
      const job = recentJobs(db, since)[0] ?? db.jobs.filter((j) => j.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))[0];
      if (!job) return null;
      return act === 'bill' ? { kind: 'sheet', sheet: { type: 'bill', jobId: job.id }, what: 'bill' } : { kind: 'sheet', sheet: { type: 'hisaab', jobId: job.id }, what: 'hisaab' };
    }
    case 'guided':
      if (as(IDS.rohan)) return as(IDS.rohan);
      return say('plate');
    case 'solved': {
      if (as(IDS.rohan)) return as(IDS.rohan);
      const p = pending(IDS.rohan);
      if (p === 'solved_which') return say('coupler');
      if (p === 'solved_amount') return say('amount');
      return p === 'guide' ? say('worked') : say('plate');
    }
    case 'internet':
      if (as(IDS.rohan)) return as(IDS.rohan);
      return say('smell');
    case 'team':
      return as(IDS.ramesh) ?? { kind: 'records', section: 'technicians' };
    case 'settings':
      return { kind: 'sheet', sheet: { type: 'lang' }, what: 'lang' };
  }
}

export function runMove(move: Move): void {
  if (move.kind === 'switch') switchUser(move.userId);
  else if (move.kind === 'sheet') openSheet(move.sheet);
  else if (move.kind === 'records') {
    requestRecords(move.section ?? 'knowledge');
    goScreen('records');
  } else {
    // Make sure the screen with the conversation is open, then send the line as a labelled sample.
    const screen = getPrefs().screen;
    if (screen === 'records' || screen === 'setup') goScreen('technician');
    requestSample(move.text);
  }
}
