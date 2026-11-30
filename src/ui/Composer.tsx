import { useEffect, useRef } from 'react';
import { setMicLang } from '../app/actions';
import { onComposerRequest } from '../app/uiState';
import { setPrefs, usePrefs } from '../store/prefs';
import type { Choice, Lang } from '../domain/types';
import { word } from '../dialogue/core';
import { labelText } from '../i18n/format';
import { getMachine } from '../lexicon';
import type { UiKey } from '../i18n/ui';
import type { Composer as ComposerApi } from '../voice/useComposer';
import type { Speaker } from '../voice/useSpeaker';
import { activeSttProvider, MIC_LANGUAGES, micLangFor, nextMicLang } from '../voice/stt/registry';
import { END_OF_SPEECH_MS } from '../voice/stt/types';
import type { SttErrorCode } from '../voice/stt/types';
import { SourceBadge } from './Conversation';
import { useApp } from './context';
import { MachineIcon } from './machineIcons';
import { ChevronDown, CrossIcon, MicIcon, PlayIcon, SendIcon, StopIcon } from './icons';

/** Each failure has its own words: a missing permission is never "speak louder". */
const MIC_ERROR: Record<SttErrorCode, UiKey> = {
  'permission-denied': 'mic.denied',
  'not-supported': 'mic.unsupported',
  'insecure-context': 'mic.insecure',
  'no-microphone': 'mic.nomic',
  'mic-busy': 'mic.busy',
  network: 'mic.network',
  offline: 'mic.offline',
  timeout: 'mic.timeout',
  'service-unavailable': 'mic.service',
  'service-busy': 'mic.serviceBusy',
  'key-rejected': 'mic.key',
  quota: 'mic.quota',
  'daily-limit': 'mic.daily',
  'not-configured': 'mic.notConfigured',
  'bad-audio': 'mic.badAudio',
  'unsupported-format': 'mic.format',
  'language-not-supported': 'mic.lang',
  'no-speech': 'mic.stopped',
  aborted: 'mic.stopped',
  unknown: 'mic.unknown',
};

/** Failures that may go away on a second try, so a Retry button makes sense. */
const RETRYABLE = new Set<SttErrorCode>([
  'mic-busy', 'network', 'timeout', 'service-unavailable', 'service-busy', 'bad-audio', 'no-speech', 'aborted', 'unknown', 'no-microphone',
]);

const clock = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** Five bars that light up with the input level. */
function LevelMeter({ level, label }: { level: number; label: string }) {
  const lit = Math.round(level * 5);
  return (
    <span className="meter" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)} data-testid="mic-level">
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={i < lit ? 'meter__on' : ''} style={{ height: `${6 + i * 3}px` }} />
      ))}
    </span>
  );
}

/** Up to three short answers sit side by side as big buttons; longer lists wrap. */
/**
 * A live button reads in the person's language now, even if its question was
 * asked before they changed it. Buttons whose words come from the catalogue
 * or a fixed list are written again; anything else keeps its own words.
 */
