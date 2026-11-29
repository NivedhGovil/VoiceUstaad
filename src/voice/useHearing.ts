import { useCallback, useMemo } from 'react';
import type { Conversation, DB, TechPending, UstaadPending, User } from '../domain/types';
import { buildLexicon } from '../nlu/lexindex';
import { biasPhrases } from './phrases';
import { expectFrom, pickHeard } from './rerank';
import { micLangFor } from './stt/registry';

/**
 * What the microphone needs to hear this shop well: the language to listen
 * in, the shop's words to lean towards, and a way to choose among the
 * recogniser's guesses in the light of the question on screen.
 */
export function useHearing(db: DB, user: User, convo: Conversation) {
  const micLang = micLangFor(user);
  const lex = useMemo(() => buildLexicon(db.shop.trade, db.words), [db.shop.trade, db.words]);
  const phrases = useMemo(() => biasPhrases(db.shop.trade, micLang, db.words), [db.shop.trade, micLang, db.words]);
  const pending = convo.pending as TechPending | UstaadPending | null;
  const expect = expectFrom(pending);
  const machineHint =
    pending && 'draft' in pending ? pending.draft.machine
    : pending?.kind === 'clarify_symptom' ? pending.query.machine
    : undefined;
  const chooseHeard = useCallback(
    (alternatives: string[]) => pickHeard(alternatives, { lex, expect, machineHint }),
    [lex, expect, machineHint],
  );
  return { micLang, phrases, chooseHeard };
}
