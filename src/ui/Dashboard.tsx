import { goScreen } from '../app/actions';
import { openSheet } from '../app/uiState';
import type { DB, Lang, User } from '../domain/types';
import { capitalize, makeFmt, labelText } from '../i18n/format';
import { activeUstaads, ustaadIdFor, ustaadQueue } from '../kb/kb';
import { getSymptom, tradeName, tradeOf } from '../lexicon';
import { JobLine, Slots } from './cards';
import { canSetUp } from '../kb/kb';
import { useApp } from './context';
import { Impact } from './Impact';
import { ChevronRight, ClockIcon, ShieldIcon } from './icons';
import { StatusChip } from './kit';

/**
 * What a person sees first: their shop, who they are, who their Ustaad is,
 * the team, recent jobs and what is waiting with the Ustaad. Everything here
 * comes from the shop's own profile and records; nothing is an example.
 */

/** Example sentences built from this shop's own equipment, shown as text so nothing fictional is ever sent. */
export function examplesFor(db: DB, lang: Lang): string[] {
  const trade = tradeOf(db.shop);
  const f = makeFmt(lang, 'show');
  const out: string[] = [];
  for (const machine of trade.machines.slice(0, 2)) {
    const fault = machine.symptoms.map((id) => getSymptom(id)).find((s) => s?.kind === 'fault');
    if (fault) out.push(`${capitalize(f.machine(machine.id))} ${lang === 'hinglish' ? 'mein ' : lang === 'hi' ? 'में ' : ''}${labelText(fault.label, lang)}`.replace(/\s+/g, ' '));
  }
  const machine = trade.machines[0];
  const part = trade.parts.find((p) => p.id !== 'service');
  if (machine && part) {
    out.push(
      lang === 'en'
        ? `${capitalize(f.machine(machine.id))}, replaced the ${f.part(part.id)}, 500`
        : lang === 'hi'
          ? `${f.machine(machine.id)}, ${f.part(part.id)} बदला, 500 रुपये`
          : `${capitalize(f.machine(machine.id))}, ${f.part(part.id)} badla, 500 rupaye`,
    );
  }
  return out;
}

