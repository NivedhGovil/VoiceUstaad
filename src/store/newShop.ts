import type { CatalogItem, CurrencyCode, DB, Lang, ShopCatalog, User } from '../domain/types';
import { tradeOf } from '../lexicon';
import { DB_VERSION, emptyConversation } from './seed';

/**
 * A new shop, from what its owner entered in onboarding. It starts with its
 * own people and nothing else: no jobs, no fixes, no prices, no words. Its
 * knowledge is built from its own jobs and its own Ustaad's approvals.
 */

export interface ShopProfile {
  name: string;
  ownerName: string;
  city: string;
  location?: string;
  trade: string;
  tradeName?: string;
  services?: string;
  phone?: string;
  lang: Lang;
  currency: CurrencyCode;
  /** Built-in equipment the shop repairs; undefined keeps its shop type's list. */
  equipment?: string[];
  /** Equipment the shop added itself during onboarding. */
  ownEquipment?: string[];
}

export interface PersonDraft {
  name: string;
  lang: Lang;
  designation?: string;
  experience?: string;
  phone?: string;
}

const clean = (text: string | undefined): string | undefined => text?.trim() || undefined;

/** A storage slot name that cannot clash with another shop's on this device. */
export const newShopId = (now: number): string => `s_${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function newCatalogItem(kind: 'm' | 'p' | 'b' | 'f', name: string, words: string[], by: string | undefined, now: number): CatalogItem {
  return {
    id: `c${kind}_${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim(),
    words: words.map((w) => w.trim()).filter(Boolean),
    addedBy: by,
    addedAt: now,
  };
}

export function newShop(profile: ShopProfile, ustaad: PersonDraft, technicians: PersonDraft[], now: number, id = newShopId(now)): DB {
  let n = 0;
  const person = (draft: PersonDraft, role: User['role']): User => ({
    id: `u_${String(++n).padStart(2, '0')}`,
    name: draft.name.trim(),
    role,
    lang: draft.lang,
    designation: clean(draft.designation),
    experience: clean(draft.experience),
    phone: clean(draft.phone),
    createdAt: now,
  });

  const theUstaad = person(ustaad, 'ustaad');
  const owner: User = { ...person({ name: profile.ownerName, lang: profile.lang }, 'owner'), ustaadId: theUstaad.id, designation: undefined };
  const team = technicians.filter((t) => t.name.trim()).map((t) => ({ ...person(t, 'technician'), ustaadId: theUstaad.id }));
  const users = [owner, theUstaad, ...team];

  const catalog: ShopCatalog = {};
  const own = (profile.ownEquipment ?? []).map((name) => name.trim()).filter(Boolean);
  if (own.length) catalog.machines = own.map((name) => newCatalogItem('m', name, [], owner.id, now));

  const shop: DB['shop'] = {
    id,
    name: profile.name.trim(),
    city: profile.city.trim(),
    location: clean(profile.location),
    trade: profile.trade,
    tradeName: profile.trade === 'other' ? clean(profile.tradeName) : undefined,
    services: clean(profile.services),
    phone: clean(profile.phone),
    lang: profile.lang,
    currency: profile.currency,
    equipment: profile.equipment,
    catalog: own.length ? catalog : undefined,
    createdAt: now,
  };
  // Every machine the shop repairs starts with its one Ustaad.
  shop.ustaadByMachine = Object.fromEntries(tradeOf(shop).machines.map((m) => [m.id, theUstaad.id]));

  const convos: DB['convos'] = {};
  for (const user of users) convos[user.id] = emptyConversation();

  return {
    version: DB_VERSION,
    seededAt: now,
    shop,
    users,
    // The person who set the shop up is the one using it now.
    currentUserId: owner.id,
    lastTechnicianId: team[0]?.id ?? owner.id,
    lastUstaadId: theUstaad.id,
    jobs: [],
    fixes: [],
    questions: [],
    words: [],
    prices: {},
    notices: [],
    convos,
    seq: { job: 0, bill: 0, fix: 0, question: 0, word: 0, message: 0, notice: 0, user: users.length },
  };
}
