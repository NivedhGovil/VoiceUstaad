import { useState, type ReactNode } from 'react';
import { goScreen } from '../../app/actions';
import { openSheet, requestRecords } from '../../app/uiState';
import { capitalize, customerName, fixDone, machinePhrase, makeFmt } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { formatDate } from '../../jobs/outputs';
import { customersOf, isDone, jobStats, jobsSince, jobTime, leaderboard, periodStart, type Period } from '../../kb/stats';
import { useApp } from '../context';
import { Face } from '../faces';
import { AlertIcon, BadgeIcon, ChevronRight, ClipboardIcon, ClockIcon, HomeIcon, RupeeIcon, StampIcon, StoreIcon, UsersIcon, WrenchIcon } from '../icons';
import { MachineIcon } from '../machineIcons';

/**
 * The owner's portal: the shop at a glance, for the person who owns it.
 *
 *  - money for the period: billed, received, still due, and payments nobody noted;
 *  - work: jobs done, open, approved by the Ustaad, customers served;
 *  - what needs the owner: money owed, unnoted payments, fixes and questions
 *    waiting for the Ustaad, open jobs; each opens the records it counts;
 *  - the team, one row per technician; the latest jobs; and shortcuts.
 *
 * Every number is counted from the shop's own records with the same helpers
 * as Records (kb/stats.ts), so the two never disagree. Nothing is estimated.
 */

const PERIODS: Period[] = ['today', 'week', 'month', 'all'];

