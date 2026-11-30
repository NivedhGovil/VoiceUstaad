import { useEffect, useRef, useState } from 'react';
import type { UiKey } from '../../i18n/ui';
import { personaPhoto } from '../faces';
import { CheckIcon, CrossIcon, StoreIcon, ToolboxIcon, UserIcon } from '../icons';
import { MachineScene } from './HeroReel';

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
      <div className={`calls__frames calls__frames--${side}`} key={side} data-side={side} data-testid="calls-frames">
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
      <h3 className="calls__gainsT">{t('lp.calls.gains')}</h3>
      <div className="calls__gains">
        <Gain photo={personaPhoto('sunil')} icon={<ToolboxIcon size={16} />} title={t('lp.calls.tech.t')} body={t('lp.calls.tech.b')} tone="tech" />
        <Gain photo={personaPhoto('customer')} art="microwave" icon={<UserIcon size={16} />} title={t('lp.calls.cust.t')} body={t('lp.calls.cust.b')} tone="cust" />
        <Gain photo={personaPhoto('hasmukh')} icon={<StoreIcon size={16} />} title={t('lp.calls.shop.t')} body={t('lp.calls.shop.b')} tone="shop" />
      </div>
      {reel.length > 0 && <p className="calls__ai">{t('home.ai')}</p>}
    </section>
  );
}

function Gain({ photo, art, icon, title, body, tone }: { photo?: string; art?: string; icon: React.ReactNode; title: string; body: string; tone: string }) {
  return (
    <article className={`calls__gain calls__gain--${tone}`}>
      <div className="calls__gainPic" aria-hidden="true">
        {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : art ? <MachineScene id={art} className="calls__gainArt" /> : null}
        <span className="calls__gainIcon">{icon}</span>
      </div>
      <strong>{title}</strong>
      <p>{body}</p>
    </article>
  );
}
