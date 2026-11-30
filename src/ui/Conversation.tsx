import { Fragment, useEffect, useRef, useState } from 'react';
import { readable } from './readable';
import type { InputSource, Message } from '../domain/types';
import type { UiKey } from '../i18n/ui';
import type { Speaker } from '../voice/useSpeaker';
import { MessageCard, Slots } from './cards';
import { useApp } from './context';
import { KeyboardIcon, MicIcon, PlayIcon, SpeakerIcon, StopIcon, TapIcon } from './icons';

const SOURCE_ICON: Record<InputSource, React.ReactNode> = {
  mic: <MicIcon size={13} />,
  dictation: <MicIcon size={13} />,
  typed: <KeyboardIcon size={13} />,
  sample: <PlayIcon size={13} />,
  tap: <TapIcon size={13} />,
  seed: null,
};

/** Shows how a line arrived, so a demo sample is never mistaken for real speech. */
export function SourceBadge({ source, engine }: { source: InputSource; engine?: string }) {
  const { t } = useApp();
  if (source === 'seed') return null;
  const titleKey = `src.${source}.title` as UiKey;
  const title =
    source === 'mic' && engine ? t('heard.by', { engine }) : source === 'mic' || source === 'dictation' || source === 'sample' ? t(titleKey) : undefined;
  return (
    <span className={`source source--${source}`} title={title} data-testid={`source-${source}`}>
      {SOURCE_ICON[source]}
      {t(`src.${source}` as UiKey)}
    </span>
  );
}

/**
 * What the speech engine returned, kept beside what was sent: shown on request
 * when the two differ (the shop's corrections, or the person's own edit).
 */
function HeardDetail({ message }: { message: Message }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const heard = message.heard;
  if (!heard) return null;
  const differs = heard.raw.trim() !== message.text.trim();
  const levelNote = heard.audio === 'weak' ? t('heard.level.weak') : heard.audio === 'noisy' ? t('heard.level.noisy') : '';
  if (!differs && !levelNote) return null;
  return (
    <span className="heard">
      {differs && (
        <button type="button" className="heard__toggle" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="heard-toggle">
          {t('heard.original')}
        </button>
      )}
      {open && (
        <span className="heard__raw" data-testid="heard-raw">
          “{heard.raw.trim()}”
          <small>
            {heard.edited ? t('heard.edited') : t('heard.tidied')}
            {heard.engineLabel ? ` · ${t('heard.by', { engine: heard.engineLabel })}` : ''}
            {heard.language ? ` · ${t('heard.language', { lang: heard.language })}` : ''}
          </small>
        </span>
      )}
      {levelNote && <small className="heard__level">{levelNote}</small>}
    </span>
  );
}

function UserBubble({ message }: { message: Message }) {
  const { t } = useApp();
  const u = message.understood;
  return (
    <div className="msg msg--user" data-testid="msg-user" data-mid={message.id}>
      <div className={`bubble bubble--user${message.text ? '' : ' bubble--empty'}`}>{message.text || t('heard.nothing')}</div>
      <div className="msg__meta">
        {message.source && <SourceBadge source={message.source} engine={message.heard?.engineLabel} />}
        <HeardDetail message={message} />
        {u && (
          <span className="understood">
            <span className="understood__label">{t('understood')}</span>
            <Slots machine={u.machine} brand={u.brand} symptoms={u.symptoms} fix={u.fix} amount={u.amount} />
          </span>
        )}
      </div>
    </div>
  );
}

function AppBubble({ message, speaker, forUstaad }: { message: Message; speaker: Speaker; forUstaad?: boolean }) {
  const { t } = useApp();
  const speaking = speaker.speakingId === message.id;
  return (
    <div className={`msg msg--app msg--${message.tone ?? 'info'}`} data-testid="msg-app">
      <div className="bubble bubble--app">
        <p className="bubble__text" data-testid="reply-text">
          {/* One sentence or check per line; a space between them keeps the text whole for copy and search. */}
          {readable(message.text)
            .split('\n')
            .map((line, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span className="bubble__line">{line}</span>
              </Fragment>
            ))}
        </p>
        {speaker.status.supported && (
          <button
            type="button"
            className={`replay${speaking ? ' replay--on' : ''}`}
            onClick={() => (speaking ? speaker.stop() : speaker.replay(message))}
            aria-label={speaking ? t('status.quiet') : t('status.replay')}
            title={speaking ? t('status.quiet') : t('status.replay')}
          >
            {speaking ? <StopIcon size={16} /> : <SpeakerIcon size={16} />}
          </button>
        )}
      </div>
      {message.card && <MessageCard card={message.card} message={message} forUstaad={forUstaad} />}
    </div>
  );
}

export function Conversation({ messages, speaker, forUstaad, thinking }: { messages: Message[]; speaker: Speaker; forUstaad?: boolean; thinking?: boolean }) {
  const { t } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const count = messages.length;
  const lastUserId = [...messages].reverse().find((m) => m.from === 'user')?.id;

  // Keep the latest exchange in view from its top: what was said, then the
  // reply, then its card. A long card must not push the spoken line off screen.
  useEffect(() => {
    const anchor = lastUserId ? root.current?.querySelector<HTMLElement>(`[data-mid="${lastUserId}"]`) : null;
    const lastIsUser = messages[count - 1]?.from === 'user';
    if (anchor && !lastIsUser) anchor.scrollIntoView({ block: 'start', behavior: 'smooth' });
    else end.current?.scrollIntoView({ block: 'end', behavior: count > 1 ? 'smooth' : 'auto' });
  }, [count, thinking, lastUserId, messages]);

  return (
    <div className="convo" role="log" aria-live="polite" data-testid="conversation" ref={root}>
      {messages.map((message) =>
        message.from === 'user' ? (
          <UserBubble key={message.id} message={message} />
        ) : (
          <AppBubble key={message.id} message={message} speaker={speaker} forUstaad={forUstaad} />
        ),
      )}
      {thinking && (
        <div className="msg msg--app msg--thinking" aria-label={t('status.thinking')}>
          <div className="bubble bubble--app bubble--dots">
            <i />
            <i />
            <i />
          </div>
        </div>
      )}
      <div ref={end} className="convo__end" />
    </div>
  );
}