export function Dashboard({ compact, onToggle }: { compact: boolean; onToggle?(): void }) {
  const { db, user, lang, shop, t } = useApp();
  const f = makeFmt(lang, 'show');
  const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name ?? '';
  const ustaads = activeUstaads(db);
  const machines = tradeOf(db.shop).machines;

  // This person's Ustaads, with the machines each covers for them.
  const mine = new Map<string, string[]>();
  for (const machine of machines) {
    const id = ustaadIdFor(db, user.id, machine.id);
    if (id) mine.set(id, [...(mine.get(id) ?? []), capitalize(f.machine(machine.id))]);
  }
  const myUstaads = [...mine.entries()];

  const everyone = user.role === 'owner';
  const team = db.users.filter((u) => u.role === 'technician' && u.active !== false);
  const jobs = db.jobs
    .filter((job) => job.status === 'done' && (everyone || job.technicianId === user.id))
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
    .slice(0, 3);
  const questions = db.questions
    .filter((q) => everyone || q.askedBy === user.id)
    .sort((a, b) => (b.answer?.at ?? b.askedAt) - (a.answer?.at ?? a.askedAt))
    .slice(0, 3);
  const waitingFixes = ustaads.reduce((sum, u) => sum + ustaadQueue(db, u.id).filter((item) => item.kind === 'fix').length, 0);
  const waitingQuestions = db.questions.filter((q) => q.status === 'pending' && (everyone || q.askedBy === user.id)).length;
  const role = user.designation || t(`role.${user.role}`);

  if (compact) {
    return (
      <button type="button" className="dashbar" onClick={onToggle} disabled={!onToggle} data-testid="dashboard-bar">
        <span>
          <strong>{shop.name}</strong>
          {myUstaads[0] && ` · ${t('dash.ustaad')} ${nameOf(myUstaads[0][0])}`}
        </span>
        {waitingQuestions > 0 && <StatusChip tone="warn">{waitingQuestions}</StatusChip>}
        <span className="dashbar__open">{t('dash.show')}</span>
      </button>
    );
  }

  return (
    <section className="dash" data-testid="dashboard">
      <header className="dash__head">
        <div>
          <p className="dash__shop" data-testid="dash-shop">
            {shop.name}
            <span>
              {[shop.location, shop.city].filter(Boolean).join(', ')}
              {` · ${tradeName(shop.trade, shop.tradeName, lang)}`}
            </span>
          </p>
          <h1 data-testid="dash-greet">{t('dash.greet', { name: user.name })}</h1>
          <p className="dash__role">{role}</p>
        </div>
        {onToggle && (
          <button type="button" className="why why--quiet" onClick={onToggle} data-testid="dashboard-hide">
            {t('dash.hide')}
          </button>
        )}
      </header>

      <div className="dash__grid">
        <div className="dash__card" data-testid="dash-ustaad">
          <span className="sheet__label">{t('dash.ustaad')}</span>
          {myUstaads.length ? (
            myUstaads.map(([id, covers]) => (
              <p key={id}>
                <strong>{nameOf(id)}</strong>
                {db.users.find((u) => u.id === id)?.designation ? ` · ${db.users.find((u) => u.id === id)?.designation}` : ''}
                {myUstaads.length > 1 && <span className="muted"> · {covers.join(', ')}</span>}
              </p>
            ))
          ) : (
            <p className="muted">{t('dash.none')}</p>
          )}
        </div>
        <div className="dash__card" data-testid="dash-team">
          <span className="sheet__label">
            {t('dash.team')} <span className="count">{team.length}</span>
          </span>
          <div className="dash__people">
            {team.map((person: User) => (
              <span key={person.id} className={`person-chip${person.id === user.id ? ' person-chip--me' : ''}`}>
                <span className={`avatar avatar--${person.role}`}>{person.name.charAt(0).toUpperCase()}</span>
                {person.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="dash__card" data-testid="dash-questions">
        <span className="sheet__label">
          {t('dash.questions')} {waitingQuestions > 0 && <span className="count">{waitingQuestions}</span>}
          {everyone && waitingFixes > 0 && <StatusChip tone="warn" icon={<ClockIcon size={13} />}>{`${t('dash.fixes')}: ${waitingFixes}`}</StatusChip>}
        </span>
        {questions.length ? (
          <div className="list">
            {questions.map((q) => (
              <div key={q.id} className="list__item list__item--stack" data-testid="dash-question">
                <Slots machine={q.machine} brand={q.brand} symptoms={q.symptoms} />
                <span className="list__meta">
                  {everyone ? `${nameOf(q.askedBy)} · ` : ''}
                  {q.status === 'pending' ? t('dash.waiting', { name: nameOf(q.ustaadId) }) : t('dash.answered', { name: nameOf(q.answer?.by) })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">{t('dash.none')}</p>
        )}
      </div>

      <div className="dash__card" data-testid="dash-jobs">
        <span className="sheet__label">{t('dash.recent')}</span>
        {jobs.length ? (
          <div className="list">
            {jobs.map((job) => (
              <div key={job.id} className="list__item">
                <JobLine job={job} onOpen={() => openSheet({ type: 'job', jobId: job.id })} />
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">{t('dash.noJobs')}</p>
        )}
        <button type="button" className="why" onClick={() => goScreen('records')} data-testid="dash-records">
          {t('dash.records')}
          <ChevronRight size={16} />
        </button>
      </div>

      {!shop.demo && (
        <div className="dash__examples">
          <span className="sheet__label">{t('samples.label')}</span>
          {examplesFor(db, lang).map((example) => (
            <p key={example}>“{example}”</p>
          ))}
        </div>
      )}
      {/* The owner sees what the shop got done, counted from the records. */}
      {canSetUp(db, user) && <Impact />}
      <p className="hero__source">
        <ShieldIcon size={16} /> {t('hero.source')}
      </p>
    </section>
  );
}
