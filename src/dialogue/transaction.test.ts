import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message, TechPending } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { technicianSendResult } from './send';
import { technicianTurn } from './technician';

/*
 * "Customer's TV was broken, I replaced the LCD display, 5000 rupees, send the receipt to
 * 98765 43210": the TV job in this line is read back and saved, and its own bill goes to that
 * number. Before, the line skipped the job and sent the bill of an earlier job.
 */
const NOW = Date.UTC(2026, 10, 30, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, messaging = false): DB => technicianTurn(db, { userId: IDS.rohan, text, source: 'mic', now: (clock += 1000), messaging });
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;
const pending = (db: DB) => db.convos[IDS.rohan].pending as TechPending | null;
const LINE = 'customer TV was broken, I replaced the LCD display, 5000 rupees, send the receipt to 98765 43210';

describe('a job and its bill in one line', () => {
  afterEach(() => setDeviceLang(undefined));

  it('saves the TV job with the LCD display and ₹5,000, and says plainly that WhatsApp is not set up', () => {
    setDeviceLang('en');
    const before = createSeed(NOW);
    let db = tech(before, LINE);
    expect(last(db).text).not.toMatch(/microwave/i);
    // A bill to send is not held up by the optional "what was the fault?" question.
    expect(last(db).text).toMatch(/^TV, replaced display panel, bill ₹5,000\. Yes or no\?$/);
    db = tech(db, 'yes');
    const job = db.jobs.at(-1);
    expect(db.jobs).toHaveLength(before.jobs.length + 1);
    expect(job).toMatchObject({ status: 'done', machine: 'tv', fix: 'replace:display_panel', part: 'display_panel', amount: 5000, customer: { phone: '919876543210' } });
    expect(last(db).text).toMatch(/^The bill for TV is ready\. Key not set \(WHATSAPP_TOKEN\)/);
    expect(job?.sent).toBeUndefined();
  });

  it('with WhatsApp set up: asks before sending this job, sends it, and keeps what WhatsApp accepted', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'The customer brought a Samsung TV yesterday because the screen was blank. I checked it today, replaced the LCD display, charged 5000 rupees, and send the receipt to 9876543210.', true);
    expect(pending(db)).toMatchObject({ kind: 'confirm_job', draft: { machine: 'tv', brand: 'samsung', symptoms: ['no_picture'], fix: 'replace:display_panel', amount: 5000 } });
    db = tech(db, 'yes', true);
    const job = db.jobs.at(-1);
    expect(pending(db)).toMatchObject({ kind: 'confirm_send', send: { toNumber: '919876543210', jobId: job?.id } });
    expect(last(db).text).toContain('Samsung TV, ₹5,000');
    db = tech(db, 'yes', true);
    const sending = pending(db) as Extract<TechPending, { kind: 'sending' }>;
    expect(sending.kind).toBe('sending');
    expect(sending.request.to).toBe('919876543210');
    expect(sending.request.fields).toMatchObject({ amount: '₹5,000', billNo: job?.billNo });
    db = technicianSendResult(db, IDS.rohan, sending.id, { status: 'ok', messageIds: ['wamid.HBgAx', 'wamid.HBgBx'] }, (clock += 1000));
    const sent = db.jobs.find((j) => j.id === job?.id)?.sent;
    expect(sent).toHaveLength(1);
    expect(sent?.[0]).toMatchObject({ to: '919876543210', ids: ['wamid.HBgAx', 'wamid.HBgBx'], status: 'accepted' });

    // Said again: it already went, so nothing is sent unless asked again.
    db = tech(db, 'send the receipt to 98765 43210', true);
    expect(last(db).text).toMatch(/already went to \+91 98765 43210/);
    db = tech(db, 'no', true);
    expect(db.jobs.find((j) => j.id === job?.id)?.sent).toHaveLength(1);
  });

  it('a refused send is kept on the job, and never called sent', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Samsung TV no picture, replaced the LCD display, 5000 rupees, send the bill to 98765 43210', true);
    db = tech(db, 'yes', true);
    db = tech(db, 'yes', true);
    const sending = pending(db) as Extract<TechPending, { kind: 'sending' }>;
    db = technicianSendResult(db, IDS.rohan, sending.id, { status: 'error', reason: 'window_closed', sent: 0 }, (clock += 1000));
    const job = db.jobs.find((j) => j.id === sending.send.jobId);
    expect(job?.sent).toBeUndefined();
    expect(job?.sendFailed).toMatchObject({ to: '919876543210', reason: 'window_closed' });
    expect(last(db).text).toMatch(/^It was not sent\./);
  });

  it('the same job said again soon after is caught as a duplicate', () => {
    setDeviceLang('en');
    let db = tech(createSeed(NOW), 'Samsung TV no picture, replaced the LCD display, 5000 rupees');
    db = tech(db, 'yes');
    const count = db.jobs.length;
    db = tech(db, 'Samsung TV no picture, replaced the LCD display, 5000 rupees');
    expect(pending(db)?.kind).toBe('confirm_duplicate');
    db = tech(db, 'no');
    expect(db.jobs).toHaveLength(count);
  });

  it('"paanch hazaar" and "display badal diya" are ₹5,000 and the display panel', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'TV ka display badal diya, picture nahi aa rahi thi, paanch hazaar rupaye');
    expect(pending(db)).toMatchObject({ kind: 'confirm_job', draft: { machine: 'tv', fix: 'replace:display_panel', amount: 5000 } });
  });
});

describe('a part sold over the counter', () => {
  afterEach(() => setDeviceLang(undefined));

  it('is a sale: billed and counted in the accounts, with no fault asked and no shop knowledge made', () => {
    setDeviceLang('en');
    const before = createSeed(NOW);
    let db = tech(before, 'sold an LCD display for a TV, 5000 rupees');
    expect(last(db).text).toBe('TV, sold display panel, bill ₹5,000. Yes or no?');
    db = tech(db, 'yes');
    const job = db.jobs.at(-1);
    expect(job).toMatchObject({ status: 'done', fix: 'sell:display_panel', amount: 5000 });
    expect(job?.fixRecordId).toBeUndefined();
    expect(db.fixes).toHaveLength(before.fixes.length);
  });

  it('"sold and fitted" in one line is a repair', () => {
    setDeviceLang('en');
    const db = tech(createSeed(NOW), 'TV had no picture, sold and replaced the LCD display, 5000 rupees');
    expect(pending(db)).toMatchObject({ kind: 'confirm_job', draft: { fix: 'replace:display_panel' } });
  });
});
