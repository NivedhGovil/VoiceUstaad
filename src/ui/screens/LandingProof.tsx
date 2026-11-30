import { useEffect, useState } from 'react';
import type { Lang } from '../../domain/types';
import { capitalize, labelText } from '../../i18n/format';
import type { UiKey } from '../../i18n/ui';
import { guideCounts } from '../../kb/guide';
import { codeCounts } from '../../kb/errorCodes';
import { ALL_MACHINES, catalogCounts } from '../../lexicon';
import { approvedStories, sendStory, storiesOn, type SendResult, type Story, type StoryRole } from '../../store/stories';
import { Carousel } from '../Carousel';
import { TechFeedback } from './TechFeedback';
import { MachineIcon } from '../machineIcons';
import { MachineScene } from './HeroReel';
import { BookIcon, CheckIcon, PlayIcon, WrenchIcon } from '../icons';

/**
 * Three parts of the landing page that answer "why should I trust this?":
 * what the app already knows on day one (counted from the app itself), a day
 * in the demo shop told by its fictional people (and labelled as such), and
 * stories from real shops, shown only after a person approved them.
 */

type T = (key: UiKey, vars?: Record<string, string | number>) => string;
const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];

/* ---------- 1. The built-in library ---------- */

export function LibrarySection({ t, lang }: { t: T; lang: Lang }) {
  const catalog = catalogCounts();
  const guide = guideCounts();
  const codes = codeCounts();
  const machines = ALL_MACHINES();
  const numbers: Array<{ n: number; label: UiKey; id: string }> = [
    { n: catalog.machines, label: 'lp.lib.machines', id: 'machines' },
    { n: catalog.parts, label: 'lp.lib.parts', id: 'parts' },
    { n: catalog.brands, label: 'lp.lib.brands', id: 'brands' },
    { n: catalog.faults, label: 'lp.lib.faults', id: 'faults' },
    { n: codes.codes, label: 'lp.lib.codes', id: 'codes' },
    { n: guide.steps + codes.steps, label: 'lp.lib.steps', id: 'steps' },
    { n: LANGS.length, label: 'lp.lib.langs', id: 'langs' },
  ];
  // Each count gets a machine drawn behind it and a colour, like a service app's banner.
  const LOOK: Record<string, { scene: string; color: string }> = {
    machines: { scene: 'microwave', color: '#ef6c00' },
    parts: { scene: 'fridge', color: '#00897b' },
    brands: { scene: 'tv', color: '#6d4cc2' },
    faults: { scene: 'ac', color: '#1e7fd6' },
    codes: { scene: 'ac', color: '#c62828' },
    steps: { scene: 'washer', color: '#3949ab' },
    langs: { scene: 'laptop', color: '#2f3a44' },
  };
  const guidePhoto = portraitFor('jignesh-scene');
  return (
    <section className="lp__section lp__lib lib" data-testid="lp-library">
      <div className="lib__band">
        <div className="lib__bg" aria-hidden="true">
          {['microwave', 'ac', 'fridge', 'washer', 'tv', 'ro'].map((id, i) => (
            <MachineScene key={id} id={id} className="lib__bgScene" style={{ ['--i' as string]: String(i) }} />
          ))}
        </div>
        <div className="lib__words">
          <h2>{t('lp.lib.title')}</h2>
          <p className="lp__lead">{t('lp.lib.sub')}</p>
        </div>
        <Carousel label={t('lp.lib.title')} testId="lp-lib-cards" className="carousel--lib" auto={4500}>
          {numbers.map((item) => (
            <div key={item.id} className="libcard" style={{ ['--c' as string]: LOOK[item.id].color }} data-testid={`lp-lib-${item.id}`}>
              <MachineScene id={LOOK[item.id].scene} className="libcard__scene" />
              <strong>{item.n}</strong>
              <span>{t(item.label)}</span>
            </div>
          ))}
        </Carousel>
      </div>
      {/* Every machine the app knows, sliding past. */}
      <div className="lib__marquee" aria-label={t('lp.lib.machines')} data-testid="lp-lib-chips">
        {[0, 1].map((copy) => (
          <ul key={copy} className="lib__row" aria-hidden={copy === 1 ? 'true' : undefined}>
            {machines.map((m) => (
              <li key={m.id}>
                <MachineIcon id={m.id} size={26} />
                {capitalize(labelText(m.label, lang))}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="lib__guide" data-testid="lp-lib-guide">
        {guidePhoto && <img src={guidePhoto} alt="" loading="lazy" decoding="async" />}
        <p>
          <WrenchIcon size={18} />
          <span>{t('lp.lib.guide', { faults: guide.faults, machines: guide.machines, codes: codes.codes, brands: codes.brands })}</span>
        </p>
      </div>
      <p className="lp__note">{t('lp.lib.note')}</p>
    </section>
  );
}

/* ---------- 2. A day in the demo shop ---------- */

/**
 * AI-generated portraits of the demo's fictional people, when they are in
 * src/assets/personas (see the README there). Missing files are simply not
 * found here, and the drawn avatar is used.
 */
const PORTRAITS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/personas/*.{webp,jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>).map(
    ([path, url]) => [path.replace(/^.*\/|\.[a-z]+$/g, ''), url],
  ),
);
export const portraitFor = (kind: string): string | undefined => PORTRAITS[kind];

/** A friendly drawn face, plainly an illustration: never a photo of anyone. */
function Avatar({ kind }: { kind: 'rohan' | 'ramesh' | 'hasmukh' }) {
  const look = {
    rohan: { bg: '#ffe2a8', skin: '#c98b5e', hair: '#2b1d14', shirt: '#1d4fbf' },
    ramesh: { bg: '#d9f0e2', skin: '#b57a50', hair: '#9aa0a6', shirt: '#177a4b' },
    hasmukh: { bg: '#fde3d8', skin: '#c48558', hair: '#3a2a20', shirt: '#9a5a05' },
  }[kind];
  return (
    <svg className="lp__avatar" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={look.bg} />
      <path d="M12 62c2-12 10-17 20-17s18 5 20 17z" fill={look.shirt} />
      <rect x="27" y="38" width="10" height="9" rx="3" fill={look.skin} />
      <ellipse cx="32" cy="28" rx="12" ry="13.5" fill={look.skin} />
      {kind === 'rohan' && <path d="M19 25c0-9 6-14 13-14s13 5 13 14c-3-4-8-6-13-6s-10 2-13 6z" fill={look.hair} />}
      {kind === 'rohan' && <path d="M18 21c3-8 25-8 28 0l-2 3c-6-4-18-4-24 0z" fill="#ffb703" />}
      {kind === 'ramesh' && <path d="M20 24c1-8 6-12 12-12s11 4 12 12c-2-3-4-4-5-4 0 0-2-3-7-3s-7 3-7 3c-1 0-3 1-5 4z" fill={look.hair} />}
      {kind === 'ramesh' && (
        <g fill="none" stroke="#23262e" strokeWidth="1.6">
          <circle cx="27" cy="28" r="3.6" />
          <circle cx="37" cy="28" r="3.6" />
          <path d="M30.6 28h2.8" />
        </g>
      )}
      {kind === 'hasmukh' && <path d="M20 26c-1-9 5-14 12-14s13 5 12 14c-1-5-6-8-12-8s-11 3-12 8z" fill={look.hair} />}
      {kind === 'hasmukh' && <path d="M26 34.5c2-1.6 4-1.6 6-.6 2-1 4-1 6 .6-2 1-4 1.2-6 .4-2 .8-4 .6-6-.4z" fill={look.hair} />}
      {kind !== 'ramesh' && (
        <g fill="#23262e">
          <circle cx="27" cy="28" r="1.6" />
          <circle cx="37" cy="28" r="1.6" />
        </g>
      )}
      <path d="M28 37c2.4 2 5.6 2 8 0" fill="none" stroke="#5a2e1a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

type Person = { id: string; name: string; role: UiKey; quote: UiKey; drawn?: 'rohan' | 'ramesh' | 'hasmukh' };

const TEAM: Person[] = [
  { id: 'rohan', name: 'Rohan', role: 'lp.role.technician', quote: 'lp.story.rohan', drawn: 'rohan' },
  { id: 'ramesh', name: 'Rameshbhai', role: 'lp.role.ustaad', quote: 'lp.story.ramesh', drawn: 'ramesh' },
  { id: 'hasmukh', name: 'Hasmukhbhai', role: 'lp.role.owner', quote: 'lp.story.hasmukh', drawn: 'hasmukh' },
];
/**
 * Four of the demo shop's customers. Each story is a job in its records: the
 * Shahs' LG microwave (HV diode), the Makwanas' Blue Star AC (capacitor), the
 * Barots' Whirlpool fridge (relay) and the Vaghelas' LG washing machine
 * (drain pipe cleaned).
 */
const CUSTOMERS: Person[] = [
  { id: 'shah', name: 'Hema Shah', role: 'lp.role.customer', quote: 'lp.story.shah' },
  { id: 'makwana', name: 'Harish Makwana', role: 'lp.role.customer', quote: 'lp.story.makwana' },
  { id: 'barot', name: 'Meena Barot', role: 'lp.role.customer', quote: 'lp.story.barot' },
  { id: 'vaghela', name: 'Sunita Vaghela', role: 'lp.role.customer', quote: 'lp.story.vaghela' },
];

/** One person's story as a photo card: their picture, the quote, who they are. */
function StoryCard({ p, t }: { p: Person; t: T }) {
  const scene = portraitFor(`${p.id}-scene`) ?? portraitFor(p.id);
  const face = portraitFor(p.id);
  return (
    <figure className={`lp__story tcard${scene ? ' tcard--photo' : ''}`} data-testid={`lp-story-${p.id}`}>
      <div className="tcard__pic">
        {scene ? (
          <img src={scene} alt={t('lp.stories.aiAlt', { name: p.name })} loading="lazy" decoding="async" data-testid="lp-story-photo" />
        ) : p.drawn ? (
          <Avatar kind={p.drawn} />
        ) : (
          <span className="tcard__initial" aria-hidden="true">
            {p.name.charAt(0)}
          </span>
        )}
        <p className="lp__story-tag" data-testid="lp-story-tag">
          {t('lp.stories.tag')}
        </p>
      </div>
      <blockquote>{t(p.quote)}</blockquote>
      <figcaption>
        <span>
          <strong>{p.name}</strong>
          <small>
            {t(p.role)} · {t('lp.city.vadodara')}
          </small>
          {face && (
            <small className="lp__ai" data-testid="lp-story-ai">
              {t('lp.stories.ai')}
            </small>
          )}
        </span>
      </figcaption>
    </figure>
  );
}

export function DemoStories({ t, onDemo }: { t: T; onDemo(): void }) {
  return (
    <section className="lp__section" data-testid="lp-stories">
      <h2>{t('lp.stories.title')}</h2>
      {/* Real feedback first, then the demo shop's fictional people (labelled). */}
      <TechFeedback t={t} testId="lp-stories-feedback" />
      <p className="lp__lead">{t('lp.stories.note')}</p>
      <h3 className="lp__subhead">{t('lp.stories.customers')}</h3>
      <Carousel label={t('lp.stories.customers')} testId="lp-customers" className="carousel--stories" auto={5500}>
        {CUSTOMERS.map((p) => (
          <StoryCard key={p.id} p={p} t={t} />
        ))}
      </Carousel>
      <h3 className="lp__subhead">{t('lp.stories.team')}</h3>
      <Carousel label={t('lp.stories.team')} testId="lp-team" className="carousel--stories" auto={6500}>
        {TEAM.map((p) => (
          <StoryCard key={p.id} p={p} t={t} />
        ))}
      </Carousel>
      <button type="button" className="lp__link lp__storylink" onClick={onDemo} data-testid="lp-stories-demo">
        <PlayIcon size={16} /> {t('lp.stories.try')}
      </button>
    </section>
  );
}

/* ---------- 3. Real stories, and the form to send one ---------- */

const ROLE_KEY: Record<StoryRole, UiKey> = { technician: 'lp.role.technician', ustaad: 'lp.role.ustaad', owner: 'lp.role.owner' };
const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

export function RealStories({ t, lang }: { t: T; lang: Lang }) {
  const on = storiesOn();
  const [stories, setStories] = useState<Story[] | null>(on ? null : []);
  const [form, setForm] = useState({ name: '', city: '', role: 'technician' as StoryRole, quote: '', consent: false });
  const [state, setState] = useState<SendResult | 'sending' | null>(null);

  useEffect(() => {
    if (!on) return;
    let live = true;
    void approvedStories().then((list) => live && setStories(list));
    return () => {
      live = false;
    };
  }, [on]);

  const submit = async () => {
    setState('sending');
    const result = await sendStory({ ...form, lang });
    setState(result);
    if (result === 'sent') setForm({ name: '', city: '', role: form.role, quote: '', consent: false });
  };
  const ready = form.name.trim().length >= 2 && form.city.trim().length >= 2 && form.quote.trim().length >= 10 && form.consent;

  return (
    <section className="lp__section" data-testid="lp-real">
      <h2>{t('lp.real.title')}</h2>
      <p className="lp__lead">{t('lp.real.sub')}</p>
      {stories && stories.length > 0 ? (
        <div className="lp__stories">
          {stories.map((s, i) => (
            <figure key={`${s.name}-${i}`} className="lp__story lp__story--real" data-testid="lp-real-story" lang={s.lang === 'hinglish' ? 'en-IN' : s.lang}>
              <blockquote>{s.quote}</blockquote>
              <figcaption>
                <span className="lp__initial" aria-hidden="true">
                  {initial(s.name)}
                </span>
                <span>
                  <strong>{s.name}</strong>
                  <small>
                    {t(ROLE_KEY[s.role])} · {s.city}
                  </small>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        on && stories && <p className="lp__empty" data-testid="lp-real-empty">{t('lp.real.empty')}</p>
      )}

      <details className="lp__share" data-testid="lp-share">
        <summary>
          <BookIcon size={18} /> {t('lp.share.title')}
        </summary>
        {!on ? (
          <p className="lp__note" data-testid="lp-share-off">
            {t('lp.real.off')}
          </p>
        ) : state === 'sent' ? (
          <p className="lp__sent" role="status" data-testid="lp-share-sent">
            <CheckIcon size={18} /> {t('lp.share.sent')}
          </p>
        ) : (
          <form
            className="lp__shareform"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && state !== 'sending') void submit();
            }}
          >
            <label>
              <span>{t('lp.share.name')}</span>
              <input value={form.name} maxLength={40} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" data-testid="lp-share-name" />
            </label>
            <label>
              <span>{t('lp.share.city')}</span>
              <input value={form.city} maxLength={40} onChange={(e) => setForm({ ...form, city: e.target.value })} autoComplete="address-level2" data-testid="lp-share-city" />
            </label>
            <label>
              <span>{t('lp.share.role')}</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as StoryRole })} data-testid="lp-share-role">
                {(Object.keys(ROLE_KEY) as StoryRole[]).map((role) => (
                  <option key={role} value={role}>
                    {t(ROLE_KEY[role])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t('lp.share.quote')}</span>
              <textarea value={form.quote} maxLength={300} rows={3} onChange={(e) => setForm({ ...form, quote: e.target.value })} data-testid="lp-share-quote" />
            </label>
            <label className="lp__consent">
              <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} data-testid="lp-share-consent" />
              <span>{t('lp.share.consent')}</span>
            </label>
            {state && state !== 'sending' && (
              <p className="field__error" role="alert" data-testid="lp-share-error">
                {t(state === 'invalid' ? 'lp.share.invalid' : state === 'busy' ? 'lp.share.busy' : 'lp.share.failed')}
              </p>
            )}
            <button type="submit" className="lp__btn lp__btn--main lp__btn--small" disabled={!ready || state === 'sending'} data-testid="lp-share-send">
              <span>{t('lp.share.send')}</span>
            </button>
          </form>
        )}
      </details>
    </section>
  );
}
