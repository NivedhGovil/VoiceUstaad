import { useEffect, useState } from 'react';
import { sendTurnAs } from '../../app/actions';
import { openSheet, requestSample } from '../../app/uiState';
import { inLang, machineChoices, openCtx } from '../../dialogue/core';
import { samplesFor } from '../../dialogue/samples';
import type { Choice } from '../../domain/types';
import { capitalize, customerName, machinePhrase, makeFmt } from '../../i18n/format';
import { emptyConversation } from '../../store/seed';
import { useComposer } from '../../voice/useComposer';
import { useHearing } from '../../voice/useHearing';
import type { Speaker } from '../../voice/useSpeaker';
import { MachineIcon } from '../machineIcons';
import { Composer } from '../Composer';
import { Conversation } from '../Conversation';
import { Dashboard } from '../Dashboard';
import { useApp } from '../context';
import { useWide } from '../useWide';
import { HelpIcon, PlayIcon, TapIcon, WrenchIcon } from '../icons';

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
    onSend: (text, source, payload, replyTo, heard) => sendTurnAs(user.id, text, source, payload, replyTo, heard),
    onActivity: speaker.stop,
  });
  const f = makeFmt(lang, 'show');

  const last = convo.messages[convo.messages.length - 1];
  const live: Choice[] = last?.from === 'app' && convo.pending && last.choices ? [...last.choices] : [];
  if (convo.pending) live.push({ label: t('cancel'), payload: { kind: 'cancel' }, tone: 'plain' });

  const openJob = db.jobs.find((j) => j.status === 'open' && j.technicianId === user.id);
  const empty = convo.messages.length === 0;
  // Sample lines belong to the demo shop. A real shop never sends a made-up line by accident.
  const samples = db.shop.demo ? samplesFor(db, { ...user, lang }, convo) : [];
  // The dashboard is the first thing on Home; once the person talks, the conversation takes the space.
  const [dash, setDash] = useState(empty);
  const count = convo.messages.length;
  useEffect(() => {
    if (count) setDash(false);
  }, [count]);
  // On a wide screen the dashboard is in the side panel, so it is not repeated here.
  const wide = useWide();
  const full = empty || (dash && !wide);

  // Offline, or after two unclear tries: tap buttons instead of speech.
  const tapMachines = !convo.pending && (!online || convo.tapMode);
  const ctx = tapMachines ? openCtx(db, { userId: user.id, text: '', source: 'tap', now: 0 }) : null;
  const machines = ctx ? inLang(machineChoices(ctx, openJob?.machine), ctx.lang) : [];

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
        {full ? (
          <div className="hero">
            {jobStrip}
            {!wide && <Dashboard compact={false} onToggle={() => setDash(false)} />}
            <h2 className="hero__ask">{t('hero.title')}</h2>
            <p className="hero__sub">{t('hero.sub')}</p>
            {db.shop.demo && (
              <>
                <p className="hero__label">{t('samples.label')}</p>
                <div className="hero__examples">
                  {samples.slice(0, 3).map((sample) => (
                    <button key={sample} type="button" className="example" onClick={() => requestSample(sample)}>
                      <PlayIcon size={14} />
                      <span>“{sample}”</span>
                    </button>
                  ))}
                </div>
                <button type="button" className="hero__guide" onClick={() => openSheet({ type: 'demo' })} data-testid="open-demo">
                  <HelpIcon size={16} /> {t('demo.open')}
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {!wide && <Dashboard compact onToggle={() => setDash(true)} />}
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
                  {choice.payload.kind === 'machine' && <MachineIcon id={choice.payload.id} size={26} />}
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
        hero={full && !tapMachines}
        micDisabled={!online}
      />
    </>
  );
}
