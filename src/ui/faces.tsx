import type { User } from '../domain/types';
import { IDS } from '../store/seed';
import { useApp } from './context';

/**
 * Faces. The demo shop's people (Rohan, Imran, Jignesh, Sunil, Rameshbhai,
 * Mukeshbhai, Hasmukhbhai) have AI-generated portraits of fictional people, in
 * src/assets/personas, where the file is there;
 * everyone else, and every real shop, gets a round initial in their role's
 * colour. The founders' own photos are in src/assets/founders.
 */

const load = (files: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.[a-z]+$/g, ''), url]));

const PERSONAS = load(import.meta.glob('../assets/personas/*.{webp,jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>);
const FOUNDERS = load(import.meta.glob('../assets/founders/*.{webp,jpg,jpeg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>);

const DEMO_FACE: Record<string, string> = {
  [IDS.rohan]: 'rohan',
  [IDS.imran]: 'imran',
  [IDS.jignesh]: 'jignesh',
  [IDS.sunil]: 'sunil',
  [IDS.ramesh]: 'ramesh',
  [IDS.mukesh]: 'mukesh',
  [IDS.owner]: 'hasmukh',
};

/** The portrait for a demo person (`rohan`, or `rohan-scene` for the wide one), if the file is there. */
export const personaPhoto = (kind: string): string | undefined => PERSONAS[kind];
export const founderPhoto = (kind: 'nivedh' | 'jivesh'): string | undefined => FOUNDERS[kind];

/** A person's face: their demo portrait, or their initial. */
export function Face({ person, size }: { person: Pick<User, 'id' | 'name' | 'role'>; size?: number }) {
  const { db } = useApp();
  const kind = db.shop.demo ? DEMO_FACE[person.id] : undefined;
  const photo = kind ? PERSONAS[kind] : undefined;
  const shown = photo ? kind : 'initial';
  const style = size ? { width: size, height: size, fontSize: Math.round(size * 0.44) } : undefined;
  return (
    <span className={`avatar avatar--${person.role}${photo ? ' avatar--photo' : ''}`} style={style} aria-hidden="true" data-face={shown}>
      {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : person.name.charAt(0).toUpperCase()}
    </span>
  );
}
