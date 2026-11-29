// @ts-check
/**
 * "Share your experience": stories sent from the landing page by real
 * technicians, Ustaads and shop owners.
 *
 * Nothing sent is shown until a person has read it and approved it. A story
 * arrives as `pending`; whoever runs this server reads the pending ones and
 * approves or rejects each with STORIES_REVIEW_KEY (see the README). Only
 * approved stories are ever sent to a page, and only their name, city, role,
 * language and words: never when or from where they were sent.
 *
 * The stories are one JSON file next to the shops (SHOP_DATA_DIR), written to
 * a temporary file and renamed. Without that folder, or without a review key,
 * the feature is off: a story nobody can approve would never be shown.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LANGS = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
const ROLES = ['technician', 'ustaad', 'owner'];
/** A full queue stops taking more until some are reviewed. */
export const MAX_PENDING = 300;
/** At most this many approved stories go to a page, newest first. */
export const MAX_SHOWN = 12;

export class StoryError extends Error {
  /** @param {string} reason @param {number} status */
  constructor(reason, status) {
    super(reason);
    this.reason = reason;
    this.status = status;
  }
}

/** One line of plain text: no control characters, spaces collapsed. */
const line = (/** @type {unknown} */ value, /** @type {number} */ max) =>
  typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max + 1)
    : '';

/**
 * @param {any} body
 * @returns {{ name: string, city: string, role: string, lang: string, quote: string }}
 */
export function validateStory(body) {
  if (body?.consent !== true) throw new StoryError('no_consent', 400);
  const name = line(body?.name, 40);
  const city = line(body?.city, 40);
  const quote = line(body?.quote, 300);
  const role = ROLES.find((r) => r === body?.role);
  const lang = LANGS.find((l) => l === body?.lang);
  if (!role || !lang) throw new StoryError('bad_request', 400);
  if (name.length < 2 || name.length > 40 || city.length < 2 || city.length > 40) throw new StoryError('bad_request', 400);
  if (quote.length < 10 || quote.length > 300) throw new StoryError('bad_request', 400);
  // A story is words about the app, not a link or a phone number to call.
  if (/https?:|www\.|\.(com|in|net|org)\b|\d{7,}/i.test(`${name} ${city} ${quote}`)) throw new StoryError('not_allowed', 400);
  return { name, city, role, lang, quote };
}

/** Settings from the environment: on only with a storage folder and a review key. */
export function storySettings(/** @type {Record<string, string | undefined>} */ env, /** @type {string | null} */ dir) {
  const key = String(env.STORIES_REVIEW_KEY ?? '').trim();
  return { enabled: !!dir && key.length >= 16, dir, key };
}

/**
 * @param {{ dir: string, reviewKey: string, now?: () => number }} deps
 */
export function createStoryStore({ dir, reviewKey, now = () => Date.now() }) {
  // A dot cannot appear in a shop id, so this name never meets a shop's file.
  const file = join(dir, 'stories.v1.json');
  const keyHash = createHash('sha256').update(reviewKey).digest();

  /** @returns {Array<{ id: string, at: number, status: 'pending' | 'approved' | 'rejected', name: string, city: string, role: string, lang: string, quote: string, decidedAt?: number }>} */
  function read() {
    try {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      return Array.isArray(data?.stories) ? data.stories : [];
    } catch {
      return [];
    }
  }
  function write(/** @type {ReturnType<typeof read>} */ stories) {
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
    writeFileSync(tmp, JSON.stringify({ stories }), { mode: 0o600 });
    renameSync(tmp, file);
  }

  return {
    /** A new story, waiting for review. */
    add(/** @type {ReturnType<typeof validateStory>} */ story) {
      const stories = read();
      if (stories.filter((s) => s.status === 'pending').length >= MAX_PENDING) throw new StoryError('busy', 429);
      const entry = { id: randomBytes(8).toString('hex'), at: now(), status: /** @type {const} */ ('pending'), ...story };
      write([...stories, entry]);
      return entry.id;
    },
    /** What a page may show: approved stories only, and only what was written for showing. */
    shown() {
      return read()
        .filter((s) => s.status === 'approved')
        .sort((a, b) => (b.decidedAt ?? b.at) - (a.decidedAt ?? a.at))
        .slice(0, MAX_SHOWN)
        .map(({ name, city, role, lang, quote }) => ({ name, city, role, lang, quote }));
    },
    /** Whether a review key is the right one. */
    canReview(/** @type {unknown} */ key) {
      if (typeof key !== 'string' || !key) return false;
      return timingSafeEqual(createHash('sha256').update(key).digest(), keyHash);
    },
    pending() {
      return read().filter((s) => s.status === 'pending');
    },
    /** Approve or reject one story. */
    decide(/** @type {unknown} */ id, /** @type {unknown} */ decision) {
      if (decision !== 'approve' && decision !== 'reject') throw new StoryError('bad_request', 400);
      const stories = read();
      const story = stories.find((s) => s.id === id);
      if (!story) throw new StoryError('not_found', 404);
      story.status = decision === 'approve' ? 'approved' : 'rejected';
      story.decidedAt = now();
      write(stories);
      return { id: story.id, status: story.status };
    },
  };
}
