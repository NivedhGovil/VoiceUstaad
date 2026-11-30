import { PhoneInput } from '../PhoneInput';
import { brandName } from '../../i18n/brand';
import { useEffect, useMemo, useState } from 'react';
import { Carousel, PhotoCard } from '../Carousel';
import { founderPhoto, personaPhoto } from '../faces';
import { continueShop, deleteShop, enterDemo, setUpShop, switchShop } from '../../app/actions';
import type { CurrencyCode, Lang } from '../../domain/types';
import { capitalize, CURRENCIES, makeFmt, labelText } from '../../i18n/format';
import { tr, type UiKey } from '../../i18n/ui';
import { ALL_MACHINES, packOf, SHOP_TYPES, tradeName } from '../../lexicon';
import { runtimeConfig } from '../../store/config';
import { setPrefs, usePrefs } from '../../store/prefs';
import { openShopWithKey, storageOn } from '../../store/sync';
import { useShops } from '../../store/db';
import type { PersonDraft, ShopProfile } from '../../store/newShop';
import { BookIcon, CheckIcon, ChevronRight, CrossIcon, GlobeIcon, LogoMark, MailIcon, MicIcon, PinIcon, PlayIcon, PlusIcon, ShieldIcon, StoreIcon, WrenchIcon } from '../icons';
import { startStory } from '../../app/story';
import { technicianTurn } from '../../dialogue/technician';
import { createSeed, IDS } from '../../store/seed';
import { Button, Field, SourceTag } from '../kit';
import { CallsStory } from './CallsStory';
import { InsideTheApp, RealReplies } from './LandingShowcase';
import { HowInThirty, JumpNav } from './LandingHow';
import { DemoStories, LibrarySection, RealStories } from './LandingProof';
import { HeroReel } from './HeroReel';

/**
 * The first thing anyone sees on a device with no shop open: set up your own
 * shop, or look round the demo shop. The demo is a separate shop with sample
 * records; it never becomes anyone's real shop.
 */

const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const LANG_LABEL: Record<Lang, string> = { hinglish: 'Hinglish (Hindi, ABC)', hi: 'हिन्दी (देवनागरी)', en: 'English', gu: 'ગુજરાતી', mr: 'मराठी', kn: 'ಕನ್ನಡ' };
const ROLES = ['junior', 'senior', 'apprentice', 'custom'] as const;
const EXPERIENCE = ['', 'lt1', '1to3', '3to5', '5plus'] as const;
type TechRole = (typeof ROLES)[number];
type Experience = (typeof EXPERIENCE)[number];

