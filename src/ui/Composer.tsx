import { useEffect, useRef } from 'react';
import { setMicLang } from '../app/actions';
import { onComposerRequest } from '../app/uiState';
import { setPrefs, usePrefs } from '../store/prefs';
import type { Choice } from '../domain/types';
import type { UiKey } from '../i18n/ui';
import type { Composer as ComposerApi } from '../voice/useComposer';
import type { Speaker } from '../voice/useSpeaker';
import { MIC_LANGUAGES, micLangFor, nextMicLang } from '../voice/stt/registry';
import type { SttErrorCode } from '../voice/stt/types';
import { SourceBadge } from './Conversation';
import { useApp } from './context';
import { ChevronDown, CrossIcon, MicIcon, PlayIcon, SendIcon, StopIcon } from './icons';

const MIC_ERROR: Record<SttErrorCode, UiKey> = {
  'permission-denied': 'mic.denied',
  'not-supported': 'mic.unsupported',
  'insecure-context': 'mic.insecure',
  'no-microphone': 'mic.nomic',
  network: 'mic.network',
  'language-not-supported': 'mic.lang',
  'no-speech': 'mic.unknown',
  aborted: 'mic.unknown',
  unknown: 'mic.unknown',
};

/** Up to three short answers sit side by side as big buttons; longer lists wrap. */
function answersClass(choices: Choice[]): string {
  const cancel = choices[choices.length - 1]?.payload.kind === 'cancel';
  const main = choices.length - (cancel ? 1 : 0);
  const short = choices.every((choice) => choice.label.length <= 9);
  const columns = main <= 2 || (main === 3 && short);
  return `answers ${columns ? `answers--cols${main}` : 'answers--many'}${cancel ? ' answers--cancel' : ''}`;
}

interface Props {
  composer: ComposerApi;
  speaker: Speaker;
  /** Tap buttons for the valid answers to the question on screen. */
  choices?: Choice[];
  /** The message the choices belong to, so a late tap cannot answer a newer question. */
  replyTo?: string;
  samples: string[];
  /** Big, centred Bolo button for an empty conversation. */
  hero?: boolean;
  micDisabled?: boolean;
}

/**
 * The dock at the bottom of the screen: answer buttons, sample lines, the one
 * text box, and the Bolo button. Always shows whether the app is listening,
 * about to send, working, or speaking.
 */
