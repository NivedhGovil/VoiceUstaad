import { useState } from 'react';
import { goScreen, openQueueItem } from '../app/actions';
import { requestRecords } from '../app/uiState';
import { capitalize, fixDone, machinePhrase, makeFmt } from '../i18n/format';
import { formatDate } from '../jobs/outputs';
import { awaitingInfo, reviewerOfFix, ustaadQueue } from '../kb/kb';
import { frequentQuestions, knowledgeGaps, leaderboard, periodStart } from '../kb/stats';
import { useApp } from './context';
import { ChatIcon, CheckIcon, ClockIcon, CrossIcon, SearchIcon, WrenchIcon } from './icons';
import { StatusChip } from './kit';

/**
 * The Ustaad's desk: what is waiting, what was decided, what technicians keep
 * asking, where the shop has no answer yet, and who is doing the work. Every
 * line is counted from the records.
 */
export function UstaadDashboard({ onHide }: { onHide?: () => void }) {
  const { db, user, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const [query, setQuery] = useState('');
  const queue = ustaadQueue(db, user.id);
  const mine = db.fixes.filter((x) => reviewerOfFix(db, x) === user.id);
  const waitingReply = mine.filter(awaitingInfo);
  const decided = db.fixes
    .filter((x) => x.decidedBy === user.id && x.origin !== 'seed' && (x.status === 'approved' || x.status === 'rejected'))
    .sort((a, b) => (b.decidedAt ?? 0) - (a.decidedAt ?? 0))
    .slice(0, 5);
  const asked = frequentQuestions(db, 4);
  const gaps = knowledgeGaps(db, 4);
  const month = periodStart('month', Date.now());
  const team = leaderboard(db, month).slice(0, 5);
  const search = () => {
    requestRecords('knowledge', query.trim() || undefined);
    goScreen('records');
  };

  return (
    <section className="dash dash--ustaad" data-testid="ustaad-dashboard">
      <header className="dash__head">
        <div>
          <p className="dash__shop">{t('ust.desk')}</p>
          <h1>{queue.length ? t('ustaad.inbox', { name: user.name, n: queue.length }) : t('ustaad.inboxNone', { name: user.name })}</h1>
        </div>
        {onHide && (
          <button type="button" className="why why--quiet" onClick={onHide} data-testid="ustaad-dashboard-hide">
            {t('dash.hide')}
          </button>
        )}
      </header>

      <form
        className="searchbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <SearchIcon size={18} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ust.search')} aria-label={t('ust.search')} data-testid="ustaad-search" />
      </form>

      <div className="dash__grid">
        <div className="dash__card" data-testid="ust-waiting">
          <p className="sheet__label">
            {t('ust.waiting')} <span className="count">{queue.length}</span>
          </p>
          {queue.length ? (
            queue.slice(0, 6).map((item) => (
              <button
                key={item.kind === 'fix' ? item.record.id : item.question.id}
                type="button"
                className="list__item list__item--stack list__item--button"
                onClick={() => openQueueItem(item.kind === 'fix' ? item.record.id : item.question.id)}
              >
                <span>
                  {item.kind === 'fix' ? <WrenchIcon size={14} /> : <ChatIcon size={14} />}{' '}
                  <strong>
                    {item.kind === 'fix'
                      ? `${capitalize(machinePhrase(f, item.record.machine, item.record.brand))} · ${fixDone(f, item.record.fix)}`
                      : capitalize(machinePhrase(f, item.question.machine, item.question.brand))}
                  </strong>
                </span>
                <small className="muted">
                  {[item.kind === 'fix' ? t('ustaad.newFix') : t('ustaad.question'), db.users.find((u) => u.id === (item.kind === 'fix' ? item.record.submittedBy : item.question.askedBy))?.name ?? '', formatDate(item.at, lang)].filter(Boolean).join(' · ')}
                </small>
              </button>
            ))
          ) : (
            <p className="empty">{t('ust.nothing')}</p>
          )}
          {waitingReply.length > 0 && (
            <p className="card__note" data-testid="ust-awaiting-reply">
              <ClockIcon size={14} /> {t('ust.awaitingReply', { n: waitingReply.length })}
            </p>
          )}
        </div>

        <div className="dash__card" data-testid="ust-decided">
          <p className="sheet__label">{t('ust.decided')}</p>
          {decided.length ? (
            decided.map((x) => (
              <div key={x.id} className="list__item list__item--stack">
                <span>
                  <StatusChip tone={x.status === 'approved' ? 'ok' : 'bad'} icon={x.status === 'approved' ? <CheckIcon size={12} /> : <CrossIcon size={12} />}>
                    {t(`status.${x.status}`)}
                  </StatusChip>{' '}
                  <strong>{capitalize(f.machine(x.machine))}</strong> · {fixDone(f, x.fix)}
                </span>
                <small className="muted">{[db.users.find((u) => u.id === x.submittedBy)?.name ?? '', formatDate(x.decidedAt, lang)].filter(Boolean).join(' · ')}</small>
              </div>
            ))
          ) : (
            <p className="empty">{t('ust.noDecisions')}</p>
          )}
        </div>

        <div className="dash__card" data-testid="ust-gaps">
          <p className="sheet__label">{t('ust.gaps')}</p>
          <p className="setup__hint">{t('ust.gaps.hint')}</p>
          {gaps.length ? (
            gaps.map((g) => (
              <div key={`${g.machine}-${g.symptoms.join(',')}`} className="list__item list__item--stack">
                <span>
                  <strong>{capitalize(f.machine(g.machine))}</strong> · {g.symptoms.map((s) => f.symptom(s)).join(', ')}
                </span>
                <small className="muted">
                  {[t('ust.asked', { n: g.asked }), g.waiting ? t('ust.withYou') : ''].filter(Boolean).join(' · ')}
                </small>
              </div>
            ))
          ) : (
            <p className="empty">{t('ust.noGaps')}</p>
          )}
        </div>

        <div className="dash__card" data-testid="ust-frequent">
          <p className="sheet__label">{t('ust.frequent')}</p>
          {asked.length ? (
            asked.map((q) => (
              <div key={`${q.machine}-${q.symptoms.join(',')}`} className="list__item list__item--stack">
                <span>
                  <strong>{capitalize(f.machine(q.machine))}</strong> · {q.symptoms.map((s) => f.symptom(s)).join(', ')}
                </span>
                <small className="muted">{t('ust.asked', { n: q.count })}</small>
              </div>
            ))
          ) : (
            <p className="empty">{t('ust.noQuestions')}</p>
          )}
        </div>

        <div className="dash__card dash__card--wide" data-testid="ust-team">
          <p className="sheet__label">{t('ust.team')}</p>
          <table className="minitable">
            <thead>
              <tr>
                <th>{t('tp.month')}</th>
                <th>{t('tp.jobs')}</th>
                <th>{t('tp.verified')}</th>
                <th>{t('tp.questions')}</th>
              </tr>
            </thead>
            <tbody>
              {team.map((row) => (
                <tr key={row.user.id}>
                  <td>{row.user.name}</td>
                  <td>{row.done}</td>
                  <td>{row.verified}</td>
                  <td>{row.questions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
