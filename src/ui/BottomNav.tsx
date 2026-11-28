import { goScreen } from '../app/actions';
import { ustaadFor } from '../dialogue/core';
import { ustaadQueue } from '../kb/kb';
import type { Prefs } from '../store/prefs';
import { useApp } from './context';
import { BookIcon, MicIcon, WrenchIcon } from './icons';

/** Three screens, one tap each. The Technician and Ustaad tabs also switch to that person. */
export function BottomNav({ screen }: { screen: Prefs['screen'] }) {
  const { db, user, t } = useApp();
  const ustaad = user.role === 'ustaad' ? user : ustaadFor(db, user);
  const waiting = ustaad ? ustaadQueue(db, ustaad.id).length : 0;
  const tabs = [
    { id: 'technician', icon: <MicIcon size={22} />, label: t('nav.technician'), badge: 0 },
    { id: 'ustaad', icon: <WrenchIcon size={22} />, label: t('nav.ustaad'), badge: waiting },
    { id: 'records', icon: <BookIcon size={22} />, label: t('nav.records'), badge: 0 },
  ] as const;
  return (
    <nav className="tabs" aria-label="Screens">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`tab${screen === tab.id ? ' tab--on' : ''}`}
          aria-current={screen === tab.id ? 'page' : undefined}
          onClick={() => goScreen(tab.id)}
          data-testid={`nav-${tab.id}`}
        >
          <span className="tab__icon">
            {tab.icon}
            {tab.badge > 0 && (
              <span className="tab__badge" data-testid="ustaad-badge">
                {tab.badge}
              </span>
            )}
          </span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
