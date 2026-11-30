import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Face } from '../faces';
import { addSpeechTerm, addWord, canEditWords, editWord, goScreen, openQueueItem, recheckFix, removeSpeechTerm, removeWord, reviewFromRecords } from '../../app/actions';
import { noteSeen, openSheet, showToast, takeRecordsQuery, takeRecordsSection } from '../../app/uiState';
import type { DB, FixRecord, Job, Lang, LearnedWord, Question, User } from '../../domain/types';
import { capitalize, customerName, fixDone, machinePhrase, makeFmt, pickLocal, rupees, labelText } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { buildHisaab, formatDate } from '../../jobs/outputs';
import { awaitingInfo, awaitsUstaad, isTrial, jobsOfFix, reviewerOfFix, ustaadQueue, verificationOf, type Verification } from '../../kb/kb';
import { customersOf, jobStats, type CustomerSummary } from '../../kb/stats';
import { knowledgeMap } from '../../kb/map';
import { KnowledgeMap } from '../KnowledgeMap';
import { getBrand, getMachine, getPart, getSymptom, tradeOf } from '../../lexicon';
import { foldKey } from '../../nlu/normalize';
import { SourceBadge } from '../Conversation';
import { JobLine, Slots, SolvedChip, VerifyChip } from '../cards';
import { useApp } from '../context';
import { ReceiptStatus } from '../ReceiptStatus';
import { BookIcon, ChevronRight, ClipboardIcon, MapIcon, PlusIcon, RupeeIcon, SearchIcon, ShieldIcon, StampIcon, TrashIcon, UserIcon, UsersIcon } from '../icons';
import { Button, Field, Row, StatusChip } from '../kit';

/**
 * The Records Portal: the shop's own repository. Every job, the verified
 * knowledge and who approved it, what is waiting for the Ustaad, each
 * technician's record, the accounts, and the shop's dictionary. Every figure
 * is counted from the records; nothing is estimated or filled in.
 */

type Section = 'jobs' | 'knowledge' | 'map' | 'approvals' | 'technicians' | 'finance' | 'customers' | 'dictionary';
/** The job's fix is a trial (worked on one job so far). */
const trialOf = (db: DB, job: Job): boolean => {
  const record = job.fixRecordId ? db.fixes.find((r) => r.id === job.fixRecordId) : undefined;
  return !!record && isTrial(record);
};
const SECTIONS: Section[] = ['jobs', 'knowledge', 'map', 'approvals', 'technicians', 'finance', 'customers', 'dictionary'];
/** One picture per section, so the tab row reads at a glance. */
const SECTION_ICON: Record<Section, ReactNode> = {
  jobs: <ClipboardIcon size={16} />,
  knowledge: <ShieldIcon size={16} />,
  map: <MapIcon size={16} />,
  approvals: <StampIcon size={16} />,
  technicians: <UsersIcon size={16} />,
  finance: <RupeeIcon size={16} />,
  customers: <UserIcon size={16} />,
  dictionary: <BookIcon size={16} />,
};
type Detail = { kind: 'job' | 'fix' | 'tech' | 'bill' | 'customer'; id: string } | null;
type Open = (detail: Detail) => void;

type JobStatus = 'open' | Verification;
type DateRange = 'any' | 'today' | '7d' | '30d' | 'custom';

interface Filters {
  machine: string;
  brand: string;
  tech: string;
  status: string;
  date: DateRange;
  from: string;
  to: string;
  sort: SortOrder;
}
type SortOrder = 'new' | 'old' | 'high' | 'low';
const NO_FILTERS: Filters = { machine: '', brand: '', tech: '', status: '', date: 'any', from: '', to: '', sort: 'new' };

/** Newest first by default; or oldest first, or by amount. */
function sortJobs(jobs: Job[], order: SortOrder): Job[] {
  const at = (j: Job) => j.doneAt ?? j.openedAt;
  const amount = (j: Job) => j.amount ?? -1;
  return [...jobs].sort((a, b) =>
    order === 'old' ? at(a) - at(b) : order === 'high' ? amount(b) - amount(a) || at(b) - at(a) : order === 'low' ? amount(a) - amount(b) || at(b) - at(a) : at(b) - at(a),
  );
}
type SetFilters = (patch: Partial<Filters>) => void;

const DAY = 24 * 60 * 60 * 1000;

