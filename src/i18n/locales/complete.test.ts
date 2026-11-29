import { describe, expect, it } from 'vitest';
import { EXTRA_LANGS } from '../../domain/types';
import { allLabels } from '../../lexicon';
import * as Messages from '../messages';
import { UI_BASE, tr } from '../ui';
import './index';
import { LOCALE_LABELS, LOCALE_UI } from './registry';

/** Gujarati, Marathi and Kannada are complete: nothing falls back to English unnoticed. */
describe.each(EXTRA_LANGS)('%s', (lang) => {
  it('has every interface string', () => {
    const missing = Object.keys(UI_BASE).filter((key) => !LOCALE_UI[lang]?.[key as keyof typeof UI_BASE]);
    expect(missing).toEqual([]);
    expect(tr('nav.records', lang)).not.toBe(tr('nav.records', 'en'));
  });

  it('has every reply template', () => {
    const missing = Object.entries(Messages)
      .filter(([, value]) => value && typeof value === 'object' && 'hinglish' in value && typeof (value as Record<string, unknown>).hinglish === 'function')
      .filter(([, value]) => typeof (value as Record<string, unknown>)[lang] !== 'function')
      .map(([name]) => name);
    expect(missing).toEqual([]);
  });

  it('has every catalogue label (machines, faults, parts, shop types)', () => {
    const table = LOCALE_LABELS[lang] ?? {};
    const missing = [...new Set(allLabels().map((label) => label.en))].filter((en) => !table[en]);
    expect(missing).toEqual([]);
  });
});
