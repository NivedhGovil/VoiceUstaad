import { brandName } from '../i18n/brand';
import { isVoiceBusy, openSheet } from '../app/uiState';
import { Face } from './faces';
import { leaveShop } from '../app/actions';
import { stopStory } from '../app/story';
import type { Lang } from '../domain/types';
import { setPrefs, usePrefs } from '../store/prefs';
import { useApp } from './context';
import { ChevronDown, GlobeIcon, HomeIcon, LogoMark, MoreIcon, MuteIcon, SpeakerIcon, WifiOffIcon } from './icons';
import { IconButton } from './kit';

export const ALL_LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
/** Each choice names its script too: Hinglish is Hindi in English letters, Hindi is in Devanagari. */
export const LANG_NAME: Record<Lang, string> = {
  hinglish: 'Hinglish (Hindi, ABC)',
  hi: 'हिन्दी (देवनागरी)',
  en: 'English',
  gu: 'ગુજરાતી',
  mr: 'मराठी',
  kn: 'ಕನ್ನಡ',
};

/** Back to the main page. A running recording would be lost, so that asks first; saved work stays where it is. */
export function goHome(): void {
  if (isVoiceBusy()) {
    openSheet({ type: 'home' });
    return;
  }
  stopStory();
  leaveShop();
}

/** The language of the whole app on this device. */
export function LangSelect({ testId = 'lang-select' }: { testId?: string }) {
  const { lang, t } = useApp();
  return (
    <label className="langselect">
      <GlobeIcon size={16} />
      <span className="sr-only">{t('welcome.lang')}</span>
      <select value={lang} onChange={(e) => setPrefs({ lang: e.target.value as Lang })} data-testid={testId}>
        {ALL_LANGS.map((code) => (
          <option key={code} value={code}>
            {LANG_NAME[code]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Header() {
  const { user, shop, online, t, lang } = useApp();
  const prefs = usePrefs();
  return (
    <header className="topbar">
      <IconButton label={t('nav.landing')} onClick={goHome} className="iconbtn--home" data-testid="home-button">
        <HomeIcon size={21} />
      </IconButton>
      <div className="brand">
        <LogoMark size={34} />
        <div className="brand__text">
          <span className="brand__name" translate="no">
            {brandName(lang)}
          </span>
          <span className="brand__shop">
            {shop.name || t('shop.unnamed')}
            {shop.city ? ` · ${shop.city}` : ''}
          </span>
        </div>
      </div>
      <div className="topbar__actions">
        {/* The language is in the ⋯ menu, so the logo and the shop name have room. */}
        {!online && (
          <span className="offline-pill" title="Offline" data-testid="offline-pill">
            <WifiOffIcon size={16} /> Offline
          </span>
        )}
        <IconButton
          label={prefs.muted ? t('sound.off') : t('sound.on')}
          onClick={() => setPrefs({ muted: !prefs.muted })}
          className={prefs.muted ? 'iconbtn--off' : ''}
          data-testid="sound-toggle"
          aria-pressed={!prefs.muted}
        >
          {prefs.muted ? <MuteIcon size={20} /> : <SpeakerIcon size={20} />}
        </IconButton>
        <button type="button" className="userchip" onClick={() => openSheet({ type: 'users' })} aria-label={t('switch.user')} data-testid="user-chip">
          <Face person={user} />
          <span className="userchip__text">
            <strong>{user.name}</strong>
            <span>{t(`role.${user.role}`)}</span>
          </span>
          <ChevronDown size={16} />
        </button>
        <IconButton label={t('menu.title')} onClick={() => openSheet({ type: 'menu' })} data-testid="menu-button">
          <MoreIcon size={22} />
        </IconButton>
      </div>
    </header>
  );
}
