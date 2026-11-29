import { useMemo, useState } from 'react';
import { addWord, recheckFix, removeWord } from '../../app/actions';
import { openSheet, showToast } from '../../app/uiState';
import type { DB, FixRecord, Job, Lang, Question } from '../../domain/types';
import { capitalize, fixDone, makeFmt, pickLocal, rupees } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { buildHisaab, buildSkill, formatDate } from '../../jobs/outputs';
import { jobsOfFix, verificationOf, type Verification, reviewerOfFix } from '../../kb/kb';
import { getBrand, getMachine, getPart, getSymptom, getTrade } from '../../lexicon';
import { foldKey } from '../../nlu/normalize';
import { JobLine, Slots, VerifyChip } from '../cards';
import { useApp } from '../context';
import { ChevronRight, PlusIcon, SearchIcon, TrashIcon } from '../icons';
import { Button, Field, StatusChip } from '../kit';

type Tab = 'jobs' | 'fixes' | 'questions' | 'hisaab' | 'skills' | 'words';
const TABS: Tab[] = ['jobs', 'fixes', 'questions', 'hisaab', 'skills', 'words'];

type JobStatus = 'open' | Verification;
type DateRange = 'any' | 'today' | '7d' | '30d';

interface Filters {
  machine: string;
  brand: string;
  tech: string;
  status: string;
  date: DateRange;
}
const NO_FILTERS: Filters = { machine: '', brand: '', tech: '', status: '', date: 'any' };

const DAY = 24 * 60 * 60 * 1000;

function inRange(at: number | undefined, range: DateRange): boolean {
  if (range === 'any' || !at) return true;
  const now = Date.now();
  if (range === 'today') return new Date(at).toDateString() === new Date(now).toDateString();
  return now - at <= (range === '7d' ? 7 : 30) * DAY;
}

/** Everything searchable about a job, in every language, folded so spelling does not matter. */
function jobHaystack(db: DB, job: Job): string {
  const machine = getMachine(job.machine);
  const brand = getBrand(job.brand);
  const part = getPart(job.part);
  const bits = [
    job.id, job.billNo, machine?.label.hinglish, machine?.label.hi, machine?.label.en, brand?.name,
    part?.label.hinglish, part?.label.hi, part?.label.en, job.customer?.name, job.customer?.area,
    db.users.find((u) => u.id === job.technicianId)?.name, job.statement,
    job.fix ? fixDone(makeFmt('hinglish', 'show'), job.fix) : '', job.fix ? fixDone(makeFmt('en', 'show'), job.fix) : '',
    ...job.symptoms.flatMap((id) => {
      const s = getSymptom(id);
      return s ? [s.label.hinglish, s.label.hi, s.label.en] : [];
    }),
    job.amount !== undefined ? String(job.amount) : '',
  ];
  return foldKey(bits.filter(Boolean).join(' '));
}

const matches = (haystack: string, query: string): boolean => {
  const needle = foldKey(query);
  return !needle || needle.split(' ').every((word) => haystack.includes(word));
};

const jobStatus = (db: DB, job: Job): JobStatus => (job.status === 'open' ? 'open' : verificationOf(db, job));

