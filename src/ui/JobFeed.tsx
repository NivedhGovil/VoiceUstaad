import { markJobsSeen, markWordsReviewed } from '../app/actions';
import { noticesFor } from '../dialogue/jobFeed';
import { capitalize, fixDone, machinePhrase, makeFmt, rupees } from '../i18n/format';
import type { UiKey } from '../i18n/ui';
import { formatDate } from '../jobs/outputs';
import { openSheet } from '../app/uiState';
import { useApp } from './context';
import { Button } from './kit';

/**
 * Every finished job, as news for the owner and the Ustaad: who did it, the machine, the work and
 * the amount. For the owner, what happened to its WhatsApp copy. Nothing here asks for approval.
 */
export function JobFeed({ max = 8 }: { max?: number }) {
  const { db, user, lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const notices = noticesFor(db, user.id).slice(0, max);
  const unseen = notices.filter((n) => !n.seen).length;
  const nameOf = (id: string) => db.users.find((u) => u.id === id)?.name ?? '';
  return (
    <section className="card jobfeed" data-testid="job-feed">
      <header className="jobfeed__head">
        <h2>
          {t('feed.title')} {unseen > 0 && <span className="tab__badge jobfeed__count" data-testid="job-feed-count">{unseen}</span>}
        </h2>
        {unseen > 0 && (
          <Button variant="plain" size="sm" onClick={() => markJobsSeen(user.id)} data-testid="job-feed-seen">
            {t('feed.seen')}
          </Button>
        )}
      </header>
      {!notices.length && <p className="jobfeed__none">{t('feed.none')}</p>}
      <ul className="jobfeed__list">
        {notices.map((n) => {
          const job = db.jobs.find((j) => j.id === n.jobId);
          if (!job) return null;
          const sent = (db.outbox ?? []).find((o) => o.jobId === job.id && o.to === user.id);
          const wa = sent ? t(`feed.wa.${sent.status}` as UiKey, { why: sent.reason ?? '' }) : '';
          return (
            <li key={n.id} className={n.seen ? 'jobfeed__item' : 'jobfeed__item jobfeed__item--new'} data-testid="job-feed-item">
              <button type="button" onClick={() => openSheet({ type: 'job', jobId: job.id })}>
                <strong>
                  {!n.seen && <span className="chip chip--warn">{t('feed.new')}</span>} {nameOf(job.technicianId)} · {capitalize(machinePhrase(f, job.machine, job.brand))}
                </strong>
                <span>
                  {[job.fix ? fixDone(f, job.fix) : '', job.amount !== undefined ? rupees(job.amount) : '', formatDate(job.doneAt ?? n.at, lang, true)].filter(Boolean).join(' · ')}
                </span>
                {wa && <small data-testid="job-feed-wa" data-status={sent?.status}>{wa}</small>}
              </button>
              {job.review?.status === 'open' && user.role !== 'technician' && (
                <div className="jobfeed__review" data-testid="job-feed-review">
                  <span>{t('feed.review', { words: job.review.words })}</span>
                  <Button variant="plain" size="sm" onClick={() => markWordsReviewed(job.id)} data-testid="job-feed-reviewed">
                    {t('feed.reviewed')}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
