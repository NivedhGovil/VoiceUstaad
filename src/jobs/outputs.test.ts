import { describe, expect, it } from 'vitest';
import { technicianTurn } from '../dialogue/technician';
import { ustaadEnter, ustaadTurn } from '../dialogue/ustaad';
import type { DB, Job } from '../domain/types';
import { shopOf } from '../store/config';
import { createSeed, IDS } from '../store/seed';
import { buildBill, buildDiagnostic, buildHisaab, buildSkill, upiLink } from './outputs';

const NOW = Date.UTC(2026, 10, 28, 9, 0, 0);
let clock = NOW;
const tech = (db: DB, text: string): DB => technicianTurn(db, { userId: IDS.rohan, text, source: 'mic', now: (clock += 1000) });

function withShahJob(): { db: DB; job: Job } {
  let db = tech(createSeed(NOW), 'LG microwave, heating issue, HV diode badla, 350 rupaye.');
  db = tech(db, 'yes');
  return { db, job: db.jobs.find((j) => j.customer?.name === 'Shah') as Job };
}

describe('one job record, four outputs', () => {
  it('never invents a UPI recipient', () => {
    const { db, job } = withShahJob();
    const shop = shopOf(db, {});
    expect(shop.upiId).toBeUndefined();
    expect(upiLink(shop, job)).toBeUndefined();
    const bill = buildBill(db, job, 'hinglish', shop);
    expect(bill.upi).toBeUndefined();
    expect(bill.text).not.toContain('upi://');
    expect(bill.whatsappUrl.startsWith('https://wa.me/?text=')).toBe(true);
    // The same bill as an email: the mail app opens it, without WhatsApp's *bold* marks.
    expect(bill.emailUrl.startsWith('mailto:?subject=')).toBe(true);
    const body = decodeURIComponent(bill.emailUrl.split('&body=')[1]);
    expect(body).toBe(bill.text.replace(/\*/g, ''));
  });

  it('builds a upi://pay link only from a UPI ID someone set', () => {
    const { db, job } = withShahJob();
    db.shop.upiId = 'myshop@okbank';
    const fromSettings = shopOf(db, {});
    expect(upiLink(fromSettings, job)).toBe('upi://pay?pa=myshop%40okbank&pn=Demo%20Appliance%20Repair&am=350.00&cu=INR&tn=Bill%20VU-0042');
    db.shop.upiId = undefined;
    const fromServer = shopOf(db, { upiId: 'server@upi', upiName: 'Server Shop', shopName: 'Server Shop' });
    expect(fromServer.upiSource).toBe('server');
    expect(upiLink(fromServer, job)).toContain('pa=server%40upi&pn=Server%20Shop');
    // A value that is not a UPI ID is treated as not set.
    expect(shopOf(db, { upiId: 'not-a-upi-id' }).upiId).toBeUndefined();
  });

  it('shows only what was said: no warranty, no payment mode until recorded', () => {
    const { db, job } = withShahJob();
    const shop = shopOf(db, {});
    expect(buildBill(db, job, 'hinglish', shop).text).not.toMatch(/Warranty/);
    const hisaab = buildHisaab(db, job, 'hinglish');
    expect(hisaab).toMatchObject({ billNo: 'VU-0042', customer: 'Shah ji', amount: 350, technician: 'Rohan' });
    expect(hisaab.warranty).toBeUndefined();
    expect(hisaab.payment).toBeUndefined();
    job.warrantyMonths = 3;
    job.payment = 'upi';
    expect(buildBill(db, job, 'hinglish', shop).text).toContain('Warranty: 3 mahine (HV diode)');
    expect(buildHisaab(db, job, 'hinglish')).toMatchObject({ warranty: '3 mahine', payment: 'upi' });
    expect(buildHisaab(db, job, 'hinglish').warrantyUntil).toBeTruthy();
  });

  it('reads a warranty when it is spoken with the job', () => {
    let db = tech(createSeed(NOW), 'LG microwave, heating issue, HV diode badla, 350 rupaye, 3 mahine ki warranty');
    db = tech(db, 'yes');
    const job = db.jobs.find((j) => j.customer?.name === 'Shah') as Job;
    expect(job.warrantyMonths).toBe(3);
  });

  it('skill log line and diagnostic card describe the same job', () => {
    const { db, job } = withShahJob();
    const skill = buildSkill(db, job, 'hinglish');
    expect(skill).toMatchObject({ technician: 'Rohan', machine: 'LG microwave', fault: 'garam nahi ho raha', action: 'HV diode badla', part: 'HV diode', status: 'verified' });
    const card = buildDiagnostic(db, job, 'hinglish', shopOf(db, {}), NOW);
    expect(card).toMatchObject({ title: 'LG microwave', fix: 'HV diode badla', status: 'verified', evidence: '10 of 12 LG jobs', usualBill: 350 });
    expect(card.evidenceJobIds).toHaveLength(10);
    expect(card.evidenceJobIds).toContain(job.id);
    expect(card.safety).toBe('Plug nikaalo, capacitor discharge karo.');
    expect(card.text).not.toContain('%');
  });

  it('a pending or rejected fix gets no evidence count and a clear warning', () => {
    const db = createSeed(NOW);
    const job = db.jobs.find((j) => j.fix === 'replace:hv_capacitor') as Job;
    const pending = buildDiagnostic(db, job, 'en', shopOf(db, {}), NOW);
    expect(pending.status).toBe('pending');
    expect(pending.evidence).toBeUndefined();
    expect(pending.note).toBe('Waiting for the Ustaad. Not verified yet.');
    let rejected = ustaadEnter(db, IDS.ramesh, NOW);
    rejected = ustaadTurn(rejected, { userId: IDS.ramesh, text: 'no', source: 'typed', now: NOW + 1 });
    const card = buildDiagnostic(rejected, rejected.jobs.find((j) => j.fix === 'replace:hv_capacitor') as Job, 'en', shopOf(rejected, {}), NOW);
    expect(card.status).toBe('rejected');
    expect(card.evidence).toBeUndefined();
    expect(card.note).toContain('did not confirm');
    expect(buildSkill(rejected, job, 'en').status).toBe('rejected');
  });

  it('renders in Hindi and English too', () => {
    const { db, job } = withShahJob();
    const shop = shopOf(db, {});
    expect(buildBill(db, job, 'hi', shop).text).toContain('काम: HV डायोड बदला');
    expect(buildBill(db, job, 'en', shop).text).toContain('Customer: Mrs Shah');
    expect(buildDiagnostic(db, job, 'hi', shop, NOW).evidence).toBe('12 में से 10 LG जॉब');
  });
});
