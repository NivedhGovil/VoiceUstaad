import { useSyncExternalStore } from 'react';
import { line, type LineKey } from '../dialogue/samples';
import type { DB, Lang } from '../domain/types';
import { IDS } from '../store/seed';
import { getPrefs } from '../store/prefs';
import { goScreen, resetDemoData, switchUser } from './actions';
import { requestRecords, requestSample } from './uiState';

/**
 * The guided story for the demo shop, in eight acts:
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
 * Every step is the real app: a tap here only switches person, opens a
 * screen, or sends a sample line, which the conversation labels as a sample.
 * Whether an act is done is read from the records, never assumed; the person
 * can also speak or type the line themselves.
 */

export type Act = 'problem' | 'ask' | 'answer' | 'gap' | 'review' | 'preserved' | 'reuse' | 'complete';
export const ACTS: Act[] = ['problem', 'ask', 'answer', 'gap', 'review', 'preserved', 'reuse', 'complete'];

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
  }
}

/* ------------------------------------------------------------------ */
/* The next visible move in an act                                     */
/* ------------------------------------------------------------------ */

export type Move =
  | { kind: 'switch'; userId: string; name: string }
  | { kind: 'say'; text: string }
  | { kind: 'records' };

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
  }
}

export function runMove(move: Move): void {
  if (move.kind === 'switch') switchUser(move.userId);
  else if (move.kind === 'records') {
    requestRecords('knowledge');
    goScreen('records');
  } else {
    // Make sure the screen with the conversation is open, then send the line as a labelled sample.
    const screen = getPrefs().screen;
    if (screen === 'records' || screen === 'setup') goScreen('technician');
    requestSample(move.text);
  }
}