export function RecordsScreen() {
  const { db, lang, t } = useApp();
  const [tab, setTab] = useState<Tab>('jobs');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const f = makeFmt(lang, 'show');
  const set = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));
  const filtered = query !== '' || JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const haystacks = useMemo(() => new Map(db.jobs.map((job) => [job.id, jobHaystack(db, job)])), [db]);

  const jobs = useMemo(
    () =>
      db.jobs
        .filter((job) => {
          if (filters.machine && job.machine !== filters.machine) return false;
          if (filters.brand && job.brand !== filters.brand) return false;
          if (filters.tech && job.technicianId !== filters.tech) return false;
          if (filters.status && jobStatus(db, job) !== filters.status) return false;
          if (!inRange(job.doneAt ?? job.openedAt, filters.date)) return false;
          return matches(haystacks.get(job.id) ?? '', query);
        })
        .sort((a, b) => (b.doneAt ?? b.openedAt) - (a.doneAt ?? a.openedAt)),
    [db, filters, query, haystacks],
  );

  const machineIds = useMemo(() => Array.from(new Set(db.jobs.map((j) => j.machine).filter((m): m is string => !!m))), [db]);
  const brandIds = useMemo(() => Array.from(new Set(db.jobs.map((j) => j.brand).filter((b): b is string => !!b))).sort(), [db]);

  const fixes = db.fixes
    .filter((record) => {
      if (filters.machine && record.machine !== filters.machine) return false;
      if (filters.brand && record.brand !== filters.brand) return false;
      if (filters.tech && record.submittedBy !== filters.tech) return false;
      if (filters.status) {
        const want = filters.status === 'verified' ? 'approved' : filters.status;
        if (record.status !== want) return false;
      }
      if (!inRange(record.decidedAt ?? record.submittedAt, filters.date)) return false;
      const hay = foldKey(
        [
          getMachine(record.machine)?.label.hinglish, getMachine(record.machine)?.label.en, getBrand(record.brand)?.name,
          fixDone(makeFmt('hinglish', 'show'), record.fix), fixDone(makeFmt('en', 'show'), record.fix), record.statement,
          record.tip ? pickLocal(record.tip.text, lang) : '', ...record.symptoms.map((id) => getSymptom(id)?.label.hinglish ?? ''),
        ]
          .filter(Boolean)
          .join(' '),
      );
      return matches(hay, query);
    })
    .sort((a, b) => (b.decidedAt ?? b.submittedAt) - (a.decidedAt ?? a.submittedAt));

  const questions = db.questions
    .filter((q) => {
      if (filters.machine && q.machine !== filters.machine) return false;
      if (filters.brand && q.brand !== filters.brand) return false;
      if (filters.tech && q.askedBy !== filters.tech) return false;
      if (filters.status && (filters.status === 'pending') !== (q.status === 'pending')) return false;
      if (!inRange(q.askedAt, filters.date)) return false;
      const hay = foldKey([getMachine(q.machine)?.label.hinglish, getBrand(q.brand)?.name, q.statement, q.answer?.text].filter(Boolean).join(' '));
      return matches(hay, query);
    })
    .sort((a, b) => b.askedAt - a.askedAt);

  const doneJobs = jobs.filter((job) => job.status === 'done');

  return (
    <main className="screen screen--records" data-testid="screen-records">
      <div className="searchbar">
        <SearchIcon size={18} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('rec.search')}
          aria-label={t('rec.search')}
          data-testid="records-search"
        />
      </div>

      <div className="segtabs" role="tablist">
        {TABS.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={`tab-${id}`}>
            {t(`rec.${id}` as UiKey)}
            <span className="segtabs__n">
              {id === 'jobs' ? db.jobs.length
              : id === 'fixes' ? db.fixes.length
              : id === 'questions' ? db.questions.length
              : id === 'hisaab' ? db.jobs.filter((j) => j.status === 'done').length
              : id === 'skills' ? db.users.filter((u) => u.role !== 'owner').length
              : db.words.length}
            </span>
          </button>
        ))}
      </div>

      {tab !== 'words' && (
        <div className="filters" data-testid="filters">
          <select value={filters.machine} onChange={(e) => set({ machine: e.target.value })} aria-label={t('rec.allMachines')} data-testid="filter-machine">
            <option value="">{t('rec.allMachines')}</option>
            {machineIds.map((id) => (
              <option key={id} value={id}>
                {capitalize(f.machine(id))}
              </option>
            ))}
          </select>
          <select value={filters.brand} onChange={(e) => set({ brand: e.target.value })} aria-label={t('rec.allBrands')} data-testid="filter-brand">
            <option value="">{t('rec.allBrands')}</option>
            {brandIds.map((id) => (
              <option key={id} value={id}>
                {f.brand(id)}
              </option>
            ))}
          </select>
          <select value={filters.tech} onChange={(e) => set({ tech: e.target.value })} aria-label={t('rec.allTechs')} data-testid="filter-tech">
            <option value="">{t('rec.allTechs')}</option>
            {db.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
          <select value={filters.status} onChange={(e) => set({ status: e.target.value })} aria-label={t('rec.allStatus')} data-testid="filter-status">
            <option value="">{t('rec.allStatus')}</option>
            {(['open', 'verified', 'pending', 'rejected'] as const).map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
          <select value={filters.date} onChange={(e) => set({ date: e.target.value as DateRange })} aria-label={t('rec.anyDate')} data-testid="filter-date">
            <option value="any">{t('rec.anyDate')}</option>
            <option value="today">{t('rec.today')}</option>
            <option value="7d">{t('rec.7d')}</option>
            <option value="30d">{t('rec.30d')}</option>
          </select>
          {filtered && (
            <button
              type="button"
              className="filters__clear"
              onClick={() => {
                setFilters(NO_FILTERS);
                setQuery('');
              }}
            >
              {t('rec.clear')}
            </button>
          )}
        </div>
      )}

      {tab === 'jobs' && (
        <>
          <PilotNumbers />
          <p className="count" data-testid="records-count">
            {t('rec.count', { n: jobs.length })}
          </p>
          <div className="list">
            {jobs.map((job) => (
              <div key={job.id} className="list__item" data-testid="job-row">
                <JobLine job={job} onOpen={() => openSheet({ type: 'job', jobId: job.id })} />
                <JobStatusChip status={jobStatus(db, job)} />
              </div>
            ))}
            {!jobs.length && <Empty />}
          </div>
        </>
      )}

      {tab === 'fixes' && (
        <>
          <p className="count">{t('rec.count', { n: fixes.length })}</p>
          <div className="list">
            {fixes.map((record) => (
              <FixRow key={record.id} record={record} />
            ))}
            {!fixes.length && <Empty />}
          </div>
        </>
      )}

      {tab === 'questions' && (
        <>
          <p className="count">{t('rec.count', { n: questions.length })}</p>
          <div className="list">
            {questions.map((q) => (
              <QuestionRow key={q.id} q={q} />
            ))}
            {!questions.length && <Empty />}
          </div>
        </>
      )}

      {tab === 'hisaab' && (
        <>
          <p className="count">
            {t('rec.count', { n: doneJobs.length })} · {t('rec.total')} <strong>{rupees(doneJobs.reduce((sum, j) => sum + (j.amount ?? 0), 0))}</strong>
          </p>
          <div className="list">
            {doneJobs.map((job) => {
              const entry = buildHisaab(db, job, lang);
              return (
                <button key={job.id} type="button" className="list__item list__item--button" onClick={() => openSheet({ type: 'hisaab', jobId: job.id })} data-testid="hisaab-row">
                  <span className="jobline">
                    <span className="jobline__main">
                      <strong>{entry.amount !== undefined ? rupees(entry.amount) : '—'}</strong> · {entry.item}
                    </span>
                    <span className="jobline__meta">
                      {[entry.billNo, entry.date, entry.customer, entry.payment ? t(`hisaab.${entry.payment}`) : '', entry.warranty ? `${t('job.warranty')}: ${entry.warranty}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <ChevronRight size={18} />
                </button>
              );
            })}
            {!doneJobs.length && <Empty />}
          </div>
        </>
      )}

      {tab === 'skills' && <SkillLog jobs={doneJobs} tech={filters.tech} />}
      {tab === 'words' && <Words query={query} />}
    </main>
  );
}

function Empty() {
  const { t } = useApp();
  return <p className="empty">{t('rec.empty')}</p>;
}

function JobStatusChip({ status }: { status: JobStatus }) {
  const { t } = useApp();
  if (status === 'open') return <StatusChip tone="info">{t('status.open')}</StatusChip>;
  return <VerifyChip status={status} />;
}

function FixRow({ record }: { record: FixRecord }) {
  const { db, lang, t } = useApp();
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const linked = jobsOfFix(db, record.id);
  // A fix goes back to the Ustaad for its machine.
  const ustaadName = nameOf(reviewerOfFix(db, record));
  const tone = record.status === 'approved' ? 'ok' : record.status === 'rejected' ? 'bad' : 'warn';
  return (
    <div className="list__item list__item--stack" data-testid="fix-row" data-status={record.status}>
      <div className="list__top">
        <span className="chiprow">
          <StatusChip tone={tone}>{t(`status.${record.status}`)}</StatusChip>
          {record.recheck && <StatusChip tone="warn">{t('ustaad.recheck')}</StatusChip>}
        </span>
        <span className="list__meta">
          {[
            record.origin === 'seed' ? t('rec.seed') : nameOf(record.submittedBy),
            record.decidedBy ? `${t(`status.${record.status}`)}: ${nameOf(record.decidedBy)}` : '',
            formatDate(record.decidedAt ?? record.submittedAt, lang),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      <Slots machine={record.machine} symptoms={record.symptoms} fix={record.fix} />
      {record.tip && (
        <blockquote className="tip tip--small">
          <span className="tip__by">{t('diag.tip', { name: nameOf(record.tip.by) })}</span>
          {pickLocal(record.tip.text, lang)}
        </blockquote>
      )}
      <div className="list__actions">
        {linked.length > 0 && (
          <button type="button" className="why" onClick={() => openSheet({ type: 'evidence', jobIds: linked.map((j) => j.id), title: t('rec.jobsLinked', { n: linked.length }) })}>
            {t('rec.jobsLinked', { n: linked.length })}
            <ChevronRight size={16} />
          </button>
        )}
        {record.status !== 'pending' && !record.recheck && (
          <button
            type="button"
            className="why why--quiet"
            onClick={() => {
              recheckFix(record.id);
              showToast(t('rec.recheck.sent', { name: ustaadName }));
            }}
            data-testid="recheck-fix"
          >
            {t('rec.recheck')}
          </button>
        )}
      </div>
    </div>
  );
}

function QuestionRow({ q }: { q: Question }) {
  const { db, lang, t } = useApp();
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  return (
    <div className="list__item list__item--stack" data-testid="question-row">
      <div className="list__top">
        <StatusChip tone={q.status === 'pending' ? 'warn' : 'ok'}>{q.status === 'pending' ? t('status.waiting') : t('status.answered')}</StatusChip>
        <span className="list__meta">
          {nameOf(q.askedBy)} · {formatDate(q.askedAt, lang)}
        </span>
      </div>
      <Slots machine={q.machine} brand={q.brand} symptoms={q.symptoms} />
      {q.statement && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{q.statement}”
        </p>
      )}
      {q.answer && (
        <blockquote className="tip tip--answer tip--small">
          <span className="tip__by">{t('diag.answer', { name: nameOf(q.answer.by) })}</span>
          {q.answer.text}
        </blockquote>
      )}
    </div>
  );
}

function SkillLog({ jobs, tech }: { jobs: Job[]; tech: string }) {
  const { db, lang, t } = useApp();
  const people = db.users.filter((u) => u.role !== 'owner' && (!tech || u.id === tech));
  return (
    <div className="skills">
      {people.map((person) => {
        const mine = jobs.filter((j) => j.technicianId === person.id);
        const verified = mine.filter((j) => verificationOf(db, j) === 'verified').length;
        return (
          <section key={person.id} className="skills__person" data-testid="skill-person">
            <header>
              <span className={`avatar avatar--${person.role}`}>{person.name.charAt(0)}</span>
              <strong>{t('skill.summary', { name: person.name, done: mine.length, verified })}</strong>
            </header>
            <div className="list">
              {mine.map((job) => {
                const skill = buildSkill(db, job, lang);
                return (
                  <div key={job.id} className="list__item" data-testid="skill-row">
                    <span className="jobline">
                      <span className="jobline__main">
                        <strong>{skill.machine}</strong>
                        {skill.fault || skill.action ? ` · ${[skill.fault, skill.action].filter(Boolean).join(' → ')}` : ''}
                      </span>
                      <span className="jobline__meta">{skill.date}</span>
                    </span>
                    <VerifyChip status={skill.status} />
                  </div>
                );
              })}
              {!mine.length && <Empty />}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const targetLabel = (lang: Lang, kind: string, id: string): string => {
  const f = makeFmt(lang, 'show');
  return kind === 'machine' ? f.machine(id) : kind === 'brand' ? f.brand(id) : kind === 'part' ? f.part(id) : f.symptom(id);
};

function Words({ query }: { query: string }) {
  const { db, lang, t } = useApp();
  const [phrase, setPhrase] = useState('');
  const [meaning, setMeaning] = useState('');
  const [error, setError] = useState('');
  const trade = getTrade(db.shop.trade);
  const words = db.words.filter((w) => matches(foldKey(`${w.phrase} ${targetLabel(lang, w.target.kind, w.target.id)}`), query));

  const submit = () => {
    const result = addWord(phrase, meaning);
    if (result === 'ok') {
      setPhrase('');
      setMeaning('');
      setError('');
    } else {
      setError(t(result === 'known-word' ? 'rec.wordKnown' : 'rec.wordBad'));
    }
  };

  return (
    <div className="words">
      <p className="sheet__label">{t('rec.shopWords')}</p>
      <div className="list" data-testid="word-list">
        {words.map((word) => (
          <div key={word.id} className="list__item" data-testid="word-row">
            <span className="jobline">
              <span className="jobline__main">
                <strong>{word.phrase}</strong> {t('word.means')} <strong>{targetLabel(lang, word.target.kind, word.target.id)}</strong>
              </span>
              <span className="jobline__meta">
                {[t(`rec.${word.origin}` as UiKey), t('rec.by', { name: db.users.find((u) => u.id === word.addedBy)?.name ?? '' }), formatDate(word.addedAt, lang)].join(' · ')}
              </span>
            </span>
            <button type="button" className="iconbtn iconbtn--soft" onClick={() => removeWord(word.id)} aria-label={t('delete')} title={t('delete')}>
              <TrashIcon size={18} />
            </button>
          </div>
        ))}
        {!words.length && <p className="empty">{t('rec.noWords')}</p>}
      </div>

      <div className="wordform">
        <Field label={t('rec.word')}>
          <input value={phrase} onChange={(e) => setPhrase(e.target.value)} autoCapitalize="none" autoComplete="off" data-testid="word-phrase" />
        </Field>
        <Field label={t('rec.meaning')} error={error}>
          <input
            value={meaning}
            onChange={(e) => {
              setMeaning(e.target.value);
              setError('');
            }}
            autoCapitalize="none"
            autoComplete="off"
            data-testid="word-meaning"
          />
        </Field>
        <Button variant="dark" size="md" icon={<PlusIcon size={18} />} onClick={submit} data-testid="word-add">
          {t('rec.addWord')}
        </Button>
      </div>

      <details className="builtin">
        <summary>
          {t('rec.builtIn')} · {trade.label[lang]}
        </summary>
        {[...trade.machines, ...trade.parts].map((entry) => (
          <p key={entry.id}>
            <strong>{entry.label[lang]}</strong>
            <span>{entry.words.join(', ')}</span>
          </p>
        ))}
      </details>
    </div>
  );
}

/**
 * The pilot's own measures, recorded by the product: how many jobs are
 * logged by voice, and repeat visits per 100 jobs.
 */
function PilotNumbers() {
  const { db, t } = useApp();
  const done = db.jobs.filter((j) => j.status === 'done');
  const logged = done.filter((j) => j.source !== 'seed');
  const byVoice = logged.filter((j) => j.source === 'mic' || j.source === 'dictation').length;
  const repeats = done.reduce((sum, j) => sum + (j.repeatVisits ?? 0), 0);
  return (
    <section className="pilot" data-testid="pilot" title={t('rec.pilot.note')}>
      <div>
        <strong>{done.length}</strong>
        <span>{t('rec.pilot.jobs')}</span>
      </div>
      <div>
        <strong>{logged.length ? `${byVoice}/${logged.length}` : '—'}</strong>
        <span>{t('rec.pilot.voice')}</span>
      </div>
      <div>
        {/* The count first; the rate is the pilot's own signal, in the brief's words. */}
        <strong>{done.length ? repeats : '—'}</strong>
        <span>{t('rec.pilot.repeat', { rate: done.length ? ((repeats / done.length) * 100).toFixed(1).replace(/\.0$/, '') : '—' })}</span>
      </div>
    </section>
  );
}
