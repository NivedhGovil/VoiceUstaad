import { useState } from 'react';
import { openQueueItem, sendTurnAs } from '../../app/actions';
import { word } from '../../dialogue/core';
import { samplesFor } from '../../dialogue/samples';
import type { Choice } from '../../domain/types';
import { capitalize, fixDone, machinePhrase, makeFmt } from '../../i18n/format';
import { ustaadQueue } from '../../kb/kb';
import { emptyConversation } from '../../store/seed';
import { useComposer } from '../../voice/useComposer';
import { useHearing } from '../../voice/useHearing';
import type { Speaker } from '../../voice/useSpeaker';
import { Composer } from '../Composer';
import { Conversation } from '../Conversation';
import { UstaadDashboard } from '../UstaadDashboard';
import { useWide } from '../useWide';
import { useApp } from '../context';
import { JobFeed } from '../JobFeed';
import { ChatIcon, CheckIcon, HelpIcon, WrenchIcon } from '../icons';
import { StatusChip } from '../kit';

/**
 * Rameshbhai's screen. Only what is new reaches him: fixes nobody has
 * approved for that fault, and questions the records could not answer.
 * Each one is read out; he answers with "yes" or "no".
 */
export function UstaadScreen({ speaker }: { speaker: Speaker }) {
  const { db, user, lang, t } = useApp();
  const convo = db.convos[user.id] ?? emptyConversation();
  const composer = useComposer({
    ...useHearing(db, user, convo),
    // Bound to this person: a line is theirs even if the screen changes before it is handled.
    onSend: (text, source, payload, replyTo, heard) => sendTurnAs(user.id, text, source, payload, replyTo, heard),
    onActivity: speaker.stop,
  });
  const f = makeFmt(lang, 'show');
  const queue = ustaadQueue(db, user.id);
  const pending = convo.pending;
  const currentId =
    pending && 'fixRecordId' in pending ? pending.fixRecordId : pending && 'questionId' in pending ? pending.questionId : undefined;

  // The desk is open when nothing is being reviewed; during a review the conversation has the space.
  const [desk, setDesk] = useState(!pending);
  const wide = useWide();
  const last = convo.messages[convo.messages.length - 1];
  const live: Choice[] = last?.from === 'app' && pending && last.choices ? [...last.choices] : [];
  // A question can be left for later when something else is waiting.
  if (pending?.kind === 'answer_question' && queue.length > 1) {
    live.push({ label: word('next', lang), payload: { kind: 'next' }, tone: 'plain' });
  }

  return (
    <>
      <main className="screen" data-testid="screen-ustaad">
        {/* Every finished job on his machines, as news: nothing here needs his approval. */}
        <JobFeed max={5} />
        <p className="ustaad-inbox" data-testid="ustaad-inbox">
          {queue.length ? t('ustaad.inbox', { name: user.name, n: queue.length }) : t('ustaad.inboxNone', { name: user.name })}
        </p>
        <div className="queuebar" data-testid="queue">
          <StatusChip tone={queue.length ? 'warn' : 'ok'} icon={queue.length ? undefined : <CheckIcon size={14} />}>
            {queue.length ? t('ustaad.waiting', { n: queue.length }) : t('ustaad.none')}
          </StatusChip>
          <div className="queuebar__items">
            {queue.map((item) => {
              const id = item.kind === 'fix' ? item.record.id : item.question.id;
              const title =
                item.kind === 'fix'
                  ? `${capitalize(machinePhrase(f, item.record.machine, item.record.brand))} · ${fixDone(f, item.record.fix)}`
                  : capitalize(machinePhrase(f, item.question.machine, item.question.brand));
              return (
                <button
                  key={id}
                  type="button"
                  className={`queueitem${currentId === id ? ' queueitem--on' : ''}`}
                  onClick={() => openQueueItem(id)}
                  data-testid={`queue-${item.kind}`}
                >
                  {item.kind === 'fix' ? <WrenchIcon size={14} /> : <ChatIcon size={14} />}
                  <span>
                    <em>{item.kind === 'question' ? t('ustaad.question') : item.record.recheck ? t('ustaad.recheck') : t('ustaad.newFix')}</em>
                    {title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {wide ? null : desk ? (
          <UstaadDashboard onHide={() => setDesk(false)} />
        ) : (
          <button type="button" className="dashbar" onClick={() => setDesk(true)} data-testid="ustaad-desk-open">
            <HelpIcon size={16} /> {t('ust.show')}
          </button>
        )}
        {convo.messages.length === 0 ? (
          <div className="hero hero--quiet">
            <h1>{t('ustaad.empty.title')}</h1>
            <p className="hero__sub">{t('ustaad.empty.sub')}</p>
          </div>
        ) : (
          <Conversation messages={convo.messages} speaker={speaker} forUstaad thinking={composer.thinking} />
        )}
      </main>
      <Composer composer={composer} speaker={speaker} choices={live} replyTo={last?.id} samples={db.shop.demo ? samplesFor(db, { ...user, lang }, convo) : []} />
    </>
  );
}
