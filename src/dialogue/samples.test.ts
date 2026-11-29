import { describe, expect, it } from 'vitest';
import type { DB, Lang, Message } from '../domain/types';
import { buildLexicon } from '../nlu/lexindex';
import { parse } from '../nlu/parse';
import { createSeed, IDS } from '../store/seed';
import { line, LINES, samplesFor, type LineKey } from './samples';
import { technicianTurn } from './technician';
import { ustaadEnter, ustaadTurn } from './ustaad';
import { pastGuide } from './testkit';

/** Every sample button must do what it says, in each of the six languages. */

const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];

const NOW = Date.UTC(2026, 10, 28, 9, 0, 0);
let clock = NOW;

const seedIn = (lang: Lang): DB => {
  const db = createSeed(NOW);
  for (const user of db.users) user.lang = lang;
  return db;
};
// Through the guided troubleshooting to the Ustaad offer, as before it existed (testkit.ts).
const tech = (db: DB, text: string): DB => pastGuide(technicianTurn(db, { userId: IDS.rohan, text, source: 'sample', now: (clock += 1000) }), IDS.rohan, () => (clock += 1000));
const ust = (db: DB, text: string): DB => ustaadTurn(db, { userId: IDS.ramesh, text, source: 'sample', now: (clock += 1000) });
const last = (db: DB, userId: string = IDS.rohan): Message => db.convos[userId].messages.at(-1) as Message;
const pendingKind = (db: DB, userId: string = IDS.rohan) => db.convos[userId].pending?.kind;

describe.each(LANGS)('sample lines in %s', (lang) => {
  it('the question, then "the diode is fine"', () => {
    let db = tech(seedIn(lang), line('ask', lang));
    const card = last(db).card;
    if (card?.type !== 'diagnosis') throw new Error('expected a diagnosis');
    expect(card.diagnosis.group).toEqual({ kind: 'brand', id: 'lg' });
    expect(card.diagnosis.fixes.map((f) => f.count)).toEqual([9, 2]);
    db = tech(db, line('diodeOk', lang));
    expect(db.convos[IDS.rohan].lastDiagnosis?.ruledOut).toEqual(['replace:hv_diode']);
    expect(last(db).text).toMatch(/11/);
  });

  it('the vague line asks the either-or question, and both answers work', () => {
    const asked = tech(seedIn(lang), line('vague', lang));
    expect(pendingKind(asked)).toBe('clarify_symptom');
    expect(last(tech(asked, line('litNoHeat', lang))).card?.type).toBe('diagnosis');
    expect(last(tech(asked, line('displayOff', lang))).card?.type).toBe('diagnosis');
  });

  it('sparking has no record and offers the Ustaad', () => {
    const db = tech(seedIn(lang), line('sparking', lang));
    expect(pendingKind(db)).toBe('confirm_escalate');
    // No fix is offered: only a card saying the shop has no verified record.
    expect(last(db).card).toMatchObject({ type: 'no_record' });
  });

  it('the job line is read back for Mrs Shah at ₹350', () => {
    const db = tech(seedIn(lang), line('job', lang));
    const pending = db.convos[IDS.rohan].pending;
    if (pending?.kind !== 'confirm_job') throw new Error(`expected confirm_job, got ${pending?.kind}`);
    expect(pending.draft).toMatchObject({ machine: 'microwave', brand: 'lg', fix: 'replace:hv_diode', amount: 350, symptoms: ['not_heating'] });
    expect(pending.draft.customer?.name).toBe('Shah');
    expect(last(db).text).toContain('₹350');
  });

  it('the large amount is checked', () => {
    const db = tech(seedIn(lang), line('jobBig', lang));
    expect(pendingKind(db)).toBe('confirm_amount');
    expect(last(db).text).toContain('₹3,500');
    expect(last(db).text).toContain('₹350');
  });

  it('a new word is confirmed before it is kept', () => {
    let db = tech(seedIn(lang), line('newWord', lang));
    expect(pendingKind(db)).toBe('confirm_word');
    expect(db.words).toHaveLength(0);
    db = tech(db, 'Yes');
    expect(db.words[0]).toMatchObject({ phrase: 'pankho', target: { kind: 'machine', id: 'fan' } });
  });

  it('"megnetron" is checked, then remembered', () => {
    let db = tech(seedIn(lang), line('unsure', lang));
    expect(pendingKind(db)).toBe('confirm_word');
    db = tech(db, 'Yes');
    expect(db.words[0]).toMatchObject({ phrase: 'megnetron', target: { kind: 'part', id: 'magnetron' } });
    const pending = db.convos[IDS.rohan].pending;
    if (pending?.kind !== 'confirm_job') throw new Error(`expected confirm_job, got ${pending?.kind}`);
    expect(pending.draft).toMatchObject({ brand: 'samsung', fix: 'replace:magnetron', amount: 2400 });
  });

  it('Gujarati and English phrasing give the scripted answer', () => {
    for (const key of ['gujarati', 'english'] as const) {
      const card = last(tech(seedIn(lang), line(key, lang))).card;
      if (card?.type !== 'diagnosis') throw new Error('expected a diagnosis');
      expect(card.diagnosis.total).toBe(11);
    }
  });

  it('noise twice switches to tap buttons', () => {
    let db = tech(seedIn(lang), line('noise', lang));
    expect(db.convos[IDS.rohan].tapMode).toBe(false);
    db = tech(db, line('noise', lang));
    expect(db.convos[IDS.rohan].tapMode).toBe(true);
    expect(last(db).choices?.length).toBeGreaterThan(5);
  });

  it("the Ustaad's tip and answer samples are saved on yes", () => {
    let db = tech(seedIn(lang), line('sparking', lang));
    db = tech(db, 'Yes');
    db = ustaadEnter(db, IDS.ramesh, (clock += 1000));
    db = ust(db, 'Yes');
    db = ust(db, line('tip', lang));
    expect(pendingKind(db, IDS.ramesh)).toBe('tip_confirm');
    db = ust(db, 'Yes');
    expect(db.fixes.find((f) => f.fix === 'replace:hv_capacitor')?.tip?.text).toBe(line('tip', lang));
    expect(pendingKind(db, IDS.ramesh)).toBe('answer_question');
    db = ust(db, line('answer', lang));
    const pending = db.convos[IDS.ramesh].pending;
    if (pending?.kind !== 'answer_confirm') throw new Error('expected answer_confirm');
    // "replace the mica sheet" is a clear fix, so it becomes shop knowledge on yes.
    expect(pending.fix).toBe('replace:mica_sheet');
    db = ust(db, 'Yes');
    expect(db.questions[0].status).toBe('answered');
    expect(db.fixes.some((f) => f.fix === 'replace:mica_sheet' && f.status === 'approved' && f.origin === 'answer')).toBe(true);
  });

  it('offers samples that fit what the app is waiting for', () => {
    const db = seedIn(lang);
    const rohan = db.users.find((u) => u.id === IDS.rohan)!;
    expect(samplesFor(db, rohan, db.convos[IDS.rohan])[0]).toBe(line('ask', lang));
    const asked = tech(db, line('job', lang));
    expect(samplesFor(asked, rohan, asked.convos[IDS.rohan])).toEqual(['Yes', 'No', line('haan', lang), line('hmm', lang)]);
  });
});

