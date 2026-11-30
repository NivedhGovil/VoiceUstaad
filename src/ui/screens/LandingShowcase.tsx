import { useMemo } from 'react';
import { technicianTurn } from '../../dialogue/technician';
import type { DB, Job, Lang, Message } from '../../domain/types';
import { capitalize, makeFmt } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { buildBill, buildHisaab } from '../../jobs/outputs';
import { knowledgeMap } from '../../kb/map';
import { isDone } from '../../kb/stats';
import { shopOf } from '../../store/config';
import { createSeed, IDS } from '../../store/seed';
import { Carousel } from '../Carousel';
import { MapIcon, MicIcon, RupeeIcon, ShareIcon, ShieldIcon } from '../icons';
import { MachineIcon } from '../machineIcons';
import { SourceTag } from '../kit';

type T = (key: UiKey, vars?: Record<string, string | number>) => string;

/**
 * Two carousels for the landing page, both worked out by the app itself on a
 * fresh copy of the demo shop: nothing here is a mock-up.
 *
 *  - Real replies: seven appliances, each line as a technician says it, and
 *    what the app answers (from the shop's verified jobs, or general guidance,
 *    labelled as such).
 *  - Inside the app: a bill ready for WhatsApp, the payment and warranty in the
 *    account, and the knowledge map, all from the demo shop's records.
 */

