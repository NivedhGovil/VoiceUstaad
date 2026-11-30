import type { DB, FixKey, Job, Lang, LocalText } from '../domain/types';
import {
  capitalize, customerName, evidenceLine, faultPhrase, fixDone, machinePhrase, makeFmt, pickLocal, rupees,
  splitFix, labelText } from '../i18n/format';
import { diagnose, fixRecordOf, median, verificationOf, type Verification } from '../kb/kb';
import { getMachine } from '../lexicon';
import type { EffectiveShop } from '../store/config';

/**
 * One confirmed job, four outputs.
 *
 * The WhatsApp bill, the hisaab and warranty entry, the skill log line and
 * the diagnostic card are all views of the same job record, built on demand.
 * Nothing is copied, so they cannot disagree, and anything that was not said
 * (customer, warranty, payment) is shown as missing rather than guessed.
 */

const LOCALE: Record<Lang, string> = { hinglish: 'en-IN', hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', mr: 'mr-IN', kn: 'kn-IN' };

export function formatDate(at: number | undefined, lang: Lang, withTime = false): string {
  if (!at) return '';
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(new Date(at));
}

const L = {
  bill: { hinglish: 'Bill', hi: 'बिल', en: 'Bill', gu: 'બિલ', mr: 'बिल', kn: 'ಬಿಲ್' },
  date: { hinglish: 'Date', hi: 'तारीख़', en: 'Date', gu: 'તારીખ', mr: 'तारीख', kn: 'ದಿನಾಂಕ' },
  customer: { hinglish: 'Customer', hi: 'ग्राहक', en: 'Customer', gu: 'ગ્રાહક', mr: 'ग्राहक', kn: 'ಗ್ರಾಹಕರು' },
  machine: { hinglish: 'Machine', hi: 'मशीन', en: 'Machine', gu: 'મશીન', mr: 'मशीन', kn: 'ಯಂತ್ರ' },
  fault: { hinglish: 'Dikkat', hi: 'दिक्कत', en: 'Fault', gu: 'ખામી', mr: 'बिघाड', kn: 'ದೋಷ' },
  work: { hinglish: 'Kaam', hi: 'काम', en: 'Work done', gu: 'કરેલું કામ', mr: 'केलेले काम', kn: 'ಮಾಡಿದ ಕೆಲಸ' },
  part: { hinglish: 'Part', hi: 'पार्ट', en: 'Part', gu: 'પાર્ટ', mr: 'पार्ट', kn: 'ಪಾರ್ಟ್' },
  amount: { hinglish: 'Amount', hi: 'रक़म', en: 'Amount', gu: 'રકમ', mr: 'रक्कम', kn: 'ಮೊತ್ತ' },
  warranty: { hinglish: 'Warranty', hi: 'वारंटी', en: 'Warranty', gu: 'વૉરંટી', mr: 'वॉरंटी', kn: 'ವಾರಂಟಿ' },
  technician: { hinglish: 'Technician', hi: 'टेक्नीशियन', en: 'Technician', gu: 'ટેક્નિશિયન', mr: 'तंत्रज्ञ', kn: 'ತಂತ್ರಜ್ಞ' },
  payUpi: { hinglish: 'UPI se pay karein', hi: 'UPI से पे करें', en: 'Pay by UPI', gu: 'UPI થી ચૂકવો', mr: 'UPI ने पैसे भरा', kn: 'UPI ಮೂಲಕ ಪಾವತಿಸಿ' },
  thanks: { hinglish: 'Dhanyavaad!', hi: 'धन्यवाद!', en: 'Thank you!', gu: 'આભાર!', mr: 'धन्यवाद!', kn: 'ಧನ್ಯವಾದಗಳು!' },
  months: { hinglish: 'mahine', hi: 'महीने', en: 'months', gu: 'મહિના', mr: 'महिने', kn: 'ತಿಂಗಳು' },
  month: { hinglish: 'mahina', hi: 'महीना', en: 'month', gu: 'મહિનો', mr: 'महिना', kn: 'ತಿಂಗಳು' },
  noWarranty: { hinglish: 'Warranty nahi', hi: 'वारंटी नहीं', en: 'No warranty', gu: 'વૉરંટી નથી', mr: 'वॉरंटी नाही', kn: 'ವಾರಂಟಿ ಇಲ್ಲ' },
  fix: { hinglish: 'Fix', hi: 'फ़िक्स', en: 'Fix', gu: 'ફિક્સ', mr: 'फिक्स', kn: 'ಫಿಕ್ಸ್' },
  record: { hinglish: 'Record', hi: 'रिकॉर्ड', en: 'Record', gu: 'રેકોર્ડ', mr: 'रेकॉर्ड', kn: 'ದಾಖಲೆ' },
  tip: { hinglish: 'ki tip', hi: 'की टिप', en: "'s tip", gu: 'ની ટિપ', mr: 'यांची टिप', kn: 'ಅವರ ಸಲಹೆ' },
  usual: { hinglish: 'Usual bill', hi: 'आम बिल', en: 'Usual bill', gu: 'સામાન્ય બિલ', mr: 'नेहमीचे बिल', kn: 'ಸಾಮಾನ್ಯ ಬಿಲ್' },
  card: { hinglish: 'Diagnostic card', hi: 'डायग्नोस्टिक कार्ड', en: 'Diagnostic card', gu: 'ડાયગ્નોસ્ટિક કાર્ડ', mr: 'डायग्नोस्टिक कार्ड', kn: 'ಡಯಾಗ್ನೋಸ್ಟಿಕ್ ಕಾರ್ಡ್' },
  pendingNote: {
    hinglish: 'Ustaad ka approval baaki hai. Abhi verified nahi.',
    hi: 'उस्ताद का अप्रूवल बाक़ी है। अभी वेरिफ़ाइड नहीं।',
    en: 'Waiting for the Ustaad. Not verified yet.',
    gu: 'ઉસ્તાદની મંજૂરી બાકી છે. હજી વેરિફાઇડ નથી.', mr: 'उस्तादांची मंजुरी बाकी आहे. अजून व्हेरिफाइड नाही.', kn: 'ಉಸ್ತಾದ್ ಅವರ ಅನುಮೋದನೆ ಬಾಕಿ ಇದೆ. ಇನ್ನೂ ಪರಿಶೀಲಿಸಿಲ್ಲ.',
  },
  rejectedNote: {
    hinglish: 'Ustaad ne ye fix pakka nahi kiya. Is par bharosa mat karo.',
    hi: 'उस्ताद ने यह फ़िक्स पक्का नहीं किया। इस पर भरोसा मत करो।',
    en: 'The Ustaad did not confirm this fix. Do not rely on it.',
    gu: 'ઉસ્તાદે આ ફિક્સ પાકો કર્યો નથી. તેના પર ભરોસો ન કરો.', mr: 'उस्तादांनी हा फिक्स पक्का केला नाही. त्यावर विसंबून राहू नका.', kn: 'ಉಸ್ತಾದ್ ಈ ಫಿಕ್ಸ್ ಅನ್ನು ಖಚಿತಪಡಿಸಿಲ್ಲ. ಇದನ್ನು ನಂಬಬೇಡಿ.',
  },
  notGuarantee: {
    hinglish: 'Ye pichhle kaam ka record hai, guarantee nahi.',
    hi: 'यह पिछले काम का रिकॉर्ड है, गारंटी नहीं।',
    en: 'This is a record of past jobs, not a guarantee.',
    gu: 'આ જૂના કામનો રેકોર્ડ છે, ગેરંટી નથી.', mr: 'हा मागील कामांचा रेकॉर्ड आहे, हमी नाही.', kn: 'ಇದು ಹಿಂದಿನ ಕೆಲಸಗಳ ದಾಖಲೆ, ಖಾತರಿ ಅಲ್ಲ.',
  },
  source: { hinglish: 'Source', hi: 'स्रोत', en: 'Source', gu: 'સ્રોત', mr: 'स्रोत', kn: 'ಮೂಲ' },
  verifiedJobs: { hinglish: 'verified jobs', hi: 'के वेरिफ़ाइड जॉब', en: 'verified jobs', gu: 'વેરિફાઇડ જોબ', mr: 'व्हेरिफाइड जॉब', kn: 'ಪರಿಶೀಲಿತ ಕೆಲಸಗಳು' },
} as const;

const t = (key: keyof typeof L, lang: Lang): string => L[key][lang];

export function warrantyText(months: number | undefined, lang: Lang): string | undefined {
  if (months === undefined) return undefined;
  if (months === 0) return t('noWarranty', lang);
  return `${months} ${months === 1 ? t('month', lang) : t('months', lang)}`;
}

/** Date the warranty runs out, if one was recorded. */
export function warrantyUntil(job: Job): number | undefined {
  if (!job.warrantyMonths || !job.doneAt) return undefined;
  const d = new Date(job.doneAt);
  d.setMonth(d.getMonth() + job.warrantyMonths);
  return d.getTime();
}

/* ------------------------------------------------------------------ */
/* 1. WhatsApp bill with UPI link                                      */
/* ------------------------------------------------------------------ */

/**
 * upi://pay link for the shop's own UPI ID. Returns undefined when the shop
 * has not set one: a payment recipient is never invented.
 */
export function upiLink(shop: EffectiveShop, job: Job): string | undefined {
  if (!shop.upiId || typeof job.amount !== 'number' || job.amount <= 0) return undefined;
  const params = [
    `pa=${encodeURIComponent(shop.upiId)}`,
    `pn=${encodeURIComponent(shop.upiName ?? shop.name)}`,
    `am=${job.amount.toFixed(2)}`,
    'cu=INR',
    `tn=${encodeURIComponent(`${t('bill', 'en')} ${job.billNo ?? job.id}`)}`,
  ];
  return `upi://pay?${params.join('&')}`;
}

export interface BillView {
  billNo: string;
  date: string;
  shopName: string;
  customer?: string;
  machine: string;
  fault?: string;
  work?: string;
  part?: string;
  amount?: number;
  warranty?: string;
  technician: string;
  upi?: string;
  /** The message sent to the customer. */
  text: string;
  /** wa.me link with the message filled in. */
  whatsappUrl: string;
  /** mailto link with the same bill as an email: the mail app opens it, and the customer's address goes in there. */
  emailUrl: string;
}

export function buildBill(db: DB, job: Job, lang: Lang, shop: EffectiveShop): BillView {
  const f = makeFmt(lang, 'show');
  const customer = customerName(lang, job.customer) || undefined;
  const machine = machinePhrase(f, job.machine, job.brand);
  const fault = job.symptoms.length ? faultPhrase(f, job.symptoms) : undefined;
  const work = job.fix ? fixDone(f, job.fix) : undefined;
  const part = job.part && job.part !== 'service' && job.part !== 'reset' ? f.part(job.part) : undefined;
  const warranty = warrantyText(job.warrantyMonths, lang);
  const technician = db.users.find((u) => u.id === job.technicianId)?.name ?? '';
  const upi = upiLink(shop, job);
  const billNo = job.billNo ?? job.id;
  const date = formatDate(job.doneAt, lang);

  const lines = [
    // A shop that has not put its name in yet gets no name on the bill, never someone else's.
    shop.name ? `*${shop.name}${shop.city ? `, ${shop.city}` : ''}*` : undefined,
    `${t('bill', lang)}: ${billNo}`,
    `${t('date', lang)}: ${date}`,
    '',
    customer && `${t('customer', lang)}: ${customer}`,
    `${t('machine', lang)}: ${machine}`,
    fault && `${t('fault', lang)}: ${fault}`,
    work && `${t('work', lang)}: ${work}`,
    typeof job.amount === 'number' && `*${t('amount', lang)}: ${rupees(job.amount)}*`,
    warranty && `${t('warranty', lang)}: ${warranty}${part && job.warrantyMonths ? ` (${part})` : ''}`,
    upi && '',
    upi && `${t('payUpi', lang)}: ${upi}`,
    '',
    technician && `${t('technician', lang)}: ${technician}`,
    t('thanks', lang),
  ].filter((line) => line !== undefined && line !== false) as string[];
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');

  const phone = job.customer?.phone?.replace(/\D/g, '');
  const whatsappUrl = `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(text)}`;

  // The same bill as an email, without WhatsApp's *bold* marks.
  const subject = [shop.name, `${t('bill', lang)} ${billNo}`].filter(Boolean).join(' · ');
  const emailUrl = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\*/g, ''))}`;

  return { billNo, date, shopName: shop.name, customer, machine, fault, work, part, amount: job.amount, warranty, technician, upi, text, whatsappUrl, emailUrl };
}

/* ------------------------------------------------------------------ */
/* 2. Hisaab (transaction) and warranty entry                          */
/* ------------------------------------------------------------------ */

export interface HisaabView {
  billNo: string;
  date: string;
  customer?: string;
  item: string;
  amount?: number;
  /** undefined = nobody recorded how it was paid. */
  payment?: 'cash' | 'upi' | 'due';
  part?: string;
  warranty?: string;
  warrantyUntil?: string;
  technician: string;
}

export function buildHisaab(db: DB, job: Job, lang: Lang): HisaabView {
  const f = makeFmt(lang, 'show');
  const until = warrantyUntil(job);
  return {
    billNo: job.billNo ?? job.id,
    date: formatDate(job.doneAt, lang),
    customer: customerName(lang, job.customer) || undefined,
    item: [machinePhrase(f, job.machine, job.brand), job.fix ? fixDone(f, job.fix) : ''].filter(Boolean).join(' · '),
    amount: job.amount,
    payment: job.payment,
    part: job.part && job.part !== 'service' && job.part !== 'reset' ? f.part(job.part) : undefined,
    warranty: warrantyText(job.warrantyMonths, lang),
    warrantyUntil: until ? formatDate(until, lang) : undefined,
    technician: db.users.find((u) => u.id === job.technicianId)?.name ?? '',
  };
}

/* ------------------------------------------------------------------ */
/* 3. Skill log line                                                   */
/* ------------------------------------------------------------------ */

export interface SkillView {
  date: string;
  technician: string;
  machine: string;
  fault?: string;
  action?: string;
  part?: string;
  status: Verification;
  /** One line that can be read or copied. */
  line: string;
}

export function buildSkill(db: DB, job: Job, lang: Lang): SkillView {
  const f = makeFmt(lang, 'show');
  const machine = machinePhrase(f, job.machine, job.brand);
  const fault = job.symptoms.length ? faultPhrase(f, job.symptoms) : undefined;
  const action = job.fix ? fixDone(f, job.fix) : undefined;
  const part = job.part && job.part !== 'service' && job.part !== 'reset' ? f.part(job.part) : undefined;
  const technician = db.users.find((u) => u.id === job.technicianId)?.name ?? '';
  const date = formatDate(job.doneAt, lang);
  const line = [date, technician, machine, [fault, action].filter(Boolean).join(' → ')].filter(Boolean).join(' · ');
  return { date, technician, machine, fault, action, part, status: verificationOf(db, job), line };
}

/* ------------------------------------------------------------------ */
/* 4. Reusable diagnostic card                                         */
/* ------------------------------------------------------------------ */

export interface DiagnosticView {
  title: string;
  fault?: string;
  safety?: string;
  trainedOnly: boolean;
  fix?: string;
  status: Verification;
  /** "10 of 12 LG jobs", only when the fix is verified and the group has three. */
  evidence?: string;
  evidenceJobIds: string[];
  tip?: string;
  tipBy?: string;
  usualBill?: number;
  note: string;
  text: string;
}

export function buildDiagnostic(db: DB, job: Job, lang: Lang, shop: EffectiveShop, now: number): DiagnosticView {
  const f = makeFmt(lang, 'show');
  const def = getMachine(job.machine);
  const status = verificationOf(db, job);
  const record = fixRecordOf(db, job);
  const title = capitalize(machinePhrase(f, job.machine, job.brand));
  const fault = job.symptoms.length ? faultPhrase(f, job.symptoms) : undefined;
  const fix = job.fix ? capitalize(fixDone(f, job.fix)) : undefined;

  let evidence: string | undefined;
  let evidenceJobIds: string[] = [];
  let usual: number | undefined;
  if (status === 'verified' && job.machine && job.fix && job.symptoms.length) {
    const d = diagnose(db, { machine: job.machine, brand: job.brand, symptoms: job.symptoms }, [], now);
    const ranked = d.fixes.find((r) => r.fix === (job.fix as FixKey));
    if (d.group && ranked) {
      evidence = evidenceLine(lang, ranked.count, d.total, d.group);
      evidenceJobIds = ranked.jobIds;
      usual = median(db.jobs.filter((j) => ranked.jobIds.includes(j.id) && typeof j.amount === 'number').map((j) => j.amount as number));
    }
  }

  const tipText: LocalText | undefined = status === 'verified' ? record?.tip?.text : undefined;
  const tip = tipText ? pickLocal(tipText, lang) : undefined;
  const tipBy = record?.tip ? db.users.find((u) => u.id === record.tip?.by)?.name : undefined;
  const safety = def ? labelText(def.safety, lang) : undefined;
  const note = status === 'verified' ? t('notGuarantee', lang) : status === 'rejected' ? t('rejectedNote', lang) : t('pendingNote', lang);

  const lines = [
    `Voice Ustaad · ${t('card', lang)}`,
    [title, fault].filter(Boolean).join(' — '),
    safety && `⚠ ${safety}`,
    fix && `${t('fix', lang)}: ${fix}`,
    evidence && `${t('record', lang)}: ${evidence}`,
    tip && `${tipBy ?? 'Ustaad'}${lang === 'en' ? t('tip', lang) : ` ${t('tip', lang)}`}: ${tip}`,
    usual !== undefined && `${t('usual', lang)}: ${rupees(usual)}`,
    note,
    // Only a verified fix may say it comes from the shop's verified jobs.
    status === 'verified'
      ? `${t('source', lang)}: ${shop.name} ${t('verifiedJobs', lang)} · ${formatDate(now, lang)}`
      : `${shop.name} · ${formatDate(now, lang)}`,
  ].filter(Boolean) as string[];

  return {
    title, fault, safety, trainedOnly: !!def?.trainedOnly, fix, status, evidence, evidenceJobIds, tip, tipBy,
    usualBill: usual, note, text: lines.join('\n'),
  };
}

/** Parts named in a fix key, for display. */
export const partOfFix = (key: FixKey | undefined): string | undefined => (key ? splitFix(key).part : undefined);