function inRange(at: number | undefined, filters: Filters): boolean {
  const range = filters.date;
  if (range === 'any') return true;
  if (!at) return false;
  const now = Date.now();
  if (range === 'today') return new Date(at).toDateString() === new Date(now).toDateString();
  if (range === 'custom') {
    const from = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : -Infinity;
    const to = filters.to ? new Date(`${filters.to}T23:59:59`).getTime() : Infinity;
    return at >= from && at <= to;
  }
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

function fixHaystack(record: FixRecord, lang: Lang): string {
  return foldKey(
    [
      getMachine(record.machine)?.label.hinglish, getMachine(record.machine)?.label.en, getBrand(record.brand)?.name,
      fixDone(makeFmt('hinglish', 'show'), record.fix), fixDone(makeFmt('en', 'show'), record.fix), record.statement,
      record.tip ? pickLocal(record.tip.text, lang) : '', ...record.symptoms.map((id) => getSymptom(id)?.label.hinglish ?? ''),
    ]
      .filter(Boolean)
      .join(' '),
  );
}

const matches = (haystack: string, query: string): boolean => {
  const needle = foldKey(query);
  return !needle || needle.split(' ').every((word) => haystack.includes(word));
};

const jobStatus = (db: DB, job: Job): JobStatus => (job.status === 'open' ? 'open' : verificationOf(db, job));

export function RecordsScreen() {
  const { db, shop, t } = useApp();
  const [section, setSection] = useState<Section>(() => (takeRecordsSection() as Section | null) ?? 'jobs');
  useEffect(() => noteSeen(`records:${section}`), [section]);
  const [detail, setDetail] = useState<Detail>(null);
  const [query, setQuery] = useState(() => takeRecordsQuery() ?? '');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const set: SetFilters = (patch) => setFilters((current) => ({ ...current, ...patch }));
  const reset = () => {
    setFilters(NO_FILTERS);
    setQuery('');
  };
  // The search stays when moving between sections; the filters belong to each section.
  const go = (next: Section) => {
    setSection(next);
    setDetail(null);
    setFilters(NO_FILTERS);
  };
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [detail]);

  const counts: Record<Section, number> = {
    jobs: db.jobs.length,
    knowledge: db.fixes.filter((f) => f.status === 'approved').length,
    approvals: db.fixes.filter(awaitsUstaad).length + db.questions.filter((q) => q.status === 'pending').length,
    technicians: db.users.filter((u) => u.role === 'technician' && u.active !== false).length,
    finance: db.jobs.filter((j) => j.status === 'done').length,
    customers: customersOf(db).length,
    map: knowledgeMap(db).length,
    dictionary: db.words.length,
  };

  return (
    <main className="screen screen--records portal" data-testid="screen-records">
      <header className="portal__head">
        <h1>{t('portal.title')}</h1>
        <p>{t('portal.sub', { shop: shop.name })}</p>
      </header>
      <nav className="portal__nav" aria-label={t('portal.title')}>
        {SECTIONS.map((id) => (
          <button key={id} type="button" className={section === id ? 'on' : ''} aria-current={section === id ? 'page' : undefined} onClick={() => go(id)} data-testid={`tab-${id}`}>
            <span className="portal__tabicon" aria-hidden="true">
              {SECTION_ICON[id]}
            </span>
            {t(`portal.${id}` as UiKey)}
            <span className="segtabs__n">{counts[id]}</span>
          </button>
        ))}
      </nav>

      {detail ? (
        <section className="portal__detail">
          <button type="button" className="why portal__back" onClick={() => setDetail(null)} data-testid="portal-back">
            ‹ {t('portal.back')}
          </button>
          {detail.kind === 'job' && <JobDetail jobId={detail.id} open={setDetail} />}
          {detail.kind === 'fix' && <FixDetail fixId={detail.id} open={setDetail} />}
          {detail.kind === 'tech' && <TechDetail userId={detail.id} open={setDetail} />}
          {detail.kind === 'bill' && <BillDetail jobId={detail.id} open={setDetail} />}
          {detail.kind === 'customer' && <CustomerDetail customerKey={detail.id} open={setDetail} />}
        </section>
      ) : (
        <>
          {section !== 'technicians' && section !== 'map' && (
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
          )}
          {section === 'jobs' && <Jobs query={query} filters={filters} set={set} reset={reset} open={setDetail} />}
          {section === 'knowledge' && <Knowledge query={query} filters={filters} set={set} reset={reset} open={setDetail} />}
          {section === 'approvals' && <Approvals query={query} open={setDetail} />}
          {section === 'technicians' && <Technicians open={setDetail} />}
          {section === 'finance' && <Finance query={query} filters={filters} set={set} reset={reset} open={setDetail} />}
          {section === 'customers' && <Customers query={query} open={setDetail} />}
          {section === 'map' && <KnowledgeMap openJob={(id) => setDetail({ kind: 'job', id })} />}
          {section === 'dictionary' && <Dictionary query={query} />}
        </>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function Stats({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <section className="pilot portal__stats" data-testid="portal-stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <strong>{value}</strong>
          <span>{label}</span>
        </div>
      ))}
    </section>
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

/** Shipped demonstration records say so wherever they appear. */
function SampleChip({ show }: { show: boolean }) {
  const { t } = useApp();
  return show ? (
    <span className="chip chip--warn" data-testid="sample-chip">
      {t('portal.sample')}
    </span>
  ) : null;
}

type FilterKind = 'machine' | 'brand' | 'tech' | 'status' | 'date' | 'sort';

function FilterBar({
  filters, set, reset, show, statuses, isFiltered,
}: { filters: Filters; set: SetFilters; reset(): void; show: FilterKind[]; statuses?: Array<[string, string]>; isFiltered: boolean }) {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const machineIds = useMemo(
    () => [...new Set([...tradeOf(db.shop).machines.map((m) => m.id), ...db.jobs.map((j) => j.machine).filter((m): m is string => !!m)])],
    [db],
  );
  const brandIds = useMemo(() => [...new Set(db.jobs.map((j) => j.brand).filter((b): b is string => !!b))].sort(), [db]);
  return (
    <div className="filters" data-testid="filters">
      {show.includes('machine') && (
        <select value={filters.machine} onChange={(e) => set({ machine: e.target.value })} aria-label={t('rec.allMachines')} data-testid="filter-machine">
          <option value="">{t('rec.allMachines')}</option>
          {machineIds.map((id) => (
            <option key={id} value={id}>
              {capitalize(f.machine(id)) || id}
            </option>
          ))}
        </select>
      )}
      {show.includes('brand') && (
        <select value={filters.brand} onChange={(e) => set({ brand: e.target.value })} aria-label={t('rec.allBrands')} data-testid="filter-brand">
          <option value="">{t('rec.allBrands')}</option>
          {brandIds.map((id) => (
            <option key={id} value={id}>
              {f.brand(id) || id}
            </option>
          ))}
        </select>
      )}
      {show.includes('tech') && (
        <select value={filters.tech} onChange={(e) => set({ tech: e.target.value })} aria-label={t('rec.allTechs')} data-testid="filter-tech">
          <option value="">{t('rec.allTechs')}</option>
          {db.users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      )}
      {show.includes('status') && statuses && (
        <select value={filters.status} onChange={(e) => set({ status: e.target.value })} aria-label={t('rec.allStatus')} data-testid="filter-status">
          {statuses.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
      {show.includes('date') && (
        <select value={filters.date} onChange={(e) => set({ date: e.target.value as DateRange })} aria-label={t('rec.anyDate')} data-testid="filter-date">
          <option value="any">{t('rec.anyDate')}</option>
          <option value="today">{t('rec.today')}</option>
          <option value="7d">{t('rec.7d')}</option>
          <option value="30d">{t('rec.30d')}</option>
          <option value="custom">{t('portal.custom')}</option>
        </select>
      )}
      {show.includes('sort') && (
        <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as SortOrder })} aria-label={t('sort.label')} data-testid="filter-sort">
          <option value="new">{t('sort.new')}</option>
          <option value="old">{t('sort.old')}</option>
          <option value="high">{t('sort.high')}</option>
          <option value="low">{t('sort.low')}</option>
        </select>
      )}
      {filters.date === 'custom' && (
        <span className="filters__dates">
          <label>
            {t('portal.from')} <input type="date" value={filters.from} onChange={(e) => set({ from: e.target.value })} data-testid="filter-from" />
          </label>
          <label>
            {t('portal.to')} <input type="date" value={filters.to} onChange={(e) => set({ to: e.target.value })} data-testid="filter-to" />
          </label>
        </span>
      )}
      {isFiltered && (
        <button type="button" className="filters__clear" onClick={reset}>
          {t('rec.clear')}
        </button>
      )}
    </div>
  );
}

const anyFilter = (filters: Filters, query: string): boolean =>
  query !== '' || JSON.stringify({ ...filters, sort: 'new' }) !== JSON.stringify(NO_FILTERS);

/* ------------------------------------------------------------------ */
/* A. All jobs                                                         */
/* ------------------------------------------------------------------ */

function Jobs({ query, filters, set, reset, open }: { query: string; filters: Filters; set: SetFilters; reset(): void; open: Open }) {
  const { db, t } = useApp();
  const haystacks = useMemo(() => new Map(db.jobs.map((job) => [job.id, jobHaystack(db, job)])), [db]);
  const jobs = useMemo(
    () =>
      db.jobs
        .filter((job) => {
          if (filters.machine && job.machine !== filters.machine) return false;
          if (filters.brand && job.brand !== filters.brand) return false;
          if (filters.tech && job.technicianId !== filters.tech) return false;
          if (filters.status && jobStatus(db, job) !== filters.status) return false;
          if (!inRange(job.doneAt ?? job.openedAt, filters)) return false;
          return matches(haystacks.get(job.id) ?? '', query);
        }),
    [db, filters, query, haystacks],
  );
  // The figures follow the search and filters: they describe the jobs listed below.
  const st = jobStats(db, jobs);
  const filtered = anyFilter(filters, query);
  return (
    <>
      <section className="pilot portal__stats" data-testid="pilot" title={t('rec.pilot.note')}>
        <div data-testid="stat-done">
          <strong>{st.done}</strong>
          <span>{t('stat.jobs')}</span>
        </div>
        <div data-testid="stat-open">
          <strong>{st.open}</strong>
          <span>{t('stat.open')}</span>
        </div>
        <div data-testid="stat-verified">
          <strong>{st.verified}</strong>
          <span>{t('stat.verified')}</span>
        </div>
        <div data-testid="stat-pending">
          <strong>{st.pending}</strong>
          <span>{t('stat.pending')}</span>
        </div>
        <div>
          <strong>{st.logged ? `${st.byVoice}/${st.logged}` : '—'}</strong>
          <span>{t('rec.pilot.voice')}</span>
        </div>
        <div>
          {/* The count first; the rate is the pilot's own signal, in the brief's words. */}
          <strong>{st.done ? st.repeatVisits : '—'}</strong>
          <span>{t('rec.pilot.repeat', { rate: st.done ? ((st.repeatVisits / st.done) * 100).toFixed(1).replace(/\.0$/, '') : '—' })}</span>
        </div>
      </section>
      {filtered && <p className="portal__of" data-testid="stats-of">{t('stat.of', { n: st.total, total: db.jobs.length })}</p>}
      <FilterBar
        filters={filters}
        set={set}
        reset={reset}
        isFiltered={anyFilter(filters, query)}
        show={['machine', 'brand', 'tech', 'status', 'date', 'sort']}
        statuses={[
          ['', t('rec.allStatus')],
          ...(['open', 'verified', 'pending', 'rejected'] as const).map((s) => [s, t(`status.${s}`)] as [string, string]),
        ]}
      />
      <p className="count" data-testid="records-count">
        {t('rec.count', { n: jobs.length })}
      </p>
      <div className="list">
        {sortJobs(jobs, filters.sort).map((job) => (
          <div key={job.id} className="list__item" data-testid="job-row">
            <JobLine job={job} onOpen={() => open({ kind: 'job', id: job.id })} />
            <span className="chiprow">
              <SampleChip show={job.source === 'seed'} />
              <JobStatusChip status={jobStatus(db, job)} />
        <SolvedChip job={job} />
            </span>
          </div>
        ))}
        {!jobs.length && <Empty />}
      </div>
    </>
  );
}

function JobDetail({ jobId, open }: { jobId: string; open: Open }) {
  const { db, lang, t } = useApp();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return <Empty />;
  const f = makeFmt(lang, 'show');
  const missing = t('portal.missing');
  const tech = db.users.find((u) => u.id === job.technicianId);
  const record = job.fixRecordId ? db.fixes.find((r) => r.id === job.fixRecordId) : undefined;
  const status = verificationOf(db, job);
  const price = job.part ? db.prices[job.part] : undefined;
  const brand = job.brand ? f.brand(job.brand) : '';
  return (
    <article className="portal__record" data-testid="job-detail">
      <h2>{capitalize(machinePhrase(f, job.machine, job.brand)) || job.id}</h2>
      <div className="chiprow">
        <JobStatusChip status={jobStatus(db, job)} />
        <SampleChip show={job.source === 'seed'} />
        {job.source !== 'seed' && <SourceBadge source={job.source} />}
      </div>
      <div className="rows">
        <Row label={t('jd.id')} value={job.id} missing={missing} />
        <Row label={t('jd.bill')} value={job.billNo} missing={missing} />
        <Row label={t('job.customer')} value={[customerName(lang, job.customer), job.customer?.area].filter(Boolean).join(' · ')} missing={missing} />
        <Row label={t('job.machine')} value={capitalize(f.machine(job.machine))} missing={missing} />
        <Row label={t('jd.brandModel')} value={brand ? `${brand} · ${t('jd.model')}` : ''} missing={missing} />
        <Row label={t('jd.problem')} value={job.symptoms.length ? <Slots symptoms={job.symptoms} /> : ''} missing={missing} />
        <Row
          label={t('jd.diagnosis')}
          value={record && record.status === 'approved' ? t('jd.diagnosis.matched', { fix: fixDone(f, record.fix) }) : ''}
          missing={missing}
        />
        <Row label={t('jd.repair')} value={job.fix ? capitalize(fixDone(f, job.fix)) : ''} missing={missing} />
        <Row
          label={t('jd.parts')}
          value={job.part && job.part !== 'service' ? `${capitalize(f.part(job.part))}${price !== undefined ? ` · ${t('jd.partPrice', { price: rupees(price) })}` : ''}` : ''}
          missing={missing}
        />
        <Row label={t('job.amount')} value={job.amount !== undefined ? rupees(job.amount) : ''} missing={missing} strong />
        <Row label={t('job.technician')} value={tech?.name} missing={missing} />
        <Row label={t('jd.when')} value={formatDate(job.doneAt ?? job.openedAt, lang, true)} missing={missing} />
        <Row label={t('jd.status')} value={job.status === 'done' ? t('status.done') : t('status.open')} missing={missing} />
        <Row label={t('jd.verify')} value={job.status === 'done' ? (status === 'pending' && trialOf(db, job) ? t('kb.trial') : t(`status.${status}`)) : ''} missing={missing} />
        <Row label={t('job.warranty')} value={buildHisaab(db, job, lang).warranty} missing={missing} />
        <Row label={t('jd.payment')} value={job.payment ? t(`hisaab.${job.payment}`) : ''} missing={missing} />
      </div>
      <ReceiptStatus job={job} />
      {job.statement && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{job.statement}”
        </p>
      )}
      <div className="list__actions">
        {tech && (
          <button type="button" className="why" onClick={() => open({ kind: 'tech', id: tech.id })} data-testid="job-tech-profile">
            {t('jd.techProfile')}: {tech.name} <ChevronRight size={16} />
          </button>
        )}
        {record && (
          <button type="button" className="why" onClick={() => open({ kind: 'fix', id: record.id })} data-testid="job-knowledge">
            {t('portal.knowledge')} <ChevronRight size={16} />
          </button>
        )}
      </div>
      {job.status === 'done' && (
        <>
          <p className="sheet__label">{t('jd.outputs')}</p>
          <div className="list__actions">
            <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'bill', jobId: job.id })} data-testid="open-bill">
              {t('tile.bill')}
            </Button>
            <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'hisaab', jobId: job.id })} data-testid="open-hisaab">
              {t('tile.hisaab')}
            </Button>
            <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'diagnostic', jobId: job.id })} data-testid="open-diagnostic">
              {t('tile.card')}
            </Button>
            <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'job', jobId: job.id })} data-testid="open-job-sheet">
              {t('rec.repeat')}
            </Button>
          </div>
        </>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* B. Verified knowledge                                               */
