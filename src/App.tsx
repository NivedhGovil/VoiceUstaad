import { useEffect, useMemo, useState } from 'react';
import { currentUser, enterScreen, leaveShop, refreshDeliveries, runOutbox, screenShown } from './app/actions';
import { runtimeConfig } from './store/config';
import { useUi } from './app/uiState';
import { dbIn, setDeviceLang, ustaadFor } from './dialogue/core';
import { tr, type UiKey } from './i18n/ui';
import { ustaadIdFor, ustaadQueue } from './kb/kb';
import { shopOf } from './store/config';
import { isExtraLang, type DB } from './domain/types';
import { setCurrency } from './i18n/format';
import { isPersistent, useActiveDB } from './store/db';
import { langFor, usePrefs } from './store/prefs';
import { useSpeaker } from './voice/useSpeaker';
import { DemoSheet, HowSheet, MenuSheet, PersonSheet, ProfileSheet, HomeSheet, ResetSheet, ShopSheet, UsersSheet, VoiceSheet, LangSheet, DisplaySheet } from './ui/appSheets';
import { startStory, stopStory, useStory } from './app/story';
import { BottomNav } from './ui/BottomNav';
import { StoryPanel } from './ui/Story';
import { Dashboard } from './ui/Dashboard';
import { HowItWorks } from './ui/HowItWorks';
import { UstaadDashboard } from './ui/UstaadDashboard';
import { useWide } from './ui/useWide';
import { AppCtx, type AppContext } from './ui/context';
import { Header } from './ui/Header';
import { AlertIcon, WifiOffIcon } from './ui/icons';
import { Toast } from './ui/kit';
import { LoginScreen } from './ui/screens/LoginScreen';
import { Welcome } from './ui/screens/Onboarding';
import { HomeScreen } from './ui/screens/HomeScreen';
import { OwnerScreen } from './ui/screens/OwnerScreen';
import { RecordsScreen } from './ui/screens/RecordsScreen';
import { SetupScreen } from './ui/screens/SetupScreen';
import { TechnicianScreen } from './ui/screens/TechnicianScreen';
import { UstaadScreen } from './ui/screens/UstaadScreen';
import { BillSheet, DiagnosticSheet, EvidenceSheet, HisaabSheet, JobSheet, SkillSheet } from './ui/sheets';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

const EMPTY: never[] = [];

/**
 * With no shop open, the welcome page: set up a shop, or look round the demo.
 * With one open, that shop, and nothing from any other.
 */
export default function App() {
  const db = useActiveDB();
  // One language for the whole device, replies included, once someone has chosen it.
  setDeviceLang(usePrefs().lang);
  if (!db) {
    return (
      <div className="app" data-screen="welcome">
        <Welcome />
      </div>
    );
  }
  return <ShopApp key={db.shop.id} db={db} />;
}

/** The demo shop says so on every screen, so its sample records are never taken for real ones. */
function DemoBar() {
  const db = useActiveDB();
  const lang = langFor(db?.users.find((u) => u.id === db.currentUserId)?.lang, usePrefs().lang);
  const story = useStory();
  return (
    <div className="demobar" role="status" data-testid="demo-bar">
      {/* One short line; the full sentence is in the tooltip and for screen readers. */}
      <span className="demobar__text" title={tr('demo.banner', lang)}>
        <span aria-hidden="true">{tr('demo.short', lang)}</span>
        <span className="sr-only">{tr('demo.banner', lang)}</span>
      </span>
      <span className="demobar__actions">
        {!story && (
          <button type="button" onClick={() => startStory()} data-testid="story-start" title={tr('story.reset', lang)}>
            {tr('story.start', lang)}
          </button>
        )}
        <button type="button" onClick={() => (stopStory(), leaveShop())} data-testid="demo-leave">
          {tr('demo.leave', lang)}
        </button>
      </span>
    </div>
  );
}

