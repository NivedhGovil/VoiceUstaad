import { PhoneInput } from './PhoneInput';
import { useState } from 'react';
import { patchJob } from '../app/actions';
import { closeSheet, openSheet, showToast } from '../app/uiState';
import type { Job } from '../domain/types';
import { capitalize, customerName, faultPhrase, fixDone, machinePhrase, makeFmt, rupees } from '../i18n/format';
import type { UiKey } from '../i18n/ui';
import { buildBill, buildDiagnostic, buildHisaab, buildSkill, formatDate, warrantyText } from '../jobs/outputs';
import { verificationOf } from '../kb/kb';
import { JobLine, SafetyBox, Slots, VerifyChip } from './cards';
import { SourceBadge } from './Conversation';
import { ReceiptStatus } from './ReceiptStatus';
import { useApp } from './context';
import { AlertIcon, BadgeIcon, CardIcon, ChatIcon, CopyIcon, MailIcon, RupeeIcon, ShareIcon } from './icons';
import { Button, Field, Row, Sheet, StatusChip } from './kit';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and insecure pages: fall back to a hidden text area.
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

function useJob(jobId: string): Job | undefined {
  const { db } = useApp();
  return db.jobs.find((j) => j.id === jobId);
}

/* ------------------------------------------------------------------ */
/* 1. WhatsApp bill with UPI link                                      */
/* ------------------------------------------------------------------ */

