import { Lifecycle } from './cards';
import type { Lang } from '../domain/types';
import { useText } from './context';
import { ChatIcon, CheckIcon, MicIcon, ShieldIcon } from './icons';

/**
 * What Voice Ustaad is, in under a minute: the problem, the four things it
 * does, why not a chatbot, and how one technician's fix becomes the shop's
 * knowledge. Used on the welcome page, in the menu, and beside the
 * conversation on wide screens.
 */
export function HowItWorks({ compact, lang }: { compact?: boolean; lang?: Lang }) {
  const t = useText(lang);
  const steps = [
    { icon: <MicIcon size={18} />, title: t('how.1.title'), body: t('how.1.body') },
    { icon: <ShieldIcon size={18} />, title: t('how.2.title'), body: t('how.2.body') },
    { icon: <CheckIcon size={18} />, title: t('how.3.title'), body: t('how.3.body') },
    { icon: <ChatIcon size={18} />, title: t('how.4.title'), body: t('how.4.body') },
  ];
  return (
    <section className={`how${compact ? ' how--compact' : ''}`} data-testid="how-it-works">
      <h2>{compact ? t('how.short') : t('how.title')}</h2>
      {!compact && <p className="how__problem">{t('how.problem')}</p>}
      <ol className="how__steps">
        {steps.map((step) => (
          <li key={step.title}>
            <span className="how__icon" aria-hidden="true">
              {step.icon}
            </span>
            <span>
              <strong>{step.title}</strong>
              {!compact && <small>{step.body}</small>}
            </span>
          </li>
        ))}
      </ol>
      <p className="how__label">{t('how.lifecycle')}</p>
      <Lifecycle at="shared" lang={lang} />
      {!compact && (
        <>
          <p className="how__label">{t('how.why.chat')}</p>
          <p className="how__text">{t('how.why.chat.body')}</p>
          <p className="how__text">{t('how.small')}</p>
          <p className="how__text how__text--warn">{t('how.safety')}</p>
        </>
      )}
    </section>
  );
}
