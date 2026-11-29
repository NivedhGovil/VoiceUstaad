import { useCallback, useMemo } from 'react';
import { tradeOf } from '../lexicon';
import type { Conversation, DB, TechPending, UstaadPending, User } from '../domain/types';
import { buildLexicon } from '../nlu/lexindex';
import { tokenize, words } from '../nlu/normalize';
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
  const lex = useMemo(() => buildLexicon(tradeOf(db.shop).id, db.words), [db.shop.trade, db.words]);
  const phrases = useMemo(() => biasPhrases(db.shop.trade, micLang, db.words), [db.shop.trade, micLang, db.words]);
  const pending = convo.pending as TechPending | UstaadPending | null;
  const expect = expectFrom(pending);
  // Someone in the shop, or a customer, may be called Yash: a name is never read as "yes".
  const names = useMemo(() => {
    const all = [...db.users.map((person) => person.name), ...db.jobs.map((job) => job.customer?.name ?? '')];
    return new Set(all.flatMap((name) => words(tokenize(name)).map((token) => token.norm)));
  }, [db.users, db.jobs]);
  const chooseHeard = useCallback(
    (alternatives: string[], info: { alone: boolean }) => pickHeard(alternatives, { lex, expect, alone: info.alone, names }),
    [lex, expect, names],
  );
  return { micLang, phrases, chooseHeard };
}
