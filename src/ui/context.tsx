import { createContext, useContext } from 'react';
import type { DB, Lang, User } from '../domain/types';
import { tr, type UiKey } from '../i18n/ui';
import type { EffectiveShop } from '../store/config';

export interface AppContext {
  db: DB;
  user: User;
  lang: Lang;
  shop: EffectiveShop;
  /** Name of the Ustaad this person's questions go to when no machine is in play. */
  ustaadName: string;
  /** The Ustaad for a machine, as this person has it set. The Ustaad varies by product. */
  ustaadNameFor(machine?: string): string;
  online: boolean;
  t(key: UiKey, vars?: Record<string, string | number>): string;
}

export const AppCtx = createContext<AppContext | null>(null);

export function useApp(): AppContext {
  const value = useContext(AppCtx);
  if (!value) throw new Error('AppCtx is missing');
  return value;
}

/**
 * Interface text for parts used both inside a shop and outside one (the
 * welcome page): the shop's language when there is one, else `lang`.
 */
export function useText(lang: Lang = 'hinglish'): AppContext['t'] {
  const value = useContext(AppCtx);
  return value ? value.t : (key, vars) => tr(key, lang, vars);
}
