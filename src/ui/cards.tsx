import { useState } from 'react';
import { openSheet } from '../app/uiState';
import { undoJob } from '../app/actions';
import type { Card, Diagnosis, FixKey, Job, JobDraft, Message, WebSource } from '../domain/types';
import {
  capitalize, customerName, evidenceLine, faultPhrase, fixDone, machinePhrase, makeFmt, pickLocal, rupees, splitFix,
} from '../i18n/format';
import { formatDate, warrantyText } from '../jobs/outputs';
import { jobsOfFix, nextFix, recheckOfJobs, reviewerOfFix, verificationOf, type Verification } from '../kb/kb';
import { getMachine, getSymptom } from '../lexicon';
import { useApp } from './context';
import {
  AlertIcon, BadgeIcon, CardIcon, ChatIcon, CheckIcon, ChevronRight, ClockIcon, CrossIcon, GlobeIcon, RupeeIcon,
  ShieldIcon, UndoIcon,
} from './icons';
import { Row, StatusChip, type Tone } from './kit';

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

const VERIFY_TONE: Record<Verification, Tone> = { verified: 'ok', pending: 'warn', rejected: 'bad', none: 'muted' };

export function VerifyChip({ status }: { status: Verification }) {
  const { t } = useApp();
  const icon = status === 'verified' ? <CheckIcon size={14} /> : status === 'pending' ? <ClockIcon size={14} /> : status === 'rejected' ? <CrossIcon size={14} /> : undefined;
  return (
    <StatusChip tone={VERIFY_TONE[status]} icon={icon}>
      {t(`status.${status}`)}
    </StatusChip>
  );
}

/** What was understood, as chips: machine, brand, symptoms, fix, amount. */
export function Slots({ machine, brand, symptoms = [], fix, amount }: { machine?: string; brand?: string; symptoms?: string[]; fix?: FixKey; amount?: number }) {
  const { lang } = useApp();
  const f = makeFmt(lang, 'show');
  const title = machinePhrase(f, machine, brand);
  return (
    <span className="slots">
      {title && <span className="slot slot--machine">{capitalize(title)}</span>}
      {symptoms.map((id) => (
        <span key={id} className={`slot ${getSymptom(id)?.kind === 'observation' ? 'slot--obs' : 'slot--fault'}`}>
          {getSymptom(id)?.short[lang] ?? id}
        </span>
      ))}
      {fix && <span className="slot slot--fix">{capitalize(fixDone(f, fix))}</span>}
      {amount !== undefined && <span className="slot slot--amount">{rupees(amount)}</span>}
    </span>
  );
}

/** One dot per job, filled for the jobs with this fix. A count you can see, never a bare score. */
function Dots({ count, total }: { count: number; total: number }) {
  if (total > 40) {
    return (
      <span className="tally-bar" aria-hidden="true">
        <span style={{ width: `${(count / total) * 100}%` }} />
      </span>
    );
  }
  return (
    <span className="dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < count ? 'on' : ''} />
      ))}
    </span>
  );
}

export function JobLine({ job, onOpen }: { job: Job; onOpen?: () => void }) {
  const { db, lang } = useApp();
  const f = makeFmt(lang, 'show');
  const tech = db.users.find((u) => u.id === job.technicianId)?.name ?? '';
  const body = (
    <>
      <span className="jobline__main">
        <strong>{capitalize(machinePhrase(f, job.machine, job.brand))}</strong>
        {job.fix && <span> · {fixDone(f, job.fix)}</span>}
      </span>
      <span className="jobline__meta">
        {[formatDate(job.doneAt ?? job.openedAt, lang), tech, customerName(lang, job.customer), job.amount !== undefined ? rupees(job.amount) : '']
          .filter(Boolean)
          .join(' · ')}
      </span>
    </>
  );
  return onOpen ? (
    <button type="button" className="jobline jobline--button" onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="jobline">{body}</div>
  );
}

/* ------------------------------------------------------------------ */
/* Diagnosis                                                           */
/* ------------------------------------------------------------------ */