export function BillSheet({ jobId }: { jobId: string }) {
  const { db, lang, shop, t } = useApp();
  const job = useJob(jobId);
  const [name, setName] = useState(job?.customer?.name ?? '');
  const [phone, setPhone] = useState(job?.customer?.phone ?? '');
  if (!job) return null;
  const bill = buildBill(db, job, lang, shop);
  const commit = () => patchJob(job.id, { customerName: name, customerPhone: phone });

  return (
    <Sheet
      title={t('tile.bill')}
      subtitle={`${bill.billNo} · ${bill.date}`}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="bill-sheet"
      footer={
        <>
          <a className="btn btn--yes btn--lg btn--block" href={bill.whatsappUrl} target="_blank" rel="noopener noreferrer" data-testid="whatsapp-link">
            <ChatIcon size={20} />
            <span className="btn__label">{t('bill.send')}</span>
          </a>
          <a className="btn btn--plain btn--lg" href={bill.emailUrl} data-testid="email-link">
            <MailIcon size={18} />
            <span className="btn__label">{t('bill.email')}</span>
          </a>
          <Button
            variant="plain"
            size="lg"
            icon={<CopyIcon size={18} />}
            onClick={async () => {
              if (await copyText(bill.text)) showToast(t('copied'));
            }}
          >
            {t('copy')}
          </Button>
        </>
      }
    >
      <p className="sheet__label">{t('bill.preview')}</p>
      <pre className="billpreview" data-testid="bill-text">
        {bill.text}
      </pre>

      {bill.upi ? (
        <div className="upibox upibox--ok" data-testid="upi-box">
          <RupeeIcon size={20} />
          <div>
            <strong>{shop.upiId}</strong>
            <code data-testid="upi-link">{bill.upi}</code>
          </div>
          <a className="btn btn--dark btn--sm" href={bill.upi} data-testid="upi-open">
            <span className="btn__label">{t('bill.pay')}</span>
          </a>
        </div>
      ) : (
        <div className="upibox upibox--missing" data-testid="upi-missing">
          <AlertIcon size={20} />
          <div>
            <p>{t('bill.noUpi')}</p>
            <Button variant="dark" size="sm" onClick={() => openSheet({ type: 'shop' })}>
              {t('bill.addUpi')}
            </Button>
          </div>
        </div>
      )}

      <div className="formgrid">
        <Field label={`${t('bill.name')} (${t('optional')})`}>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={commit} autoComplete="off" data-testid="customer-name" />
        </Field>
        <Field label={`${t('bill.phone')} (${t('optional')})`} hint={t('bill.phone.hint')}>
          <PhoneInput value={phone} onChange={setPhone} onBlur={commit} testId="customer-phone" />
        </Field>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Hisaab and warranty entry                                        */
/* ------------------------------------------------------------------ */

const WARRANTY_OPTIONS = [0, 1, 3, 6, 12] as const;
const PAYMENTS = ['cash', 'upi', 'due'] as const;

export function HisaabSheet({ jobId }: { jobId: string }) {
  const { db, lang, t } = useApp();
  const job = useJob(jobId);
  if (!job) return null;
  const entry = buildHisaab(db, job, lang);
  const missing = t('hisaab.notRecorded');

  return (
    <Sheet title={t('hisaab.title')} subtitle={`${entry.billNo} · ${entry.date}`} closeLabel={t('close')} onClose={closeSheet} testId="hisaab-sheet">
      <div className="rows" data-testid="hisaab-entry">
        <Row label={t('job.customer')} value={entry.customer} missing={missing} />
        <Row label={t('job.work')} value={entry.item} missing={missing} />
        <Row label={t('job.amount')} value={entry.amount !== undefined ? rupees(entry.amount) : ''} missing={missing} strong />
        <Row label={t('hisaab.payment')} value={entry.payment ? t(`hisaab.${entry.payment}`) : ''} missing={missing} />
        <Row
          label={t('hisaab.warranty')}
          value={entry.warranty ? `${entry.warranty}${entry.warrantyUntil ? ` · ${t('hisaab.until', { date: entry.warrantyUntil })}` : ''}` : ''}
          missing={missing}
        />
        <Row label={t('job.technician')} value={entry.technician} missing={missing} />
      </div>

      <p className="sheet__label">{t('hisaab.payment')}</p>
      <div className="segmented" role="group">
        {PAYMENTS.map((mode) => (
          <button
            key={mode}
            type="button"
            className={job.payment === mode ? 'on' : ''}
            aria-pressed={job.payment === mode}
            onClick={() => patchJob(job.id, { payment: job.payment === mode ? undefined : mode })}
            data-testid={`pay-${mode}`}
          >
            {t(`hisaab.${mode}`)}
          </button>
        ))}
      </div>

      <p className="sheet__label">{t('hisaab.warranty')}</p>
      <div className="segmented" role="group">
        {WARRANTY_OPTIONS.map((months) => (
          <button
            key={months}
            type="button"
            className={job.warrantyMonths === months ? 'on' : ''}
            aria-pressed={job.warrantyMonths === months}
            onClick={() => patchJob(job.id, { warrantyMonths: job.warrantyMonths === months ? undefined : months })}
            data-testid={`warranty-${months}`}
          >
            {t(`warranty.${months}` as UiKey)}
          </button>
        ))}
      </div>
      <p className="sheet__hint">{t('hisaab.warranty.hint')}</p>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Skill log                                                        */
/* ------------------------------------------------------------------ */

export function SkillSheet({ jobId }: { jobId: string }) {
  const { db, lang, t } = useApp();
  const job = useJob(jobId);
  if (!job) return null;
  const skill = buildSkill(db, job, lang);
  const mine = db.jobs.filter((j) => j.technicianId === job.technicianId && j.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const verified = mine.filter((j) => verificationOf(db, j) === 'verified').length;

  return (
    <Sheet
      title={t('skill.title')}
      subtitle={t('skill.summary', { name: skill.technician, done: mine.length, verified })}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="skill-sheet"
    >
      <p className="sheet__label">{t('skill.line')}</p>
      <div className="skillline" data-testid="skill-line">
        <BadgeIcon size={20} />
        <div>
          <p>{skill.line}</p>
          <div className="rows rows--tight">
            <Row label={t('job.machine')} value={skill.machine} missing={t('job.notSaid')} />
            <Row label={t('job.fault')} value={skill.fault} missing={t('job.notSaid')} />
            <Row label={t('job.work')} value={skill.action} missing={t('job.notSaid')} />
          </div>
          <VerifyChip status={skill.status} />
        </div>
      </div>
      <p className="sheet__label">{t('skill.all')}</p>
      <div className="list">
        {mine.map((j) => (
          <div key={j.id} className="list__item">
            <JobLine job={j} />
            <VerifyChip status={verificationOf(db, j)} />
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Reusable diagnostic card                                         */
/* ------------------------------------------------------------------ */

export function DiagnosticSheet({ jobId }: { jobId: string }) {
  const { db, lang, shop, t } = useApp();
  const job = useJob(jobId);
  if (!job) return null;
  const card = buildDiagnostic(db, job, lang, shop, Date.now());
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <Sheet
      title={t('tile.card')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="diagnostic-sheet"
      footer={
        <>
          <Button
            variant="primary"
            size="lg"
            block
            icon={<CopyIcon size={18} />}
            onClick={async () => {
              if (await copyText(card.text)) showToast(t('copied'));
            }}
            data-testid="copy-card"
          >
            {t('copy')}
          </Button>
          {canShare && (
            <Button variant="plain" size="lg" icon={<ShareIcon size={18} />} onClick={() => void navigator.share({ title: card.title, text: card.text }).catch(() => undefined)}>
              {t('share')}
            </Button>
          )}
        </>
      }
    >
      <section className="card card--diag card--flat" data-testid="diagnostic-view">
        <header className="card__head">
          <VerifyChip status={card.status} />
          <span className="card__title">
            {card.title}
            {card.fault ? ` · ${card.fault}` : ''}
          </span>
        </header>
        <SafetyBox machine={job.machine} />
        <div className="rows">
          <Row label={t('diag.fix')} value={card.fix} missing={t('job.notSaid')} strong />
          {card.evidence && <Row label={t('diag.record')} value={card.evidence} missing="" />}
          {card.usualBill !== undefined && <Row label={t('diag.bill')} value={rupees(card.usualBill)} missing="" />}
        </div>
        {card.tip && (
          <blockquote className="tip">
            <span className="tip__by">{t('diag.tip', { name: card.tipBy ?? '' })}</span>
            {card.tip}
          </blockquote>
        )}
        {card.evidenceJobIds.length > 0 && (
          <button type="button" className="why" onClick={() => openSheet({ type: 'evidence', jobIds: card.evidenceJobIds, title: card.evidence ?? '' })}>
            {t('diag.why', { n: card.evidenceJobIds.length })}
          </button>
        )}
        <p className={`card__note${card.status === 'verified' ? '' : card.status === 'rejected' ? ' card__note--bad' : ' card__note--warn'}`}>{card.note}</p>
      </section>
      <p className="sheet__label">{t('copy')}</p>
      <pre className="billpreview billpreview--plain" data-testid="diagnostic-text">
        {card.text}
      </pre>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Job detail (Records) and evidence list                              */
/* ------------------------------------------------------------------ */

export function JobSheet({ jobId }: { jobId: string }) {
  const { db, lang, t, ustaadNameFor } = useApp();
  const job = useJob(jobId);
  if (!job) return null;
  const ustaadName = ustaadNameFor(job.machine);
  const f = makeFmt(lang, 'show');
  const missing = t('job.notSaid');
  const done = job.status === 'done';
  const status = verificationOf(db, job);
  const tech = db.users.find((u) => u.id === job.technicianId)?.name ?? '';
  const outputs = [
    { type: 'bill', icon: <ChatIcon size={20} />, label: t('tile.bill') },
    { type: 'hisaab', icon: <RupeeIcon size={20} />, label: t('tile.hisaab') },
    { type: 'skill', icon: <BadgeIcon size={20} />, label: t('tile.skill') },
    { type: 'diagnostic', icon: <CardIcon size={20} />, label: t('tile.card') },
  ] as const;

  return (
    <Sheet
      title={capitalize(machinePhrase(f, job.machine, job.brand)) || job.id}
      subtitle={[job.billNo ?? job.id, formatDate(job.doneAt ?? job.openedAt, lang, true)].join(' · ')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="job-sheet"
    >
      <div className="chiprow">
        {done ? <StatusChip tone="ok">{t('status.done')}</StatusChip> : <StatusChip tone="info">{t('status.open')}</StatusChip>}
        {done && <VerifyChip status={status} />}
        {job.source !== 'seed' ? <SourceBadge source={job.source} /> : <StatusChip tone="muted">{t('rec.seed')}</StatusChip>}
      </div>
      <div className="rows">
        <Row label={t('job.customer')} value={[customerName(lang, job.customer), job.customer?.area].filter(Boolean).join(' · ')} missing={missing} />
        <Row label={t('job.fault')} value={job.symptoms.length ? <Slots symptoms={job.symptoms} /> : ''} missing={missing} />
        <Row label={t('job.work')} value={job.fix ? capitalize(fixDone(f, job.fix)) : ''} missing={missing} />
        <Row label={t('job.amount')} value={job.amount !== undefined ? rupees(job.amount) : ''} missing={missing} strong />
        <Row label={t('job.warranty')} value={warrantyText(job.warrantyMonths, lang)} missing={t('hisaab.notRecorded')} />
        <Row label={t('job.technician')} value={tech} missing={missing} />
      </div>
      <ReceiptStatus job={job} />
      {job.statement && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{job.statement}”
        </p>
      )}
      {job.symptoms.length > 0 && !done && <p className="card__note">{faultPhrase(f, job.symptoms)}</p>}
      {done && (
        <>
          <p className="sheet__label">{t('job.outputs')}</p>
          <div className="tiles tiles--compact">
            {outputs.map((o) => (
              <button key={o.type} type="button" className="tile" onClick={() => openSheet({ type: o.type, jobId: job.id })} data-testid={`open-${o.type}`}>
                <span className="tile__icon">{o.icon}</span>
                <span className="tile__title">{o.label}</span>
              </button>
            ))}
          </div>
          <div className="repeat">
            <div>
              <strong>{t('rec.repeat')}</strong>
              <span>{t('rec.repeat.count', { n: job.repeatVisits ?? 0 })}</span>
            </div>
            <div className="stepper">
              <button type="button" onClick={() => patchJob(job.id, { repeatVisits: Math.max(0, (job.repeatVisits ?? 0) - 1) })} aria-label="−" disabled={!job.repeatVisits}>
                −
              </button>
              <button
                type="button"
                onClick={() => {
                  // Two repeat visits against a fix send it back to the Ustaad.
                  if (patchJob(job.id, { repeatVisits: (job.repeatVisits ?? 0) + 1 })) showToast(t('rec.recheck.sent', { name: ustaadName }));
                }}
                aria-label="+"
                data-testid="repeat-plus"
              >
                +
              </button>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}

export function EvidenceSheet({ jobIds, title }: { jobIds: string[]; title: string }) {
  const { db, t } = useApp();
  const jobs = jobIds.map((id) => db.jobs.find((j) => j.id === id)).filter((j): j is Job => !!j);
  jobs.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return (
    <Sheet title={title || t('rec.jobs')} closeLabel={t('close')} onClose={closeSheet} testId="evidence-sheet">
      <div className="list">
        {jobs.map((job) => (
          <div key={job.id} className="list__item">
            <JobLine job={job} onOpen={() => openSheet({ type: 'job', jobId: job.id })} />
          </div>
        ))}
      </div>
    </Sheet>
  );
}
