import { describe, expect, it } from 'vitest';
import type { DB, Message, Payload, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { technicianSendResult, whatsappNumber } from './send';
import { technicianTurn } from './technician';

const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tick = () => (clock += 1000);
type Opts = { messaging?: boolean; payload?: Payload; userId?: string };
const tech = (db: DB, text: string, o: Opts = {}): DB =>
  technicianTurn(db, { userId: o.userId ?? IDS.rohan, text, source: o.payload ? 'tap' : 'typed', payload: o.payload, messaging: o.messaging ?? true, now: tick() });
const last = (db: DB, userId: string = IDS.rohan): Message => db.convos[userId].messages.at(-1) as Message;
const said = (db: DB, userId: string = IDS.rohan): string => last(db, userId).text;
const pending = (db: DB, userId: string = IDS.rohan) => db.convos[userId].pending as TechPending | null;

/** The demo shop, with the owner's number saved and one finished job of ₹350 for Rohan. */
function shop(): DB {
  const db = createSeed(NOW);
  const owner = db.users.find((u) => u.id === IDS.owner)!;
  owner.phone = '98765 43210';
  const mine = db.jobs.filter((j) => j.status === 'done' && j.technicianId === IDS.rohan);
  for (const j of mine) if (j.amount === 350) j.amount = 351;
  const job = mine[0];
  job.amount = 350;
  job.doneAt = NOW - 3600_000;
  return db;
}
const the350 = (db: DB) => db.jobs.find((j) => j.technicianId === IDS.rohan && j.amount === 350)!;

describe('"send that record to the owner with the receipt"', () => {
  it('finds the ₹350 job, names the owner, and asks before sending', () => {
    const db = tech(shop(), 'machine and the bill came out to be 350 rupees, send that record to the owner with a copy of the receipt');
    const job = the350(db);
    expect(pending(db)).toMatchObject({ kind: 'confirm_send', send: { to: IDS.owner, jobId: job.id, amount: 350 } });
    expect(said(db)).toMatch(/^Hasmukhbhai ko WhatsApp par bhejun: .+, ₹350, bill VU-\d+, receipt ke saath\? Yes ya no\?$/);
    expect(last(db).card).toMatchObject({ type: 'send', status: 'confirm', jobId: job.id, to: IDS.owner });
    // Nothing has been sent, or marked as sent.
    expect(job.sent).toBeUndefined();
  });

  it('understands the owner by name, also said as two words ("Hasmukh Bhai")', () => {
    const db = tech(shop(), '350 wala record Hasmukh Bhai ko bhejo receipt ke saath');
    expect(pending(db)).toMatchObject({ kind: 'confirm_send', send: { to: IDS.owner } });
  });

  it('"yes" hands the record and receipt to the sender; only WhatsApp\'s acceptance is called sent', () => {
    let db = tech(shop(), 'send the 350 receipt to the owner');
    db = tech(db, 'Yes');
    const p = pending(db);
    expect(p).toMatchObject({ kind: 'sending' });
    if (p?.kind !== 'sending') throw new Error('not sending');
    expect(p.request.to).toBe('919876543210');
    expect(p.request.text).toMatch(/^Job record, Rohan ki taraf se/);
    expect(p.request.text).toContain('₹350');
    expect(p.request.receipt.filename).toMatch(/^receipt-VU-\d+\.txt$/);
    expect(said(db)).toBe('Hasmukhbhai ko bhej raha hoon…');

    const ok = technicianSendResult(db, IDS.rohan, p.id, { status: 'ok', messageIds: ['wamid.A', 'wamid.B'] }, tick());
    expect(said(ok)).toMatch(/^WhatsApp ne le liya: record aur receipt Hasmukhbhai ko bheje gaye \(2 message\)/);
    expect(the350(ok).sent).toEqual([expect.objectContaining({ to: IDS.owner, by: IDS.rohan, channel: 'whatsapp', messages: 2 })]);

    const closed = technicianSendResult(db, IDS.rohan, p.id, { status: 'error', reason: 'window_closed', sent: 1 }, tick());
    expect(said(closed)).toMatch(/^Nahi bheja gaya\. WhatsApp aise message tabhi deta hai .*24 ghante.* Record wala message chala gaya, receipt nahi gayi\.$/);
    expect(the350(closed).sent).toBeUndefined();
  });

  it('"no" sends nothing', () => {
    let db = tech(shop(), 'send the 350 receipt to the owner');
    db = tech(db, 'No');
    expect(pending(db)).toBeNull();
    expect(said(db)).toBe('Theek hai, kuch nahi badla.');
  });

  it('without WhatsApp keys it says so, sends nothing, and offers a link to send it by hand', () => {
    const db = tech(shop(), 'send the 350 receipt to the owner', { messaging: false });
    expect(pending(db)).toBeNull();
    expect(said(db)).toMatch(/WhatsApp bhejne ki key set nahi hai \(WHATSAPP_TOKEN\), isliye maine kuch nahi bheja/);
    const card = last(db).card;
    expect(card).toMatchObject({ type: 'send', status: 'not_set_up' });
    expect(card?.type === 'send' && card.share).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
  });

  it('without the owner\'s number it says what is missing and sends nothing', () => {
    const db0 = shop();
    db0.users.find((u) => u.id === IDS.owner)!.phone = undefined;
    db0.shop.phone = undefined;
    const db = tech(db0, 'send the 350 receipt to the owner');
    expect(said(db)).toBe('Hasmukhbhai ka phone number shop mein saved nahi hai, isliye kuch nahi bheja. Settings mein People par jaakar number daalo.');
    expect(pending(db)).toBeNull();
  });

  it('when the amount fits jobs on several machines, it asks only for the machine and keeps the rest', () => {
    const db0 = shop();
    const other = db0.jobs.find((j) => j.status === 'done' && j.technicianId === IDS.rohan && j.machine !== the350(db0).machine)!;
    other.amount = 350;
    let db = tech(db0, 'send the 350 receipt to the owner');
    expect(pending(db)).toMatchObject({ kind: 'send_which_job', send: { to: IDS.owner, amount: 350 } });
    expect(said(db)).toBe('Hasmukhbhai ko ₹350 wala record bhejna hai. Kaunsi machine thi? Baaki yaad hai.');
    db = tech(db, '', { payload: { kind: 'machine', id: other.machine as string } });
    expect(pending(db)).toMatchObject({ kind: 'confirm_send', send: { jobId: other.id, amount: 350, to: IDS.owner } });
  });

  it('a repair and the send in one line: the job is saved first, then the send is read back', () => {
    let db = tech(shop(), 'LG microwave HV diode badla 900 rupaye, receipt malik ko bhejo');
    // The usual job read-back comes first.
    for (let i = 0; i < 4 && pending(db)?.kind !== 'confirm_job'; i++) db = tech(db, '', { payload: { kind: 'skip' } });
    expect(pending(db)?.kind).toBe('confirm_job');
    db = tech(db, 'Yes');
    expect(pending(db)).toMatchObject({ kind: 'confirm_send', send: { to: IDS.owner } });
    expect(said(db)).toMatch(/₹900/);
  });

  it('a send interrupted by a closed page is never reported as sent', () => {
    let db = tech(shop(), 'send the 350 receipt to the owner');
    db = tech(db, 'Yes');
    const p = pending(db);
    if (p?.kind !== 'sending') throw new Error('not sending');
    db = technicianSendResult(db, IDS.rohan, p.id, { status: 'error', reason: 'interrupted', sent: 0 }, tick());
    expect(said(db)).toMatch(/pata nahi ki gaya ya nahi/);
    expect(the350(db).sent).toBeUndefined();
  });

  it('works in the other languages too', () => {
    const db0 = shop();
    db0.users.find((u) => u.id === IDS.rohan)!.lang = 'mr';
    const db = tech(db0, '350 ची पावती मालकांना पाठवा');
    expect(pending(db)?.kind).toBe('confirm_send');
    expect(said(db)).toMatch(/^Hasmukhbhai यांना WhatsApp वर पाठवू: .+ पावतीसह\?/);
  });

  it('reads Indian numbers the way WhatsApp needs them', () => {
    const db = shop();
    expect(whatsappNumber('098765 43210', db)).toBe('919876543210');
    expect(whatsappNumber('+44 7700 900123', db)).toBe('447700900123');
    expect(whatsappNumber('12345', db)).toBeUndefined();
  });
});

describe('"drum was not working so we change the drum loop, is solid working"', () => {
  it('reads a fault at the drum, does not take "drum loop" as a part, and asks which part was replaced', () => {
    let db = tech(createSeed(NOW), 'washing machine drum was not working so we change the drum loop is solid working');
    expect(said(db)).toBe('Drum ki dikkat samjha. "drum loop" naam ka part mere paas nahi hai, isliye use part nahi maana. Kya badla: belt, bearing, motor, ya kuch aur? Bolo ya dabao.');
    // The vague "not working" is not turned into "not spinning".
    expect(pending(db)).toMatchObject({ kind: 'job_missing', field: 'fix', draft: { machine: 'washing_machine', symptoms: [] } });
    db = tech(db, '', { payload: { kind: 'part', id: 'belt' } });
    // The job goes on with the part the technician chose; nothing is saved without the usual read-back.
    expect(JSON.stringify(pending(db))).toContain('replace:belt');
  });

  it('a drum that is only "not working" gets the question which fault it is', () => {
    const db = tech(createSeed(NOW), 'washing machine ka drum kaam nahi kar raha');
    expect(said(db)).toMatch(/^Drum ki dikkat samjha, par kaunsi\?/);
    expect(pending(db)).toMatchObject({ kind: 'clarify_symptom', query: { machine: 'washing_machine', symptoms: [] } });
  });

  it('"drum nahi ghoom raha" already says what is wrong, and is answered as before', () => {
    const db = tech(createSeed(NOW), 'washing machine ka drum nahi ghoom raha');
    expect(said(db)).not.toMatch(/^Drum ki dikkat samjha/);
  });
});
