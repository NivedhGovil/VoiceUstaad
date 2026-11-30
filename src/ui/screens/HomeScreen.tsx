import { useEffect, useRef, useState } from 'react';
import { goScreen } from '../../app/actions';
import { openSheet, requestDraft, requestMicSoon, requestRecords } from '../../app/uiState';
import { capitalize, makeFmt } from '../../i18n/format';
import { activeUstaads, ustaadQueue } from '../../kb/kb';
import { answerStats, isDone, jobTime, knowledgeStats, periodStart } from '../../kb/stats';
import { getTrade, tradeOf } from '../../lexicon';
import { useApp } from '../context';
import { setPrefs, usePrefs } from '../../store/prefs';
import { Face, personaPhoto } from '../faces';
import { CheckIcon, ChevronRight, ClipboardIcon, CrossIcon, HardHatIcon, MicIcon, SpeakerIcon, StampIcon, UsersIcon } from '../icons';
import { MachineIcon } from '../machineIcons';
import { Carousel } from '../Carousel';
import { MachineScene, SCENE_IDS } from './HeroReel';

/**
 * Home: one look at the shop, like the front page of a service app.
 *
 *  - who is here, and a big "say the problem" bar;
 *  - short moving clips of the shop's machines, sliding past on their own;
 *  - why the app exists: a call to the Ustaad helps one job, the app keeps
 *    the answer, with the shop's own counts from its records (never a guess);
 *  - what is waiting, the machines as tiles, the team's faces, and a banner.
 *
 * Every tile opens the real screen it names. A real clip for a machine
 * (src/assets/clips/<machine>.mp4 or .webm) replaces its drawn scene.
 */

const CLIPS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/clips/*.{mp4,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>).map(
    ([path, url]) => [path.replace(/^.*\/|\.[a-z0-9]+$/g, ''), url],
  ),
);

/** A machine's drawn scene, where there is one (the washing machine's is called "washer"). */
const sceneFor = (machine: string): string | undefined => {
  const id = machine === 'washing_machine' ? 'washer' : machine;
  return SCENE_IDS.includes(id) ? id : undefined;
};

const CLIP_COLOR: Record<string, string> = {
  ac: '#1e7fd6', fridge: '#00897b', microwave: '#ef6c00', washing_machine: '#3949ab', tv: '#6d4cc2', ro: '#0794b8', geyser: '#d84315', laptop: '#455a64',
};

