import { PhoneInput } from './PhoneInput';
import { Fragment, useState, type ReactNode } from 'react';
import { Face } from './faces';
import { currentUser, goScreen, leaveShop, logout, resetDemoData, savePerson, saveProfile, saveShop, switchUser } from '../app/actions';
import { stopStory } from '../app/story';
import { closeSheet, openSheet, requestSample, showToast } from '../app/uiState';
import { line, type LineKey } from '../dialogue/samples';
import type { DB, Lang, User } from '../domain/types';
import { capitalize, makeFmt } from '../i18n/format';
import { tr, type UiKey } from '../i18n/ui';
import { canSetUp, ustaadIdFor, ustaadQueue } from '../kb/kb';
import { tradeOf } from '../lexicon';
import { DEFAULT_SHOP_NAME, runtimeConfig } from '../store/config';
import { getDB } from '../store/db';
import { DEFAULT_SPEECH_RATE, SPEECH_RATES, setPrefs, usePrefs, langFor, type FontChoice, type TextSize } from '../store/prefs';
import { IDS } from '../store/seed';
import { activeSttProvider, micLangFor, micLanguagesFor, STT_PROVIDERS } from '../voice/stt/registry';
import { speak, ttsStatus } from '../voice/tts/browserTts';
import { useApp } from './context';
import { CheckIcon, ChevronRight, GlobeIcon, HelpIcon, MicIcon, MuteIcon, PlayIcon, RefreshIcon, SpeakerIcon, StoreIcon, TextIcon, UserIcon, ShieldIcon } from './icons';
import { LANG_NAME } from './Header';
import { Button, Field, Sheet, StatusChip } from './kit';
import { UstaadPicker } from './UstaadPicker';
import { HowItWorks } from './HowItWorks';

const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

