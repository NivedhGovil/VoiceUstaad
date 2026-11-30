import { afterEach, describe, expect, it } from 'vitest';
import type { DB, Message } from '../domain/types';
import { createSeed, IDS } from '../store/seed';
import { setDeviceLang } from './core';
import { phoneIn } from './send';
import { technicianTurn } from './technician';

/* "Send to 9902359757" after a job: the bill goes to that number (reported from the live app). */
const NOW = Date.UTC(2026, 10, 29, 6, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string, messaging = false): DB =>
  technicianTurn(db, { userId: IDS.rohan, text, source: 'typed', messaging, now: (clock += 1000) });
const last = (db: DB): Message => db.convos[IDS.rohan].messages.at(-1) as Message;

function jobDone(): DB {
  let db = tech(createSeed(NOW), 'microwave garam nahi ho raha, HV diode badla, 350 rupaye');
  db = tech(db, 'yes');
  expect(last(db).card?.type).toBe('job_done');
  return db;
}

describe('the bill to a phone number', () => {
  afterEach(() => setDeviceLang(undefined));

  it('reads a mobile number in any common form, and nothing else', () => {
    for (const t of ['send to 9902359757', 'bill +91 99023 59757 par bhejo', '09902359757 pe bhejo', '99023-59757']) expect(phoneIn(t), t).toBe('9902359757');
    for (const t of ['350 rupaye', 'model 1234567890', 'U4 error', '12345']) expect(phoneIn(t), t).toBeUndefined();
  });

  it('without the WhatsApp key: "Key not set", nothing sent, a WhatsApp link to that number with the bill filled in', () => {
    setDeviceLang('en');
    const db = tech(jobDone(), 'send to 9902359757');
    const m = last(db);
    expect(m.text).toMatch(/^The bill for .*microwave is ready\. Key not set \(WHATSAPP_TOKEN\)/);
    expect(m.card).toMatchObject({ type: 'send', status: 'not_set_up', toNumber: '+91 99023 59757' });
    const share = (m.card as { share?: string }).share ?? '';
    expect(share.startsWith('https://wa.me/919902359757?text=')).toBe(true);
    expect(decodeURIComponent(share.split('text=')[1])).toContain('₹350');
    // The number is kept as the customer's on the job.
    expect(db.jobs.find((j) => j.billNo === (m.card as { text: string }).text.match(/VU-\d+/)?.[0])?.customer?.phone).toBe('919902359757');
  });

  it('with WhatsApp set up: asks first, then sends the bill to that number', () => {
    setDeviceLang('en');
    let db = tech(jobDone(), 'send the bill to 99023 59757', true);
    expect(last(db).text).toMatch(/^Send this to \+91 99023 59757 on WhatsApp: .*Yes or no\?$/);
    db = tech(db, 'yes', true);
    expect(db.convos[IDS.rohan].pending).toMatchObject({ kind: 'sending', request: { to: '919902359757' } });
    expect(last(db).text).toBe('Sending to +91 99023 59757…');
  });

  it('a number is never taken as the amount, and "Shah ji ka phone aaya tha 98…" is not a send', () => {
    setDeviceLang('hinglish');
    const db = tech(createSeed(NOW), 'Shah ji ka phone aaya tha 9876543210');
    expect(last(db).card?.type).not.toBe('send');
  });

  it('after a job, a line it cannot place says what can be done next, not "machine aur dikkat?"', () => {
    setDeviceLang('en');
    const db = tech(jobDone(), 'blah blah okay then');
    expect(last(db).text).toMatch(/To send the bill, say the number/);
  });
});