export function HomeScreen() {
  const { db, user, lang, t, shop } = useApp();
  const f = makeFmt(lang, 'show');
  const isUstaad = user.role === 'ustaad';
  const roleScreen = isUstaad ? 'ustaad' : 'technician';

  const machines = getTrade(tradeOf(db.shop).id).machines.map((m) => m.id);
  const clips = machines.filter((id) => sceneFor(id) || CLIPS[id]).slice(0, 8);

  const waiting = activeUstaads(db).reduce((sum, u) => sum + ustaadQueue(db, u.id).length, 0);
  const open = db.jobs.filter((j) => j.status === 'open').length;
  const today = db.jobs.filter((j) => isDone(j) && jobTime(j) >= periodStart('today', Date.now())).length;
  const answers = answerStats(db);
  const kept = knowledgeStats(db).approved;
  const team = db.users.filter((u) => u.active !== false);

  const ask = () => {
    goScreen(roleScreen);
    requestMicSoon();
  };
  const pickMachine = (id: string) => {
    if (isUstaad) {
      requestRecords('knowledge', capitalize(f.machine(id)));
      goScreen('records');
      return;
    }
    goScreen('technician');
    requestDraft(`${capitalize(f.machine(id))} `);
  };
  const records = (section: string) => {
    requestRecords(section);
    goScreen('records');
  };

  return (
    <div className="home" data-testid="screen-home">
      {/* Who is here, and the one thing to do. */}
      <section className="home__hero">
        <div className="home__hi">
          <Face person={user} size={48} />
          <div>
            <p className="home__shop">
              {shop.name}
              {shop.city ? ` · ${shop.city}` : ''}
            </p>
            <h1>{t('home.hello', { name: user.name })}</h1>
          </div>
        </div>
        <button type="button" className="home__ask" onClick={ask} data-testid="home-ask">
          <span className="home__askmic">
            <MicIcon size={20} />
          </span>
          <span>
            <strong>{t('home.ask')}</strong>
            <small>{t('home.askHint')}</small>
          </span>
        </button>
      </section>

      {/* First time here: how to use it, in three steps, until it is closed. */}
      {!isUstaad && <HowToUse />}

      {clips.length > 0 && <Clips ids={clips} onPick={pickMachine} />}

      {/* Why: a call helps one job; the app keeps the answer. Counts are the shop's own. */}
      <section className="home__calls" data-testid="home-calls">
        <p className="home__callsT">{t('home.call.t')}</p>
        <p className="home__callsB">{t('home.call.b')}</p>
        <div className="home__counts">
          <Count n={answers.fromShop + answers.fromUstaad} label={t('home.call.records')} testId="count-records" />
          <Count n={answers.fromUstaad} label={t('home.call.reused')} testId="count-reused" />
          <Count n={kept} label={t('home.call.kept')} testId="count-kept" />
        </div>
      </section>

      <h2 className="home__h">{t('home.forYou')}</h2>
      <div className="home__tiles">
        <Tile icon={<HardHatIcon size={20} />} tone="green" n={waiting} label={t('home.waiting')} onClick={() => (isUstaad ? goScreen('ustaad') : records('approvals'))} testId="tile-waiting" />
        <Tile icon={<ClipboardIcon size={20} />} tone="amber" n={open} label={t('home.open')} onClick={() => records('jobs')} testId="tile-open" />
        <Tile icon={<CheckIcon size={20} />} tone="blue" n={today} label={t('home.today')} onClick={() => records('jobs')} testId="tile-today" />
      </div>

      <h2 className="home__h">{t('home.machines')}</h2>
      <div className="home__machines">
        {machines.slice(0, 12).map((id) => (
          <button key={id} type="button" className="home__machine" onClick={() => pickMachine(id)} data-testid={`home-machine-${id}`}>
            <MachineIcon id={id} size={40} />
            <span>{capitalize(f.machine(id))}</span>
          </button>
        ))}
      </div>

      <h2 className="home__h">
        <UsersIcon size={16} /> {t('home.team')}
      </h2>
      <div className="home__team">
        {team.map((person) => (
          <button key={person.id} type="button" className={`home__person${person.id === user.id ? ' home__person--me' : ''}`} onClick={() => openSheet({ type: 'users' })} data-testid={`home-person-${person.id}`}>
            <Face person={person} size={52} />
            <strong>{person.name}</strong>
            <small>{t(`role.${person.role}`)}</small>
          </button>
        ))}
      </div>

      <Banner demo={!!db.shop.demo} />
    </div>
  );
}

function Count({ n, label, testId }: { n: number; label: string; testId: string }) {
  return (
    <div className="home__count" data-testid={testId}>
      <strong>{n}</strong>
      <span>{label}</span>
    </div>
  );
}

function Tile({ icon, tone, n, label, onClick, testId }: { icon: React.ReactNode; tone: string; n: number; label: string; onClick(): void; testId: string }) {
  return (
    <button type="button" className={`home__tile home__tile--${tone}`} onClick={onClick} data-testid={testId}>
      <span className="home__tileicon">{icon}</span>
      <strong>{n}</strong>
      <span>{label}</span>
      <ChevronRight size={14} />
    </button>
  );
}

