import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createStoryStore, StoryError, storySettings, validateStory } from './stories.mjs';

const story = { name: 'Rakesh', city: 'Surat', role: 'technician', lang: 'gu', quote: 'Bolke job likhna bahut aasaan hai.', consent: true };
const store = () => createStoryStore({ dir: mkdtempSync(join(tmpdir(), 'stories-')), reviewKey: 'a-long-review-key-123' });

describe('shared stories', () => {
  it('are off without storage or a long enough review key', () => {
    expect(storySettings({}, '/data').enabled).toBe(false);
    expect(storySettings({ STORIES_REVIEW_KEY: 'short' }, '/data').enabled).toBe(false);
    expect(storySettings({ STORIES_REVIEW_KEY: 'a-long-review-key-123' }, null).enabled).toBe(false);
    expect(storySettings({ STORIES_REVIEW_KEY: 'a-long-review-key-123' }, '/data').enabled).toBe(true);
  });

  it('need consent, a role, a language, and plain words without links or numbers', () => {
    expect(validateStory(story)).toEqual({ name: 'Rakesh', city: 'Surat', role: 'technician', lang: 'gu', quote: 'Bolke job likhna bahut aasaan hai.' });
    expect(() => validateStory({ ...story, consent: false })).toThrow(StoryError);
    expect(() => validateStory({ ...story, role: 'customer' })).toThrow(StoryError);
    expect(() => validateStory({ ...story, lang: 'fr' })).toThrow(StoryError);
    expect(() => validateStory({ ...story, quote: 'ok' })).toThrow(StoryError);
    expect(() => validateStory({ ...story, quote: 'Great app, see https://spam.example' })).toThrow(StoryError);
    expect(() => validateStory({ ...story, quote: 'Call me on 9876543210 for repairs' })).toThrow(StoryError);
    expect(() => validateStory({ ...story, name: 'x'.repeat(41) })).toThrow(StoryError);
    expect(validateStory({ ...story, name: '  Rakesh‮  bhai ' }).name).toBe('Rakesh bhai');
  });

  it('are shown only once approved, with only what was written for showing', () => {
    const s = store();
    const id = s.add(validateStory(story));
    expect(s.shown()).toEqual([]);
    expect(s.pending().map((p) => p.id)).toEqual([id]);
    expect(s.decide(id, 'approve')).toEqual({ id, status: 'approved' });
    expect(s.shown()).toEqual([{ name: 'Rakesh', city: 'Surat', role: 'technician', lang: 'gu', quote: 'Bolke job likhna bahut aasaan hai.' }]);
    expect(s.pending()).toEqual([]);
    const other = s.add(validateStory({ ...story, name: 'Sanjay' }));
    s.decide(other, 'reject');
    expect(s.shown()).toHaveLength(1);
    expect(() => s.decide('nope', 'approve')).toThrow(StoryError);
    expect(() => s.decide(id, 'publish')).toThrow(StoryError);
  });

  it('are reviewed only with the right key', () => {
    const s = store();
    expect(s.canReview('a-long-review-key-123')).toBe(true);
    expect(s.canReview('a-long-review-key-124')).toBe(false);
    expect(s.canReview(undefined)).toBe(false);
    expect(s.canReview('')).toBe(false);
  });
});