export function Composer({ composer, speaker, choices, replyTo, samples, hero, micDisabled }: Props) {
  const { t, user } = useApp();
  const prefs = usePrefs();
  const box = useRef<HTMLTextAreaElement>(null);
  const micLang = micLangFor(user);
  const micLabel = MIC_LANGUAGES.find((m) => m.code === micLang)?.short ?? micLang;
  const finePointer = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;

  // The box is ready when the page opens, so dictation tools can type straight in.
  // On touch screens focus is left alone, otherwise the keyboard would cover the screen.
  useEffect(() => {
    if (finePointer) box.current?.focus({ preventScroll: true });
  }, [finePointer, composer.phase]);

  useEffect(() => {
    if (!finePointer) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typingElsewhere = !!target && /^(input|textarea|select)$/i.test(target.tagName);
      if (typingElsewhere || event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1) return;
      if (document.querySelector('.sheet')) return;
      box.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finePointer]);

  useEffect(
    () =>
      onComposerRequest((event) => {
        if (event.kind === 'sample') composer.runSample(event.line);
        else composer.toggleMic();
      }),
    [composer],
  );

  // Grow the box with its text, up to three lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [composer.text]);

  const listening = composer.phase === 'listening';
  const statusKey: UiKey =
    composer.phase === 'thinking' ? 'status.thinking'
    : listening ? (composer.text ? 'status.sending' : 'status.listening')
    : composer.phase === 'countdown' ? (composer.source === 'mic' ? 'status.heard' : 'status.sending')
    : speaker.speaking ? 'status.speaking'
    : 'status.idle';
  const state = composer.phase !== 'idle' ? composer.phase : speaker.speaking ? 'speaking' : 'idle';

  return (
    <div className={`dock${hero ? ' dock--hero' : ''}`} data-phase={state} data-testid="dock">
      {!!choices?.length && (
        <div className={answersClass(choices)} role="group" aria-label={t('answer.label')} data-testid="answers">
          {choices.map((choice) => (
            <button
              key={`${choice.label}-${choice.payload.kind}`}
              type="button"
              className={`answer answer--${choice.payload.kind === 'cancel' ? 'cancel' : choice.tone ?? 'plain'}`}
              onClick={() => composer.tap(choice, replyTo)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}

      {samples.length > 0 && (
        <div className="samples" data-testid="samples">
          <button
            type="button"
            className="samples__toggle"
            aria-expanded={prefs.samplesOpen}
            onClick={() => setPrefs({ samplesOpen: !prefs.samplesOpen })}
            title={t('src.sample.title')}
          >
            <PlayIcon size={12} />
            {t('samples.toggle')}
            <ChevronDown size={14} className={prefs.samplesOpen ? 'rot180' : ''} />
          </button>
          {prefs.samplesOpen && (
            <div className="samples__row">
              {samples.map((sample) => (
                <button key={sample} type="button" className="sample" onClick={() => composer.runSample(sample)} title={t('src.sample.title')}>
                  {sample}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {composer.micError && (
        <div className="micerror" role="alert" data-testid="mic-error">
          <span>{t(MIC_ERROR[composer.micError])}</span>
          <button type="button" onClick={composer.dismissMicError} aria-label={t('close')}>
            <CrossIcon size={16} />
          </button>
        </div>
      )}

      <div className="status" data-testid="status" aria-live="polite">
        <span className={`status__dot status__dot--${state}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="status__text">{t(statusKey)}</span>
        {composer.text && composer.source !== 'typed' && <SourceBadge source={composer.source} />}
        {speaker.speaking && composer.phase === 'idle' && (
          <button type="button" className="status__stop" onClick={speaker.stop} data-testid="stop-speaking">
            <StopIcon size={14} /> {t('status.quiet')}
          </button>
        )}
        {/* One tap changes the language the microphone listens in. */}
        {!micDisabled && (
          <button
            type="button"
            className="status__mic"
            onClick={() => setMicLang(user.id, nextMicLang(micLang))}
            disabled={listening}
            title={t('mic.chip.title')}
            aria-label={`${t('mic.chip', { lang: micLabel })}. ${t('mic.chip.title')}`}
            data-testid="mic-lang"
            data-lang={micLang}
          >
            <MicIcon size={13} /> {t('mic.chip', { lang: micLabel })}
          </button>
        )}
      </div>

      <div className="composer">
        <div className="composer__box">
          <textarea
            ref={box}
            rows={1}
            value={composer.text}
            placeholder={t('composer.placeholder')}
            aria-label={t('composer.placeholder')}
            onChange={composer.onChange}
            onCompositionStart={composer.onCompositionStart}
            onCompositionEnd={composer.onCompositionEnd}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                composer.sendNow();
              } else if (event.key === 'Escape') {
                composer.clear();
              }
            }}
            autoCapitalize="sentences"
            autoComplete="off"
            enterKeyHint="send"
            data-testid="composer-input"
          />
          {composer.text && (
            <>
              <button type="button" className="composer__clear" onClick={composer.clear} aria-label={t('composer.clear')}>
                <CrossIcon size={16} />
              </button>
              <button type="button" className="composer__send" onClick={composer.sendNow} aria-label={t('composer.send')} data-testid="send-now">
                {composer.countdownMs !== null && (
                  <svg className="ring" viewBox="0 0 40 40" aria-hidden="true" key={composer.countdownKey}>
                    <circle cx="20" cy="20" r="17" style={{ animationDuration: `${composer.countdownMs}ms` }} />
                  </svg>
                )}
                <SendIcon size={18} />
              </button>
            </>
          )}
        </div>
        <button
          type="button"
          className={`bolo${listening ? ' bolo--on' : ''}`}
          onClick={composer.toggleMic}
          disabled={micDisabled}
          aria-pressed={listening}
          data-testid="bolo"
        >
          <span className="bolo__rings" aria-hidden="true" />
          {listening ? <StopIcon size={hero ? 40 : 30} /> : <MicIcon size={hero ? 40 : 30} />}
          <span className="bolo__label">{listening ? t('bolo.stop') : t('bolo')}</span>
        </button>
      </div>
    </div>
  );
}