/** Short clips of the shop's machines, sliding past on their own; a swipe takes over. */
function Clips({ ids, onPick }: { ids: string[]; onPick(id: string): void }) {
  const { lang, t } = useApp();
  const f = makeFmt(lang, 'show');
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const touched = useRef(0);

  useEffect(() => {
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || ids.length < 2) return;
    const timer = window.setInterval(() => {
      const el = track.current;
      if (!el || Date.now() - touched.current < 6000) return;
      const card = el.firstElementChild as HTMLElement | null;
      const step = (card?.offsetWidth ?? el.clientWidth) + 12;
      const next = Math.round(el.scrollLeft / step) + 1;
      el.scrollTo({ left: next >= ids.length ? 0 : next * step, behavior: 'smooth' });
    }, 3800);
    return () => window.clearInterval(timer);
  }, [ids.length]);

  const onScroll = () => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    setAt(Math.round(el.scrollLeft / (card.offsetWidth + 12)));
  };

  return (
    <section className="home__clips" aria-label={t('home.clips')}>
      <h2 className="home__h">{t('home.clips')}</h2>
      <div className="clips" ref={track} onScroll={onScroll} onPointerDown={() => (touched.current = Date.now())} data-testid="home-clips">
        {ids.map((id) => {
          const scene = sceneFor(id);
          return (
            <button key={id} type="button" className="clip" style={{ ['--clip' as string]: CLIP_COLOR[id] ?? '#2f3a44' }} onClick={() => onPick(id)} data-testid={`clip-${id}`}>
              {CLIPS[id] ? (
                <video className="clip__video" src={CLIPS[id]} autoPlay muted loop playsInline aria-hidden="true" />
              ) : (
                scene && <MachineScene id={scene} className="clip__scene" />
              )}
              <span className="clip__shine" aria-hidden="true" />
              <span className="clip__text">
                <MachineIcon id={id} size={26} />
                <span>
                  <strong>{capitalize(f.machine(id))}</strong>
                  <small>{t('home.clip.sub')}</small>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="clips__dots" aria-hidden="true">
        {ids.map((id, i) => (
          <span key={id} className={i === at ? 'on' : ''} />
        ))}
      </div>
    </section>
  );
}

/** The demo shop's people, for the carousel on Home: the team, then four customers. */
const PEOPLE: Array<{ photo: string; name: string; role: 'technician' | 'ustaad' | 'owner' | 'customer' }> = [
  { photo: 'rohan-scene', name: 'Rohan', role: 'technician' },
  { photo: 'ramesh-scene', name: 'Rameshbhai', role: 'ustaad' },
  { photo: 'imran-scene', name: 'Imran', role: 'technician' },
  { photo: 'mukesh-scene', name: 'Mukeshbhai', role: 'ustaad' },
  { photo: 'jignesh-scene', name: 'Jignesh', role: 'technician' },
  { photo: 'sunil-scene', name: 'Sunil', role: 'technician' },
  { photo: 'hasmukh-scene', name: 'Hasmukhbhai', role: 'owner' },
  { photo: 'shah-scene', name: 'Hema Shah', role: 'customer' },
  { photo: 'makwana-scene', name: 'Harish Makwana', role: 'customer' },
  { photo: 'barot-scene', name: 'Meena Barot', role: 'customer' },
  { photo: 'vaghela-scene', name: 'Sunita Vaghela', role: 'customer' },
];

/** The banner at the foot of Home: the demo's people in a carousel, or the machines for a real shop. */
function Banner({ demo }: { demo: boolean }) {
  const { t } = useApp();
  const people = demo ? PEOPLE.filter((p) => personaPhoto(p.photo)) : [];
  return (
    <section className="home__banner" data-testid="home-banner">
      {people.length ? (
        <Carousel label={t('home.banner.t')} testId="home-people" className="carousel--people" auto={3500}>
          {people.map((p) => (
            <figure key={p.photo} className="homeperson">
              <img src={personaPhoto(p.photo)} alt="" loading="lazy" decoding="async" />
              <figcaption>
                <strong>{p.name}</strong>
                <span>{t(p.role === 'customer' ? 'lp.role.customer' : `role.${p.role}`)}</span>
              </figcaption>
            </figure>
          ))}
        </Carousel>
      ) : (
        <div className="home__bannerArt" aria-hidden="true">
          {['ac', 'fridge', 'microwave', 'washer'].map((id) => (
            <MachineScene key={id} id={id} className="home__bannerScene" />
          ))}
        </div>
      )}
      <div className="home__bannerText">
        <StampIcon size={18} />
        <strong>{t('home.banner.t')}</strong>
        <p>{t('home.banner.b')}</p>
        {people.length > 0 && <small>{t('home.ai')}</small>}
      </div>
    </section>
  );
}

/** Three steps with big icons, for anyone opening the app for the first time. Closed once, it stays closed. */
function HowToUse() {
  const { t } = useApp();
  const prefs = usePrefs();
  if (prefs.howToDone) return null;
  const steps = [
    { icon: <MicIcon size={22} />, text: t('home.how.1') },
    { icon: <SpeakerIcon size={22} />, text: t('home.how.2') },
    { icon: <CheckIcon size={22} />, text: t('home.how.3') },
  ];
  return (
    <section className="howto" data-testid="home-howto" aria-label={t('home.how.title')}>
      <header>
        <strong>{t('home.how.title')}</strong>
        <button type="button" className="howto__close" onClick={() => setPrefs({ howToDone: true })} aria-label={t('close')} data-testid="home-howto-close">
          <CrossIcon size={18} />
        </button>
      </header>
      <ol>
        {steps.map((step, i) => (
          <li key={i}>
            <span className="howto__icon" aria-hidden="true">
              {step.icon}
            </span>
            <span className="howto__n" aria-hidden="true">
              {i + 1}
            </span>
            <span>{step.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

