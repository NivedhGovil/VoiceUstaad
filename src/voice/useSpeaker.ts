import { useCallback, useEffect, useRef, useState } from 'react';
import type { DB, Lang, Message } from '../domain/types';
import { talk, talkForm } from './talk';
import { onVoicesChanged, speak, stopSpeaking, ttsStatus, type TtsStatus } from './tts/browserTts';

/**
 * Speaks every new reply once. Replies that were already on screen when the
 * page loaded are never read out again.
 */
export function useSpeaker(db: DB, messages: Message[], lang: Lang, muted: boolean, active: boolean, name?: string) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [fallback, setFallback] = useState(false);
  const [status, setStatus] = useState<TtsStatus>(() => ttsStatus());
  const spoken = useRef<Set<string> | null>(null);

  if (spoken.current === null) {
    // Everything that exists at start-up counts as already heard.
    spoken.current = new Set(Object.values(db.convos).flatMap((c) => c.messages.map((m) => m.id)));
  }

  useEffect(() => onVoicesChanged(() => setStatus(ttsStatus())), []);

  const say = useCallback(
    (items: Message[]) => {
      // Said the way a person would say it, not read out as written (voice/talk.ts).
      const hi = items.map((m) => talk(m, m.say?.hi || m.text, talkForm(lang, 'native'), { name })).join(' ');
      const en = items.map((m) => talk(m, m.say?.en || m.text, talkForm(lang, 'latin'), { name })).join(' ');
      const last = items[items.length - 1];
      const result = speak({ hi, en }, lang, {
        onStart: () => setSpeakingId(last.id),
        onEnd: () => setSpeakingId((current) => (current === last.id ? null : current)),
      });
      setFallback(result.fallback);
    },
    [lang, name],
  );

  useEffect(() => {
    const seen = spoken.current as Set<string>;
    const fresh = messages.filter((m) => m.from === 'app' && !seen.has(m.id));
    for (const m of messages) seen.add(m.id);
    if (!fresh.length || muted || !active) return;
    say(fresh);
  }, [messages, muted, active, say]);

  const stop = useCallback(() => {
    stopSpeaking();
    setSpeakingId(null);
  }, []);

  const replay = useCallback((message: Message) => say([message]), [say]);

  return { speakingId, speaking: speakingId !== null, fallback, status, stop, replay };
}

export type Speaker = ReturnType<typeof useSpeaker>;
