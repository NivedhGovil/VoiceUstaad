import { useState } from 'react';
import { openSheet, requestRecords, showToast } from '../app/uiState';
import { addQuestionPhoto, goScreen, removeQuestionPhoto, undoJob } from '../app/actions';
import { shrinkPhoto } from '../assist/photos';
import type { Card, Diagnosis, FixKey, Job, JobDraft, Lang, Message, ResultRow } from '../domain/types';
import {
  capitalize, customerName, evidenceLine, faultPhrase, fixDone, machinePhrase, makeFmt, pickLocal, rupees, splitFix, labelText } from '../i18n/format';
import { formatDate, warrantyText } from '../jobs/outputs';
import { isTrial, jobsOfFix, nextFix, recheckOfJobs, reviewerOfFix, verificationOf, type Verification } from '../kb/kb';
import { getMachine, getSymptom } from '../lexicon';
import { useApp, useText } from './context';
import {
  AlertIcon, BadgeIcon, BoltIcon, CardIcon, ChatIcon, CheckIcon, ChevronRight, ClockIcon, CrossIcon, GlobeIcon, RupeeIcon,
  ShieldIcon, UndoIcon,
  HelpIcon,
} from './icons';
import { Row, StatusChip, type Tone, SourceTag } from './kit';
import { MachineIcon } from './machineIcons';

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

const VERIFY_TONE: Record<Verification, Tone> = { verified: 'ok', pending: 'warn', rejected: 'bad', none: 'muted' };

/** How a job saved by itself was solved: shop record, guide, internet or the Ustaad. */
export function SolvedChip({ job }: { job: Job }) {
  const { t } = useApp();
  if (!job.solvedWith) return null;
  return (
    <span className="chip chip--muted" data-testid="solved-with">
      <CheckIcon size={12} /> {t(`solved.${job.solvedWith}`)}
    </span>
  );
}

export function VerifyChip({ status, trial }: { status: Verification; trial?: boolean }) {
  const { t } = useApp();
  const icon = status === 'verified' ? <CheckIcon size={14} /> : status === 'pending' ? <ClockIcon size={14} /> : status === 'rejected' ? <CrossIcon size={14} /> : undefined;
  return (
    <StatusChip tone={VERIFY_TONE[status]} icon={icon}>
      {status === 'pending' && trial ? t('kb.trial') : t(`status.${status}`)}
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
      {title && (
        <span className="slot slot--machine">
          <MachineIcon id={machine} size={18} />
          {capitalize(title)}
        </span>
      )}
      {symptoms.map((id) => (
        <span key={id} className={`slot ${getSymptom(id)?.kind === 'observation' ? 'slot--obs' : 'slot--fault'}`}>
          {(() => { const s = getSymptom(id); return s ? labelText(s.short, lang) : id; })()}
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
      <span className="safety__sign">
        <AlertIcon size={20} />
      </span>
      <div>
        <strong>{t('diag.safety')}</strong>
        <p>{labelText(def.safety, lang)}</p>
        {def.trainedOnly && (
          <p className="safety__small safety__hv">
            <BoltIcon size={14} /> {t('diag.trained', { name: ustaadNameFor(machine) })}
          </p>
        )}
      </div>
    </div>
  );
}

export function DiagnosisCard({ d, noSafety }: { d: Diagnosis; noSafety?: boolean }) {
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
          <SourceTag tone="ok" icon={<ShieldIcon size={13} />} label={t('prov.shop')} />
        ) : (
          <SourceTag tone="info" icon={<ChatIcon size={13} />} label={t('prov.ustaad', { name: nameOf(answered?.answer?.by) })} />
        )}
        <span className="card__title">
          <MachineIcon id={d.machine} size={24} />
          {capitalize(machinePhrase(f, d.machine, d.brand))} · {faultPhrase(f, d.symptoms)}
        </span>
      </header>

      {!noSafety && <SafetyBox machine={d.machine} />}

      {fromJobs && d.group && top && (
        <div className="provline" data-testid="provenance-evidence">
          <p>{t('prov.evidence', { count: top.count, total: d.total })}</p>
          <small>
            {d.group.kind === 'brand'
              ? t('prov.scope.brand', { brand: f.brand(d.group.id) })
              : t('prov.scope.machine', { machine: f.machine(d.group.id) })}{' '}
            {approverLine(db, d, top.fix, t)}
          </small>
          {/* Counted from the jobs themselves: how many, and how many came back for the same fault. */}
          <small data-testid="diag-history">{t('diag.history', { total: jobs.length, back: jobs.filter((j) => (j.repeatVisits ?? 0) > 0).length })}</small>
        </div>
      )}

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
      <p className="card__note card__note--quiet">{t('prov.never')}</p>
    </section>
  );
}