function ShopApp({ db: stored }: { db: DB }) {
  // Amounts are shown in this shop's currency.
  setCurrency(stored.shop.currency);
  const prefs = usePrefs();
  // Every reply is kept in all six languages: the conversations show in today's choice at once.
  const db = useMemo(() => dbIn(stored, prefs.lang), [stored, prefs.lang]);
  const ui = useUi();
  const online = useOnline();
  const wide = useWide();
  const user = currentUser(db);
  const lang = langFor(user.lang, prefs.lang);

  // Technician and Ustaad are role screens: the screen always matches the person.
  // Setup is the owner's page.
  const screen = screenShown(db, prefs.screen);

  const convo = db.convos[user.id];
  const talking = prefs.loggedIn && (screen === 'technician' || screen === 'ustaad');
  // Replies are spoken in the person's answer language, which can differ from the screen's.
  const speaker = useSpeaker(db, convo?.messages ?? EMPTY, user.answerLang ?? lang, prefs.muted, talking, user.name);

  const context = useMemo<AppContext>(() => {
    const ustaad = user.role === 'ustaad' ? user : ustaadFor(db, user);
    const nameOf = (id?: string) => db.users.find((u) => u.id === id)?.name;
    return {
      db,
      user,
      lang,
      shop: shopOf(db),
      ustaadName: ustaad?.name ?? 'Ustaad',
      ustaadNameFor: (machine?: string) => nameOf(ustaadIdFor(db, user.id, machine)) ?? ustaad?.name ?? 'Ustaad',
      online,
      t: (key: UiKey, vars?: Record<string, string | number>) => tr(key, lang, vars),
    };
  }, [db, user, lang, online]);

  useEffect(() => {
    document.documentElement.lang = lang === 'hinglish' ? 'hi-Latn' : lang;
  }, [lang]);

  // Bring in whatever arrived while this person was away: a new fix or
  // question for the Ustaad, or the Ustaad's decision for a technician.
  const undelivered = db.notices.filter((n) => n.to === user.id && !n.delivered).length;
  const queueWaiting = user.role === 'ustaad' && !convo?.pending ? ustaadQueue(db, user.id).length : 0;
  // An internet lookup that is still open: after a reload, or on coming back to
  // this screen, it is asked again or its answer is given.
  const open = convo?.pending as { kind?: string; research?: { state?: string } } | null | undefined;
  const lookupOpen = open?.kind === 'web_lookup' || ((open?.kind === 'guide' || open?.kind === 'diag_check') && open.research?.state === 'searching');
  const loggedIn = prefs.loggedIn;
  useEffect(() => {
    if (!loggedIn) return;
    if ((screen === 'technician' && (undelivered > 0 || lookupOpen)) || (screen === 'ustaad' && queueWaiting > 0)) enterScreen();
  }, [loggedIn, screen, user.id, undelivered, queueWaiting, lookupOpen]);

  // Job records waiting to go to the owner by WhatsApp go now (after a reload, too).
  useEffect(() => {
    if (loggedIn) runOutbox();
  }, [loggedIn, db.shop.id]);

  // WhatsApp's reports (sent, delivered, read, failed) for recent bills, while the app is open.
  // Only when the server has the webhook; otherwise "accepted by WhatsApp" is all that is known.
  const delivery = runtimeConfig().delivery === true;
  useEffect(() => {
    if (!loggedIn || !delivery) return;
    void refreshDeliveries();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshDeliveries();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [loggedIn, delivery, db.shop.id]);

  const sheet = ui.sheet;
  // The login portal comes first: nobody is anybody until they have said who they are.
  if (!loggedIn) {
    return (
      <AppCtx.Provider value={context}>
        <div className="app" data-screen="login" data-lang={lang}>
          {db.shop.demo && <DemoBar />}
          <LoginScreen />
        </div>
      </AppCtx.Provider>
    );
  }
  return (
    <AppCtx.Provider value={context}>
      <div className="app" data-screen={screen} data-lang={lang} data-wide={wide ? 'yes' : 'no'}>
        <Header />
        {db.shop.demo && <DemoBar />}
        {db.shop.demo && <StoryPanel />}
        {(!online || !isPersistent() || (speaker.fallback && !prefs.muted) || !speaker.status.supported) && (
          <div className="banners">
            {!online && (
              <p className="banner banner--warn" role="status" data-testid="offline-banner">
                <WifiOffIcon size={18} /> {context.t('banner.offline')}
              </p>
            )}
            {!isPersistent() && (
              <p className="banner banner--bad" role="alert">
                <AlertIcon size={18} /> {context.t('banner.storage')}
              </p>
            )}
            {speaker.status.supported && speaker.fallback && !prefs.muted && (
              <p className="banner banner--info" role="status">
                {isExtraLang(context.lang) ? context.t('banner.noVoice', { lang: context.t(`lang.${context.lang}`) }) : context.t('banner.noHindiVoice')}
              </p>
            )}
            {!speaker.status.supported && (
              <p className="banner banner--info" role="status" data-testid="no-tts-banner">
                {context.t('banner.noTts')}
              </p>
            )}
          </div>
        )}

        <div className="workspace">
          <div className="workspace__main">
            {screen === 'home' && <HomeScreen />}
            {screen === 'owner' && <OwnerScreen />}
            {screen === 'technician' && <TechnicianScreen key={`technician-${user.id}`} speaker={speaker} />}
            {screen === 'ustaad' && <UstaadScreen key={`ustaad-${user.id}`} speaker={speaker} />}
            {screen === 'records' && <RecordsScreen />}
            {screen === 'setup' && <SetupScreen />}
          </div>
          {/* On a wide screen the dashboard sits beside the conversation instead of above it. */}
          {wide && (screen === 'technician' || screen === 'ustaad') && (
            <aside className="workspace__aside" data-testid="side-panel">
              {screen === 'technician' ? (
                <>
                  <Dashboard compact={false} />
                  <HowItWorks compact />
                </>
              ) : (
                <UstaadDashboard />
              )}
            </aside>
          )}
        </div>

        <BottomNav screen={screen} />

        {sheet?.type === 'menu' && <MenuSheet />}
        {sheet?.type === 'lang' && <LangSheet />}
        {sheet?.type === 'display' && <DisplaySheet />}
        {sheet?.type === 'users' && <UsersSheet />}
        {sheet?.type === 'profile' && <ProfileSheet key={`profile-${user.id}`} />}
        {sheet?.type === 'person' && <PersonSheet key={`person-${sheet.userId ?? sheet.role ?? 'new'}`} userId={sheet.userId} role={sheet.role} />}
        {sheet?.type === 'shop' && <ShopSheet />}
        {sheet?.type === 'demo' && <DemoSheet />}
        {sheet?.type === 'reset' && <ResetSheet />}
        {sheet?.type === 'home' && <HomeSheet />}
        {sheet?.type === 'voice' && <VoiceSheet />}
        {sheet?.type === 'how' && <HowSheet />}
        {sheet?.type === 'bill' && <BillSheet key={`bill-${sheet.jobId}`} jobId={sheet.jobId} />}
        {sheet?.type === 'hisaab' && <HisaabSheet jobId={sheet.jobId} />}
        {sheet?.type === 'skill' && <SkillSheet jobId={sheet.jobId} />}
        {sheet?.type === 'diagnostic' && <DiagnosticSheet jobId={sheet.jobId} />}
        {sheet?.type === 'job' && <JobSheet jobId={sheet.jobId} />}
        {sheet?.type === 'evidence' && <EvidenceSheet jobIds={sheet.jobIds} title={sheet.title} />}
        {ui.toast && <Toast key={ui.toast.id} text={ui.toast.text} />}
      </div>
    </AppCtx.Provider>
  );
}