/* ------------------------------------------------------------------ */

function Knowledge({ query, filters, set, reset, open }: { query: string; filters: Filters; set: SetFilters; reset(): void; open: Open }) {
  const { db, lang, t } = useApp();
  const want = filters.status || 'approved';
  const records = db.fixes
    .filter((record) => {
      if (want !== 'all' && record.status !== want) return false;
      if (filters.machine && record.machine !== filters.machine) return false;
      if (filters.brand && record.brand !== filters.brand && !jobsOfFix(db, record.id).some((j) => j.brand === filters.brand)) return false;
      if (filters.tech && record.decidedBy !== filters.tech && record.submittedBy !== filters.tech) return false;
      if (!inRange(record.decidedAt ?? record.submittedAt, filters)) return false;
      return matches(fixHaystack(record, lang), query);
    })
    .sort((a, b) => jobsOfFix(db, b.id).length - jobsOfFix(db, a.id).length || (b.decidedAt ?? 0) - (a.decidedAt ?? 0));
  const answers = db.questions.filter(
    (q) => q.status === 'answered' && matches(foldKey(`${getMachine(q.machine)?.label.en ?? ''} ${q.statement} ${q.answer?.text ?? ''}`), query),
  );
  const approved = db.fixes.filter((r) => r.status === 'approved');
  return (
    <>
      <Stats
        items={[
          [t('stat.knowledge'), approved.length],
          [t('stat.verified'), approved.reduce((sum, r) => sum + jobsOfFix(db, r.id).filter((j) => j.status === 'done').length, 0)],
          [t('kb.answers'), db.questions.filter((q) => q.status === 'answered').length],
        ]}
      />
      <FilterBar
        filters={{ ...filters, status: want }}
        set={set}
        reset={reset}
        isFiltered={anyFilter(filters, query)}
        show={['machine', 'brand', 'tech', 'status', 'date']}
        statuses={[
          ['approved', t('kb.approved')],
          ['rejected', t('kb.rejected')],
          ['all', t('rec.allStatus')],
        ]}
      />
      <p className="count">{t('rec.count', { n: records.length })}</p>
      <div className="list">
        {records.map((record) => (
          <FixRow key={record.id} record={record} open={open} />
        ))}
        {!records.length && <Empty />}
      </div>
      {want !== 'rejected' && answers.length > 0 && (
        <>
          <p className="sheet__label">{t('kb.answers')}</p>
          <div className="list">
            {answers.map((q) => (
              <QuestionRow key={q.id} q={q} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function FixRow({ record, open }: { record: FixRecord; open: Open }) {
  const { db, lang, t } = useApp();
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const linked = jobsOfFix(db, record.id).filter((j) => j.status === 'done');
  const tone = record.status === 'approved' ? 'ok' : record.status === 'rejected' ? 'bad' : 'warn';
  const brands = [...new Set(linked.map((j) => j.brand).filter((b): b is string => !!b))];
  const f = makeFmt(lang, 'show');
  return (
    <div className="list__item list__item--stack" data-testid="fix-row" data-status={record.status}>
      <div className="list__top">
        <span className="chiprow">
          <StatusChip tone={tone}>{isTrial(record) ? t('kb.trial') : t(`status.${record.status}`)}</StatusChip>
          {record.recheck && <StatusChip tone="warn">{t('ustaad.recheck')}</StatusChip>}
          <SampleChip show={record.origin === 'seed'} />
        </span>
        <span className="list__meta">
          {[
            record.decidedBy ? t(record.status === 'rejected' ? 'kb.rejectedBy' : 'kb.approvedBy', { name: nameOf(record.decidedBy) }) : record.trusted === 'worked' ? t('kb.worked') : '',
            formatDate(record.decidedAt ?? record.submittedAt, lang),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      <Slots machine={record.machine} symptoms={record.symptoms} fix={record.fix} />
      <span className="list__meta">
        {t('kb.matching', { n: linked.length })}
        {brands.length ? ` · ${brands.map((b) => f.brand(b)).join(', ')}` : ''}
      </span>
      {record.tip && (
        <blockquote className="tip tip--small">
          <span className="tip__by">{t('diag.tip', { name: nameOf(record.tip.by) })}</span>
          {pickLocal(record.tip.text, lang)}
        </blockquote>
      )}
      <div className="list__actions">
        <button type="button" className="why" onClick={() => open({ kind: 'fix', id: record.id })} data-testid="fix-open">
          {t('kb.supporting')} ({linked.length})
          <ChevronRight size={16} />
        </button>
        {record.status !== 'pending' && !record.recheck && (
          <button
            type="button"
            className="why why--quiet"
            onClick={() => {
              recheckFix(record.id);
              showToast(t('rec.recheck.sent', { name: nameOf(reviewerOfFix(db, record)) }));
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

function FixDetail({ fixId, open }: { fixId: string; open: Open }) {
  const { db, lang, t } = useApp();
  const record = db.fixes.find((r) => r.id === fixId);
  if (!record) return <Empty />;
  const f = makeFmt(lang, 'show');
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const jobs = jobsOfFix(db, record.id).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const done = jobs.filter((j) => j.status === 'done');
  const brands = [...new Set(jobs.map((j) => j.brand).filter((b): b is string => !!b))];
  const missing = t('portal.missing');
  const decided = record.decidedBy
    ? `${t(record.status === 'rejected' ? 'kb.rejectedBy' : 'kb.approvedBy', { name: nameOf(record.decidedBy) })} · ${formatDate(record.decidedAt, lang)}`
    : record.trusted === 'worked'
      ? `${t('kb.worked')} · ${formatDate(record.decidedAt, lang)}`
      : record.origin === 'seed'
        ? t('kb.seedApproved')
        : '';
  return (
    <article className="portal__record" data-testid="fix-detail">
      <h2>{capitalize(fixDone(f, record.fix))}</h2>
      <div className="chiprow">
        <StatusChip tone={record.status === 'approved' ? 'ok' : record.status === 'rejected' ? 'bad' : 'warn'}>{isTrial(record) ? t('kb.trial') : t(`status.${record.status}`)}</StatusChip>
        <SampleChip show={record.origin === 'seed'} />
      </div>
      <Slots machine={record.machine} symptoms={record.symptoms} />
      <div className="rows">
        <Row label={t('dash.ustaad')} value={decided} missing={missing} />
        <Row label={t('job.technician')} value={record.origin === 'seed' ? t('kb.seedApproved') : nameOf(record.submittedBy)} missing={missing} />
        <Row label={t('job.machine')} value={capitalize(f.machine(record.machine))} missing={missing} />
        <Row label={t('kb.brands')} value={brands.map((b) => f.brand(b)).join(', ')} missing={missing} />
        <Row label={t('stat.jobs')} value={t('kb.matching', { n: done.length })} missing={missing} strong />
      </div>
      {record.statement && (
        <p className="quote">
          <span className="quote__by">{t('job.statement')}</span>“{record.statement}”
        </p>
      )}
      {record.tip && (
        <blockquote className="tip">
          <span className="tip__by">{t('diag.tip', { name: nameOf(record.tip.by) })}</span>
          {pickLocal(record.tip.text, lang)}
        </blockquote>
      )}
      <p className="sheet__label">{t('kb.supporting')}</p>
      <div className="list" data-testid="fix-jobs">
        {jobs.map((job) => (
          <div key={job.id} className="list__item">
            <JobLine job={job} onOpen={() => open({ kind: 'job', id: job.id })} />
            <SampleChip show={job.source === 'seed'} />
          </div>
        ))}
        {!jobs.length && <Empty />}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* C. Pending approvals                                                */
/* ------------------------------------------------------------------ */

function Approvals({ query, open }: { query: string; open: Open }) {
  const { db, user, lang, t } = useApp();
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const fixes = db.fixes.filter((r) => awaitsUstaad(r) && matches(fixHaystack(r, lang), query));
  const questions = db.questions.filter((q) => q.status === 'pending' && matches(foldKey(`${getMachine(q.machine)?.label.en ?? ''} ${q.statement}`), query));
  // Only the Ustaad an item is waiting for decides it.
  const mine = (id: string) => user.role === 'ustaad' && ustaadQueue(db, user.id).some((item) => (item.kind === 'fix' ? item.record.id : item.question.id) === id);
  return (
    <>
      <Stats items={[[t('ap.fixes'), fixes.length], [t('ap.questions'), questions.length]]} />
      <p className="sheet__label">{t('ap.fixes')}</p>
      <div className="list" data-testid="approvals-fixes">
        {fixes.map((record) => {
          const reviewer = reviewerOfFix(db, record);
          const linked = jobsOfFix(db, record.id);
          return (
            <div key={record.id} className="list__item list__item--stack" data-testid="approval-row">
              <div className="list__top">
                <span className="chiprow">
                  <StatusChip tone="warn">{record.recheck ? t('ustaad.recheck') : t('status.pending')}</StatusChip>
                  <SampleChip show={record.origin === 'seed' || linked.some((j) => j.source === 'seed')} />
                </span>
                <span className="list__meta">
                  {nameOf(record.submittedBy)} · {formatDate(record.submittedAt, lang)} · {t('ap.waitingFor', { name: nameOf(reviewer) })}
                </span>
              </div>
              {record.statement && (
                <p className="quote">
                  <span className="quote__by">{t('job.statement')}</span>“{record.statement}”
                </p>
              )}
              <span className="list__meta">{t('ap.extracted')}</span>
              <Slots machine={record.machine} brand={record.brand} symptoms={record.symptoms} fix={record.fix} amount={linked[0]?.amount} />
              <div className="list__actions">
                {linked[0] && (
                  <button type="button" className="why" onClick={() => open({ kind: 'job', id: linked[0].id })}>
                    {t('ap.job')} {linked[0].billNo ?? linked[0].id} <ChevronRight size={16} />
                  </button>
                )}
                {mine(record.id) ? (
                  <>
                    <Button variant="yes" size="sm" onClick={() => reviewFromRecords(record.id, 'yes') && showToast(t('ap.approved'))} data-testid="approve-fix">
                      {t('ap.approve')}
                    </Button>
                    <Button variant="no" size="sm" onClick={() => reviewFromRecords(record.id, 'no') && showToast(t('ap.rejectedDone'))} data-testid="reject-fix">
                      {t('ap.reject')}
                    </Button>
                    {record.submittedBy && !record.infoRequest?.reply && (
                      <Button variant="plain" size="sm" onClick={() => reviewFromRecords(record.id, 'info')} data-testid="info-fix">
                        {t('ap.askInfo')}
                      </Button>
                    )}
                  </>
                ) : awaitingInfo(record) ? (
                  <span className="list__meta" data-testid="approval-awaiting-reply">{t('info.waiting', { name: nameOf(record.submittedBy) })}</span>
                ) : (
                  <span className="list__meta">{t('ap.only', { name: nameOf(reviewer) })}</span>
                )}
              </div>
            </div>
          );
        })}
        {!fixes.length && <p className="empty">{t('ap.none')}</p>}
      </div>
      <p className="sheet__label">{t('ap.questions')}</p>
      <div className="list">
        {questions.map((q) => (
          <div key={q.id} className="approval-question">
            <QuestionRow q={q} />
            {mine(q.id) && (
              <Button
                variant="dark"
                size="sm"
                onClick={() => {
                  openQueueItem(q.id);
                  goScreen('ustaad');
                }}
                data-testid="answer-question"
              >
                {t('ap.answer')}
              </Button>
            )}
          </div>
        ))}
        {!questions.length && <p className="empty">{t('ap.none')}</p>}
      </div>
    </>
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
          {nameOf(q.askedBy)} · {formatDate(q.askedAt, lang)} · {t('ap.waitingFor', { name: nameOf(q.ustaadId) })}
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

/* ------------------------------------------------------------------ */
/* D. Technician records                                               */
/* ------------------------------------------------------------------ */

function techFigures(db: DB, person: User) {
  const jobs = db.jobs.filter((j) => j.technicianId === person.id && j.status === 'done');
  const verified = jobs.filter((j) => verificationOf(db, j) === 'verified');
  const pending = jobs.filter((j) => verificationOf(db, j) === 'pending');
  const questions = db.questions.filter((q) => q.askedBy === person.id);
  return { jobs, verified, pending, questions };
}

function Technicians({ open }: { open: Open }) {
  const { db, lang, t } = useApp();
  // Everyone who works on jobs: the technicians, and anyone else with jobs to their name.
  const people = db.users.filter((u) => (u.role === 'technician' && u.active !== false) || db.jobs.some((j) => j.technicianId === u.id));
  const f = makeFmt(lang, 'show');
  return (
    <>
      <Stats items={[[t('stat.team'), db.users.filter((u) => u.role === 'technician' && u.active !== false).length], [t('stat.jobs'), jobStats(db).done]]} />
      <div className="list">
        {people.map((person) => {
          const { jobs, verified, pending } = techFigures(db, person);
          const kinds = [...new Set(jobs.map((j) => j.machine).filter((m): m is string => !!m))];
          return (
            <button key={person.id} type="button" className="list__item list__item--button" onClick={() => open({ kind: 'tech', id: person.id })} data-testid="skill-person">
              <span className="setup__person">
                <Face person={person} />
                <span className="person__text">
                  <strong>{t('skill.summary', { name: person.name, done: jobs.length, verified: verified.length })}</strong>
                  <span>
                    {[person.designation ?? t(`role.${person.role}`), pending.length ? `${t('tp.pending')}: ${pending.length}` : '', kinds.slice(0, 4).map((m) => capitalize(f.machine(m))).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </span>
              <ChevronRight size={18} />
            </button>
          );
        })}
        {!people.length && <Empty />}
      </div>
    </>
  );
}

function TechDetail({ userId, open }: { userId: string; open: Open }) {
  const { db, lang, t } = useApp();
  const person = db.users.find((u) => u.id === userId);
  if (!person) return <Empty />;
  const f = makeFmt(lang, 'show');
  const { jobs, verified, pending, questions } = techFigures(db, person);
  const tally = (keys: string[]): Array<[string, number]> => {
    const counts = new Map<string, number>();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  };
  const equipment = tally(jobs.map((j) => j.machine).filter((m): m is string => !!m));
  const repairs = tally(jobs.map((j) => j.fix).filter((x): x is string => !!x));
  const skills = tally(verified.map((j) => j.fix).filter((x): x is string => !!x));
  // Month by month, counted from the jobs themselves.
  const months = new Map<string, { done: number; verified: number; at: number }>();
  for (const job of jobs) {
    if (!job.doneAt) continue;
    const date = new Date(job.doneAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const entry = months.get(key) ?? { done: 0, verified: 0, at: job.doneAt };
    entry.done += 1;
    if (verificationOf(db, job) === 'verified') entry.verified += 1;
    months.set(key, entry);
  }
  const monthRows = [...months.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 12);
  const activity = [
    ...jobs.map((j) => ({
      at: j.doneAt ?? j.openedAt,
      text: t('tp.did', { what: [capitalize(machinePhrase(f, j.machine, j.brand)), j.fix ? fixDone(f, j.fix) : ''].filter(Boolean).join(' · ') }),
      job: j.id as string | undefined,
    })),
    ...questions.map((q) => ({ at: q.askedAt, text: t('tp.asked', { what: capitalize(machinePhrase(f, q.machine, q.brand)) }), job: undefined as string | undefined })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 8);
  const missing = t('portal.missing');
  return (
    <article className="portal__record" data-testid="tech-detail">
      <h2>{person.name}</h2>
      <div className="rows">
        <Row label={t('set.person.designation')} value={person.designation ?? t(`role.${person.role}`)} missing={missing} />
        <Row label={t('set.person.experience')} value={person.experience} missing={missing} />
        <Row label={t('profile.lang')} value={t(`lang.${person.lang}`)} missing={missing} />
        {person.phone && <Row label={t('set.person.phone')} value={person.phone} missing={missing} />}
        {person.createdAt && <Row label={t('dict.added')} value={t('tp.since', { date: formatDate(person.createdAt, lang) })} missing={missing} />}
      </div>
      <Stats
        items={[
          [t('tp.jobs'), jobs.length],
          [t('tp.verified'), verified.length],
          [t('tp.pending'), pending.length],
          [t('tp.questions'), questions.length],
        ]}
      />
      {!jobs.length && <p className="empty">{t('tp.noJobs')}</p>}
      {equipment.length > 0 && (
        <>
          <p className="sheet__label">{t('tp.equipment')}</p>
          <div className="chipgrid" data-testid="tech-equipment">
            {equipment.map(([id, n]) => (
              <span key={id} className="chip chip--muted">
                {capitalize(f.machine(id))} · {n}
              </span>
            ))}
          </div>
        </>
      )}
      {repairs.length > 0 && (
        <>
          <p className="sheet__label">{t('tp.repairs')}</p>
          <div className="chipgrid">
            {repairs.map(([fix, n]) => (
              <span key={fix} className="chip chip--muted">
                {capitalize(fixDone(f, fix))} · {n}
              </span>
            ))}
          </div>
        </>
      )}
      <p className="sheet__label">{t('tp.skills')}</p>
      <p className="setup__hint">{t('tp.skills.hint')}</p>
      <div className="chipgrid" data-testid="tech-skills">
        {skills.map(([fix, n]) => (
          <span key={fix} className="chip chip--ok">
            {capitalize(fixDone(f, fix))} · {n}
          </span>
        ))}
        {!skills.length && <span className="muted">—</span>}
      </div>
      {monthRows.length > 0 && (
        <>
          <p className="sheet__label">{t('tp.growth')}</p>
          <table className="portal__table" data-testid="tech-months">
            <thead>
              <tr>
                <th>{t('tp.month')}</th>
                <th>{t('tp.jobs')}</th>
                <th>{t('tp.verified')}</th>
              </tr>
            </thead>
            <tbody>
              {monthRows.map(([key, row]) => (
                <tr key={key}>
                  <td>{new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : 'hi-IN', { month: 'short', year: 'numeric' }).format(new Date(row.at))}</td>
                  <td>{row.done}</td>
                  <td>{row.verified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="sheet__label">{t('tp.recent')}</p>
      <div className="list" data-testid="tech-activity">
        {activity.map((item, index) =>
          item.job ? (
            <button key={index} type="button" className="list__item list__item--button" onClick={() => open({ kind: 'job', id: item.job as string })}>
              <span className="jobline">
                <span className="jobline__main">{item.text}</span>
                <span className="jobline__meta">{formatDate(item.at, lang)}</span>
              </span>
              <ChevronRight size={16} />
            </button>
          ) : (
            <div key={index} className="list__item">
              <span className="jobline">
                <span className="jobline__main">{item.text}</span>
                <span className="jobline__meta">{formatDate(item.at, lang)}</span>
              </span>
            </div>
          ),
        )}
        {!activity.length && <Empty />}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* E. Finance                                                          */
/* ------------------------------------------------------------------ */

function Finance({ query, filters, set, reset, open }: { query: string; filters: Filters; set: SetFilters; reset(): void; open: Open }) {
  const { db, lang, t } = useApp();
  const haystacks = useMemo(() => new Map(db.jobs.map((job) => [job.id, jobHaystack(db, job)])), [db]);
  const done = db.jobs
    .filter((job) => {
      if (job.status !== 'done') return false;
      if (filters.tech && job.technicianId !== filters.tech) return false;
      if (filters.status === 'unrecorded' ? job.payment !== undefined : filters.status && job.payment !== filters.status) return false;
      if (!inRange(job.doneAt, filters)) return false;
      return matches(haystacks.get(job.id) ?? '', query);
    })
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const st = jobStats(db, done);
  return (
    <>
      <Stats
        items={[
          [t('stat.billed'), rupees(st.billed)],
          [t('stat.received'), rupees(st.received)],
          [t('stat.due'), rupees(st.due)],
          [t('fin.unrecorded'), st.paymentUnrecorded],
          [t('fin.warranties'), st.warranties],
        ]}
      />
      <FilterBar
        filters={filters}
        set={set}
        reset={reset}
        isFiltered={anyFilter(filters, query)}
        show={['tech', 'status', 'date', 'sort']}
        statuses={[
          ['', t('fin.allPayments')],
          ['cash', t('hisaab.cash')],
          ['upi', t('hisaab.upi')],
          ['due', t('hisaab.due')],
          ['unrecorded', t('fin.unrecorded')],
        ]}
      />
      <p className="count">
        {t('fin.withAmount', { n: done.length, m: done.filter((j) => j.amount !== undefined).length })} · {t('rec.total')} <strong>{rupees(st.billed)}</strong>
      </p>
      <div className="list">
        {sortJobs(done, filters.sort).map((job) => {
          const entry = buildHisaab(db, job, lang);
          return (
            <button key={job.id} type="button" className="list__item list__item--button" onClick={() => open({ kind: 'bill', id: job.id })} data-testid="hisaab-row">
              <span className="jobline">
                <span className="jobline__main">
                  <strong>{entry.amount !== undefined ? rupees(entry.amount) : '—'}</strong> · {entry.item}
                </span>
                <span className="jobline__meta">
                  {[entry.billNo, entry.date, entry.customer, entry.payment ? t(`hisaab.${entry.payment}`) : t('fin.unrecorded'), entry.warranty ? `${t('job.warranty')}: ${entry.warranty}` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <SampleChip show={job.source === 'seed'} />
              <ChevronRight size={18} />
            </button>
          );
        })}
        {!done.length && <Empty />}
      </div>
    </>
  );
}

function BillDetail({ jobId, open }: { jobId: string; open: Open }) {
  const { db, lang, t } = useApp();
  const job = db.jobs.find((j) => j.id === jobId);
  if (!job) return <Empty />;
  const entry = buildHisaab(db, job, lang);
  const price = job.part ? db.prices[job.part] : undefined;
  const missing = t('portal.missing');
  return (
    <article className="portal__record" data-testid="bill-detail">
      <h2>
        {entry.billNo} · {entry.amount !== undefined ? rupees(entry.amount) : '—'}
      </h2>
      <div className="rows">
        <Row label={t('job.customer')} value={entry.customer} missing={missing} />
        <Row label={t('jd.when')} value={formatDate(job.doneAt, lang, true)} missing={missing} />
        <Row label={t('job.work')} value={entry.item} missing={missing} />
        <Row label={t('fin.amount')} value={entry.amount !== undefined ? rupees(entry.amount) : ''} missing={missing} strong />
        <Row label={t('fin.partCost')} value={price !== undefined ? rupees(price) : ''} missing={missing} />
        <Row label={t('fin.payment')} value={entry.payment ? t(`hisaab.${entry.payment}`) : ''} missing={missing} />
        <Row label={t('job.warranty')} value={[entry.warranty, entry.warrantyUntil ? t('hisaab.until', { date: entry.warrantyUntil }) : ''].filter(Boolean).join(' · ')} missing={missing} />
        <Row label={t('job.technician')} value={entry.technician} missing={missing} />
      </div>
      <p className="setup__hint">{t('fin.partCost.hint')}</p>
      <div className="list__actions">
        <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'bill', jobId: job.id })} data-testid="open-bill">
          {t('tile.bill')}
        </Button>
        <Button variant="plain" size="sm" onClick={() => openSheet({ type: 'hisaab', jobId: job.id })} data-testid="open-hisaab">
          {t('tile.hisaab')}
        </Button>
        <button type="button" className="why" onClick={() => open({ kind: 'job', id: job.id })}>
          {t('jd.title')} <ChevronRight size={16} />
        </button>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* F. Shop dictionary                                                  */
/* ------------------------------------------------------------------ */

const targetLabel = (lang: Lang, kind: string, id: string): string => {
  const f = makeFmt(lang, 'show');
  return kind === 'machine' ? f.machine(id) : kind === 'brand' ? f.brand(id) : kind === 'part' ? f.part(id) : f.symptom(id);
};

const scriptOf = (phrase: string): UiKey =>
  /[઀-૿]/.test(phrase) ? 'dict.gujarati' : /[ऀ-ॿ]/.test(phrase) ? 'dict.devanagari' : 'dict.roman';

/** Other ways the same thing is said: the shop's other words for it, then the built-in spellings. */
function alternatives(db: DB, word: LearnedWord): string[] {
  const shop = db.words.filter((w) => w.id !== word.id && w.target.kind === word.target.kind && w.target.id === word.target.id).map((w) => w.phrase);
  const def =
    word.target.kind === 'machine' ? getMachine(word.target.id) : word.target.kind === 'part' ? getPart(word.target.id) : word.target.kind === 'brand' ? getBrand(word.target.id) : undefined;
  return [...shop, ...(def?.words ?? [])].filter((w) => w !== word.phrase).slice(0, 6);
}

/** Terms the speech engine should listen for: added by the owner or an Ustaad. */
function SpeechTerms({ allowed }: { allowed: boolean }) {
  const { db, lang, t } = useApp();
  const [term, setTerm] = useState('');
  const [error, setError] = useState('');
  const terms = db.shop.speechTerms ?? [];
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const submit = () => {
    const result = addSpeechTerm(term);
    if (result === 'ok') {
      setTerm('');
      setError('');
    } else if (result !== 'not-allowed') setError(t(`terms.err.${result}` as UiKey));
  };
  return (
    <section className="terms" data-testid="speech-terms">
      <p className="sheet__label">{t('terms.title')}</p>
      <p className="setup__hint">{t('terms.hint')}</p>
      <div className="chips">
        {terms.map((item) => (
          <span key={item.id} className="chipbtn chipbtn--static" data-testid="speech-term" title={[nameOf(item.addedBy), formatDate(item.addedAt, lang)].filter(Boolean).join(' · ')}>
            {item.term}
            {allowed && (
              <button type="button" className="chipbtn__x" onClick={() => removeSpeechTerm(item.id)} aria-label={`${t('terms.remove')} ${item.term}`} data-testid="speech-term-remove">
                ×
              </button>
            )}
          </span>
        ))}
        {!terms.length && <p className="empty">{t('terms.none')}</p>}
      </div>
      {allowed && (
        <div className="wordform">
          <Field label={t('terms.title')} error={error}>
            <input
              value={term}
              placeholder={t('terms.placeholder')}
              onChange={(e) => {
                setTerm(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
              autoCapitalize="none"
              autoComplete="off"
              data-testid="speech-term-input"
            />
          </Field>
          <Button variant="dark" size="md" icon={<PlusIcon size={18} />} onClick={submit} data-testid="speech-term-add">
            {t('terms.add')}
          </Button>
        </div>
      )}
    </section>
  );
}

function Dictionary({ query }: { query: string }) {
  const { db, user, lang, t } = useApp();
  const [phrase, setPhrase] = useState('');
  const [meaning, setMeaning] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ id: string; meaning: string } | null>(null);
  const allowed = canEditWords(db, user);
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const words = db.words
    .filter((w) => matches(foldKey(`${w.phrase} ${targetLabel(lang, w.target.kind, w.target.id)} ${targetLabel('en', w.target.kind, w.target.id)}`), query))
    .sort((a, b) => b.addedAt - a.addedAt);
  const trade = tradeOf(db.shop);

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
      <Stats items={[[t('stat.words'), db.words.length], [t('rec.builtIn'), trade.machines.length + trade.parts.length + trade.brands.length]]} />
      <p className="sheet__label">{t('rec.shopWords')}</p>
      {!allowed && <p className="setup__hint">{t('dict.only')}</p>}
      <div className="list" data-testid="word-list">
        {words.map((word) => (
          <div key={word.id} className="list__item list__item--stack" data-testid="word-row">
            <span className="jobline">
              <span className="jobline__main">
                <strong>{word.phrase}</strong> {t('word.means')} <strong>{targetLabel(lang, word.target.kind, word.target.id)}</strong>
              </span>
              <span className="jobline__meta">
                {[t(scriptOf(word.phrase)), t(`rec.${word.origin}` as UiKey), t('rec.by', { name: nameOf(word.addedBy) }), formatDate(word.addedAt, lang)].join(' · ')}
              </span>
              {alternatives(db, word).length > 0 && (
                <span className="jobline__meta">
                  {t('dict.alt')}: {alternatives(db, word).join(', ')}
                </span>
              )}
            </span>
            {allowed && (
              <div className="list__actions">
                {editing?.id === word.id ? (
                  <>
                    <input
                      className="inline-input"
                      value={editing.meaning}
                      onChange={(e) => setEditing({ id: word.id, meaning: e.target.value })}
                      aria-label={t('dict.meaning')}
                      data-testid="word-edit-meaning"
                    />
                    <Button
                      variant="dark"
                      size="sm"
                      onClick={() => {
                        if (editWord(word.id, editing.meaning) === 'ok') setEditing(null);
                        else showToast(t('rec.wordBad'));
                      }}
                      data-testid="word-edit-save"
                    >
                      {t('dict.save')}
                    </Button>
                  </>
                ) : (
                  <button type="button" className="why why--quiet" onClick={() => setEditing({ id: word.id, meaning: '' })} data-testid="word-edit">
                    {t('dict.edit')}
                  </button>
                )}
                <button type="button" className="iconbtn iconbtn--soft" onClick={() => removeWord(word.id)} aria-label={t('delete')} title={t('delete')} data-testid="word-remove">
                  <TrashIcon size={18} />
                </button>
              </div>
            )}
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

      <SpeechTerms allowed={allowed} />

      <details className="builtin">
        <summary>
          {t('rec.builtIn')} · {labelText(trade.label, lang)}
        </summary>
        {[...trade.machines, ...trade.parts].map((entry) => (
          <p key={entry.id}>
            <strong>{labelText(entry.label, lang)}</strong>
            <span>{entry.words.join(', ')}</span>
          </p>
        ))}
      </details>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* F. Customers                                                        */
/* ------------------------------------------------------------------ */

/** Customers, as the jobs name them. Nobody is listed who is not on a job. */
function Customers({ query, open }: { query: string; open: Open }) {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const all = customersOf(db);
  const list = all.filter((c) =>
    matches(foldKey(`${c.customer.name} ${c.customer.phone ?? ''} ${c.customer.area ?? ''} ${c.machines.map((m) => getMachine(m)?.label.en ?? m).join(' ')}`), query),
  );
  const unnamed = db.jobs.filter((j) => !j.customer?.name).length;
  return (
    <>
      <Stats
        items={[
          [t('cust.count'), list.length],
          [t('cust.repeat'), list.filter((c) => c.jobs.length > 1).length],
          [t('stat.due'), rupees(list.reduce((sum, c) => sum + c.due, 0))],
        ]}
      />
      {unnamed > 0 && <p className="setup__hint">{t('cust.unnamed', { n: unnamed })}</p>}
      <div className="list" data-testid="customer-list">
        {list.map((c) => (
          <button key={c.key} type="button" className="list__item list__item--stack list__item--button" onClick={() => open({ kind: 'customer', id: c.key })} data-testid="customer-row">
            <span className="jobline__main">
              <strong>{customerName(lang, c.customer)}</strong>
              {c.customer.area ? ` · ${c.customer.area}` : ''}
            </span>
            <span className="jobline__meta">
              {[
                t('cust.jobs', { n: c.jobs.length }),
                c.machines.map((m) => capitalize(f.machine(m))).join(', '),
                c.billed ? rupees(c.billed) : '',
                c.due ? `${t('stat.due')} ${rupees(c.due)}` : '',
                formatDate(c.lastAt, lang),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </button>
        ))}
        {!list.length && <Empty />}
      </div>
    </>
  );
}

function CustomerDetail({ customerKey, open }: { customerKey: string; open: Open }) {
  const { db, lang, t } = useApp();
  const c: CustomerSummary | undefined = customersOf(db).find((x) => x.key === customerKey);
  if (!c) return <Empty />;
  return (
    <article className="detail" data-testid="customer-detail">
      <h2>{customerName(lang, c.customer)}</h2>
      <Row label={t('cust.phone')} value={c.customer.phone ?? ''} missing={t('portal.missing')} />
      <Row label={t('cust.area')} value={c.customer.area ?? ''} missing={t('portal.missing')} />
      <Row label={t('cust.jobs.label')} value={`${c.done} / ${c.jobs.length}`} missing={t('portal.missing')} />
      <Row label={t('stat.billed')} value={rupees(c.billed)} missing={t('portal.missing')} />
      <Row label={t('stat.due')} value={rupees(c.due)} missing={t('portal.missing')} />
      <p className="sheet__label">{t('cust.history')}</p>
      <div className="list">
        {sortJobs(c.jobs, 'new').map((job) => (
          <JobLine key={job.id} job={job} onOpen={() => open({ kind: 'job', id: job.id })} />
        ))}
      </div>
    </article>
  );
}