/** A short date in the page's language, e.g. "29 Nov". */
const shopDate = (at: number, lang: Lang) => {
  const locale = { hinglish: 'en-IN', hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', mr: 'mr-IN', kn: 'kn-IN' }[lang];
  try {
    return new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
};

/** The landing page opens in English, whatever the phone's language; any language is one tap away in the header. */
const firstLang = (): Lang => 'en';

function LangPicker({ value, onChange, lang, testPrefix }: { value: Lang; onChange(lang: Lang): void; lang: Lang; testPrefix: string }) {
  return (
    <div className="segmented" role="group" aria-label={tr('welcome.lang', lang)}>
      {LANGS.map((code) => (
        <button key={code} type="button" className={value === code ? 'on' : ''} aria-pressed={value === code} onClick={() => onChange(code)} data-testid={`${testPrefix}-${code}`}>
          {LANG_LABEL[code]}
        </button>
      ))}
    </div>
  );
}

/** How to reach the people behind Voice Ustaad, as they gave it. */
const CONTACT = {
  address: '202 Gods Gift, Alkapuri, Vadodara, Gujarat 390007, India',
  email: 'nivedhgovil@gmail.com',
};

/** Open a real shop kept on the server, with the key from its Settings. */
function OpenWithKey({ t }: { t: (key: UiKey) => string }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    const result = await openShopWithKey(key);
    setBusy(false);
    if (result === 'ok') return;
    setError(t(result === 'bad_key' ? 'lp.key.bad' : result === 'not_found' ? 'lp.key.notFound' : result === 'wrong_key' ? 'lp.key.wrong' : 'lp.key.failed'));
  };
  return (
    <section className="lp__section">
      <details className="lp__keybox" data-testid="lp-key">
        <summary>{t('lp.key.title')}</summary>
        <p className="lp__note">{t('lp.key.hint')}</p>
        <div className="lp__keyrow">
          <input value={key} onChange={(e) => (setKey(e.target.value), setError(''))} autoCapitalize="none" autoComplete="off" spellCheck={false} data-testid="lp-key-input" />
          <button type="button" className="lp__btn lp__btn--main lp__btn--small" onClick={() => void open()} disabled={busy || !key.trim()} data-testid="lp-key-open">
            {t('lp.key.open')}
          </button>
        </div>
        {error && (
          <p className="field__error" role="alert" data-testid="lp-key-error">
            {error}
          </p>
        )}
      </details>
    </section>
  );
}

/** The brief's first question, as a technician says it. */
const DEMO_LINE = 'LG solo microwave mein light chalu hai, plate ghoom rahi hai, lekin garam nahi ho raha.';

/**
 * What the app really answers to that line, worked out by the same engine
 * the app uses, on a fresh copy of the demo shop: nothing on the landing page
 * is a mock-up of a reply.
 */
function demoReply(lang: Lang): string {
  const db = createSeed(Date.now());
  const rohan = db.users.find((u) => u.id === IDS.rohan);
  if (!rohan) return '';
  rohan.lang = lang;
  const after = technicianTurn(db, { userId: IDS.rohan, text: DEMO_LINE, source: 'typed', now: Date.now() });
  const last = after.convos[IDS.rohan]?.messages.at(-1);
  return last?.from === 'app' ? last.text : '';
}

/** Start the guided story in the demo shop: the "watch the demo" button. */
function watchDemo(): void {
  enterDemo();
  startStory(true);
}

export function Welcome() {
  // The language chosen on this device is kept across visits; the whole app follows it.
  const chosen = usePrefs().lang;
  const lang: Lang = chosen ?? firstLang();
  const setLang = (code: Lang) => setPrefs({ lang: code });
  // The page says which language it is in (screen readers, translation tools): English unless chosen.
  useEffect(() => {
    document.documentElement.lang = lang === 'hinglish' ? 'hi-Latn' : lang;
  }, [lang]);
  const [setting, setSetting] = useState(false);
  // The shop waiting for its second "delete" tap, and one that could not be deleted.
  const [deleting, setDeleting] = useState('');
  const [deleteFailed, setDeleteFailed] = useState('');
  const shops = useShops();
  const t = (key: UiKey, vars?: Record<string, string | number>) => tr(key, lang, vars);
  const reply = useMemo(() => demoReply(lang), [lang]);
  const own = shops.filter((s) => !s.demo);
  // A setup started earlier and saved: offer to carry on, with what was entered.
  const resume = savedDraft();

  if (setting) return <Onboarding lang={lang} setLang={setLang} onCancel={() => setSetting(false)} />;

  const start = () => setSetting(true);
  const startLabel = own.length ? t('welcome.another') : t('lp.cta.start');

  // What it does, in three plain steps.
  const what = [
    { icon: <MicIcon size={20} />, title: t('lp.step2.t'), body: t('lp.step2.b'), photo: 'rohan' },
    { icon: <ShieldIcon size={20} />, title: t('lp.how.answer.t'), body: t('lp.how.answer.b'), photo: 'ramesh' },
    { icon: <WrenchIcon size={20} />, title: t('lp.feat.guide.t'), body: t('lp.feat.guide.b'), photo: 'jignesh' },
    { icon: <CheckIcon size={20} />, title: t('lp.step3.t'), body: t('lp.step3.b'), photo: 'mukesh' },
    { icon: <BookIcon size={20} />, title: t('lp.feat.bill.t'), body: t('lp.feat.bill.b'), photo: 'hasmukh' },
    { icon: <GlobeIcon size={20} />, title: t('lp.feat.lang.t'), body: t('lp.feat.lang.b'), photo: 'imran' },
  ];
  // How a shop starts, in three plain steps.
  const steps = [
    { title: t('lp.step1.t'), body: t('lp.step1.b'), photo: 'hasmukh', icon: <StoreIcon size={20} /> },
    { title: t('lp.start.2.t'), body: t('lp.start.2.b'), photo: 'sunil', icon: <PlusIcon size={20} /> },
    { title: t('lp.start.3.t'), body: t('lp.start.3.b'), photo: 'rohan', icon: <MicIcon size={20} /> },
  ];
  const tabs = [
    { icon: <MicIcon size={18} />, name: t('nav.home'), body: t('lp.nav.home') },
    { icon: <WrenchIcon size={18} />, name: t('nav.ustaad'), body: t('lp.nav.ustaad') },
    { icon: <BookIcon size={18} />, name: t('nav.records'), body: t('lp.nav.records') },
    { icon: <StoreIcon size={18} />, name: t('nav.settings'), body: t('lp.nav.settings') },
  ];

  return (
    <main className="lp" data-testid="welcome" lang={lang === 'hinglish' ? 'en-IN' : lang}>
      <header className="lp__bar">
        <div className="lp__brand">
          <LogoMark size={34} />
          <strong translate="no">{brandName(lang)}</strong>
        </div>
        <label className="lp__lang">
          <GlobeIcon size={16} />
          <span className="sr-only">{t('welcome.lang')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} data-testid="welcome-lang">
            {LANGS.map((code) => (
              <option key={code} value={code}>
                {LANG_LABEL[code]}
              </option>
            ))}
          </select>
        </label>
      </header>

      {/* 1. What it is, and the two ways in. */}
      <section className="lp__hero">
        {/* Behind the words: the machines a shop sees every day, in a slow reel. */}
        <HeroReel />
        <p className="lp__badge" data-testid="lp-free">
          <span aria-hidden="true">₹0</span> {t('lp.free.badge')}
        </p>
        {/* The name is the heading, written in the page's own script but never translated. */}
        <h1 className="lp__brandtitle" translate="no" data-testid="lp-heading">
          {brandName(lang)}
        </h1>
        <p className="lp__tagline">{t('lp.title')}</p>
        <p className="lp__sub">{t('lp.sub')}</p>
        <div className="lp__ctas">
          <button type="button" className="lp__btn lp__btn--main" onClick={start} data-testid="welcome-setup">
            <StoreIcon size={22} />
            <span>{startLabel}</span>
            <ChevronRight size={22} />
          </button>
          <button type="button" className="lp__btn lp__btn--watch" onClick={watchDemo} data-testid="welcome-watch">
            <PlayIcon size={20} />
            <span>
              <strong>{t('lp.cta.watch')}</strong>
              <small>{t('lp.cta.watch.hint')}</small>
            </span>
          </button>
          <button type="button" className="lp__link" onClick={() => enterDemo()} data-testid="welcome-demo">
            {t('lp.cta.explore')} <span className="chip chip--warn">{t('welcome.sample')}</span>
          </button>
        </div>
        {/* Shops this phone has opened, newest first, with who was last in: one tap carries on. Right under
          "Explore the demo shop", so a returning shop is never further down than the demo. */}
        {own.length > 0 && (
          <section className="lp__shops lp__shops--hero" data-testid="lp-shops">
            <h2 className="lp__shops-title">{t('lp.shops.title')}</h2>
            <div className="lp__shoplist">
              {[...own]
                .sort((a, b) => (b.lastOpenedAt ?? b.createdAt) - (a.lastOpenedAt ?? a.createdAt))
                .map((shop) => (
                  <article key={shop.id} className="lp__shop" data-testid={`welcome-row-${shop.id}`}>
                    <span className="lp__shopicon" aria-hidden="true">
                      <StoreIcon size={22} />
                    </span>
                    <span className="lp__shopinfo">
                      <strong>{shop.name || t('shop.unnamed')}</strong>
                      <small>
                        {[shop.city, shopDate(shop.lastOpenedAt ?? shop.createdAt, lang)].filter(Boolean).join(' · ')}
                        {shop.lastUserName ? ` · ${shop.lastUserName}` : ''}
                      </small>
                    </span>
                    <span className="lp__shopactions">
                      {shop.lastUserId && shop.lastUserName ? (
                        <>
                          <button type="button" className="lp__btn lp__btn--main lp__btn--small" onClick={() => continueShop(shop.id, shop.lastUserId)} data-testid={`welcome-continue-${shop.id}`}>
                            <span>{t('lp.shops.as', { name: shop.lastUserName })}</span>
                          </button>
                          <button type="button" className="lp__shopother" onClick={() => switchShop(shop.id)} data-testid={`welcome-shop-${shop.id}`}>
                            {t('lp.shops.someoneElse')}
                          </button>
                        </>
                      ) : (
                        <button type="button" className="lp__btn lp__btn--main lp__btn--small" onClick={() => switchShop(shop.id)} data-testid={`welcome-shop-${shop.id}`}>
                          <span>{t('lp.shops.open')}</span>
                        </button>
                      )}
                    </span>
                    {/* Delete for good, on a second tap: the shop, its records, and its copy on the server. */}
                    <button
                      type="button"
                      className={`lp__shopdelete${deleting === shop.id ? ' lp__shopdelete--sure' : ''}`}
                      onClick={() => {
                        if (deleting !== shop.id) return setDeleting(shop.id);
                        setDeleting('');
                        setDeleteFailed('');
                        void deleteShop(shop.id).then((result) => {
                          if (result === 'failed') setDeleteFailed(shop.id);
                        });
                      }}
                      data-testid={`welcome-delete-${shop.id}`}
                    >
                      {deleting === shop.id ? t('shop.delete.confirm') : t('shop.delete')}
                    </button>
                    {deleteFailed === shop.id && (
                      <p className="lp__shopfail" role="alert" data-testid={`welcome-delete-failed-${shop.id}`}>
                        {t('shop.delete.failed')}
                      </p>
                    )}
                  </article>
                ))}
            </div>
          </section>
        )}

        {resume && (
          <section className="lp__shops lp__shops--hero">
            <button type="button" className="list__item list__item--button lp__resume" onClick={start} data-testid="welcome-resume">
              <span>
                <strong>{t('lp.resume')}</strong>
                <small>{t('lp.resume.hint', { what: resume })}</small>
              </span>
              <ChevronRight size={18} />
            </button>
          </section>
        )}
        <p className="lp__trust">
          <CheckIcon size={16} /> {t('lp.trust')}
        </p>
        <JumpNav t={t} />
      </section>

      {/* 1a. The whole idea in thirty seconds: three steps, each with a face. */}
      <HowInThirty t={t} />

      {/* 1b. Why: a phone call to the Ustaad helps one job, then the answer is lost. */}
      <CallsStory t={t} />

      {/* 2. What it does, with a real example. */}
      <section className="lp__section" data-testid="lp-what">
        <h2>{t('lp.what.title')}</h2>
        <p className="lp__lead">{t('lp.what.sub')}</p>
        <div className="lp__what">
          <Carousel label={t('lp.what.title')} testId="lp-what-cards" className="carousel--features">
            {what.map((item, i) => (
              <PhotoCard key={item.title} n={i + 1} photo={personaPhoto(`${item.photo}-scene`)} icon={item.icon} title={item.title} body={item.body} />
            ))}
          </Carousel>
          <figure className="lp__phone" data-testid="lp-demo-reply">
            <figcaption>{t('lp.demo.label')}</figcaption>
            <div className="lp__screen">
              <p className="lp__said">
                <small>
                  <MicIcon size={13} /> {t('lp.demo.said')}
                </small>
                {DEMO_LINE}
              </p>
              <p className="lp__reply">
                <SourceTag tone="ok" icon={<ShieldIcon size={12} />} label={t('prov.shop')} />{' '}
                {reply}
              </p>
            </div>
          </figure>
        </div>
      </section>

      {/* 2a. Seven machines, the app's real replies; then what it makes from a finished job. */}
      <RealReplies t={t} lang={lang} />
      <InsideTheApp t={t} lang={lang} />

      {/* 2b. What a new shop already has on day one. */}
      <LibrarySection t={t} lang={lang} />

      {/* 3. How a shop starts. */}
      <section className="lp__section" data-testid="lp-steps">
        <h2>{t('lp.start.title')}</h2>
        <Carousel label={t('lp.start.title')} testId="lp-steps-cards" className="carousel--features" auto={6000}>
          {steps.map((step, i) => (
            <PhotoCard key={step.title} n={i + 1} photo={personaPhoto(`${step.photo}-scene`)} icon={step.icon} title={step.title} body={step.body} />
          ))}
        </Carousel>
      </section>

      {/* 3b. A day in the demo shop (fictional, and labelled so), then real shops' own words. */}
      <DemoStories t={t} onDemo={() => enterDemo()} />
      <RealStories t={t} lang={lang} />

      {/* 4. The price, plainly. */}
      <section className="lp__section" data-testid="lp-price">
        <article className="lp__price">
          <p className="lp__price-name">{t('lp.price.title')}</p>
          <p className="lp__price-amount">
            ₹0 <small>{t('lp.price.per')}</small>
          </p>
          <ul>
            {([1, 2, 3] as const).map((n) => (
              <li key={n}>
                <CheckIcon size={16} /> {t(`lp.price.${n}`)}
              </li>
            ))}
          </ul>
          <button type="button" className="lp__btn lp__btn--main" onClick={start} data-testid="welcome-setup-price">
            <span>{startLabel}</span>
            <ChevronRight size={22} />
          </button>
          <p className="lp__note">{t('lp.price.note')}</p>
        </article>
      </section>

      {/* 5. A few questions, folded away. */}
      <section className="lp__section" data-testid="lp-faq">
        <h2>{t('lp.faq.title')}</h2>
        <div className="lp__faq">
          <details data-testid="lp-map">
            <summary>{t('lp.faq.nav.q')}</summary>
            <div className="lp__faqbody">
              <p>{t('lp.nav.sub')}</p>
              <ul className="lp__tabs">
                {tabs.map((tab) => (
                  <li key={tab.name}>
                    <span className="lp__tabicon" aria-hidden="true">
                      {tab.icon}
                    </span>
                    <span>
                      <strong>{tab.name}</strong>
                      <small>{tab.body}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </details>
          {([1, 2, 3, 5] as const).map((n) => (
            <details key={n}>
              <summary>{t(`lp.faq.${n}.q`)}</summary>
              <p>{t(`lp.faq.${n}.a`)}</p>
            </details>
          ))}
        </div>
      </section>

      {/* 6. Who is behind it: only what their public profiles say. */}
      <section className="lp__section" data-testid="lp-founders">
        <h2>{t('lp.founders.title')}</h2>
        <div className="lp__founders">
          <article className="lp__founder" data-testid="founder-nivedh">
            {founderPhoto('nivedh') ? <img className="lp__founderPhoto" src={founderPhoto('nivedh')} alt="Nivedh Govil" width="96" height="96" loading="lazy" decoding="async" data-testid="founder-nivedh-photo" /> : <span className="lp__avatar" aria-hidden="true">NG</span>}
            <div>
              <h3>Nivedh Govil</h3>
              <p className="lp__role">{t('lp.founder.role')}</p>
              <p>{t('lp.founder.nivedh')}</p>
              <p className="lp__links">
                <a href="https://nivedhgovil.vercel.app/" target="_blank" rel="noopener noreferrer" data-testid="founder-nivedh-site">
                  {t('lp.founder.website')}
                </a>
                <a href="https://github.com/NivedhGovil" target="_blank" rel="noopener noreferrer" data-testid="founder-nivedh-github">
                  GitHub
                </a>
              </p>
            </div>
          </article>
          <article className="lp__founder" data-testid="founder-jivesh">
            {founderPhoto('jivesh') ? <img className="lp__founderPhoto" src={founderPhoto('jivesh')} alt="Jivesh Govil" width="96" height="96" loading="lazy" decoding="async" data-testid="founder-jivesh-photo" /> : <span className="lp__avatar" aria-hidden="true">JG</span>}
            <div>
              <h3>Jivesh Govil</h3>
              <p className="lp__role">{t('lp.founder.role')}</p>
              <p>{t('lp.founder.jivesh')}</p>
            </div>
          </article>
        </div>
      </section>

      <section className="lp__final">
        <h2>{t('lp.final.title')}</h2>
        <p>{t('lp.final.sub')}</p>
        <div className="lp__ctas lp__ctas--row">
          <button type="button" className="lp__btn lp__btn--main" onClick={start}>
            <span>{startLabel}</span>
            <ChevronRight size={22} />
          </button>
          <button type="button" className="lp__btn lp__btn--ghost" onClick={watchDemo}>
            <PlayIcon size={20} />
            <span>{t('lp.cta.watch')}</span>
          </button>
        </div>
      </section>

      {/* Bottom: a shop already kept on the server opens here with its key; then how to reach us. */}
      {storageOn() && <OpenWithKey t={t} />}

      <footer className="lp__section lp__contact" data-testid="lp-contact">
        <h2>{t('lp.contact.title')}</h2>
        <address className="lp__contactlist">
          <p data-testid="lp-contact-address">
            <PinIcon size={18} />
            <span>{CONTACT.address}</span>
          </p>
          <p>
            <MailIcon size={18} />
            <a href={`mailto:${CONTACT.email}`} data-testid="lp-contact-email">
              {CONTACT.email}
            </a>
          </p>
        </address>
        <p className="safenote" data-testid="lp-safe">
          <ShieldIcon size={14} /> <strong>{t('lp.safe.title')}.</strong> {t('lp.safe.body')}
        </p>
        <p className="lp__version" data-testid="lp-version">
          {t('lp.version')} {typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : ''}
        </p>
      </footer>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

interface TechDraft {
  key: number;
  name: string;
  lang: Lang;
  role: TechRole;
  customRole: string;
  experience: Experience;
}

interface Draft {
  name: string;
  ownerName: string;
  city: string;
  location: string;
  trade: string;
  tradeName: string;
  services: string;
  phone: string;
  lang: Lang;
  currency: CurrencyCode;
  equipment: string[];
  own: string[];
  ustaad: { name: string; designation: string; lang: Lang; phone: string };
  techs: TechDraft[];
}

const DRAFT_KEY = 'voice-ustaad:onboarding-draft';

/** A short line on what a saved, unfinished setup already holds; null when there is none. */
function savedDraft(): string | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Partial<Draft>;
    const parts = [draft.name, draft.ownerName, draft.city, draft.ustaad?.name].map((v) => v?.trim()).filter(Boolean) as string[];
    return parts.length ? parts.join(' · ') : null;
  } catch {
    return null;
  }
}

function loadDraft(lang: Lang): Draft {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw) as Draft;
  } catch {
    /* a fresh draft below */
  }
  return {
    name: runtimeConfig().shopName ?? '',
    ownerName: '',
    city: '',
    location: '',
    trade: '',
    tradeName: '',
    services: '',
    phone: '',
    lang,
    currency: 'INR',
    equipment: [],
    own: [],
    ustaad: { name: '', designation: tr('ob.designation.default', lang), lang, phone: '' },
    techs: [{ key: 1, name: '', lang, role: 'junior', customRole: '', experience: '' }],
  };
}

const STEPS = ['ob.s1', 'ob.s2', 'ob.s3', 'ob.s4'] as const;

function Onboarding({ lang, setLang, onCancel }: { lang: Lang; setLang(lang: Lang): void; onCancel(): void }) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(lang));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newMachine, setNewMachine] = useState('');
  const t = (key: UiKey, vars?: Record<string, string | number>) => tr(key, lang, vars);
  const f = makeFmt(lang, 'show');

  // A half-finished setup survives a refresh.
  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* not kept */
    }
  }, [draft]);

  // A field's error goes as soon as it is filled in.
  const clear = (...fields: string[]) =>
    setErrors((current) => (fields.some((field) => field in current) ? Object.fromEntries(Object.entries(current).filter(([key]) => !fields.includes(key))) : current));
  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    clear(...Object.keys(patch), ...('own' in patch ? ['equipment'] : []));
  };
  const setUstaad = (patch: Partial<Draft['ustaad']>) => {
    setDraft((current) => ({ ...current, ustaad: { ...current.ustaad, ...patch } }));
    if ('name' in patch) clear('ustaadName');
  };
  const setTech = (key: number, patch: Partial<TechDraft>) => {
    setDraft((current) => ({ ...current, techs: current.techs.map((tech) => (tech.key === key ? { ...tech, ...patch } : tech)) }));
    if ('name' in patch) clear('techs');
  };

  const pack = draft.trade ? packOf(draft.trade) : null;
  // "Other" offers the whole catalogue to choose from; a shop type offers its own list.
  const offered = useMemo(() => (pack ? (pack.id === 'other' ? ALL_MACHINES().map((m) => m.id) : pack.machines) : []), [pack]);

  const chooseTrade = (id: string) => {
    const chosen = packOf(id);
    set({ trade: id, equipment: [...chosen.machines] });
  };

  const validate = (index: number): boolean => {
    const next: Record<string, string> = {};
    const need = (value: string, field: string) => {
      if (!value.trim()) next[field] = t('ob.required');
    };
    if (index === 0) {
      need(draft.name, 'name');
      need(draft.ownerName, 'ownerName');
      need(draft.city, 'city');
      if (!draft.trade) next.trade = t('ob.required');
      if (draft.trade === 'other') need(draft.tradeName, 'tradeName');
      if (draft.trade && !draft.equipment.length && !draft.own.length) next.equipment = t('ob.equipment.none');
    }
    if (index === 1) need(draft.ustaad.name, 'ustaadName');
    if (index === 2 && !draft.techs.some((tech) => tech.name.trim())) next.techs = t('ob.needTech');
    setErrors(next);
    return !Object.keys(next).length;
  };

  const go = (to: number) => {
    if (to > step) {
      for (let i = step; i < to; i++) {
        if (!validate(i)) {
          setStep(i);
          return;
        }
      }
    } else setErrors({});
    setStep(to);
    window.scrollTo?.(0, 0);
  };

  const roleText = (tech: TechDraft): string => (tech.role === 'custom' ? tech.customRole.trim() : t(`trole.${tech.role}`));

  /**
   * Start using the shop now with what has been entered, and fill in the rest
   * later from Settings. Only the owner's name is needed: someone has to be
   * logged in. Nothing missing is filled in for them.
   */
  const startNow = () => {
    if (!draft.ownerName.trim()) {
      setErrors({ ownerName: t('ob.required') });
      setStep(0);
      return;
    }
    finish(true);
  };

  const finish = (early = false) => {
    if (!early) {
      for (let i = 0; i < 3; i++) {
        if (!validate(i)) {
          setStep(i);
          return;
        }
      }
    }
    const sameAsType = pack && pack.id !== 'other' && draft.equipment.length === pack.machines.length && pack.machines.every((id) => draft.equipment.includes(id));
    const profile: ShopProfile = {
      name: draft.name,
      ownerName: draft.ownerName,
      city: draft.city,
      location: draft.location,
      trade: draft.trade,
      tradeName: draft.tradeName,
      services: draft.services,
      phone: draft.phone,
      lang: draft.lang,
      currency: draft.currency,
      equipment: sameAsType ? undefined : draft.equipment,
      ownEquipment: draft.own,
    };
    const ustaad: PersonDraft | null = draft.ustaad.name.trim()
      ? { name: draft.ustaad.name, lang: draft.ustaad.lang, designation: draft.ustaad.designation, phone: draft.ustaad.phone }
      : null;
    const techs: PersonDraft[] = draft.techs
      .filter((tech) => tech.name.trim())
      .map((tech) => ({ name: tech.name, lang: tech.lang, designation: roleText(tech), experience: tech.experience ? t(`exp.${tech.experience}`) : undefined }));
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* nothing to clear */
    }
    // Anything left out of the four steps is listed in Settings to finish later.
    const incomplete = early && (!draft.name.trim() || !draft.city.trim() || !draft.trade || !ustaad || !techs.length);
    setUpShop(profile, ustaad, techs, incomplete);
  };

  const addOwn = () => {
    const name = newMachine.trim();
    if (!name || draft.own.some((own) => own.toLowerCase() === name.toLowerCase())) return;
    set({ own: [...draft.own, name] });
    setNewMachine('');
  };

  return (
    <main className="welcome onboard" data-testid="onboarding">
      <header className="onboard__head">
        <div className="login__brand">
          <LogoMark size={36} />
          <strong translate="no">{brandName(lang)}</strong>
        </div>
        <button type="button" className="why why--quiet" onClick={onCancel} data-testid="ob-cancel">
          {t('ob.saveExit')}
        </button>
      </header>
      <div className="onboard__progress" data-testid="ob-progress">
        <span>{t('ob.step', { n: step + 1, total: STEPS.length })}</span>
        <ol>
          {STEPS.map((key, index) => (
            <li key={key} className={index === step ? 'on' : index < step ? 'done' : ''}>
              <span />
              {t(key)}
            </li>
          ))}
        </ol>
      </div>

      {step === 0 && (
        <section className="onboard__step" data-testid="ob-step-1">
          <h1>{t('ob.s1.title')}</h1>
          <p className="login__sub">{t('ob.s1.why')}</p>
          <LangPicker value={lang} onChange={(code) => { setLang(code); set({ lang: code }); }} lang={lang} testPrefix="ob-ui-lang" />
          <Field label={t('ob.shopName')} hint={t('ob.shopName.hint')} error={errors.name}>
            <input value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="organization" data-testid="ob-shop-name" />
          </Field>
          <Field label={t('ob.owner')} hint={t('ob.owner.hint')} error={errors.ownerName}>
            <input value={draft.ownerName} onChange={(e) => set({ ownerName: e.target.value })} autoComplete="name" data-testid="ob-owner" />
          </Field>
          <div className="formgrid formgrid--2">
            <Field label={t('ob.city')} error={errors.city}>
              <input value={draft.city} onChange={(e) => set({ city: e.target.value })} autoComplete="address-level2" data-testid="ob-city" />
            </Field>
            <Field label={`${t('ob.location')} (${t('ob.optional')})`} hint={t('ob.location.hint')}>
              <input value={draft.location} onChange={(e) => set({ location: e.target.value })} data-testid="ob-location" />
            </Field>
          </div>

          <p className="sheet__label">{t('ob.type')}</p>
          {errors.trade && <p className="field__error">{errors.trade}</p>}
          <div className="typegrid" role="radiogroup" aria-label={t('ob.type')}>
            {SHOP_TYPES.map((type) => (
              <button
                key={type.id}
                type="button"
                role="radio"
                aria-checked={draft.trade === type.id}
                className={`typecard${draft.trade === type.id ? ' on' : ''}`}
                onClick={() => chooseTrade(type.id)}
                data-testid={`ob-type-${type.id}`}
              >
                <strong>{labelText(type.label, lang)}</strong>
                <span>{labelText(type.hint, lang)}</span>
              </button>
            ))}
          </div>
          {draft.trade === 'other' && (
            <Field label={t('ob.tradeName')} hint={t('ob.tradeName.hint')} error={errors.tradeName}>
              <input value={draft.tradeName} onChange={(e) => set({ tradeName: e.target.value })} data-testid="ob-trade-name" />
            </Field>
          )}

          {pack && (
            <>
              <p className="sheet__label">{t('ob.equipment')}</p>
              <p className="login__hint">{t('ob.equipment.hint')}</p>
              <div className="chipgrid" data-testid="ob-equipment">
                {offered.map((id) => {
                  const on = draft.equipment.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`chipbtn${on ? ' on' : ''}`}
                      aria-pressed={on}
                      onClick={() => set({ equipment: on ? draft.equipment.filter((m) => m !== id) : [...draft.equipment, id] })}
                      data-testid={`ob-equip-${id}`}
                    >
                      {capitalize(f.machine(id))}
                    </button>
                  );
                })}
                {draft.own.map((name) => (
                  <button key={name} type="button" className="chipbtn on" onClick={() => set({ own: draft.own.filter((own) => own !== name) })} data-testid="ob-equip-own">
                    {name} <CrossIcon size={14} />
                  </button>
                ))}
              </div>
              <div className="inlineadd">
                <input
                  value={newMachine}
                  onChange={(e) => setNewMachine(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addOwn();
                  }}
                  placeholder={t('ob.equipment.placeholder')}
                  aria-label={t('ob.equipment.placeholder')}
                  data-testid="ob-equip-new"
                />
                <Button variant="dark" size="md" icon={<PlusIcon size={16} />} onClick={addOwn} data-testid="ob-equip-add">
                  {t('ob.equipment.add')}
                </Button>
              </div>
              {errors.equipment && <p className="field__error">{errors.equipment}</p>}
            </>
          )}

          <Field label={`${t('ob.services')} (${t('ob.optional')})`} hint={t('ob.services.hint')}>
            <textarea value={draft.services} onChange={(e) => set({ services: e.target.value })} rows={2} data-testid="ob-services" />
          </Field>
          <div className="formgrid formgrid--2">
            <Field label={`${t('ob.phone')} (${t('ob.optional')})`} hint={t('ob.phone.hint')}>
              <PhoneInput value={draft.phone} onChange={(phone) => set({ phone })} autoComplete="tel" testId="ob-phone" />
            </Field>
            <Field label={t('ob.currency')} hint={t('ob.currency.hint')}>
              <select value={draft.currency} onChange={(e) => set({ currency: e.target.value as CurrencyCode })} data-testid="ob-currency">
                {Object.values(CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} {c.symbol.trim()}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <p className="sheet__label">{t('ob.lang')}</p>
          <p className="login__hint">{t('ob.lang.hint')}</p>
          <LangPicker value={draft.lang} onChange={(code) => set({ lang: code })} lang={lang} testPrefix="ob-lang" />
        </section>
      )}

      {step === 1 && (
        <section className="onboard__step" data-testid="ob-step-2">
          <h1>{t('ob.s2.title')}</h1>
          <p className="login__sub">{t('ob.s2.why')}</p>
          <Field label={t('ob.ustaadName')} hint={t('ob.ustaadName.hint')} error={errors.ustaadName}>
            <input value={draft.ustaad.name} onChange={(e) => setUstaad({ name: e.target.value })} data-testid="ob-ustaad-name" />
          </Field>
          <Field label={t('ob.designation')} hint={t('ob.designation.hint')}>
            <input value={draft.ustaad.designation} onChange={(e) => setUstaad({ designation: e.target.value })} data-testid="ob-ustaad-designation" />
          </Field>
          <p className="sheet__label">{t('ob.personLang')}</p>
          <LangPicker value={draft.ustaad.lang} onChange={(code) => setUstaad({ lang: code })} lang={lang} testPrefix="ob-ustaad-lang" />
          <Field label={`${t('ob.contact')} (${t('ob.optional')})`}>
            <PhoneInput value={draft.ustaad.phone} onChange={(phone) => setUstaad({ phone })} testId="ob-ustaad-phone" />
          </Field>
        </section>
      )}

      {step === 2 && (
        <section className="onboard__step" data-testid="ob-step-3">
          <h1>{t('ob.s3.title')}</h1>
          <p className="login__sub">{t('ob.s3.why')}</p>
          {errors.techs && <p className="field__error">{errors.techs}</p>}
          {draft.techs.map((tech, index) => (
            <div key={tech.key} className="techcard" data-testid={`ob-tech-${index}`}>
              <header>
                <strong>{t('ob.techN', { n: index + 1 })}</strong>
                {draft.techs.length > 1 && (
                  <button
                    type="button"
                    className="why why--quiet"
                    onClick={() => set({ techs: draft.techs.filter((other) => other.key !== tech.key) })}
                    data-testid={`ob-tech-remove-${index}`}
                  >
                    {t('ob.removeTech')}
                  </button>
                )}
              </header>
              <Field label={t('ob.techName')}>
                <input value={tech.name} onChange={(e) => setTech(tech.key, { name: e.target.value })} data-testid={`ob-tech-name-${index}`} />
              </Field>
              <div className="formgrid formgrid--2">
                <Field label={t('ob.techRole')}>
                  <select value={tech.role} onChange={(e) => setTech(tech.key, { role: e.target.value as TechRole })} data-testid={`ob-tech-role-${index}`}>
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role === 'custom' ? t('ob.techRole.custom') : t(`trole.${role}`)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={`${t('ob.experience')} (${t('ob.optional')})`}>
                  <select value={tech.experience} onChange={(e) => setTech(tech.key, { experience: e.target.value as Experience })} data-testid={`ob-tech-exp-${index}`}>
                    {EXPERIENCE.map((value) => (
                      <option key={value} value={value}>
                        {t(value ? `exp.${value}` : 'exp.none')}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {tech.role === 'custom' && (
                <Field label={t('ob.techRole.custom')}>
                  <input value={tech.customRole} onChange={(e) => setTech(tech.key, { customRole: e.target.value })} data-testid={`ob-tech-custom-${index}`} />
                </Field>
              )}
              <LangPicker value={tech.lang} onChange={(code) => setTech(tech.key, { lang: code })} lang={lang} testPrefix={`ob-tech-lang-${index}`} />
            </div>
          ))}
          <Button
            variant="plain"
            size="lg"
            block
            icon={<PlusIcon size={18} />}
            onClick={() =>
              set({ techs: [...draft.techs, { key: Math.max(0, ...draft.techs.map((tech) => tech.key)) + 1, name: '', lang: draft.lang, role: 'junior', customRole: '', experience: '' }] })
            }
            data-testid="ob-tech-add"
          >
            {t('ob.addTech')}
          </Button>
        </section>
      )}

      {step === 3 && (
        <section className="onboard__step" data-testid="ob-summary">
          <h1>{t('ob.s4.title')}</h1>
          <p className="login__sub">{t('ob.s4.why')}</p>
          <SummaryCard title={t('ob.sum.shop')} edit={t('ob.edit')} onEdit={() => go(0)} testId="ob-edit-1">
            <p>
              <strong data-testid="ob-sum-shop">{draft.name}</strong>
            </p>
            <p>{[draft.ownerName, [draft.location, draft.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
            <p>{tradeName(draft.trade, draft.tradeName, lang)} · {LANG_LABEL[draft.lang]} · {draft.currency}</p>
            {draft.services && <p className="muted">{draft.services}</p>}
            {draft.phone && <p className="muted">{draft.phone}</p>}
            <p className="muted">
              {t('ob.sum.equipment')}: {[...draft.equipment.map((id) => capitalize(f.machine(id))), ...draft.own].join(', ')}
            </p>
          </SummaryCard>
          <SummaryCard title={t('ob.sum.ustaad')} edit={t('ob.edit')} onEdit={() => go(1)} testId="ob-edit-2">
            <p>
              <strong data-testid="ob-sum-ustaad">{draft.ustaad.name}</strong>
              {draft.ustaad.designation ? ` · ${draft.ustaad.designation}` : ''}
            </p>
            <p className="muted">
              {LANG_LABEL[draft.ustaad.lang]}
              {draft.ustaad.phone ? ` · ${draft.ustaad.phone}` : ''}
            </p>
          </SummaryCard>
          <SummaryCard title={t('ob.sum.team')} edit={t('ob.edit')} onEdit={() => go(2)} testId="ob-edit-3">
            <ul className="onboard__team" data-testid="ob-sum-team">
              {draft.techs
                .filter((tech) => tech.name.trim())
                .map((tech) => (
                  <li key={tech.key}>
                    <strong>{tech.name.trim()}</strong> · {roleText(tech) || t('trole.junior')}
                    {tech.experience ? ` · ${t(`exp.${tech.experience}`)}` : ''} · {LANG_LABEL[tech.lang]}
                  </li>
                ))}
            </ul>
          </SummaryCard>
          <p className="login__hint">
            <ShieldIcon size={14} /> {t('ob.sum.empty')}
          </p>
        </section>
      )}

      <footer className="onboard__foot">
        {step > 0 && (
          <Button variant="plain" size="lg" onClick={() => go(step - 1)} data-testid="ob-back">
            {t('ob.back')}
          </Button>
        )}
        {step < 3 ? (
          <Button variant="primary" size="lg" block onClick={() => go(step + 1)} data-testid="ob-next">
            {t('ob.next')}
          </Button>
        ) : (
          <Button variant="primary" size="lg" block onClick={() => finish()} data-testid="ob-finish">
            {t('ob.finish')}
          </Button>
        )}
      </footer>
      {step < 3 && (
        <div className="onboard__later">
          <button type="button" className="why" onClick={startNow} data-testid="ob-later">
            {t('ob.later')}
          </button>
          <small>{t('ob.later.hint')}</small>
        </div>
      )}
    </main>
  );
}

function SummaryCard({ title, edit, onEdit, testId, children }: { title: string; edit: string; onEdit(): void; testId: string; children: React.ReactNode }) {
  return (
    <section className="sumcard">
      <header>
        <span className="sheet__label">{title}</span>
        <button type="button" className="why" onClick={onEdit} data-testid={testId}>
          {edit}
        </button>
      </header>
      {children}
    </section>
  );
}