/** What a line means to the parser, without the words it was said in. */
const meaning = (text: string, allowBareAmount: boolean) => {
  const r = parse(text, buildLexicon('appliance', []), { allowBareAmount });
  return {
    machine: r.machine,
    brand: r.brand,
    symptoms: [...r.symptoms].sort(),
    parts: [...r.parts].sort(),
    fix: r.fix?.key,
    doneAction: r.doneAction,
    advice: r.advice?.key,
    partStatus: r.partStatus,
    amount: r.amount,
    yes: r.yes,
    no: r.no,
    soft: r.soft,
    cancel: r.cancel,
    next: r.next,
    field: r.field,
    newWord: r.newWord && { phrase: r.newWord.phrase, target: r.newWord.target },
    unsure: r.unsure,
  };
};

describe('every sample line means the same in all six languages', () => {
  const keys = Object.keys(LINES) as LineKey[];
  it.each(keys.flatMap((key) => LANGS.filter((lang) => lang !== 'hinglish').map((lang) => [key, lang] as const)))('%s in %s', (key, lang) => {
    const reference = meaning(line(key, 'hinglish'), true);
    expect(meaning(line(key, lang), true), line(key, lang)).toEqual(reference);
  });

  it('each language has its own line where the words differ', () => {
    for (const lang of ['gu', 'mr', 'kn'] as const) {
      expect(line('ask', lang)).not.toBe(line('ask', 'hinglish'));
      expect(line('job', lang)).not.toBe(line('job', 'hinglish'));
    }
    // The Hinglish, Hindi and English lines are unchanged.
    expect(line('job', 'hinglish')).toBe('LG microwave, heating issue, HV diode badla, 350 rupaye.');
    expect(line('job', 'hi')).toBe('LG माइक्रोवेव, हीटिंग इशू, HV डायोड बदला, 350 रुपये।');
  });
});
