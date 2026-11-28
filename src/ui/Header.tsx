import { openSheet } from '../app/uiState';
import { setPrefs, usePrefs } from '../store/prefs';
import { useApp } from './context';
import { ChevronDown, LogoMark, MoreIcon, MuteIcon, SpeakerIcon, WifiOffIcon } from './icons';
import { IconButton } from './kit';

export function Header() {
  const { user, shop, online, t } = useApp();
  const prefs = usePrefs();
  return (
    <header className="topbar">
      <div className="brand">
        <LogoMark size={34} />
        <div className="brand__text">
          <span className="brand__name">Voice Ustaad</span>
          <span className="brand__shop">
            {shop.name}
            {shop.city ? ` · ${shop.city}` : ''}
          </span>
        </div>
      </div>
      <div className="topbar__actions">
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
          <span className={`avatar avatar--${user.role}`}>{user.name.charAt(0).toUpperCase()}</span>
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
