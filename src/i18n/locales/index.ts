import type { ExtraLang } from '../../domain/types';
import * as Messages from '../messages';
import { LABELS as GU_LABELS } from './gu/labels';
import { MESSAGES as GU_MESSAGES } from './gu/messages';
import { UI as GU_UI } from './gu/ui';
import { LABELS as KN_LABELS } from './kn/labels';
import { MESSAGES as KN_MESSAGES } from './kn/messages';
import { UI as KN_UI } from './kn/ui';
import { LABELS as MR_LABELS } from './mr/labels';
import { MESSAGES as MR_MESSAGES } from './mr/messages';
import { UI as MR_UI } from './mr/ui';
import { LOCALE_LABELS, LOCALE_UI } from './registry';
import type { LabelTable, MessageTable, UiTable } from './types';

/**
 * Gujarati, Marathi and Kannada, loaded once at start-up. Each language's
 * tables are typed against the base tables, so a missing interface string or
 * reply is a build error, not a gap on screen.
 */
const TABLES: Record<ExtraLang, { ui: UiTable; labels: LabelTable; messages: MessageTable }> = {
  gu: { ui: GU_UI, labels: GU_LABELS, messages: GU_MESSAGES },
  mr: { ui: MR_UI, labels: MR_LABELS, messages: MR_MESSAGES },
  kn: { ui: KN_UI, labels: KN_LABELS, messages: KN_MESSAGES },
};

let loaded = false;

export function loadLocales(): void {
  if (loaded) return;
  loaded = true;
  for (const [lang, table] of Object.entries(TABLES) as Array<[ExtraLang, (typeof TABLES)[ExtraLang]]>) {
    LOCALE_UI[lang] = table.ui;
    LOCALE_LABELS[lang] = table.labels;
    for (const [name, fn] of Object.entries(table.messages)) {
      const tpl = (Messages as unknown as Record<string, Record<string, unknown>>)[name];
      if (tpl && typeof tpl === 'object') tpl[lang] = fn;
    }
  }
}

loadLocales();