export function MenuSheet() {
  const { db, user, t } = useApp();
  const prefs = usePrefs();
  const demo = !!db.shop.demo;
  const admin = canSetUp(db, user);
  const items: Array<{ key: UiKey; icon: ReactNode; open(): void }> = [
    // First: the language of the whole app, then how big and in which letters it is written.
    { key: 'menu.lang', icon: <GlobeIcon size={20} />, open: () => openSheet({ type: 'lang' }) },
    { key: 'menu.display', icon: <TextIcon size={20} />, open: () => openSheet({ type: 'display' }) },
    ...(demo ? [{ key: 'menu.demo' as const, icon: <HelpIcon size={20} />, open: () => openSheet({ type: 'demo' }) }] : []),
    { key: 'menu.profile', icon: <UserIcon size={20} />, open: () => openSheet({ type: 'profile' }) },
    // The shop's details are the owner's: in a real shop they live on the Settings page.
    ...(admin
      ? [{ key: 'menu.shop' as const, icon: <StoreIcon size={20} />, open: () => (demo ? openSheet({ type: 'shop' }) : (closeSheet(), goScreen('setup'))) }]
      : []),
    { key: 'menu.voice', icon: <MicIcon size={20} />, open: () => openSheet({ type: 'voice' }) },
    { key: 'menu.how', icon: <HelpIcon size={20} />, open: () => openSheet({ type: 'how' }) },
    ...(demo ? [{ key: 'menu.reset' as const, icon: <RefreshIcon size={20} />, open: () => openSheet({ type: 'reset' }) }] : []),
    {
      key: 'menu.leave',
      icon: <StoreIcon size={20} />,
      open: () => {
        closeSheet();
        leaveShop();
      },
    },
  ];
  return (
    <Sheet title={t('menu.title')} closeLabel={t('close')} onClose={closeSheet} testId="menu-sheet">
      <div className="menu">
        {items.map((item, i) => (
          <Fragment key={item.key}>
            <button type="button" className="menu__item" onClick={item.open} data-testid={item.key.replace('.', '-')}>
              {item.icon}
              <span>{t(item.key)}</span>
              <ChevronRight size={18} />
            </button>
            {/* Sound on or off comes right after the language and text settings. */}
            {i === 1 && (
              <button type="button" className="menu__item" onClick={() => setPrefs({ muted: !prefs.muted })} data-testid="menu-sound">
                {prefs.muted ? <MuteIcon size={20} /> : <SpeakerIcon size={20} />}
                <span>{prefs.muted ? t('sound.off') : t('sound.on')}</span>
              </button>
            )}
          </Fragment>
        ))}
      </div>
          <p className="safenote" data-testid="menu-safe">
        <ShieldIcon size={14} /> <strong>{t('lp.safe.title')}.</strong> {t('lp.safe.body')}
      </p>
      <p className="menu__version" data-testid="menu-version">
        {t('lp.version')} {typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : ''}
      </p>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

/** Change person in one tap, with no password. New people are added by the owner on the Setup page. */
export function UsersSheet() {
  const { db, user, t } = useApp();
  return (
    <Sheet title={t('who.title')} subtitle={t('who.sub')} closeLabel={t('close')} onClose={closeSheet} testId="users-sheet">
      <div className="people">
        {db.users
          .filter((person) => person.active !== false)
          .map((person) => (
            <div key={person.id} className={`person${person.id === user.id ? ' person--current' : ''}`}>
              <button
                type="button"
                className="person__main"
                onClick={() => {
                  switchUser(person.id);
                  closeSheet();
                }}
                data-testid={`user-${person.id}`}
              >
                <Face person={person} />
                <span className="person__text">
                  <strong>{person.name}</strong>
                  <span>
                    {t(`role.${person.role}`)} · {t(`lang.${person.lang}`)}
                  </span>
                </span>
                {person.id === user.id && <CheckIcon size={18} />}
              </button>
            </div>
          ))}
      </div>
      <Button
        variant="plain"
        size="lg"
        block
        onClick={() => {
          closeSheet();
          logout();
        }}
        data-testid="logout"
      >
        {t('login.logout')}
      </Button>
    </Sheet>
  );
}

/** A person's own settings: name, language, microphone language, and their Ustaad for each machine. */
export function ProfileSheet() {
  const { db, user, t, lang: shown } = useApp();
  const [name, setName] = useState(user.name);
  // Starts at the language the app is in now, so saving without a change changes nothing.
  const [lang, setLang] = useState<Lang>(shown);
  // '' means "the same as the app".
  const [answerLang, setAnswerLang] = useState<Lang | ''>(user.answerLang ?? '');
  const prefs = usePrefs();
  const [rate, setRate] = useState<number>(prefs.speechRate ?? DEFAULT_SPEECH_RATE);
  const [micLang, setMicLang] = useState(user.micLang ?? '');
  const [changed, setChanged] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const machines = tradeOf(db.shop).machines;
  const ustaads: Record<string, string> = Object.fromEntries(
    machines.map((m) => [m.id, changed[m.id] ?? ustaadIdFor(db, user.id, m.id) ?? '']),
  );

  const submit = () => {
    if (!name.trim()) {
      setError(t('profile.nameNeeded'));
      return;
    }
    saveProfile({ id: user.id, name, lang, answerLang: answerLang || undefined, micLang, ustaadByMachine: user.role === 'ustaad' ? undefined : ustaads });
    setPrefs({ speechRate: rate === DEFAULT_SPEECH_RATE ? undefined : rate });
    closeSheet();
  };

  return (
    <Sheet
      title={t('profile.title')}
      subtitle={t('profile.once')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="profile-sheet"
      footer={
        <Button variant="primary" size="lg" block onClick={submit} data-testid="profile-save">
          {t('save')}
        </Button>
      }
    >
      <Field label={t('profile.name')} error={error}>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="profile-name" />
      </Field>
      {/* Two languages: the screen's, and the one he is answered and spoken to in. */}
      <p className="sheet__label">{t('profile.appLang')}</p>
      <p className="sheet__hint">{t('profile.appLang.hint')}</p>
      <div className="segmented segmented--wrap" role="group" aria-label={t('profile.appLang')}>
        {LANGS.map((code) => (
          <button key={code} type="button" className={lang === code ? 'on' : ''} aria-pressed={lang === code} onClick={() => setLang(code)} data-testid={`lang-${code}`}>
            {t(`lang.${code}`)}
          </button>
        ))}
      </div>
      <p className="sheet__label">{t('profile.answerLang')}</p>
      <p className="sheet__hint">{t('profile.answerLang.hint')}</p>
      <div className="segmented segmented--wrap" role="group" aria-label={t('profile.answerLang')}>
        <button type="button" className={answerLang === '' ? 'on' : ''} aria-pressed={answerLang === ''} onClick={() => setAnswerLang('')} data-testid="answer-same">
          {t('profile.answerLang.same')}
        </button>
        {LANGS.map((code) => (
          <button key={code} type="button" className={answerLang === code ? 'on' : ''} aria-pressed={answerLang === code} onClick={() => setAnswerLang(code)} data-testid={`answer-${code}`}>
            {t(`lang.${code}`)}
          </button>
        ))}
      </div>
      <p className="sheet__label">{t('profile.rate')}</p>
      <div className="segmented segmented--wrap" role="group" aria-label={t('profile.rate')}>
        {[DEFAULT_SPEECH_RATE, ...SPEECH_RATES].map((value) => (
          <button
            key={value}
            type="button"
            className={rate === value ? 'on' : ''}
            aria-pressed={rate === value}
            onClick={() => {
              setRate(value);
              // Heard at once, at the new pace.
              const heard = answerLang || lang;
              const line = tr('profile.rate.sample', heard);
              speak({ hi: heard === 'hinglish' ? tr('profile.rate.sample', 'hi') : line, en: line }, heard, {}, value);
            }}
            data-testid={`rate-${value.toFixed(2)}`}
          >
            {value === DEFAULT_SPEECH_RATE ? t('profile.rate.normal', { n: value.toFixed(2) }) : `${value.toFixed(2)}×`}
          </button>
        ))}
      </div>
      <Field label={t('profile.mic')}>
        <select value={micLang} onChange={(e) => setMicLang(e.target.value)} data-testid="profile-mic">
          <option value="">{t('profile.mic.auto')}</option>
          {micLanguagesFor(activeSttProvider()).map((m) => (
            <option key={m.code} value={m.code}>
              {m.label}
            </option>
          ))}
        </select>
      </Field>
      {user.role !== 'ustaad' && (
        <>
          <p className="sheet__label">{t('login.ustaads')}</p>
          <UstaadPicker
            db={db}
            value={ustaads}
            onChange={(machine, id) => setChanged((current) => ({ ...current, [machine]: id }))}
            testPrefix="profile-ustaad"
          />
        </>
      )}
    </Sheet>
  );
}

/** The owner adds a newly empanelled technician or Ustaad, or changes one. */
export function PersonSheet({ userId, role: startRole }: { userId?: string; role?: 'technician' | 'ustaad' }) {
  const { db, lang: uiLang, t } = useApp();
  const f = makeFmt(uiLang, 'show');
  const person: User | undefined = db.users.find((u) => u.id === userId);
  const machines = tradeOf(db.shop).machines;
  const [name, setName] = useState(person?.name ?? '');
  const [lang, setLang] = useState<Lang>(person?.lang ?? db.shop.lang ?? 'hinglish');
  const [role, setRole] = useState<'technician' | 'ustaad'>(person?.role === 'ustaad' ? 'ustaad' : person?.role === 'technician' ? 'technician' : startRole ?? 'technician');
  const [designation, setDesignation] = useState(person?.designation ?? '');
  const [experience, setExperience] = useState(person?.experience ?? '');
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [covers, setCovers] = useState<string[]>(() => (person ? machines.filter((m) => db.shop.ustaadByMachine?.[m.id] === person.id).map((m) => m.id) : []));
  const [error, setError] = useState('');

  const submit = () => {
    if (!name.trim()) {
      setError(t('profile.nameNeeded'));
      return;
    }
    const result = savePerson({ id: person?.id, name, role, lang, machines: role === 'ustaad' ? covers : undefined, designation, experience, phone });
    if (result !== 'ok') {
      // The shop always keeps an Ustaad and a technician.
      setError(t(result === 'last-ustaad' ? 'setup.remove.lastUstaad' : 'setup.remove.lastTechnician'));
      return;
    }
    showToast(t(person ? 'setup.saved' : 'setup.added', { name: name.trim() }));
    closeSheet();
  };

  return (
    <Sheet
      title={t(person ? 'setup.person.edit' : role === 'ustaad' ? 'setup.addUstaad' : 'setup.addTechnician')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="person-sheet"
      footer={
        <Button variant="primary" size="lg" block onClick={submit} data-testid="person-save">
          {t('save')}
        </Button>
      }
    >
      <Field label={t('profile.name')} error={error}>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="person-name" />
      </Field>
      <div className="formgrid formgrid--2">
        <Field label={`${t('set.person.designation')} (${t('ob.optional')})`}>
          <input value={designation} onChange={(e) => setDesignation(e.target.value)} autoComplete="off" data-testid="person-designation" />
        </Field>
        <Field label={`${t('set.person.experience')} (${t('ob.optional')})`}>
          <input value={experience} onChange={(e) => setExperience(e.target.value)} autoComplete="off" data-testid="person-experience" />
        </Field>
      </div>
      <Field label={`${t('set.person.phone')} (${t('ob.optional')})`}>
        <PhoneInput value={phone} onChange={setPhone} testId="person-phone" />
      </Field>
      {person?.role !== 'owner' && (
        <>
          <p className="sheet__label">{t('profile.role')}</p>
          <div className="segmented" role="group">
            {(['technician', 'ustaad'] as const).map((r) => (
              <button key={r} type="button" className={role === r ? 'on' : ''} aria-pressed={role === r} onClick={() => setRole(r)} data-testid={`person-role-${r}`}>
                {t(`role.${r}`)}
              </button>
            ))}
          </div>
        </>
      )}
      <p className="sheet__label">{t('profile.lang')}</p>
      <div className="segmented" role="group">
        {LANGS.map((code) => (
          <button key={code} type="button" className={lang === code ? 'on' : ''} aria-pressed={lang === code} onClick={() => setLang(code)} data-testid={`person-lang-${code}`}>
            {t(`lang.${code}`)}
          </button>
        ))}
      </div>
      {role === 'ustaad' && person?.role !== 'owner' && (
        <>
          <p className="sheet__label">{t('setup.person.covers')}</p>
          <div className="chipgrid" role="group">
            {machines.map((m) => {
              const on = covers.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`chipbtn${on ? ' on' : ''}`}
                  aria-pressed={on}
                  onClick={() => setCovers((current) => (on ? current.filter((id) => id !== m.id) : [...current, m.id]))}
                  data-testid={`person-machine-${m.id}`}
                >
                  {capitalize(f.machine(m.id))}
                </button>
              );
            })}
          </div>
          <p className="field__hint">{t('setup.person.covers.hint')}</p>
        </>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Shop settings                                                       */
/* ------------------------------------------------------------------ */

export function ShopSheet() {
  const { db, t } = useApp();
  const config = runtimeConfig();
  const [name, setName] = useState(db.shop.name ?? '');
  const [city, setCity] = useState(db.shop.city ?? '');
  const [upiId, setUpiId] = useState(db.shop.upiId ?? '');
  const [upiName, setUpiName] = useState(db.shop.upiName ?? '');
  const [error, setError] = useState('');

  const submit = () => {
    if (!saveShop({ name, city, upiId, upiName })) {
      setError(t('shop.upi.bad'));
      return;
    }
    showToast(t('save'));
    closeSheet();
  };

  return (
    <Sheet
      title={t('shop.title')}
      subtitle={t('shop.local')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="shop-sheet"
      footer={
        <Button variant="primary" size="lg" block onClick={submit} data-testid="shop-save">
          {t('save')}
        </Button>
      }
    >
      <Field label={t('shop.name')} hint={config.shopName ? t('shop.server', { value: config.shopName }) : undefined}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={config.shopName ?? DEFAULT_SHOP_NAME} autoComplete="off" data-testid="shop-name" />
      </Field>
      <Field label={t('shop.city')}>
        <input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="off" />
      </Field>
      <Field label={t('shop.upi')} hint={config.upiId && !upiId ? t('shop.server', { value: config.upiId }) : t('shop.upi.hint')} error={error}>
        <input
          value={upiId}
          onChange={(e) => {
            setUpiId(e.target.value);
            setError('');
          }}
          placeholder={config.upiId ?? 'naam@bank'}
          inputMode="email"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          data-testid="shop-upi"
        />
      </Field>
      <Field label={`${t('shop.upiName')} (${t('optional')})`}>
        <input value={upiName} onChange={(e) => setUpiName(e.target.value)} autoComplete="off" />
      </Field>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Reset                                                               */
/* ------------------------------------------------------------------ */

/** Leaving for the main page while a recording runs: ask first. */
export function HomeSheet() {
  const { t } = useApp();
  return (
    <Sheet
      title={t('home.title')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="home-sheet"
      footer={
        <>
          <Button
            variant="primary"
            size="lg"
            block
            onClick={() => {
              closeSheet();
              stopStory();
              leaveShop();
            }}
            data-testid="home-confirm"
          >
            {t('home.go')}
          </Button>
          <Button variant="plain" size="lg" onClick={closeSheet} data-testid="home-stay">
            {t('home.stay')}
          </Button>
        </>
      }
    >
      <p className="sheet__text">{t('home.recording')}</p>
    </Sheet>
  );
}

export function ResetSheet() {
  const { t } = useApp();
  return (
    <Sheet
      title={t('reset.title')}
      closeLabel={t('close')}
      onClose={closeSheet}
      testId="reset-sheet"
      footer={
        <>
          <Button
            variant="danger"
            size="lg"
            block
            onClick={() => {
              // Only the demo shop's records come back; no real shop is touched.
              resetDemoData();
              closeSheet();
              showToast(t('reset.done'));
            }}
            data-testid="reset-confirm"
          >
            {t('reset.go')}
          </Button>
          <Button variant="plain" size="lg" onClick={closeSheet}>
            {t('cancel')}
          </Button>
        </>
      }
    >
      <p className="sheet__text">{t('reset.body')}</p>
      <p className="sheet__text sheet__text--strong">{t('reset.restores')}</p>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Voice status                                                        */
/* ------------------------------------------------------------------ */

/** The language of the whole app on this device: every screen, reply, bill and demo line. */
export function LangSheet() {
  const { lang, t } = useApp();
  return (
    <Sheet title={t('menu.lang')} closeLabel={t('close')} onClose={closeSheet} testId="lang-sheet">
      <p className="sheet__hint">{t('lang.sheet.hint')}</p>
      <div className="choicelist" role="radiogroup" aria-label={t('menu.lang')}>
        {LANGS.map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={lang === code}
            className={`choice${lang === code ? ' choice--on' : ''}`}
            onClick={() => {
              setPrefs({ lang: code });
              closeSheet();
            }}
            data-testid={`lang-${code}`}
          >
            <span>{LANG_NAME[code]}</span>
            {lang === code && <CheckIcon size={18} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

const SIZES: TextSize[] = ['small', 'normal', 'large', 'xl'];
const FONTS: FontChoice[] = ['anek', 'mukta', 'system'];
const FONT_FAMILY: Record<FontChoice, string> = {
  anek: "'Anek Latin Variable', 'Anek Devanagari Variable', sans-serif",
  mukta: "'Mukta', sans-serif",
  system: 'system-ui, sans-serif',
};

/** How big everything is, and which letters: kept on this device. */
export function DisplaySheet() {
  const { t } = useApp();
  const prefs = usePrefs();
  const size = prefs.textSize ?? 'small';
  const font = prefs.font ?? 'anek';
  return (
    <Sheet title={t('menu.display')} closeLabel={t('close')} onClose={closeSheet} testId="display-sheet">
      <p className="sheet__label">{t('display.size')}</p>
      <div className="segmented segmented--4" role="radiogroup" aria-label={t('display.size')}>
        {SIZES.map((option, i) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={size === option}
            className={size === option ? 'on' : ''}
            onClick={() => setPrefs({ textSize: option })}
            data-testid={`size-${option}`}
            style={{ fontSize: `${13 + i * 2}px` }}
          >
            {t(`display.size.${option}` as UiKey)}
          </button>
        ))}
      </div>
      <p className="sheet__label">{t('display.font')}</p>
      <div className="choicelist" role="radiogroup" aria-label={t('display.font')}>
        {FONTS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={font === option}
            className={`choice${font === option ? ' choice--on' : ''}`}
            onClick={() => setPrefs({ font: option })}
            data-testid={`font-${option}`}
            style={{ fontFamily: FONT_FAMILY[option] }}
          >
            <span>
              {t(`display.font.${option}` as UiKey)}
              <small>Machine · मशीन · 350</small>
            </span>
            {font === option && <CheckIcon size={18} />}
          </button>
        ))}
      </div>
      <p className="sheet__hint">{t('display.hint')}</p>
    </Sheet>
  );
}

export function VoiceSheet() {
  const { user, lang, online, t } = useApp();
  const prefs = usePrefs();
  const tts = ttsStatus();
  const active = activeSttProvider();
  return (
    <Sheet title={t('voice.title')} closeLabel={t('close')} onClose={closeSheet} testId="voice-sheet">
      <p className="sheet__label">{t('voice.stt')}</p>
      {STT_PROVIDERS.map((provider) => {
        const availability = provider.availability();
        const inUse = active?.id === provider.id;
        const chip = availability.available
          ? inUse
            ? t('voice.inUse')
            : t('voice.ok')
          : availability.reason === 'not-configured'
            ? t('voice.sarvam.off')
            : availability.reason === 'insecure-context'
              ? t('voice.insecure')
              : t('voice.no');
        return (
          <div key={provider.id} className="statusrow" data-testid={`stt-${provider.id}`} data-in-use={inUse ? 'yes' : 'no'}>
            <div>
              <strong>
                {provider.label} · {provider.role === 'primary' ? t('voice.primary') : t('voice.fallbackTag')}
              </strong>
              <span>{provider.id === 'sarvam' ? t('voice.sarvam.body') : t('voice.browser.body')}</span>
              {inUse && (
                <span>
                  {provider.requiresKey ? t('voice.sarvam.on') : t('voice.key')} · {t('voice.micLang')}: {micLangFor({ ...user, lang: langFor(user.lang) }, provider)}
                </span>
              )}
            </div>
            <StatusChip tone={availability.available ? (inUse ? 'ok' : 'muted') : availability.reason === 'not-configured' ? 'muted' : 'warn'}>{chip}</StatusChip>
          </div>
        );
      })}
      {!active && <p className="sheet__hint">{t('mic.unsupported')}</p>}
      <label className="checkrow" data-testid="noise-filter">
        <input type="checkbox" checked={prefs.noiseFilter} onChange={(e) => setPrefs({ noiseFilter: e.target.checked })} />
        <span>
          <strong>{t('voice.noiseFilter')}</strong>
          <small>{t('voice.noiseFilter.body')}</small>
        </span>
      </label>
      <label className="checkrow" data-testid="mic-sounds">
        <input type="checkbox" checked={prefs.micSounds !== false} onChange={(e) => setPrefs({ micSounds: e.target.checked })} />
        <span>
          <strong>{t('voice.micSounds')}</strong>
          <small>{t('voice.micSounds.body')}</small>
        </span>
      </label>

      <p className="sheet__label">{t('voice.flow')}</p>
      <p className="sheet__text">{t('voice.flow.body')}</p>

      <p className="sheet__label">{t('voice.web')}</p>
      <div className="statusrow" data-testid="web-status">
        <div>
          <span>{t('voice.web.body')}</span>
        </div>
        <StatusChip tone={runtimeConfig().assist ? (online ? 'ok' : 'warn') : 'muted'}>
          {runtimeConfig().assist ? (online ? t('voice.web.on') : t('voice.web.offline')) : t('voice.web.off')}
        </StatusChip>
      </div>

      <p className="sheet__label">{t('voice.tts')}</p>
      {runtimeConfig().tts && (
        <div className="statusrow" data-testid="tts-sarvam">
          <div>
            <strong>Sarvam AI {runtimeConfig().tts?.model}</strong>
            <span>{t('voice.sarvamVoices')}</span>
          </div>
          <StatusChip tone="ok">{t('voice.ok')}</StatusChip>
        </div>
      )}
      <div className="statusrow" data-testid="tts-status">
        <div>
          <strong>Browser speech synthesis</strong>
          <span>
            {t('voice.hindiVoice')}: {tts.hindiVoice ?? t('voice.missing')} · {t('voice.englishVoice')}: {tts.englishVoice ?? t('voice.missing')}
          </span>
        </div>
        <StatusChip tone={tts.supported ? 'ok' : 'warn'}>{tts.supported ? t('voice.ok') : t('voice.no')}</StatusChip>
      </div>
      {tts.supported && (
        <Button
          variant="plain"
          size="md"
          icon={<SpeakerIcon size={18} />}
          onClick={() => speak({ hi: 'वॉइस उस्ताद तैयार है।', en: t('voice.test.line') }, lang)}
        >
          {t('voice.test')}
        </Button>
      )}
      <p className="sheet__hint">{t('voice.fallback')}</p>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ */
/* Demo guide                                                          */
/* ------------------------------------------------------------------ */

interface DemoStep {
  n: number;
  who: 'rohan' | 'ramesh';
  /** The line to say. Omitted when the step is "open this screen and listen". */
  say?: LineKey | 'yes' | 'no';
  /** The reply the brief quotes for this line (Hinglish). */
  hear: string;
  ready?(db: DB): boolean;
  /** The earlier step that sets this one up. */
  after?: number;
}

const pendingOf = (db: DB, id: string) => db.convos[id]?.pending?.kind;

const SECTIONS: Array<{ title: UiKey; steps: DemoStep[] }> = [
  {
    title: 'demo.s1',
    steps: [
      {
        n: 1, who: 'rohan', say: 'ask',
        hear: 'LG microwave, garam nahi ho raha. Plug nikaalo, capacitor discharge karo. LG ke aise 11 mein se 9 mein HV diode kharab nikla. Magnetron se pehle ₹40 ka diode check karo. Bill lagbhag ₹350.',
      },
      {
        n: 2, who: 'rohan', say: 'diodeOk', hear: 'Toh magnetron check karo. 11 mein se 2 baar wahi nikla.', after: 1,
        ready: (db) => !!db.convos[IDS.rohan]?.lastDiagnosis && !pendingOf(db, IDS.rohan),
      },
      { n: 3, who: 'rohan', say: 'vague', hear: 'Display band hai, ya light chalu hai par garam nahi ho raha?' },
      { n: 4, who: 'rohan', say: 'sparking', hear: 'Jo tareeke the, sab dekh liye. Ab Rameshbhai ko bhej doon?' },
      {
        n: 5, who: 'rohan', say: 'yes', hear: 'Bhej diya. Jawab aane tak part mat badlo.', after: 4,
        ready: (db) => pendingOf(db, IDS.rohan) === 'confirm_escalate',
      },
    ],
  },
  {
    title: 'demo.s2',
    steps: [
      { n: 6, who: 'rohan', say: 'job', hear: 'Shah ji ka LG microwave, HV diode badla, bill ₹350. Yes ya no?' },
      { n: 7, who: 'rohan', say: 'yes', hear: 'Ho gaya. Bill tayyar hai.', after: 6, ready: (db) => pendingOf(db, IDS.rohan) === 'confirm_job' },
    ],
  },
  {
    title: 'demo.s3',
    steps: [
      {
        n: 8, who: 'ramesh', hear: 'Rohan ka naya fix: Samsung microwave, garam nahi ho raha, HV capacitor badla. Yes ya no?',
        ready: (db) => ustaadQueue(db, IDS.ramesh).some((item) => item.kind === 'fix'),
      },
      { n: 9, who: 'ramesh', say: 'yes', hear: 'Pakka ho gaya.', after: 8, ready: (db) => pendingOf(db, IDS.ramesh) === 'review_fix' },
      { n: 10, who: 'ramesh', say: 'tip', hear: 'Tip: HV fuse bhi check karna. Yes ya no?', after: 9, ready: (db) => pendingOf(db, IDS.ramesh) === 'tip_window' },
      { n: 11, who: 'ramesh', say: 'yes', hear: 'Pakka ho gaya.', after: 10, ready: (db) => pendingOf(db, IDS.ramesh) === 'tip_confirm' },
      {
        n: 12, who: 'ramesh', say: 'answer', hear: 'Jawab: Mica sheet jal gayi hogi, badal do. Yes ya no?', after: 5,
        ready: (db) => pendingOf(db, IDS.ramesh) === 'answer_question',
      },
      { n: 13, who: 'ramesh', say: 'yes', hear: 'Pakka ho gaya. Rohan ko bhej diya.', after: 12, ready: (db) => pendingOf(db, IDS.ramesh) === 'answer_confirm' },
      {
        n: 14, who: 'rohan', after: 13,
        hear: 'Jawab aa gaya. IFB microwave, sparking. Plug nikaalo, capacitor discharge karo. Rameshbhai ka jawab: Mica sheet jal gayi hogi, badal do.',
        ready: (db) => db.notices.some((notice) => notice.to === IDS.rohan && !notice.delivered),
      },
    ],
  },
  {
    title: 'demo.s4',
    steps: [
      { n: 15, who: 'rohan', say: 'noise', hear: 'Suna: "khrrr… shhh…". Par machine ya dikkat samajh nahi aayi. Machine aur dikkat bolo, ya upar likha theek karo.' },
      { n: 16, who: 'rohan', say: 'newWord', hear: 'Pankho matlab fan?' },
      { n: 17, who: 'rohan', say: 'unsure', hear: 'Magnetron bola?' },
      { n: 18, who: 'rohan', say: 'gujarati', hear: 'LG microwave, garam nahi ho raha. … (wahi jawab)' },
      { n: 19, who: 'rohan', say: 'jobBig', hear: '₹3,500 ya ₹350?' },
      { n: 20, who: 'rohan', say: 'haan', hear: 'Yes ya no boliye.', ready: (db) => /^confirm_(job|word|escalate|duplicate)$/.test(pendingOf(db, IDS.rohan) ?? '') },
      { n: 21, who: 'rohan', say: 'no', hear: 'Kya galat hai: machine, part ya paisa?', ready: (db) => pendingOf(db, IDS.rohan) === 'confirm_job' },
    ],
  },
];

export function DemoSheet() {
  const { db, t } = useApp();
  const idOf = (who: DemoStep['who']) => (who === 'rohan' ? IDS.rohan : IDS.ramesh);
  /** The person a step belongs to, if they are still in the shop. */
  const personOf = (who: DemoStep['who']) => db.users.find((u) => u.id === idOf(who) && u.active !== false);

  const run = (step: DemoStep) => {
    const person = personOf(step.who);
    if (!person) return;
    switchUser(person.id);
    // A step is said by the person it belongs to and by nobody else: if the app is
    // not now that person, nothing is said.
    if (currentUser(getDB()).id !== person.id) return;
    closeSheet();
    if (!step.say) return;
    const text = step.say === 'yes' ? 'Yes' : step.say === 'no' ? 'No' : line(step.say, langFor(person.lang));
    requestSample(text);
  };

  return (
    <Sheet title={t('demo.title')} closeLabel={t('close')} onClose={closeSheet} testId="demo-sheet">
      <p className="sheet__text sheet__text--strong">{t('demo.about')}</p>
      <p className="sheet__text">{t('demo.intro')}</p>
      {SECTIONS.map((section) => (
        <section key={section.title} className="demo">
          <h3>{t(section.title)}</h3>
          {section.steps.map((step) => {
            const person = personOf(step.who);
            const ready = !!person && (step.ready ? step.ready(db) : true);
            const said = step.say ? (step.say === 'yes' ? 'Yes' : step.say === 'no' ? 'No' : line(step.say, langFor(person?.lang))) : null;
            return (
              <div key={step.n} className={`demo__step${ready ? '' : ' demo__step--blocked'}`}>
                <span className="demo__n">{step.n}</span>
                <div className="demo__text">
                  <span className="demo__who">
                    {person?.name ?? step.who} · {person ? t(`role.${person.role}`) : ''}
                  </span>
                  {said && <p className="demo__say">“{said}”</p>}
                  {person?.lang === 'hinglish' && <p className="demo__hear">→ {step.hear}</p>}
                  {!ready && person && step.after && <p className="demo__need">{t('demo.needs', { step: `#${step.after}` })}</p>}
                  {!person && <p className="demo__need">{t('demo.gone')}</p>}
                </div>
                <button type="button" className="demo__run" disabled={!ready} onClick={() => run(step)} data-testid={`demo-step-${step.n}`}>
                  <PlayIcon size={14} />
                  {t('demo.run')}
                </button>
              </div>
            );
          })}
        </section>
      ))}
      <p className="sheet__hint">{t('demo.reset.hint')}</p>
      <Button variant="plain" size="md" icon={<RefreshIcon size={18} />} onClick={() => openSheet({ type: 'reset' })}>
        {t('menu.reset')}
      </Button>
    </Sheet>
  );
}

export function HowSheet() {
  const { t } = useApp();
  return (
    <Sheet title={t('how.short')} closeLabel={t('close')} onClose={closeSheet} testId="how-sheet">
      <HowItWorks />
    </Sheet>
  );
}