export function SafetyBox({ machine }: { machine?: string }) {
  const { lang, t, ustaadNameFor } = useApp();
  const def = getMachine(machine);
  if (!def) return null;
  return (
    <div className="safety" role="note">
      <AlertIcon size={20} />
      <div>
        <strong>{t('diag.safety')}</strong>
        <p>{def.safety[lang]}</p>
        {def.trainedOnly && <p className="safety__small">{t('diag.trained', { name: ustaadNameFor(machine) })}</p>}
      </div>
    </div>
  );
}

export function DiagnosisCard({ d }: { d: Diagnosis }) {
  const { db, lang, t } = useApp();
  const [open, setOpen] = useState(false);
  const f = makeFmt(lang, 'show');
  const top = nextFix(d);
  const tipRecord = d.tipFixRecordId ? db.fixes.find((r) => r.id === d.tipFixRecordId) : undefined;
  const answered = d.answerQuestionId ? db.questions.find((q) => q.id === d.answerQuestionId) : undefined;
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const jobs = d.fixes.flatMap((r) => r.jobIds).map((id) => db.jobs.find((j) => j.id === id)).filter((j): j is Job => !!j);
  jobs.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const fromJobs = !!d.group && d.fixes.length > 0;

  return (
    <section className="card card--diag" data-testid="diagnosis-card">
      <header className="card__head">
        {fromJobs ? (
          <StatusChip tone="ok" icon={<ShieldIcon size={14} />}>
            {t('diag.fromRecords')}
          </StatusChip>
        ) : (
          <StatusChip tone="info" icon={<ChatIcon size={14} />}>
            {t('diag.fromUstaad', { name: nameOf(answered?.answer?.by) })}
          </StatusChip>
        )}
        <span className="card__title">
          {capitalize(machinePhrase(f, d.machine, d.brand))} · {faultPhrase(f, d.symptoms)}
        </span>
      </header>

      <SafetyBox machine={d.machine} />

      {fromJobs && d.group && (
        <ol className="fixlist">
          {d.fixes.map((r) => {
            const ruled = d.ruledOut.includes(r.fix);
            const isTop = top?.fix === r.fix;
            const price = db.prices[splitFix(r.fix).part];
            // A fix that is back with the Ustaad still shows its counts, with the caution next to them.
            const recheck = recheckOfJobs(db, r.jobIds);
            return (
              <li key={r.fix} className={`fix${isTop ? ' fix--top' : ''}${ruled ? ' fix--ruled' : ''}`}>
                <div className="fix__row">
                  <span className="fix__name">{capitalize(f.part(splitFix(r.fix).part))}</span>
                  {isTop && <span className="fix__flag">{t('diag.checkFirst')}</span>}
                  {ruled && <span className="fix__flag fix__flag--ruled">{t('diag.ruledOut')}</span>}
                </div>
                <div className="fix__count" data-testid="evidence-count">
                  {evidenceLine(lang, r.count, d.total, d.group as NonNullable<Diagnosis['group']>)}
                </div>
                <Dots count={r.count} total={d.total} />
                {recheck?.recheck && (
                  <div className="fix__recheck" data-testid="fix-recheck">
                    {[
                      recheck.recheck.repeatVisits > 0 ? t('ustaad.repeats', { n: recheck.recheck.repeatVisits }) : '',
                      t('diag.recheck', { name: nameOf(reviewerOfFix(db, recheck)) }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
                {price !== undefined && (
                  <div className="fix__price">
                    {t('diag.part')} {rupees(price)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {tipRecord?.tip && top && (
        <blockquote className="tip">
          <span className="tip__by">{t('diag.tip', { name: nameOf(tipRecord.tip.by) })}</span>
          {pickLocal(tipRecord.tip.text, lang)}
        </blockquote>
      )}
      {answered?.answer && (
        <blockquote className="tip tip--answer">
          <span className="tip__by">{t('diag.answer', { name: nameOf(answered.answer.by) })}</span>
          {answered.answer.text}
        </blockquote>
      )}

      {fromJobs && top && d.usualBill !== undefined && (
        <div className="billline">
          <RupeeIcon size={18} />
          <span>{t('diag.bill')}</span>
          <strong>{rupees(d.usualBill)}</strong>
        </div>
      )}

      {fromJobs ? (
        <>
          <button type="button" className="why" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? t('diag.hide') : t('diag.why', { n: d.total })}
            <ChevronRight size={16} className={open ? 'rot' : ''} />
          </button>
          {open && (
            <div className="evidence" data-testid="evidence-list">
              {jobs.map((job) => (
                <JobLine key={job.id} job={job} onOpen={() => openSheet({ type: 'job', jobId: job.id })} />
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="card__note">{t('diag.noJobs')}</p>
      )}
      <p className="card__note">{t('diag.notGuarantee')}</p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Jobs                                                                */
/* ------------------------------------------------------------------ */

export function JobDraftCard({ draft }: { draft: JobDraft }) {
  const { lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const missing = t('job.notSaid');
  return (
    <section className="card card--draft" data-testid="job-draft-card">
      <header className="card__head">
        <span className="card__eyebrow">{t('job.check')}</span>
      </header>
      <Row label={t('job.customer')} value={customerName(lang, draft.customer)} missing={missing} />
      <Row label={t('job.machine')} value={capitalize(machinePhrase(f, draft.machine, draft.brand))} missing={missing} />
      <Row label={t('job.fault')} value={draft.symptoms.length ? faultPhrase(f, draft.symptoms) : ''} missing={missing} />
      <Row label={t('job.work')} value={draft.fix ? capitalize(fixDone(f, draft.fix)) : ''} missing={missing} />
      <Row label={t('job.amount')} value={draft.amount !== undefined ? rupees(draft.amount) : ''} missing={missing} strong />
      {draft.warrantyMonths !== undefined && <Row label={t('job.warranty')} value={warrantyText(draft.warrantyMonths, lang)} missing={missing} />}
    </section>
  );
}

export function JobDoneCard({ jobId }: { jobId: string }) {
  const { db, user, lang, shop, t, ustaadNameFor } = useApp();
  const job = db.jobs.find((j) => j.id === jobId && j.status === 'done');
  if (!job) return null;
  // The Ustaad who decides on this fix is the one for its machine.
  const ustaadName = ustaadNameFor(job.machine);
  const f = makeFmt(lang, 'show');
  const status = verificationOf(db, job);
  const canUndo = db.convos[user.id]?.lastSave?.jobId === job.id;
  const tiles = [
    { type: 'bill', icon: <ChatIcon size={22} />, title: t('tile.bill'), sub: shop.upiId ? t('tile.bill.upi') : t('tile.bill.noUpi') },
    {
      type: 'hisaab', icon: <RupeeIcon size={22} />, title: t('tile.hisaab'),
      sub: job.warrantyMonths === undefined ? t('tile.hisaab.none') : (warrantyText(job.warrantyMonths, lang) as string),
    },
    { type: 'skill', icon: <BadgeIcon size={22} />, title: t('tile.skill'), sub: db.users.find((u) => u.id === job.technicianId)?.name ?? '' },
    { type: 'diagnostic', icon: <CardIcon size={22} />, title: t('tile.card'), sub: t(`status.${status}`) },
  ] as const;

  return (
    <section className="card card--done" data-testid="job-done-card">
      <header className="card__head">
        <StatusChip tone="ok" icon={<CheckIcon size={14} />}>
          {t('job.saved')}
        </StatusChip>
        <VerifyChip status={status} />
      </header>
      <p className="card__summary">
        <strong>{[customerName(lang, job.customer), capitalize(machinePhrase(f, job.machine, job.brand))].filter(Boolean).join(' · ')}</strong>
        <span>
          {job.fix ? capitalize(fixDone(f, job.fix)) : ''} · {job.amount !== undefined ? rupees(job.amount) : ''} · {job.billNo}
        </span>
      </p>
      {status === 'pending' && <p className="card__note card__note--warn">{t('job.newFix', { name: ustaadName })}</p>}
      {status === 'rejected' && <p className="card__note card__note--bad">{t('job.rejectedFix', { name: ustaadName })}</p>}
      <p className="card__eyebrow">{t('job.outputs')}</p>
      <div className="tiles">
        {tiles.map((tile) => (
          <button key={tile.type} type="button" className="tile" data-testid={`tile-${tile.type}`} onClick={() => openSheet({ type: tile.type, jobId: job.id })}>
            <span className="tile__icon">{tile.icon}</span>
            <span className="tile__title">{tile.title}</span>
            <span className="tile__sub">{tile.sub}</span>
          </button>
        ))}
      </div>
      {canUndo && (
        <button type="button" className="undo" onClick={undoJob} data-testid="undo-job">
          <UndoIcon size={16} /> {t('job.undo')}
        </button>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Escalation, answers, words                                          */
/* ------------------------------------------------------------------ */

export function QuestionCard({ questionId, forUstaad }: { questionId: string; forUstaad?: boolean }) {
  const { db, lang, t } = useApp();
  const q = db.questions.find((item) => item.id === questionId);
  if (!q) return null;
  const f = makeFmt(lang, 'show');
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const pendingKind = db.convos[q.ustaadId]?.pending?.kind;
  return (
    <section className={`card card--question${q.status === 'pending' ? ' card--waiting' : ''}`} data-testid="question-card">
      <header className="card__head">
        {q.status === 'pending' ? (
          <StatusChip tone="warn" icon={<ClockIcon size={14} />}>
            {t('status.waiting')}
          </StatusChip>
        ) : (
          <StatusChip tone="ok" icon={<CheckIcon size={14} />}>
            {t('status.answered')}
          </StatusChip>
        )}
        <span className="card__eyebrow">
          {forUstaad ? `${t('ustaad.question')} · ${nameOf(q.askedBy)}` : t('esc.sent', { name: nameOf(q.ustaadId) })}
        </span>
      </header>
      <Slots machine={q.machine} brand={q.brand} symptoms={q.symptoms} />
      {q.statement && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{q.statement}”
        </p>
      )}
      {!!q.ruledOut?.length && (
        <p className="card__note">
          {t('ustaad.checked')}: {q.ruledOut.map((key) => f.part(splitFix(key).part)).join(', ')}
        </p>
      )}
      {q.web?.text && (
        <p className="quote quote--web" data-testid="question-web">
          <span className="quote__by">{t('ustaad.webTried')}</span>
          {q.web.text}
        </p>
      )}
      {q.answer ? (
        <blockquote className="tip tip--answer">
          <span className="tip__by">{t('diag.answer', { name: nameOf(q.answer.by) })}</span>
          {q.answer.text}
        </blockquote>
      ) : forUstaad ? (
        (pendingKind === 'answer_question' || pendingKind === 'answer_confirm') && (
          <p className="card__note">{t('ustaad.answerHint', { name: nameOf(q.askedBy) })}</p>
        )
      ) : (
        <p className="card__note card__note--warn">{t('esc.wait')}</p>
      )}
    </section>
  );
}

export function FixRecordCard({ fixRecordId, forUstaad }: { fixRecordId: string; forUstaad?: boolean }) {
  const { db, user, lang, t } = useApp();
  const record = db.fixes.find((item) => item.id === fixRecordId);
  if (!record) return null;
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const tone: Tone = record.status === 'approved' ? 'ok' : record.status === 'rejected' ? 'bad' : 'warn';
  const icon = record.status === 'approved' ? <CheckIcon size={14} /> : record.status === 'rejected' ? <CrossIcon size={14} /> : <ClockIcon size={14} />;
  const pending = db.convos[user.id]?.pending;
  const tipWindow = forUstaad && pending?.kind === 'tip_window' && pending.fixRecordId === record.id;
  const jobs = jobsOfFix(db, record.id);
  const linked = jobs.length;
  // A fix usually covers several brands; show a brand only when every job shares it.
  const brands = new Set(jobs.map((job) => job.brand));
  const brand = brands.size === 1 ? [...brands][0] : brands.size === 0 ? record.brand : undefined;
  return (
    <section className={`card card--fix card--${record.status}`} data-testid="fix-card">
      <header className="card__head">
        <StatusChip tone={tone} icon={icon}>
          {t(`status.${record.status}`)}
        </StatusChip>
        <span className="card__eyebrow">
          {record.recheck ? t('ustaad.recheck') : `${t('ustaad.newFix')} · ${nameOf(record.submittedBy)}`}
        </span>
      </header>
      <Slots machine={record.machine} brand={brand} symptoms={record.symptoms} fix={record.fix} />
      {!!record.recheck?.repeatVisits && <p className="card__note card__note--warn">{t('ustaad.repeats', { n: record.recheck.repeatVisits })}</p>}
      {record.statement && record.origin === 'job' && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{record.statement}”
        </p>
      )}
      {linked > 0 && <p className="card__note">{t('ustaad.jobs', { n: linked })}</p>}
      {record.tip && (
        <blockquote className="tip">
          <span className="tip__by">{t('diag.tip', { name: nameOf(record.tip.by) })}</span>
          {pickLocal(record.tip.text, lang)}
        </blockquote>
      )}
      {tipWindow && <p className="card__note card__note--hint">{t('ustaad.tipHint')}</p>}
    </section>
  );
}

export function WordCard({ wordId }: { wordId: string }) {
  const { db, lang, t } = useApp();
  const word = db.words.find((w) => w.id === wordId);
  if (!word) return null;
  const f = makeFmt(lang, 'show');
  const meaning =
    word.target.kind === 'machine' ? f.machine(word.target.id)
    : word.target.kind === 'brand' ? f.brand(word.target.id)
    : word.target.kind === 'part' ? f.part(word.target.id)
    : f.symptom(word.target.id);
  return (
    <section className="card card--word" data-testid="word-card">
      <StatusChip tone="info" icon={<CheckIcon size={14} />}>
        {t('word.added')}
      </StatusChip>
      <p className="wordpair">
        <strong>{word.phrase}</strong>
        <span>{t('word.means')}</span>
        <strong>{meaning}</strong>
      </p>
    </section>
  );
}

/**
 * An answer from the internet. It looks different from a shop answer on
 * purpose: no counts, no "verified", the pages it came from, and a plain
 * note that it is not the shop's record.
 */
export function WebAnswerCard({ machine, brand, symptoms, sources }: { machine: string; brand?: string; symptoms: string[]; sources: WebSource[] }) {
  const { lang, t, ustaadNameFor } = useApp();
  const f = makeFmt(lang, 'show');
  const host = (url: string): string => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };
  return (
    <section className="card card--web" data-testid="web-card">
      <header className="card__head">
        <StatusChip tone="info" icon={<GlobeIcon size={14} />}>
          {t('web.chip')}
        </StatusChip>
        <span className="card__title">
          {capitalize(machinePhrase(f, machine, brand))} · {faultPhrase(f, symptoms)}
        </span>
      </header>
      <SafetyBox machine={machine} />
      {sources.length > 0 && (
        <div className="websources">
          <span className="websources__label">{t('web.sources')}</span>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noopener noreferrer nofollow" data-testid="web-source">
                  <strong>{source.title}</strong>
                  <span>{host(source.url)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="card__note card__note--warn">{t('web.note', { name: ustaadNameFor(machine) })}</p>
    </section>
  );
}

/** The structured card under a reply, if it has one. */
export function MessageCard({ card, forUstaad }: { card: Card; message: Message; forUstaad?: boolean }) {
  switch (card.type) {
    case 'web_answer':
      return <WebAnswerCard machine={card.machine} brand={card.brand} symptoms={card.symptoms} sources={card.sources} />;
    case 'diagnosis':
      return <DiagnosisCard d={card.diagnosis} />;
    case 'job_draft':
      return <JobDraftCard draft={card.draft} />;
    case 'job_done':
      return <JobDoneCard jobId={card.jobId} />;
    case 'escalated':
    case 'ustaad_answer':
    case 'review_question':
      return <QuestionCard questionId={card.questionId} forUstaad={forUstaad} />;
    case 'review_fix':
    case 'fix_decided':
      return <FixRecordCard fixRecordId={card.fixRecordId} forUstaad={forUstaad} />;
    case 'word':
      return <WordCard wordId={card.wordId} />;
    default:
      return null;
  }
}
