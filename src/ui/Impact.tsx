import { useState } from 'react';
import { capitalize, makeFmt } from '../i18n/format';
import { formatDate } from '../jobs/outputs';
import { answerStats, jobStats, jobsSince, knowledgeStats, leaderboard, periodStart, topFaults, type Period } from '../kb/stats';
import { useApp } from './context';

/**
 * What Voice Ustaad has done for the shop, for the owner: counted from the
 * records only. Nothing is estimated; time saved is not shown because the
 * app does not measure it.
 */
export function Impact() {
  const { db, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const [period, setPeriod] = useState<Period>('month');
  const since = periodStart(period, Date.now());
  const jobs = jobStats(db, jobsSince(db, since));
  const now = jobStats(db);
  const knowledge = knowledgeStats(db);
  const answers = answerStats(db, since);
  const fromShop = answers.fromShop + answers.fromUstaad;
  const people = leaderboard(db, since).filter((x) => x.done).slice(0, 3);
  const faults = topFaults(db, 3, since);
  const maxPeople = people[0]?.done ?? 0;
  const maxFaults = faults[0]?.count ?? 0;

  return (
    <section className="impact" data-testid="impact">
      <header className="impact__head">
        <p className="sheet__label">{t('imp.title')}</p>
        <div className="segmented segmented--small" role="group">
          {(['week', 'month', 'all'] as const).map((p) => (
            <button key={p} type="button" className={period === p ? 'on' : ''} aria-pressed={period === p} onClick={() => setPeriod(p)} data-testid={`impact-${p}`}>
              {t(`imp.${p}`)}
            </button>
          ))}
        </div>
      </header>
      <div className="impact__tiles">
        <Tile n={jobs.done} label={t('imp.done')} testId="imp-done" />
        <Tile n={now.open} label={t('imp.open')} testId="imp-open" />
        <Tile n={knowledge.approved} label={t('imp.knowledge')} testId="imp-knowledge" />
        <Tile n={answers.total ? `${fromShop}/${answers.total}` : '—'} label={t('imp.answered')} testId="imp-answered" />
        <Tile n={answers.escalated} label={t('imp.escalated')} testId="imp-escalated" />
        <Tile n={jobs.repeatVisits} label={t('imp.repeat')} testId="imp-repeat" />
      </div>
      {answers.since && <p className="impact__note">{t('imp.since', { date: formatDate(answers.since, lang) })}</p>}

      {people.length > 0 && (
        <div className="impact__bars" data-testid="imp-people">
          <p className="impact__sub">{t('imp.people')}</p>
          {people.map((row) => (
            <Bar key={row.user.id} label={row.user.name} value={row.done} max={maxPeople} note={t('res.person', { n: row.done, v: row.verified })} />
          ))}
        </div>
      )}
      {faults.length > 0 && (
        <div className="impact__bars" data-testid="imp-faults">
          <p className="impact__sub">{t('imp.faults')}</p>
          {faults.map((x) => (
            <Bar key={`${x.machine}-${x.symptom}`} label={`${capitalize(f.machine(x.machine))} · ${f.symptom(x.symptom)}`} value={x.count} max={maxFaults} note={t('res.fault', { n: x.count, v: x.verified })} />
          ))}
        </div>
      )}
      <p className="impact__note">{t('imp.honest')}</p>
    </section>
  );
}

function Tile({ n, label, testId }: { n: number | string; label: string; testId: string }) {
  return (
    <div className="impact__tile" data-testid={testId}>
      <strong>{n}</strong>
      <span>{label}</span>
    </div>
  );
}

function Bar({ label, value, max, note }: { label: string; value: number; max: number; note: string }) {
  return (
    <div className="impact__bar">
      <span className="impact__barlabel">{label}</span>
      <span className="impact__track" aria-hidden="true">
        <i style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
      </span>
      <span className="impact__barnote">{note}</span>
    </div>
  );
}
