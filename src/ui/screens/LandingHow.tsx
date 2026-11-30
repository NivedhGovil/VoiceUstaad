import type { ReactNode } from 'react';
import type { UiKey } from '../../i18n/ui';
import { personaPhoto } from '../faces';
import { BookIcon, MicIcon, RupeeIcon } from '../icons';

type T = (key: UiKey, vars?: Record<string, string | number>) => string;

/**
 * The whole idea in thirty seconds, for someone seeing it for the first time:
 * three steps, each with a face and one plain sentence, and nothing to learn.
 */
const STEPS: Array<{ photo: string; icon: ReactNode; title: UiKey; body: UiKey }> = [
  { photo: 'rohan-scene', icon: <MicIcon size={20} />, title: 'lp.how.1.t', body: 'lp.how.1.b' },
  { photo: 'ramesh-scene', icon: <BookIcon size={20} />, title: 'lp.how.2.t', body: 'lp.how.2.b' },
  { photo: 'hasmukh-scene', icon: <RupeeIcon size={20} />, title: 'lp.how.3.t', body: 'lp.how.3.b' },
];

export function HowInThirty({ t }: { t: T }) {
  return (
    <section className="lp__section how30" data-testid="lp-how">
      <p className="how30__kicker">{t('lp.how.kicker')}</p>
      <h2>{t('lp.how.title')}</h2>
      <ol className="how30__steps">
        {STEPS.map((step, i) => {
          const photo = personaPhoto(step.photo);
          return (
            <li key={step.title} className="how30__step" data-testid={`lp-how-${i + 1}`}>
              <div className="how30__pic">
                {photo && <img src={photo} alt="" loading="lazy" decoding="async" />}
                <span className="how30__num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="how30__icon" aria-hidden="true">
                  {step.icon}
                </span>
              </div>
              <div className="how30__words">
                <strong>{t(step.title)}</strong>
                <p>{t(step.body)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="how30__end">{t('lp.how.end')}</p>
    </section>
  );
}

/** Where everything is on this page, one tap away. */
const JUMPS: Array<{ to: string; label: UiKey }> = [
  { to: 'lp-how', label: 'lp.jump.how' },
  { to: 'lp-calls', label: 'lp.jump.why' },
  { to: 'lp-what', label: 'lp.jump.what' },
  { to: 'lp-stories', label: 'lp.jump.stories' },
  { to: 'lp-price', label: 'lp.jump.price' },
  { to: 'lp-faq', label: 'lp.jump.faq' },
];

export function JumpNav({ t }: { t: T }) {
  const go = (id: string) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    el?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <nav className="jumpnav" aria-label={t('lp.jump.label')} data-testid="lp-jump">
      {JUMPS.map((j) => (
        <button key={j.to} type="button" onClick={() => go(j.to)} data-testid={`lp-jump-${j.to}`}>
          {t(j.label)}
        </button>
      ))}
    </nav>
  );
}
