import { sendTurnAs } from '../../app/actions';
import { openSheet, requestSample } from '../../app/uiState';
import { machineChoices, openCtx } from '../../dialogue/core';
import { samplesFor } from '../../dialogue/samples';
import type { Choice } from '../../domain/types';
import { capitalize, customerName, machinePhrase, makeFmt } from '../../i18n/format';
import { emptyConversation } from '../../store/seed';
import { useComposer } from '../../voice/useComposer';
import { useHearing } from '../../voice/useHearing';
import type { Speaker } from '../../voice/useSpeaker';
import { Composer } from '../Composer';
import { Conversation } from '../Conversation';
import { useApp } from '../context';
import { HelpIcon, PlayIcon, ShieldIcon, TapIcon, WrenchIcon } from '../icons';

/**
 * The main screen. A technician opens the app, taps Bolo and talks; the
 * answer comes back spoken and shown, with the shop's record behind it.
 */
export function TechnicianScreen({ speaker }: { speaker: Speaker }) {
  const { db, user, lang, online, t } = useApp();
  const convo = db.convos[user.id] ?? emptyConversation();
  const composer = useComposer({
    ...useHearing(db, user, convo),
    // Bound to this person: a line is theirs even if the screen changes before it is handled.
    onSend: (text, source, payload, replyTo) => sendTurnAs(user.id, text, source, payload, replyTo),
    onActivity: speaker.stop,
  });
  const f = makeFmt(lang, 'show');

  const last = convo.messages[convo.messages.length - 1];
  const live: Choice[] = last?.from === 'app' && convo.pending && last.choices ? [...last.choices] : [];
  if (convo.pending) live.push({ label: t('cancel'), payload: { kind: 'cancel' }, tone: 'plain' });

  const openJob = db.jobs.find((j) => j.status === 'open' && j.technicianId === user.id);
  const empty = convo.messages.length === 0;
  const samples = samplesFor(db, user, convo);

  // Offline, or after two unclear tries: tap buttons instead of speech.
  const tapMachines = !convo.pending && (!online || convo.tapMode);
  const ctx = tapMachines ? openCtx(db, { userId: user.id, text: '', source: 'tap', now: 0 }) : null;
  const machines = ctx ? machineChoices(ctx, openJob?.machine) : [];

  const jobStrip = openJob && (
    <div className="openjob" data-testid="open-job">
      <WrenchIcon size={18} />
      <div>
        <span className="openjob__label">{t('openJob')}</span>
        <strong>
          {[customerName(lang, openJob.customer), capitalize(machinePhrase(f, openJob.machine, openJob.brand)), openJob.customer?.area]
            .filter(Boolean)
            .join(' · ')}
        </strong>
      </div>
    </div>
  );

  return (
    <>
      <main className="screen" data-testid="screen-technician">
        {empty ? (
          <div className="hero">
            <h1>{t('hero.title')}</h1>
            <p className="hero__sub">{t('hero.sub')}</p>
            {jobStrip}
            <p className="hero__label">{t('samples.label')}</p>
            <div className="hero__examples">
              {samples.slice(0, 3).map((sample) => (
                <button key={sample} type="button" className="example" onClick={() => requestSample(sample)}>
                  <PlayIcon size={14} />
                  <span>“{sample}”</span>
                </button>
              ))}
            </div>
            <p className="hero__source">
              <ShieldIcon size={16} /> {t('hero.source')}
            </p>
            <button type="button" className="hero__guide" onClick={() => openSheet({ type: 'demo' })} data-testid="open-demo">
              <HelpIcon size={16} /> {t('demo.open')}
            </button>
          </div>
        ) : (
          <>
            {jobStrip}
            {/* The dots stay up while the internet is being searched. */}
            <Conversation messages={convo.messages} speaker={speaker} thinking={composer.thinking || convo.pending?.kind === 'web_lookup'} />
          </>
        )}
        {tapMachines && (
          <section className="tappanel" data-testid="tap-panel">
            <header>
              <TapIcon size={18} />
              <strong>{t('tap.title')}</strong>
              <span>{t('tap.machine')}</span>
            </header>
            <div className="tappanel__grid">
              {machines.map((choice) => (
                <button key={choice.label} type="button" onClick={() => composer.tap(choice)}>
                  {choice.label}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
      <Composer
        composer={composer}
        speaker={speaker}
        choices={live}
        replyTo={last?.id}
        samples={samples}
        hero={empty && !tapMachines}
        micDisabled={!online}
      />
    </>
  );
}
