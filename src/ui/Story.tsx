import { ACTS, actDone, goAct, nextMove, runMove, startStory, stopStory, useStory } from '../app/story';
import { webAvailable } from '../assist/client';
import { capitalize, fixDone, makeFmt } from '../i18n/format';
import { nextFix } from '../kb/kb';
import { IDS } from '../store/seed';
import type { UiKey } from '../i18n/ui';
import { useApp } from './context';
import { CheckIcon, ChevronRight, PlayIcon } from './icons';

/**
 * The guided story, as a strip under the demo banner. Each button does one
 * visible thing in the real app; an act is ticked only when the records show
 * it happened.
 */
export function StoryPanel() {
  const { db, lang, t } = useApp();
  const story = useStory();
  if (!story || !db.shop.demo) return null;
  const finished = story.act >= ACTS.length;
  const act = ACTS[Math.min(story.act, ACTS.length - 1)];
  const done = actDone(db, act, story.since);
  const move = finished ? null : nextMove(db, act, story.since, lang);

  // Merged and reworded acts keep their old ids, with newer text.
  const TEXT: Partial<Record<string, { t?: UiKey; b?: UiKey }>> = { ask: { t: 'story.first.t', b: 'story.first.b' }, gap: { b: 'story.gap2.b' }, reuse: { b: 'story.reuse2.b' } };
  const titleKey = TEXT[act]?.t ?? (`story.${act}.t` as UiKey);
  let body = t(TEXT[act]?.b ?? (`story.${act}.b` as UiKey));
  if (act === 'ask') {
    const last = [...(db.convos[IDS.rohan]?.messages ?? [])].reverse().find((m) => m.at >= story.since && m.card?.type === 'diagnosis');
    const d = last?.card?.type === 'diagnosis' ? last.card.diagnosis : undefined;
    const top = d ? nextFix(d) : undefined;
    const detail = d && top ? t('story.answer.detail', { count: top.count, total: d.total, fix: capitalize(fixDone(makeFmt(lang, 'show'), top.fix)) }) : '';
    body = t('story.first.b', { detail }).trim();
  }
  // Without the server's key there is no search to show: the act says so plainly.
  if (act === 'internet' && !webAvailable()) body = `${body} ${t('story.internet.off')}`;

  return (
    <section className="story" data-testid="story" data-act={finished ? 'finale' : act} data-done={done ? 'yes' : 'no'} aria-live="polite">
      <div className="story__top">
        <span className="story__step">{finished ? '★' : t('story.act', { n: story.act + 1, total: ACTS.length })}</span>
        <strong className="story__title">{finished ? t('story.finale') : t(titleKey)}</strong>
        {done && !finished && (
          <span className="story__done" data-testid="story-done">
            <CheckIcon size={14} /> {t('story.doneTag')}
          </span>
        )}
      </div>
      {!finished && <p className="story__body">{body}</p>}
      <div className="story__actions">
        {move && (
          <button type="button" className="story__do" onClick={() => runMove(move)} data-testid="story-do">
            <PlayIcon size={14} />
            {move.kind === 'switch'
              ? t('story.switch', { name: move.name })
              : move.kind === 'records'
                ? t(move.section === 'technicians' ? 'story.open.team' : 'story.records')
                : move.kind === 'sheet'
                  ? t(`story.open.${move.what}` as UiKey)
                  : t('story.say', { text: move.text })}
          </button>
        )}
        {!finished && (
          <button type="button" className={`story__next${done ? ' story__next--ready' : ''}`} onClick={() => goAct(story.act + 1)} data-testid="story-next">
            {t('story.next')} <ChevronRight size={14} />
          </button>
        )}
        {story.act > 0 && !finished && (
          <button type="button" className="story__link" onClick={() => goAct(story.act - 1)}>
            {t('story.back')}
          </button>
        )}
        {finished && (
          <button type="button" className="story__do" onClick={() => startStory()} data-testid="story-restart">
            {t('story.restart')}
          </button>
        )}
        <button type="button" className="story__link" onClick={stopStory} data-testid="story-exit">
          {t('story.exit')}
        </button>
      </div>
    </section>
  );
}
