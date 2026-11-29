import type { ReactNode } from 'react';
import { goScreen } from '../app/actions';
import { activeUstaads, canSetUp, ustaadQueue } from '../kb/kb';
import type { Prefs } from '../store/prefs';
import { useApp } from './context';
import { BookIcon, MicIcon, StoreIcon, WrenchIcon } from './icons';

/**
 * One tap per screen. The Technician and Ustaad tabs also switch to that
 * person; the owner gets a fourth tab for the shop's setup.
 */
export function BottomNav({ screen }: { screen: Prefs['screen'] }) {
  const { db, user, t } = useApp();
  // An Ustaad sees what is waiting for him; everyone else sees what is waiting for any Ustaad.
  const waiting = (user.role === 'ustaad' ? [user] : activeUstaads(db)).reduce((sum, u) => sum + ustaadQueue(db, u.id).length, 0);
  const tabs: Array<{ id: Prefs['screen']; icon: ReactNode; label: string; badge: number }> = [
    { id: 'technician', icon: <MicIcon size={22} />, label: t('nav.technician'), badge: 0 },
    { id: 'ustaad', icon: <WrenchIcon size={22} />, label: t('nav.ustaad'), badge: waiting },
    { id: 'records', icon: <BookIcon size={22} />, label: t('nav.records'), badge: 0 },
  ];
  if (canSetUp(db, user)) tabs.push({ id: 'setup', icon: <StoreIcon size={22} />, label: t('nav.setup'), badge: 0 });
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
