import type { DB, Job, TechPending } from '../domain/types';
import { formatDate } from '../jobs/outputs';
import { useApp } from './context';
import { Row } from './kit';

/** "+91 98765 43210" from the stored digits; a person's name for someone in the shop. */
function whom(db: DB, to: string): string {
  const person = db.users.find((u) => u.id === to);
  if (person) return person.name;
  const digits = to.replace(/\D/g, '');
  return digits.length === 12 && digits.startsWith('91') ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : to;
}

const WHY: Record<string, string> = {
  window_closed: 'rcpt.why.window_closed',
  bad_recipient: 'rcpt.why.bad_recipient',
  key_rejected: 'rcpt.why.key',
  template_rejected: 'rcpt.why.key',
  not_set_up: 'rcpt.why.key',
};

/**
 * Where this job's WhatsApp bill is: made, on its way, accepted, sent, delivered, read, or
 * failed, each only as WhatsApp reported it. Delivered and read need the server's webhook.
 */
export function ReceiptStatus({ job }: { job: Job }) {
  const { db, lang, t } = useApp();
  if (job.status !== 'done') return null;
  const queued = Object.values(db.convos).some((c) => {
    const p = c.pending as TechPending | null;
    return p?.kind === 'sending' && p.send.jobId === job.id;
  });
  const last = job.sent?.at(-1);
  const failed = job.sendFailed && (!last || job.sendFailed.at > last.at) ? job.sendFailed : undefined;
  let text: string;
  let tone = '';
  if (queued) text = t('rcpt.queued');
  else if (failed) {
    text = t('rcpt.refused', { to: whom(db, failed.to), why: t((WHY[failed.reason] ?? 'rcpt.why.other') as never) });
    tone = 'bad';
  } else if (last) {
    const status = last.status ?? 'accepted';
    const vars = { to: whom(db, last.to), time: formatDate(last.statusAt ?? last.at, lang, true), why: last.error ?? t('rcpt.why.other') };
    text = t(`rcpt.${status}` as never, vars);
    tone = status === 'failed' ? 'bad' : status === 'delivered' || status === 'read' ? 'ok' : '';
  } else text = t('rcpt.made');
  return (
    <div data-testid="receipt-status" data-status={queued ? 'queued' : failed ? 'refused' : last?.status ?? (last ? 'accepted' : 'made')} className={tone ? `receipt receipt--${tone}` : 'receipt'}>
      <Row label={t('rcpt.label')} value={text} missing="" />
    </div>
  );
}