/** Who approved the fix being recommended, from its own record. */
function approverLine(db: ReturnType<typeof useApp>['db'], d: Diagnosis, fix: FixKey, t: ReturnType<typeof useApp>['t']): string {
  const record = db.fixes.find((r) => r.status === 'approved' && r.machine === d.machine && r.fix === fix && r.symptoms.some((s) => d.symptoms.includes(s)));
  const name = db.users.find((u) => u.id === record?.decidedBy)?.name;
  if (name) return t('prov.approvedBy', { name });
  return record?.trusted === 'worked' ? t('prov.worked') : '';
}

type Stage = 'ask' | 'search' | 'escalate' | 'review' | 'decided' | 'shared';
const STAGES: Stage[] = ['ask', 'search', 'escalate', 'review', 'decided', 'shared'];

/**
 * Where a piece of knowledge is in its life: asked, looked for in the shop's
 * record, sent to the Ustaad, reviewed, approved (or rejected), and then
 * available to every technician. (A fix that worked on a job is trusted at once
 * and does not pass through the Ustaad; this shows a question's way to him.)
 */
export function Lifecycle({ at, rejected, lang }: { at: Stage; rejected?: boolean; lang?: Lang }) {
  const t = useText(lang);
  const now = STAGES.indexOf(at);
  const label: Record<Stage, string> = {
    ask: t('life.ask'),
    search: t('life.search'),
    escalate: t('life.escalate'),
    review: t('life.review'),
    decided: rejected ? t('life.rejected') : t('life.approved'),
    shared: t('life.shared'),
  };
  return (
    <ol className="lifecycle" aria-label={t('life.title')} data-testid="lifecycle" data-at={at}>
      {STAGES.map((stage, i) => {
        if (rejected && stage === 'shared') return null;
        const state = i < now ? 'done' : i === now ? 'now' : 'todo';
        return (
          <li key={stage} className={`lifecycle__step lifecycle__step--${state}${rejected && stage === 'decided' ? ' lifecycle__step--rejected' : ''}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="lifecycle__dot" aria-hidden="true" />
            {label[stage]}
          </li>
        );
      })}
    </ol>
  );
}

/** The shop has nothing verified for this fault: say so plainly, and show where it goes next. */
export function NoRecordCard({ machine, symptoms, webOff, noSafety }: { machine: string; symptoms: string[]; webOff?: 'not_set_up' | 'offline'; noSafety?: boolean }) {
  const { lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  return (
    <section className="card card--norecord" data-testid="no-record-card">
      <header className="card__head">
        <StatusChip tone="warn" icon={<AlertIcon size={14} />}>
          <span data-testid="provenance">{t('prov.none')}</span>
        </StatusChip>
        <span className="card__title">
          <MachineIcon id={machine} size={24} />
          {capitalize(f.machine(machine))} · {faultPhrase(f, symptoms)}
        </span>
      </header>
      {webOff && (
        <p className="card__note card__note--warn" data-testid="web-off" data-reason={webOff}>
          {t(webOff === 'offline' ? 'web.off.offline' : 'web.off.notSetUp')}
        </p>
      )}
      {!noSafety && <SafetyBox machine={machine} />}
      <Lifecycle at="escalate" />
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
  const record = job.fixRecordId ? db.fixes.find((r) => r.id === job.fixRecordId) : undefined;
  const trial = !!record && isTrial(record);
  const canUndo = db.convos[user.id]?.lastSave?.jobId === job.id;
  const tiles = [
    { type: 'bill', icon: <ChatIcon size={22} />, title: t('tile.bill'), sub: shop.upiId ? t('tile.bill.upi') : t('tile.bill.noUpi') },
    {
      type: 'hisaab', icon: <RupeeIcon size={22} />, title: t('tile.hisaab'),
      sub: job.warrantyMonths === undefined ? t('tile.hisaab.none') : (warrantyText(job.warrantyMonths, lang) as string),
    },
    { type: 'skill', icon: <BadgeIcon size={22} />, title: t('tile.skill'), sub: db.users.find((u) => u.id === job.technicianId)?.name ?? '' },
    { type: 'diagnostic', icon: <CardIcon size={22} />, title: t('tile.card'), sub: status === 'pending' && trial ? t('kb.trial') : t(`status.${status}`) },
  ] as const;

  return (
    <section className="card card--done" data-testid="job-done-card">
      <header className="card__head">
        <StatusChip tone="ok" icon={<CheckIcon size={14} />}>
          {t('job.saved')}
        </StatusChip>
        <VerifyChip status={status} trial={trial} />
        <SolvedChip job={job} />
      </header>
      <p className="card__summary">
        <strong>{[customerName(lang, job.customer), capitalize(machinePhrase(f, job.machine, job.brand))].filter(Boolean).join(' · ')}</strong>
        <span>
          {job.fix ? capitalize(fixDone(f, job.fix)) : ''} · {job.amount !== undefined ? rupees(job.amount) : ''} · {job.billNo}
        </span>
      </p>
      {status === 'pending' && trial && <p className="card__note">{t('job.trial')}</p>}
      {status === 'pending' && !trial && <p className="card__note card__note--warn">{t('job.newFix', { name: ustaadName })}</p>}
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

/** Photos of the machine on a question: the technician adds them, the Ustaad sees them. */
function QuestionPhotos({ questionId, photos, canAdd }: { questionId: string; photos: string[]; canAdd: boolean }) {
  const { t } = useApp();
  const [busy, setBusy] = useState(false);
  if (!photos.length && !canAdd) return null;
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files).slice(0, 3)) addQuestionPhoto(questionId, await shrinkPhoto(file));
    } catch {
      showToast(t('photo.bad'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="qphotos" data-testid="question-photos">
      {photos.map((src, i) => (
        <span key={i} className="qphotos__item">
          <img src={src} alt={t('photo.alt', { n: i + 1 })} data-testid="question-photo" />
          {canAdd && (
            <button type="button" className="qphotos__remove" onClick={() => removeQuestionPhoto(questionId, i)} aria-label={t('photo.remove')}>
              ×
            </button>
          )}
        </span>
      ))}
      {canAdd && photos.length < 3 && (
        <label className="qphotos__add" data-testid="photo-add">
          <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => void add(e.target.files)} disabled={busy} data-testid="photo-input" />
          <span>{busy ? '…' : `+ ${t('photo.add')}`}</span>
        </label>
      )}
    </div>
  );
}

export function QuestionCard({ questionId, forUstaad, messageId }: { questionId: string; forUstaad?: boolean; messageId?: string }) {
  const { db, lang, t, user } = useApp();
  const q = db.questions.find((item) => item.id === questionId);
  if (!q) return null;
  // Photos are added only when they were asked for, and only on the newest card for the question.
  const mine = db.convos[user.id];
  const asked = mine?.pending?.kind === 'after_answer' && mine.pending.questionId === q.id && !!mine.pending.needPhotos;
  const newest = [...(mine?.messages ?? [])].reverse().find((m) => m.card && 'questionId' in m.card && m.card.questionId === q.id)?.id;
  const canAddPhotos = !forUstaad && q.askedBy === user.id && asked && (!messageId || messageId === newest);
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
      <Lifecycle at={q.status === 'pending' ? 'review' : 'shared'} />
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
      {!!q.followUps?.length && (
        <ul className="followups" data-testid="question-followups">
          {q.followUps.map((fu, i) => (
            <li key={i}>
              <strong>{t('q.notFixed')}</strong>
              {fu.answer && <span>“{fu.answer}”</span>}
              {fu.kind === 'photo_check' && fu.text && (
                <span className="quote quote--web">
                  <span className="quote__by">{t('q.photoCheck')}</span>
                  {fu.text}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <QuestionPhotos questionId={q.id} photos={q.photos ?? []} canAdd={canAddPhotos} />
      {q.answer && q.status === 'answered' ? (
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
          {isTrial(record) ? t('kb.trial') : t(`status.${record.status}`)}
        </StatusChip>
        <span className="card__eyebrow">
          {record.recheck ? t('ustaad.recheck') : `${t('ustaad.newFix')} · ${nameOf(record.submittedBy)}`}
        </span>
      </header>
      <Slots machine={record.machine} brand={brand} symptoms={record.symptoms} fix={record.fix} />
      {record.origin !== 'seed' && (
        <Lifecycle at={record.status === 'pending' ? 'review' : record.status === 'approved' ? 'shared' : 'decided'} rejected={record.status === 'rejected'} />
      )}
      {!!record.recheck?.repeatVisits && <p className="card__note card__note--warn">{t('ustaad.repeats', { n: record.recheck.repeatVisits })}</p>}
      {record.statement && record.origin === 'job' && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{record.statement}”
        </p>
      )}
      {linked > 0 && <p className="card__note">{t('ustaad.jobs', { n: linked })}</p>}
      {forUstaad && record.status === 'pending' && <ReviewDetail fixRecordId={record.id} />}
      {record.infoRequest && (
        <div className="inforeq" data-testid="info-request">
          <p className="quote">
            <span className="quote__by">{t('info.asked', { name: nameOf(record.infoRequest.by) })}</span>“{record.infoRequest.text}”
          </p>
          {record.infoRequest.reply ? (
            <p className="quote">
              <span className="quote__by">{t('info.replied', { name: nameOf(record.submittedBy) })}</span>“{record.infoRequest.reply.text}”
            </p>
          ) : (
            <p className="card__note card__note--warn">{t('info.waiting', { name: nameOf(record.submittedBy) })}</p>
          )}
        </div>
      )}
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
 * purpose: no counts, no "verified", and a plain note that it is not the
 * shop's record. The pages it came from are kept with the case, not shown:
 * the technician gets only what to do (the owner's instruction).
 */
export function WebAnswerCard({ machine, brand, symptoms, checks = [], noSafety }: { machine: string; brand?: string; symptoms: string[]; checks?: string[]; noSafety?: boolean }) {
  const { lang, t, ustaadNameFor } = useApp();
  const f = makeFmt(lang, 'show');
  return (
    <section className="card card--web" data-testid="web-card">
      <header className="card__head">
        <SourceTag tone="info" icon={<GlobeIcon size={13} />} label={t('web.chip')} />
        <span className="card__title">
          <MachineIcon id={machine} size={24} />
          {capitalize(machinePhrase(f, machine, brand))} · {faultPhrase(f, symptoms)}
        </span>
      </header>
      {!noSafety && <SafetyBox machine={machine} />}
      {/* Laid out like the shop's answer: the checks as tiles, the first one marked. */}
      {checks.length > 0 && (
        <>
          <div className="provline provline--web" data-testid="web-prov">
            <p>{t('web.prov')}</p>
          </div>
          <ol className="fixlist" data-testid="web-checks">
            {checks.map((check, i) => (
              <li key={check} className={`fix${i === 0 ? ' fix--top' : ''}`} data-testid="web-check">
                <div className="fix__row">
                  <span className="fix__name fix__name--step">{check}</span>
                  {i === 0 && <span className="fix__flag">{t('diag.checkFirst')}</span>}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="card__note card__note--warn">{t('web.note', { name: ustaadNameFor(machine) })}</p>
    </section>
  );
}

/** Guided troubleshooting: what to check, marked as the shop's unconfirmed records or general guidance. */
function GuideCard({ card, noSafety }: { card: Extract<Card, { type: 'guide' }>; noSafety?: boolean }) {
  const { lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  return (
    <section className="card card--guide" data-testid="guide-card" data-round={card.round}>
      <header className="card__head">
        <SourceTag tone="info" icon={<HelpIcon size={13} />} label={t('guide.prov')} />
        <span className="card__title">
          <MachineIcon id={card.machine} size={24} />
          {capitalize(f.machine(card.machine))} · {faultPhrase(f, card.symptoms)}
          {card.code && <b className="card__code" data-testid="guide-code">{card.code}</b>}
        </span>
      </header>
      {card.meaning && card.round === 1 && (
        <p className="guide__meaning" data-testid="guide-meaning">
          <b>{card.code}</b> {card.meaning}
          {card.source && <small>{t('guide.code.source', { source: card.source })}</small>}
        </p>
      )}
      <p className="card__eyebrow">{t(card.round === 1 ? 'guide.round1' : card.round === 2 ? 'guide.round2' : 'guide.round3')}</p>
      <ol className="guide__steps">
        {card.steps.map((step, i) => (
          <li key={i} data-testid="guide-step" data-source={step.source}>
            <span className={`chip chip--${step.source === 'guide' ? 'info' : step.source === 'code' ? 'ok' : 'warn'}`}>{t(`guide.src.${step.source}`)}</span>
            <span>{step.text}</span>
          </li>
        ))}
      </ol>
      {!noSafety && <SafetyBox machine={card.machine} />}
    </section>
  );
}

const SEND_TONE: Record<Extract<Card, { type: 'send' }>['status'], Tone> = {
  confirm: 'info', sending: 'info', sent: 'ok', failed: 'bad', not_set_up: 'warn', no_phone: 'warn',
};

/** A record sent, or to be sent, by WhatsApp: to whom, what, and what really happened. */
function SendCard({ card }: { card: Extract<Card, { type: 'send' }> }) {
  const { db, t } = useApp();
  const who = db.users.find((u) => u.id === card.to)?.name ?? card.toNumber ?? '';
  return (
    <section className="card" data-testid="send-card" data-status={card.status}>
      <header className="card__head">
        <StatusChip tone={SEND_TONE[card.status]}>{t(`send.st.${card.status}`)}</StatusChip>
        <span className="muted">{t('send.to', { name: who })}</span>
      </header>
      <details>
        <summary>{t('send.preview')}</summary>
        <pre className="send__preview" data-testid="send-preview">{card.text}</pre>
        <p className="muted">{t('send.receipt')}</p>
      </details>
      {card.share && (
        <>
          <a className="btn btn--ghost" href={card.share} target="_blank" rel="noopener noreferrer" data-testid="send-share">
            {t('send.share')}
          </a>
          <p className="card__note">{t('send.share.note')}</p>
        </>
      )}
    </section>
  );
}

/** The structured card under a reply, if it has one. */
export function MessageCard({ card, message, forUstaad }: { card: Card; message: Message; forUstaad?: boolean }) {
  switch (card.type) {
    case 'web_answer':
      return <WebAnswerCard machine={card.machine} brand={card.brand} symptoms={card.symptoms} checks={card.checks} noSafety={message.noSafety} />;
    case 'diagnosis':
      return <DiagnosisCard d={card.diagnosis} noSafety={message.noSafety} />;
    case 'job_draft':
      return <JobDraftCard draft={card.draft} />;
    case 'job_done':
      return <JobDoneCard jobId={card.jobId} />;
    case 'escalated':
    case 'ustaad_answer':
    case 'review_question':
      return <QuestionCard questionId={card.questionId} forUstaad={forUstaad} messageId={message.id} />;
    case 'review_fix':
    case 'fix_decided':
      return <FixRecordCard fixRecordId={card.fixRecordId} forUstaad={forUstaad} />;
    case 'word':
      return <WordCard wordId={card.wordId} />;
    case 'results':
      return <ResultsCard rows={card.rows} open={card.open} />;
    case 'no_record':
      return <NoRecordCard machine={card.machine} symptoms={card.symptoms} webOff={card.webOff} noSafety={message.noSafety} />;
    case 'send':
      return <SendCard card={card} />;
    case 'guide':
      return <GuideCard card={card} noSafety={message.noSafety} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* What a spoken command found                                         */
/* ------------------------------------------------------------------ */

function ResultLine({ row }: { row: ResultRow }) {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  switch (row.kind) {
    case 'job': {
      const job = db.jobs.find((j) => j.id === row.jobId);
      return job ? <JobLine job={job} /> : null;
    }
    case 'fault':
      return (
        <div className="jobline">
          <span className="jobline__main">
            <strong>{capitalize(f.machine(row.machine))}</strong> · {f.symptom(row.symptom)}
          </span>
          <span className="jobline__meta">{t('res.fault', { n: row.count, v: row.verified })}</span>
        </div>
      );
    case 'person': {
      const person = db.users.find((u) => u.id === row.userId);
      return (
        <div className="jobline">
          <span className="jobline__main">
            <strong>{person?.name ?? ''}</strong>
          </span>
          <span className="jobline__meta">{t('res.person', { n: row.done, v: row.verified })}</span>
        </div>
      );
    }
    case 'fix': {
      const record = db.fixes.find((x) => x.id === row.fixRecordId);
      if (!record) return null;
      return (
        <div className="jobline">
          <span className="jobline__main">
            <strong>{capitalize(f.machine(record.machine))}</strong> · {fixDone(f, record.fix)}
          </span>
          <span className="jobline__meta">{[t('res.fixBy', { name: db.users.find((u) => u.id === record.submittedBy)?.name ?? '' }), formatDate(record.submittedAt, lang)].join(' · ')}</span>
        </div>
      );
    }
    case 'question': {
      const q = db.questions.find((x) => x.id === row.questionId);
      if (!q) return null;
      return (
        <div className="jobline">
          <span className="jobline__main">
            <strong>{capitalize(f.machine(q.machine))}</strong> · {q.symptoms.map((s) => f.symptom(s)).join(', ')}
          </span>
          <span className="jobline__meta">{[db.users.find((u) => u.id === q.askedBy)?.name ?? '', formatDate(q.askedAt, lang)].join(' · ')}</span>
        </div>
      );
    }
  }
}

/** Taken from the records when the question was asked; "Records" shows them as they are now. */
export function ResultsCard({ rows, open }: { rows: ResultRow[]; open?: Extract<Card, { type: 'results' }>['open'] }) {
  const { t } = useApp();
  return (
    <div className="card card--results" data-testid="results-card">
      <span className="provenance provenance--record">
        <ShieldIcon size={14} /> {t('prov.records')}
      </span>
      {rows.length > 0 && (
        <div className="list">
          {rows.map((row, i) => (
            <ResultLine key={i} row={row} />
          ))}
        </div>
      )}
      {open && (
        <button
          type="button"
          className="why"
          onClick={() => {
            requestRecords(open.section, open.query);
            goScreen('records');
          }}
          data-testid="results-open"
        >
          {t('res.open')} <ChevronRight size={14} />
        </button>
      )}
    </div>
  );
}

/**
 * What an Ustaad needs to decide on a proposed fix: what else the technician
 * saw, what they did not say, and what the shop's verified record already
 * shows for this fault. Shown, never decided for them.
 */
function ReviewDetail({ fixRecordId }: { fixRecordId: string }) {
  const { db, lang, t } = useApp();
  const record = db.fixes.find((x) => x.id === fixRecordId);
  if (!record) return null;
  const f = makeFmt(lang, 'show');
  const jobs = jobsOfFix(db, record.id);
  const observed = [...new Set(jobs.flatMap((j) => j.symptoms))].filter((s) => !record.symptoms.includes(s));
  const missing = [
    !record.brand && !jobs.some((j) => j.brand) ? t('rev.missing.brand') : '',
    !record.symptoms.length ? t('rev.missing.fault') : '',
    jobs.length > 0 && jobs.every((j) => j.amount === undefined) ? t('rev.missing.amount') : '',
    jobs.length === 1 ? t('rev.oneJob') : '',
  ].filter(Boolean);
  // The verified jobs on this machine and fault, by the fix that was done: the record the new fix joins.
  const history = new Map<FixKey, number>();
  for (const job of db.jobs) {
    if (job.status !== 'done' || job.machine !== record.machine || !job.fix) continue;
    if (!job.symptoms.some((s) => record.symptoms.includes(s))) continue;
    if (verificationOf(db, job) !== 'verified') continue;
    history.set(job.fix, (history.get(job.fix) ?? 0) + 1);
  }
  const rows = [...history.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <div className="reviewbox" data-testid="review-detail">
      {observed.length > 0 && (
        <p>
          <strong>{t('rev.observed')}:</strong> {observed.map((s) => f.symptom(s)).join(', ')}
        </p>
      )}
      {missing.length > 0 && (
        <p data-testid="review-missing">
          <strong>{t('rev.missing')}:</strong> {missing.join(', ')}
        </p>
      )}
      <p>
        <strong>{t('rev.history')}:</strong>
      </p>
      {rows.length ? (
        <ul className="plainlist" data-testid="review-history">
          {rows.map(([fix, n]) => (
            <li key={fix}>{t('rev.history.row', { fix: capitalize(fixDone(f, fix)), n })}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('rev.history.none')}</p>
      )}
    </div>
  );
}
