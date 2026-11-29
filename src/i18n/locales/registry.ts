import type { ExtraLang } from '../../domain/types';
import type { LabelTable, UiTable } from './types';

/**
 * Where the added languages' tables live at run time. `locales/index.ts`
 * fills this once, at start-up; the translation functions read from it.
 * Kept separate so the base modules do not import the large tables.
 */
export const LOCALE_UI: Partial<Record<ExtraLang, UiTable>> = {};
export const LOCALE_LABELS: Partial<Record<ExtraLang, LabelTable>> = {};

/** Spoken and written names for each added language. */
export const LANG_INFO: Record<ExtraLang, { native: string; bcp47: string; currencyWord: string }> = {
  gu: { native: 'ગુજરાતી', bcp47: 'gu-IN', currencyWord: 'રૂપિયા' },
  mr: { native: 'मराठी', bcp47: 'mr-IN', currencyWord: 'रुपये' },
  kn: { native: 'ಕನ್ನಡ', bcp47: 'kn-IN', currencyWord: 'ರೂಪಾಯಿ' },
};
