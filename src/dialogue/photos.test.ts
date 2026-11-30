import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { technicianPhotoResult } from './photos';
import { technicianEnter, technicianTurn } from './technician';
import { pastGuide } from './testkit';
import { ustaadEnter, ustaadTurn } from './ustaad';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);
const tech = (db: DB, text: string, payload?: Payload, photos = false): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: payload ? 'tap' : 'typed', payload, photos, now: tick() });
const ust = (db: DB, text: string): DB => ustaadTurn(db, { userId: IDS.ramesh, text, source: 'typed', now: tick() });
const msgs = (db: DB, id: string = IDS.rohan): Message[] => db.convos[id].messages;
const said = (db: DB, id: string = IDS.rohan): string => (msgs(db, id).at(-1) as Message).text;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQ==';

/** The sparking question asked after the guide, answered by Rameshbhai, and delivered to Rohan. */
function answered(): DB {
  let db = pastGuide(tech(createSeed(NOW), 'IFB microwave mein sparking'), IDS.rohan, tick);
  db = tech(db, 'yes');
  db = ustaadEnter(db, IDS.ramesh, tick());
  db = ust(ust(db, 'yes'), 'next'); // the seeded fix first
  db = ust(ust(db, 'Mica sheet jal gayi hogi, badal do'), 'yes');
  return technicianEnter(db, IDS.rohan, tick());
}

describe('after the Ustaad answers', () => {
  it('his answer asks whether it fixed it', () => {
    const db = answered();
    expect(said(db)).toMatch(/Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do\.$/);
    expect(msgs(db).at(-1)?.choices?.map((c) => c.payload.kind)).toEqual(['web_worked', 'web_failed']);
    expect(pending(db)).toMatchObject({ kind: 'after_answer' });
  });

  it('it worked: the solved job goes into the records by itself', () => {
    const db = tech(answered(), 'Kaam ban gaya', { kind: 'web_worked' });
    // His answer named the part (mica sheet), so nothing needs asking: it is saved at once.
    expect(said(db)).toBe('Record mein daal diya (Ustaad ke jawab se). Kitna paisa liya? Baad mein bhi daal sakte ho.');
    expect(db.jobs.find((j) => j.solvedWith === 'ustaad')).toMatchObject({ status: 'done', machine: 'microwave', symptoms: ['sparking'], fix: 'replace:mica_sheet' });
  });

  it('it did not: photos are asked for, then the question goes back to the Ustaad with them', () => {
    let db = tech(answered(), 'Nahi bana', { kind: 'web_failed' });
    expect(said(db)).toMatch(/^Theek hai\. Machine aur kharab hisse ki 2-3 saaf photo lo/);
    expect(pending(db)).toMatchObject({ kind: 'after_answer', needPhotos: true });
    db.questions[0].photos = [PHOTO, PHOTO];
    db = tech(db, 'Photo bhej di', { kind: 'photos_added' });
    // No key: no AI reading; the photos go to the Ustaad as they are.
    expect(msgs(db).at(-2)?.text).toMatch(/^Photo ki AI jaanch is app mein chalu nahi hai/);
    expect(said(db)).toBe('Rameshbhai ko dobara bhej diya, 2 photo ke saath, aur ye bhi ki unki baat se kaam nahi bana. Jawab aane tak part mat badlo.');
    expect(db.questions[0]).toMatchObject({ status: 'pending', followUps: [{ kind: 'not_fixed', answer: 'Mica sheet jal gayi hogi, badal do' }] });
    // Rameshbhai has it again, with the photos.
    const ramesh = ustaadEnter(db, IDS.ramesh, tick());
    expect(said(ramesh, IDS.ramesh)).toMatch(/^Rohan ka sawaal: IFB microwave mein sparking/);
  });

  it('with photo analysis on: the photos are looked at, what they show is said and goes to the Ustaad', () => {
    let db = tech(answered(), 'Nahi bana', { kind: 'web_failed' });
    db.questions[0].photos = [PHOTO];
    db = tech(db, 'Photo bhej di', { kind: 'photos_added' }, true);
    expect(said(db)).toBe('Photo dekh raha hoon…');
    const check = pending(db);
    if (check?.kind !== 'photo_check') throw new Error('no check');
    db = technicianPhotoResult(db, IDS.rohan, check.id, { status: 'ok', text: 'Waveguide cover par jalne ka kaala nishaan dikh raha hai.' }, tick());
    expect(msgs(db).at(-2)?.text).toBe('Photo dekh kar (AI ki jaanch, shop ka record nahi): Waveguide cover par jalne ka kaala nishaan dikh raha hai.');
    expect(db.questions[0].followUps?.[0]).toMatchObject({ kind: 'photo_check', text: 'Waveguide cover par jalne ka kaala nishaan dikh raha hai.' });
    expect(db.questions[0].status).toBe('pending');
  });

  it('a failed check still sends the photos on, and says so', () => {
    let db = tech(answered(), 'Nahi bana', { kind: 'web_failed' });
    db.questions[0].photos = [PHOTO];
    db = tech(db, 'Photo bhej di', { kind: 'photos_added' }, true);
    const check = pending(db);
    if (check?.kind !== 'photo_check') throw new Error('no check');
    db = technicianPhotoResult(db, IDS.rohan, check.id, { status: 'error' }, tick());
    expect(msgs(db).at(-2)?.text).toBe('Photo ki jaanch abhi nahi ho payi, isliye photo seedhe Ustaad ko jaayengi.');
    expect(db.questions[0].status).toBe('pending');
  });

  it('"send without photos" sends it back at once', () => {
    let db = tech(answered(), 'Nahi bana', { kind: 'web_failed' });
    db = tech(db, 'Bina photo ke bhejo', { kind: 'escalate' });
    expect(said(db)).toBe('Rameshbhai ko dobara bhej diya, aur ye bhi ki unki baat se kaam nahi bana. Jawab aane tak part mat badlo.');
  });
});
