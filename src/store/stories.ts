import type { Lang } from '../domain/types';
import { runtimeConfig } from './config';

/**
 * "Share your experience": stories from real technicians, Ustaads and owners,
 * kept on the app's server (server/stories.mjs). A story sent here waits for
 * a person to approve it; only approved ones come back from `approvedStories`.
 */

export type StoryRole = 'technician' | 'ustaad' | 'owner';
export interface Story {
  name: string;
  city: string;
  role: StoryRole;
  lang: Lang;
  quote: string;
}

const ROLES: StoryRole[] = ['technician', 'ustaad', 'owner'];
const LANGS: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];

export const storiesOn = (): boolean => runtimeConfig().stories === true;

/** The approved stories, or none when the feature is off or the server cannot be reached. */
export async function approvedStories(): Promise<Story[]> {
  if (!storiesOn()) return [];
  try {
    const response = await fetch('./api/stories', { headers: { Accept: 'application/json' } });
    if (!response.ok) return [];
    const body = (await response.json()) as { stories?: unknown };
    return (Array.isArray(body.stories) ? body.stories : []).filter(
      (s): s is Story =>
        !!s &&
        typeof s === 'object' &&
        typeof (s as Story).name === 'string' &&
        typeof (s as Story).city === 'string' &&
        typeof (s as Story).quote === 'string' &&
        ROLES.includes((s as Story).role) &&
        LANGS.includes((s as Story).lang),
    );
  } catch {
    return [];
  }
}

export type SendResult = 'sent' | 'invalid' | 'busy' | 'failed';

/** Send a story for review. */
export async function sendStory(story: Story & { consent: boolean }): Promise<SendResult> {
  try {
    const response = await fetch('./api/stories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(story) });
    if (response.status === 201) return 'sent';
    if (response.status === 400) return 'invalid';
    if (response.status === 429) return 'busy';
    return 'failed';
  } catch {
    return 'failed';
  }
}