export function OwnerScreen() {
  const { db, user, lang, t, shop } = useApp();
  const f = makeFmt(lang, 'show');
  const [period, setPeriod] = useState<Period>('month');
  const since = periodStart(period, Date.now());
  const jobs = jobsSince(db, since);
  const st = jobStats(db, jobs);
  const openNow = db.jobs.filter((j) => !isDone(j)).length;
  const customers = customersOf(db, jobs.filter(isDone)).length;
  const team = leaderboard(db, since).filter((row) => row.user.role !== 'owner' || row.done > 0);

  // What needs the owner: counted over the whole shop, not the period, because it is still waiting.
  const all = jobStats(db);
  const fixesWaiting = db.fixes.filter((r) => r.status === 'pending' || r.recheck).length;
  const questionsWaiting = db.questions.filter((q) => q.status === 'pending').length;
  const needs: Array<{ id: string; icon: ReactNode; text: string; go: () => void; tone: 'warn' | 'info' }> = [];
  if (all.due > 0) needs.push({ id: 'due', icon: <RupeeIcon size={18} />, text: t('own.need.due', { n: db.jobs.filter((j) => isDone(j) && j.payment === 'due').length, amount: f.rs(all.due) }), go: () => records('finance'), tone: 'warn' });
  if (all.paymentUnrecorded > 0) needs.push({ id: 'unrecorded', icon: <ClipboardIcon size={18} />, text: t('own.need.unrecorded', { n: all.paymentUnrecorded }), go: () => records('finance'), tone: 'info' });
  if (fixesWaiting > 0) needs.push({ id: 'fixes', icon: <StampIcon size={18} />, text: t('own.need.fixes', { n: fixesWaiting }), go: () => records('approvals'), tone: 'info' });
  if (questionsWaiting > 0) needs.push({ id: 'questions', icon: <AlertIcon size={18} />, text: t('own.need.questions', { n: questionsWaiting }), go: () => records('approvals'), tone: 'info' });
  if (openNow > 0) needs.push({ id: 'open', icon: <ClockIcon size={18} />, text: t('own.need.open', { n: openNow }), go: () => records('jobs'), tone: 'info' });

  const latest = jobs.filter(isDone).sort((a, b) => jobTime(b) - jobTime(a)).slice(0, 5);
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? '';

  return (
    <div className="owner" data-testid="owner-portal">
      <header className="owner__head">
        <span className="owner__face">
          <Face person={user} size={44} />
        </span>
        <div>
          <h1>{t('own.title')}</h1>
          <p>{t('own.sub', { shop: shop.name })}</p>
        </div>
      </header>

      <div className="segmented owner__periods" role="group" aria-label={t('own.period')}>
        {PERIODS.map((p) => (
          <button key={p} type="button" className={period === p ? 'on' : ''} aria-pressed={period === p} onClick={() => setPeriod(p)} data-testid={`owner-period-${p}`}>
            {t(`own.${p}` as UiKey)}
          </button>
        ))}
      </div>

      <section className="owner__card" data-testid="owner-money">
        <h2>
          <RupeeIcon size={18} /> {t('own.money')}
        </h2>
        <div className="owner__tiles">
          <Tile n={f.rs(st.billed)} label={t('own.billed')} testId="owner-billed" big />
          <Tile n={f.rs(st.received)} label={t('own.received')} testId="owner-received" tone="good" />
          <Tile n={f.rs(st.due)} label={t('own.due')} testId="owner-due" tone={st.due > 0 ? 'warn' : undefined} />
          <Tile n={st.paymentUnrecorded} label={t('own.unrecorded')} testId="owner-unrecorded" />
        </div>
      </section>

      <section className="owner__card" data-testid="owner-work">
        <h2>
          <WrenchIcon size={18} /> {t('own.work')}
        </h2>
        <div className="owner__tiles">
          <Tile n={st.done} label={t('own.done')} testId="owner-done" big />
          <Tile n={openNow} label={t('own.open')} testId="owner-open" />
          <Tile n={st.verified} label={t('own.verified')} testId="owner-verified" tone="good" />
          <Tile n={customers} label={t('own.customers')} testId="owner-customers" />
        </div>
      </section>

      <section className="owner__card" data-testid="owner-needs">
        <h2>
          <BadgeIcon size={18} /> {t('own.needs')}
        </h2>
        {needs.length ? (
          <ul className="owner__needs">
            {needs.map((n) => (
              <li key={n.id}>
                <button type="button" className={`owner__need owner__need--${n.tone}`} onClick={n.go} data-testid={`owner-need-${n.id}`}>
                  <span className="owner__needicon" aria-hidden="true">
                    {n.icon}
                  </span>
                  <span>{n.text}</span>
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="owner__none" data-testid="owner-need-none">
            {t('own.need.none')}
          </p>
        )}
      </section>

      <section className="owner__card" data-testid="owner-team">
        <h2>
          <UsersIcon size={18} /> {t('own.team')}
        </h2>
        {team.length ? (
          <ul className="owner__team">
            {team.map((row) => (
              <li key={row.user.id} data-testid="owner-team-row">
                <Face person={row.user} size={34} />
                <span className="owner__who">
                  <strong>{row.user.name}</strong>
                  <small>{t('own.person', { done: row.done, open: row.open, billed: f.rs(row.billed) })}</small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="owner__none">{t('own.noTeam')}</p>
        )}
      </section>

      <section className="owner__card" data-testid="owner-latest">
        <h2>
          <ClipboardIcon size={18} /> {t('own.latest')}
        </h2>
        {latest.length ? (
          <ul className="owner__jobs">
            {latest.map((job) => (
              <li key={job.id}>
                <button type="button" className="owner__job" onClick={() => openSheet({ type: 'job', jobId: job.id })} data-testid="owner-job">
                  {job.machine && <MachineIcon id={job.machine} size={26} />}
                  <span className="owner__who">
                    <strong>{capitalize(machinePhrase(f, job.machine, job.brand)) || '—'}</strong>
                    <small>
                      {[job.fix ? fixDone(f, job.fix) : '', nameOf(job.technicianId), customerName(lang, job.customer), job.doneAt ? formatDate(job.doneAt, lang) : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </span>
                  <span className="owner__amount">{job.amount !== undefined ? f.rs(job.amount) : '—'}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="owner__none" data-testid="owner-empty">
            {t('own.empty')}
          </p>
        )}
      </section>

      <nav className="owner__go" aria-label={t('own.go')}>
        <button type="button" onClick={() => records('finance')} data-testid="owner-go-finance">
          <RupeeIcon size={18} /> {t('own.go.finance')}
        </button>
        <button type="button" onClick={() => records('jobs')} data-testid="owner-go-jobs">
          <ClipboardIcon size={18} /> {t('own.go.jobs')}
        </button>
        <button type="button" onClick={() => records('technicians')} data-testid="owner-go-team">
          <UsersIcon size={18} /> {t('own.go.team')}
        </button>
        <button type="button" onClick={() => records('customers')} data-testid="owner-go-customers">
          <UsersIcon size={18} /> {t('own.go.customers')}
        </button>
        <button type="button" onClick={() => goScreen('setup')} data-testid="owner-go-shop">
          <StoreIcon size={18} /> {t('own.go.shop')}
        </button>
        <button type="button" onClick={() => goScreen('home')} data-testid="owner-go-home">
          <HomeIcon size={18} /> {t('own.go.home')}
        </button>
      </nav>

      <p className="owner__honest">{t('own.honest')}</p>
    </div>
  );
}

/** Open Records at one of its sections. */
function records(section: string): void {
  requestRecords(section);
  goScreen('records');
}

function Tile({ n, label, testId, big, tone }: { n: number | string; label: string; testId: string; big?: boolean; tone?: 'good' | 'warn' }) {
  return (
    <div className={`owner__tile${big ? ' owner__tile--big' : ''}${tone ? ` owner__tile--${tone}` : ''}`} data-testid={testId}>
      <strong>{n}</strong>
      <span>{label}</span>
    </div>
  );
}
