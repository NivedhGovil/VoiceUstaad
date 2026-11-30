import type { ReactNode } from 'react';
import { goScreen } from '../app/actions';
import { unseenFor } from '../dialogue/jobFeed';
import { activeUstaads, canSetUp, ustaadQueue } from '../kb/kb';
import type { Prefs } from '../store/prefs';
import { useApp } from './context';
import { ClipboardIcon, HardHatIcon, HomeIcon, RupeeIcon, StoreIcon, ToolboxIcon } from './icons';

/**
 * One tap per screen: Home, Technician, Ustaad, Records. The Technician and
 * Ustaad tabs also switch to that person. For the owner, the first tab is
 * their portal (in place of Home) and a fifth tab holds the shop's setup.
 */
export function BottomNav({ screen }: { screen: Prefs['screen'] }) {
  const { db, user, t } = useApp();
  // An Ustaad sees what is waiting for him; everyone else sees what is waiting for any Ustaad.
  const waiting = (user.role === 'ustaad' ? [user] : activeUstaads(db)).reduce((sum, u) => sum + ustaadQueue(db, u.id).length, 0);
  const owner = canSetUp(db, user);
  const tabs: Array<{ id: Prefs['screen']; icon: ReactNode; label: string; badge: number }> = [
    // The owner's first tab is their portal; the shop's Home is one tap away from it.
    owner ? { id: 'owner', icon: <RupeeIcon size={22} />, label: t('nav.owner'), badge: user.role === 'owner' ? unseenFor(db, user.id) : 0 } : { id: 'home', icon: <HomeIcon size={22} />, label: t('nav.homeTab'), badge: 0 },
    { id: 'technician', icon: <ToolboxIcon size={22} />, label: t('nav.tech'), badge: 0 },
    { id: 'ustaad', icon: <HardHatIcon size={22} />, label: t('nav.ustaad'), badge: waiting + (user.role === 'ustaad' ? unseenFor(db, user.id) : 0) },
    { id: 'records', icon: <ClipboardIcon size={22} />, label: t('nav.records'), badge: 0 },
  ];
  if (owner) tabs.push({ id: 'setup', icon: <StoreIcon size={22} />, label: t('nav.shop'), badge: 0 });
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
              <span className="tab__badge" data-testid={tab.id === 'ustaad' ? 'ustaad-badge' : `${tab.id}-badge`}>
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
