import { createContext, useContext } from 'react';
import type { DB, Lang, User } from '../domain/types';
import type { UiKey } from '../i18n/ui';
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