const LINES: Array<{ machine: string; line: string }> = [
  { machine: 'microwave', line: 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.' },
  { machine: 'ac', line: 'Voltas AC thanda nahi kar raha' },
  { machine: 'fridge', line: 'Whirlpool fridge thanda nahi kar raha' },
  { machine: 'washing_machine', line: 'Bosch washing machine se paani nahi nikal raha' },
  { machine: 'ro', line: 'Kent RO mein paani kam aa raha hai' },
  { machine: 'fan', line: 'Crompton fan dheere chal raha hai' },
  { machine: 'tv', line: 'Samsung TV mein picture nahi aa rahi' },
];

function replyTo(line: string, lang: Lang): Message | undefined {
  const db = createSeed(Date.now());
  const rohan = db.users.find((u) => u.id === IDS.rohan);
  if (!rohan) return undefined;
  rohan.lang = lang;
  const after = technicianTurn(db, { userId: IDS.rohan, text: line, source: 'typed', now: Date.now() });
  const last = after.convos[IDS.rohan]?.messages.at(-1);
  return last?.from === 'app' ? last : undefined;
}

export function RealReplies({ t, lang }: { t: T; lang: Lang }) {
  const f = makeFmt(lang, 'show');
  const replies = useMemo(() => LINES.map((l) => ({ ...l, reply: replyTo(l.line, lang) })), [lang]);
  return (
    <section className="lp__section" data-testid="lp-replies">
      <h2>{t('lp.replies.title')}</h2>
      <p className="lp__lead">{t('lp.replies.sub')}</p>
      <Carousel label={t('lp.replies.title')} testId="lp-replies-cards" className="carousel--gains" auto={6000}>
        {replies.map(({ machine, line, reply }) => (
          <figure key={machine} className="replycard" data-testid={`lp-reply-${machine}`}>
            <header>
              <MachineIcon id={machine} size={34} />
              <strong>{capitalize(f.machine(machine))}</strong>
              <span className="replycard__prov">
                <SourceTag tone={reply?.card?.type === 'diagnosis' ? 'ok' : 'info'} icon={<ShieldIcon size={12} />} label={t(reply?.card?.type === 'diagnosis' ? 'prov.shop' : 'guide.prov')} />
              </span>
            </header>
            <p className="replycard__said">
              <small>
                <MicIcon size={12} /> {t('lp.demo.said')}
              </small>
              {line}
            </p>
            <p className="replycard__reply">{reply?.text}</p>
          </figure>
        ))}
      </Carousel>
    </section>
  );
}

/** The demo shop's newest finished job that has a part, an amount and a warranty, for the bill and account cards. */
function sampleJob(db: DB): Job | undefined {
  const done = db.jobs.filter((j) => isDone(j) && j.fix && j.amount).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return done.find((j) => j.warrantyMonths) ?? done[0];
}

export function InsideTheApp({ t, lang }: { t: T; lang: Lang }) {
  const f = makeFmt(lang, 'show');
  const view = useMemo(() => {
    const db = createSeed(Date.now());
    const job = sampleJob(db);
    if (!job) return null;
    const withWarranty: Job = { ...job, warrantyMonths: job.warrantyMonths ?? 3, payment: job.payment ?? 'upi' };
    db.jobs = db.jobs.map((j) => (j.id === job.id ? withWarranty : j));
    return {
      bill: buildBill(db, withWarranty, lang, shopOf(db)),
      hisaab: buildHisaab(db, withWarranty, lang),
      map: knowledgeMap(db).slice(0, 5),
    };
  }, [lang]);
  if (!view) return null;
  const max = Math.max(1, ...view.map.map((m) => m.verified + m.pending));
  return (
    <section className="lp__section" data-testid="lp-inside">
      <h2>{t('lp.inside.title')}</h2>
      <p className="lp__lead">{t('lp.inside.sub')}</p>
      <Carousel label={t('lp.inside.title')} testId="lp-inside-cards" className="carousel--gains" auto={6500}>
        <figure className="insidecard" data-testid="lp-inside-bill">
          <header>
            <span className="insidecard__icon insidecard__icon--wa">
              <ShareIcon size={16} />
            </span>
            <strong>{t('lp.inside.bill')}</strong>
          </header>
          {/* A long bill scrolls inside the bubble; it can be reached and scrolled with the keyboard too. */}
          <pre className="insidecard__wa" tabIndex={0} aria-label={t('lp.inside.bill')}>
            {view.bill.text}
          </pre>
          <small>{t('lp.inside.waNote')}</small>
        </figure>
        <figure className="insidecard" data-testid="lp-inside-hisaab">
          <header>
            <span className="insidecard__icon insidecard__icon--rupee">
              <RupeeIcon size={16} />
            </span>
            <strong>{t('lp.inside.hisaab')}</strong>
          </header>
          <dl className="insidecard__rows">
            <dt>{t('hisaab.title')}</dt>
            <dd>{view.hisaab.item}</dd>
            {view.hisaab.amount !== undefined && (
              <>
                <dt>{t('hisaab.payment')}</dt>
                <dd>
                  ₹{view.hisaab.amount} · {t(view.hisaab.payment === 'cash' ? 'hisaab.cash' : view.hisaab.payment === 'due' ? 'hisaab.due' : 'hisaab.upi')}
                </dd>
              </>
            )}
            {view.hisaab.part && (
              <>
                <dt>{t('lp.inside.part')}</dt>
                <dd>{view.hisaab.part}</dd>
              </>
            )}
            {view.hisaab.warranty && (
              <>
                <dt>{t('hisaab.warranty')}</dt>
                <dd>
                  {view.hisaab.warranty}
                  {view.hisaab.warrantyUntil ? ` · ${t('hisaab.until', { date: view.hisaab.warrantyUntil })}` : ''}
                </dd>
              </>
            )}
          </dl>
          <small>{t('lp.inside.hisaabNote')}</small>
        </figure>
        <figure className="insidecard" data-testid="lp-inside-map">
          <header>
            <span className="insidecard__icon insidecard__icon--map">
              <MapIcon size={16} />
            </span>
            <strong>{t('lp.inside.map')}</strong>
          </header>
          <ul className="insidecard__map">
            {view.map.map((m) => (
              <li key={m.machine}>
                <MachineIcon id={m.machine} size={26} />
                <span className="insidecard__mapName">{capitalize(f.machine(m.machine))}</span>
                <span className="insidecard__bar" aria-hidden="true">
                  <i style={{ width: `${(m.verified / max) * 100}%` }} />
                  <b style={{ width: `${(m.pending / max) * 100}%` }} />
                </span>
                <span className="insidecard__num">{m.verified + m.pending}</span>
              </li>
            ))}
          </ul>
          <small>{t('lp.inside.mapNote')}</small>
        </figure>
      </Carousel>
    </section>
  );
}