function liveLabel(choice: Choice, lang: Lang): string {
  const p = choice.payload;
  switch (p.kind) {
    case 'ask_info':
      return word('askInfo', lang);
    case 'skip':
      return word('skip', lang);
    case 'more_symptoms':
      return word('more', lang);
    case 'next':
      return word('next', lang);
    case 'field':
      return word(p.field, lang);
    case 'machine': {
      const machine = getMachine(p.id);
      return machine ? labelText(machine.label, lang).replace(/^./, (c) => c.toUpperCase()) : choice.label;
    }
    default:
      return choice.label;
  }
}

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
  const { t, user, lang } = useApp();
  const prefs = usePrefs();
  const box = useRef<HTMLTextAreaElement>(null);
  const provider = activeSttProvider();
  // He speaks in the language he is answered in.
  const micLang = micLangFor({ ...user, lang: user.answerLang ?? lang }, provider);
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
        else if (event.kind === 'draft') {
          composer.draft(event.line);
          window.setTimeout(() => box.current?.focus(), 0);
        } else composer.toggleMic();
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
  const processing = composer.phase === 'processing';
  const review = composer.phase === 'review';
  const statusKey: UiKey =
    composer.phase === 'thinking' ? 'status.thinking'
    : listening ? 'rec.listening'
    : processing ? 'rec.processing'
    : review ? (composer.hold === 'unsure' ? 'rec.unsure' : composer.hold || composer.countdownMs === null ? 'rec.hold' : 'rec.review')
    : composer.phase === 'countdown' ? 'status.sending'
    : speaker.speaking ? 'status.speaking'
    : 'status.idle';
  const state = composer.phase !== 'idle' ? composer.phase : speaker.speaking ? 'speaking' : 'idle';
  const left = composer.maxMs - composer.elapsedMs;

  return (
    <div className={`dock${listening || processing ? ' dock--slim' : ''}`} data-phase={state} data-testid="dock" data-empty={hero ? 'yes' : undefined}>
      {/* While he speaks, the panel shrinks to the recording line and the text box, so the screen stays visible. */}
      {!!choices?.length && !listening && !processing && (
        <div className={answersClass(choices)} role="group" aria-label={t('answer.label')} data-testid="answers">
          {choices.map((choice) => (
            <button
              key={`${choice.label}-${choice.payload.kind}`}
              type="button"
              className={`answer answer--${choice.payload.kind === 'cancel' ? 'cancel' : choice.tone ?? 'plain'}`}
              onClick={() => composer.tap(choice, replyTo)}
            >
              {choice.payload.kind === 'machine' && <MachineIcon id={choice.payload.id} size={22} />}
              {liveLabel(choice, lang)}
            </button>
          ))}
        </div>
      )}

      {composer.micError && (
        <div className="micerror" role="alert" data-testid="mic-error" data-code={composer.micError}>
          <span>{t(MIC_ERROR[composer.micError])}</span>
          {RETRYABLE.has(composer.micError) && !micDisabled && (
            <button type="button" className="micerror__retry" onClick={composer.retry} data-testid="mic-retry">
              <MicIcon size={14} /> {t('rec.retry')}
            </button>
          )}
          <button type="button" onClick={composer.dismissMicError} aria-label={t('close')}>
            <CrossIcon size={16} />
          </button>
        </div>
      )}

      {listening && (
        <div className="recbar" data-testid="recording">
          <span className="recbar__dot" aria-hidden="true" />
          <span className="recbar__time" data-testid="rec-timer">
            {clock(composer.elapsedMs)}
          </span>
          <LevelMeter level={composer.level} label={t('rec.level')} />
          {composer.maxMs > 0 && left <= 5000 && composer.sendInMs === null && <span className="recbar__left">{t('rec.left', { n: Math.max(0, Math.ceil(left / 1000)) })}</span>}
          {composer.sendInMs !== null ? (
            <span className="recbar__send" data-testid="send-in" data-ms={composer.sendInMs}>
              <span className="recbar__ring" style={{ ['--p' as string]: String(1 - composer.sendInMs / END_OF_SPEECH_MS) }} aria-hidden="true" />
              {t('rec.sendIn', { n: Math.max(1, Math.ceil(composer.sendInMs / 1000)) })}
            </span>
          ) : (
            <span className="recbar__hint" data-testid="listening-hint">{t('rec.speakNow')}</span>
          )}
        </div>
      )}

      {review && composer.heard?.cut && (
        <p className="recnote" data-testid="rec-cut">
          {t('rec.cut', { max: Math.round(composer.maxMs / 1000) })}
        </p>
      )}

      <div className="status" data-testid="status" aria-live="polite">
        <span className={`status__dot status__dot--${state}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="status__text">{t(statusKey)}</span>
        {/* Sample lines fold into this line, so they cost no height until opened. */}
        {samples.length > 0 && !listening && !processing && (
          <button
            type="button"
            className="samples__toggle"
            aria-expanded={prefs.samplesOpen}
            onClick={() => setPrefs({ samplesOpen: !prefs.samplesOpen })}
            title={t('src.sample.title')}
          >
            <PlayIcon size={11} />
            {t('samples.short')}
            <ChevronDown size={12} className={prefs.samplesOpen ? 'rot180' : ''} />
          </button>
        )}
        {composer.text && composer.source !== 'typed' && <SourceBadge source={composer.source} engine={composer.heard?.engineLabel} />}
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

      {samples.length > 0 && prefs.samplesOpen && !listening && !processing && (
        <div className="samples" data-testid="samples">
          <div className="samples__row">
            {samples.map((sample) => (
              <button key={sample} type="button" className="sample" onClick={() => composer.runSample(sample)} title={t('src.sample.title')}>
                {sample}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="composer">
        <div className="composer__box">
          <textarea
            ref={box}
            rows={1}
            value={composer.text}
            placeholder={t('composer.placeholder')}
            aria-label={t('composer.placeholder')}
            onChange={composer.onChange}
            onFocus={composer.pauseReview}
            onPointerDown={composer.pauseReview}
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
            data-review={review ? (composer.hold ?? 'countdown') : undefined}
          />
          {composer.text && (
            <button type="button" className="composer__clear" onClick={composer.clear} aria-label={t('composer.clear')}>
              <CrossIcon size={16} />
            </button>
          )}
          {/* The Bolo button sits inside the box, where the words appear. */}
          <button
            type="button"
            className={`bolo${listening ? ' bolo--on' : ''}${processing ? ' bolo--busy' : ''}`}
            onClick={composer.toggleMic}
            disabled={micDisabled || processing}
            aria-pressed={listening}
            aria-busy={processing}
            data-testid="bolo"
          >
            <span className="bolo__rings" aria-hidden="true" />
            {listening ? <StopIcon size={20} /> : <MicIcon size={22} />}
            {/* A small round button; the word stays for screen readers. */}
            <span className="bolo__label sr-only">{listening ? t('bolo.stop') : t('bolo')}</span>
          </button>
        </div>
        {review && (
          <button type="button" className="composer__retry" onClick={composer.retry} data-testid="rec-retry" title={t('rec.retry')}>
            <MicIcon size={16} />
            <span>{t('rec.retry')}</span>
          </button>
        )}
        {/* Send, on the far right; ready once there are words to send. */}
        <button
          type="button"
          className="composer__send"
          onClick={composer.sendNow}
          disabled={!composer.text.trim()}
          aria-label={t('composer.send')}
          data-testid="send-now"
        >
          {composer.countdownMs !== null && (
            <svg className="ring" viewBox="0 0 40 40" aria-hidden="true" key={composer.countdownKey}>
              <circle cx="20" cy="20" r="17" style={{ animationDuration: `${composer.countdownMs}ms` }} />
            </svg>
          )}
          <SendIcon size={20} />
        </button>
      </div>
    </div>
  );
}
