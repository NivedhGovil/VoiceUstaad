import { useEffect, useRef, useState } from 'react';
import type { UiKey } from '../../i18n/ui';
import { Carousel, PhotoCard } from '../Carousel';
import { personaPhoto } from '../faces';
import { TechFeedback } from './TechFeedback';
import { BookIcon, CheckIcon, CrossIcon, MicIcon, ShieldIcon, StoreIcon, ToolboxIcon, UserIcon } from '../icons';

type T = (key: UiKey, vars?: Record<string, string | number>) => string;

/**
 * The landing page's case, told like a short film:
 *
 *  1. a dark band where the demo shop's people drift past in slow
 *     crossfading close-ups, under "Every call to the Ustaad fixes one job.
 *     Then the answer is gone.";
 *  2. the same week twice, as frames that slide on their own: on the phone
 *     (the answer helps one job, the Ustaad keeps stopping, the next
 *     technician calls again) and with Voice Ustaad;
 *  3. who gains what, with faces.
 *
 * The photos are AI-generated images of fictional people and are captioned
 * so. No figures are claimed. People who ask for less motion get still frames.
 */

const REEL = ['ramesh', 'rohan', 'mukesh', 'imran', 'hasmukh', 'jignesh', 'sunil'];

type Frame = { who: string; name: string; text: UiKey };
const PHONE: Frame[] = [
  { who: 'rohan', name: 'Rohan', text: 'lp.calls.phone.1' },
  { who: 'ramesh', name: 'Rameshbhai', text: 'lp.calls.phone.2' },
  { who: 'imran', name: 'Imran', text: 'lp.calls.phone.3' },
];
const APP: Frame[] = [
  { who: 'ramesh', name: 'Rameshbhai', text: 'lp.calls.app.1' },
  { who: 'mukesh', name: 'Mukeshbhai', text: 'lp.calls.app.2' },
  { who: 'jignesh', name: 'Jignesh', text: 'lp.calls.app.3' },
];

const still = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function CallsStory({ t }: { t: T }) {
  const reel = REEL.map((k) => personaPhoto(`${k}-scene`)).filter(Boolean) as string[];
  const [side, setSide] = useState<'phone' | 'app'>('phone');
  const touched = useRef(0);

  // The two weeks take turns on their own, until someone picks one.
  useEffect(() => {
    if (still()) return;
    const timer = window.setInterval(() => {
      if (Date.now() - touched.current < 12000) return;
      setSide((s) => (s === 'phone' ? 'app' : 'phone'));
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);
  const pick = (s: 'phone' | 'app') => {
    touched.current = Date.now();
    setSide(s);
  };
  const frames = side === 'phone' ? PHONE : APP;

  return (
    <section className="calls" data-testid="lp-calls">
      {/* 1. The headline over a slow reel of faces. */}
      <div className="calls__hero">
        <div className="calls__reel" aria-hidden="true" style={{ ['--n' as string]: String(Math.max(1, reel.length)) }}>
          {reel.map((src, i) => (
            <img key={src} src={src} alt="" style={{ ['--i' as string]: String(i) }} loading="lazy" decoding="async" />
          ))}
        </div>
        <div className="calls__shade" aria-hidden="true" />
        <div className="calls__words">
          <p className="calls__kicker">{t('lp.calls.kicker')}</p>
          <h2>{t('lp.calls.t')}</h2>
          <p>{t('lp.calls.b')}</p>
          <p className="calls__all">{t('lp.calls.all')}</p>
        </div>
      </div>

      {/* 2. The same week twice. */}
      <div className="calls__switch" role="tablist" aria-label={t('lp.calls.kicker')}>
        <button type="button" role="tab" aria-selected={side === 'phone'} className={`calls__tab calls__tab--phone${side === 'phone' ? ' on' : ''}`} onClick={() => pick('phone')} data-testid="calls-phone">
          <CrossIcon size={14} /> {t('lp.calls.phone')}
        </button>
        <button type="button" role="tab" aria-selected={side === 'app'} className={`calls__tab calls__tab--app${side === 'app' ? ' on' : ''}`} onClick={() => pick('app')} data-testid="calls-app">
          <CheckIcon size={14} /> {t('lp.calls.app')}
        </button>
      </div>
      <div className={`calls__frames calls__frames--${side}`} key={side} data-side={side} data-testid="calls-frames" tabIndex={0} role="group" aria-label={t(side === 'phone' ? 'lp.calls.phone' : 'lp.calls.app')}>
        {frames.map((f, i) => {
          const src = personaPhoto(`${f.who}-scene`);
          return (
            <figure key={f.text} className="calls__frame" style={{ ['--d' as string]: `${i * 140}ms` }}>
              {src && <img src={src} alt="" loading="lazy" decoding="async" />}
              <figcaption>
                <span className="calls__step">{i + 1}</span>
                <span>
                  <small>{f.name}</small>
                  <strong>{t(f.text)}</strong>
                </span>
              </figcaption>
            </figure>
          );
        })}
      </div>

      {/* 3. Who gains what. */}
      {/* Why not just search the web: three things a search cannot do. */}
      <h3 className="calls__gainsT">{t('lp.vs.title')}</h3>
      <Carousel label={t('lp.vs.title')} testId="calls-vs" className="carousel--gains" auto={6500}>
        <PhotoCard n={1} photo={personaPhoto('ramesh-scene')} icon={<ShieldIcon size={18} />} title={t('lp.vs.1.t')} body={t('lp.vs.1.b')} />
        <PhotoCard n={2} photo={personaPhoto('rohan-scene')} icon={<MicIcon size={18} />} title={t('lp.vs.2.t')} body={t('lp.vs.2.b')} />
        <PhotoCard n={3} photo={personaPhoto('jignesh-scene')} icon={<BookIcon size={18} />} title={t('lp.vs.3.t')} body={t('lp.vs.3.b')} />
      </Carousel>

      {/* Real feedback from working technicians (also in the stories section). */}
      <TechFeedback t={t} testId="lp-feedback" />

      <h3 className="calls__gainsT">{t('lp.calls.gains')}</h3>
      <Carousel label={t('lp.calls.gains')} testId="calls-gains" className="carousel--gains" auto={6000}>
        <PhotoCard photo={personaPhoto('sunil-scene')} icon={<ToolboxIcon size={18} />} title={t('lp.calls.tech.t')} body={t('lp.calls.tech.b')} tone="tech" />
        <PhotoCard photo={personaPhoto('customer-scene')} icon={<UserIcon size={18} />} title={t('lp.calls.cust.t')} body={t('lp.calls.cust.b')} tone="cust" />
        <PhotoCard photo={personaPhoto('makwana-scene')} icon={<ShieldIcon size={18} />} title={t('lp.calls.trust.t')} body={t('lp.calls.trust.b')} tone="cust" />
        <PhotoCard photo={personaPhoto('hasmukh-scene')} icon={<StoreIcon size={18} />} title={t('lp.calls.shop.t')} body={t('lp.calls.shop.b')} tone="shop" />
      </Carousel>
      {reel.length > 0 && <p className="calls__ai">{t('home.ai')}</p>}
    </section>
  );
}

