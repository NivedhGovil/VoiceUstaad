import type { UiKey } from '../../i18n/ui';
import { Carousel } from '../Carousel';
import { personaPhoto } from '../faces';
import { CheckIcon } from '../icons';
import { MachineIcon } from '../machineIcons';

type T = (key: UiKey, vars?: Record<string, string | number>) => string;

/**
 * Real feedback from working technicians, summarised from conversations,
 * names withheld at their request. A picture beside each is an illustrative
 * AI image and says so: it is not the technician's own photo. Files:
 * src/assets/personas/fb-ifb, fb-daikin1, fb-daikin2 (.webp/.jpg/.png).
 */
const FEEDBACK = [
  { id: 'ifb', photo: 'fb-ifb', machine: 'washing_machine', who: 'lp.fb.ifb.who', quote: 'lp.fb.ifb' },
  { id: 'daikin1', photo: 'fb-daikin1', machine: 'ac', who: 'lp.fb.daikin.who', quote: 'lp.fb.daikin1' },
  { id: 'daikin2', photo: 'fb-daikin2', machine: 'ac', who: 'lp.fb.daikin.who', quote: 'lp.fb.daikin2' },
] as const;

export function TechFeedback({ t, testId }: { t: T; testId: string }) {
  return (
    <div className="fb" data-testid={testId}>
      <h3 className="calls__gainsT">{t('lp.fb.title')}</h3>
      <Carousel label={t('lp.fb.title')} testId={`${testId}-cards`} className="carousel--gains" auto={7000}>
        {FEEDBACK.map((f) => {
          const photo = personaPhoto(f.photo);
          return (
            <figure key={f.id} className="fbcard" data-testid={`${testId}-${f.id}`}>
              <span className="fbcard__tag">
                <CheckIcon size={12} /> {t('lp.fb.real')}
              </span>
              <blockquote>{t(f.quote)}</blockquote>
              <figcaption>
                {photo ? (
                  <img className="fbcard__face" src={photo} alt={t('lp.fb.illus')} loading="lazy" decoding="async" />
                ) : (
                  <MachineIcon id={f.machine} size={40} />
                )}
                <span>
                  <strong>{t(f.who)}</strong>
                  {photo && <small>{t('lp.fb.illus')}</small>}
                </span>
              </figcaption>
            </figure>
          );
        })}
      </Carousel>
      <p className="calls__ai">{t('lp.fb.note')}</p>
    </div>
  );
}
