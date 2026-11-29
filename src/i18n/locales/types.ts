import type * as Messages from '../messages';
import type { BaseUiKey } from '../ui';

/**
 * The contracts every added language fills in. The types make each one
 * complete: a missing interface string or reply is a build error.
 */

/** Every interface string, by key. Placeholders such as {name} are kept as they are. */
export type UiTable = Record<BaseUiKey, string>;

type TemplateNames = {
  [K in keyof typeof Messages]: (typeof Messages)[K] extends { en: (...args: never[]) => string } ? K : never;
}[keyof typeof Messages];

/** Every spoken reply, with the same parameters as its English form. */
export type MessageTable = { [K in TemplateNames]: (typeof Messages)[K]['en'] };

/** Machine, part, fault and safety labels, keyed by their English text. */
export type LabelTable = Record<string, string>;
