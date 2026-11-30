import type { CatalogItem, Shop, ShopCatalog } from '../domain/types';
import { tokenize, words as wordTokens } from '../nlu/normalize';
import { applianceTrade } from './appliance';
import { extraBrands, extraParts } from './packs/catalog';
import { equipment } from './packs/equipment';
import { DEFAULT_PACK, packOf, PACKS, type Pack } from './packs';
import { sharedActions, sharedConcepts, sharedSymptoms } from './packs/shared';
import type { BrandDef, Label, MachineDef, PartDef, SymptomDef, Trade } from './types';

/**
 * The words a shop's speech is read with.
 *
 * There is one catalogue of equipment, parts, brands and faults across every
 * trade, with ids that mean the same thing everywhere. A shop's word list is
 * built from it: the shop type's selection, minus what the shop does not
 * repair, plus what the shop added itself. Two shops never share an added
 * entry, and nothing here is knowledge: no fixes, no counts, no prices.
 */

/* ------------------------------------------------------------------ */
/* The catalogue                                                       */
/* ------------------------------------------------------------------ */

const MACHINES = new Map<string, MachineDef>([...applianceTrade.machines, ...equipment].map((m) => [m.id, m]));
const PARTS = new Map<string, PartDef>([...applianceTrade.parts, ...extraParts].map((p) => [p.id, p]));
const BRANDS = new Map<string, BrandDef>([...applianceTrade.brands, ...extraBrands].map((b) => [b.id, b]));
const SYMPTOMS = new Map<string, SymptomDef>(sharedSymptoms.map((s) => [s.id, s]));
// The appliance list keeps its own definitions, so the original lines read exactly as before.
for (const s of applianceTrade.symptoms) SYMPTOMS.set(s.id, s);

/** Entries shops added themselves, by id. Ids are unique per shop, so they never collide. */
const ADDED = {
  machines: new Map<string, MachineDef>(),
  parts: new Map<string, PartDef>(),
  brands: new Map<string, BrandDef>(),
  symptoms: new Map<string, SymptomDef>(),
};

export const ALL_MACHINES = (): MachineDef[] => [...MACHINES.values()];

/**
 * Every machine the app knows, with every part, as one word list: the second
 * reading of a line when a shop's own list finds no machine or no part in it
 * (a TV shop that also repairs a microwave, an "HV diode" said in a shop whose
 * own list has no such part).
 */
export const catalogueTradeId = (): string => tradeOf({ trade: 'general', equipment: [...MACHINES.keys()] }).id;
/** Every brand in the built-in catalogue, once each. */
export const ALL_BRANDS = (): BrandDef[] => [...BRANDS.values()];

/* ------------------------------------------------------------------ */
/* A shop's word list                                                  */
/* ------------------------------------------------------------------ */

const registry = new Map<string, Trade>();

const same = (text: string): Label => ({ hinglish: text, hi: text, en: text });
const keyOf = (phrase: string): string => wordTokens(tokenize(phrase)).map((t) => t.norm).join(' ');
const hash = (text: string): string => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

function addedMachine(item: CatalogItem, pack: Pack, faults: string[]): MachineDef {
  return { id: item.id, label: same(item.name), gender: 'm', words: [item.name, ...item.words], safety: pack.defaultSafety, symptoms: [...pack.defaultSymptoms, ...faults], custom: true };
}
const addedPart = (item: CatalogItem): PartDef => ({ id: item.id, label: same(item.name), gender: 'm', words: [item.name, ...item.words], custom: true });
const addedBrand = (item: CatalogItem): BrandDef => ({ id: item.id, name: item.name, words: [item.name, ...item.words], custom: true });
const addedFault = (item: CatalogItem): SymptomDef => ({
  id: item.id, kind: 'fault', label: same(item.name), short: same(item.name), rules: [], words: [item.name, ...item.words], custom: true,
});

/**
 * One phrase names one thing. A phrase already claimed by a machine is
 * dropped from a part or brand with the same spelling ("wiring" is the
 * electrical shop's machine, not the appliance list's "wire").
 */
function claim<T extends { words: string[] }>(items: T[], taken: Set<string>): T[] {
  return items.map((item) => {
    const kept = item.words.filter((word) => {
      const key = keyOf(word);
      if (!key || taken.has(key)) return false;
      taken.add(key);
      return true;
    });
    return kept.length === item.words.length ? item : { ...item, words: kept };
  });
}

const hasAdded = (catalog: ShopCatalog | undefined): boolean =>
  !!catalog && !!(catalog.machines?.length || catalog.parts?.length || catalog.brands?.length || catalog.faults?.length);

/** What a shop's word list is built from. */
export type CatalogSource = Pick<Shop, 'trade' | 'equipment' | 'catalog'>;

function build(source: CatalogSource, key: string): Trade {
  // The original appliance list, untouched, is used exactly as it was written.
  if (key === 'appliance') return applianceTrade;
  const pack = packOf(source.trade);
  const base: Pick<Trade, 'symptoms' | 'concepts' | 'actions'> =
    pack.words === 'appliance' ? applianceTrade : { symptoms: sharedSymptoms, concepts: sharedConcepts, actions: sharedActions };
  const catalog = source.catalog ?? {};
  const faults = (catalog.faults ?? []).map(addedFault);
  const faultIds = faults.map((f) => f.id);

  const builtIn = (source.equipment ?? pack.machines)
    .map((id) => MACHINES.get(id))
    .filter((m): m is MachineDef => !!m)
    // The shop's own faults are offered on every machine it repairs.
    .map((m) => (faultIds.length ? { ...m, symptoms: [...m.symptoms, ...faultIds] } : m));
  const taken = new Set<string>();
  const machines = claim([...builtIn, ...(catalog.machines ?? []).map((item) => addedMachine(item, pack, faultIds))], taken);
  // A machine the shop added from another shop type brings that type's parts with it,
  // so a TV shop that also repairs microwaves understands "HV diode".
  const borrowed = builtIn
    .filter((m) => !pack.machines.includes(m.id))
    .flatMap((m) => PACKS.find((p) => p.id !== pack.id && p.machines.includes(m.id))?.parts ?? []);
  const partIds = Array.from(new Set([...pack.parts, ...borrowed]));
  const parts = claim(
    [...partIds.map((id) => PARTS.get(id)).filter((p): p is PartDef => !!p), ...(catalog.parts ?? []).map(addedPart)],
    taken,
  );
  const brands = claim(
    [...pack.brands.map((id) => BRANDS.get(id)).filter((b): b is BrandDef => !!b), ...(catalog.brands ?? []).map(addedBrand)],
    taken,
  );

  for (const m of machines) if (m.custom) ADDED.machines.set(m.id, m);
  for (const p of parts) if (p.custom) ADDED.parts.set(p.id, p);
  for (const b of brands) if (b.custom) ADDED.brands.set(b.id, b);
  for (const f of faults) ADDED.symptoms.set(f.id, f);

  return {
    id: key,
    label: pack.label,
    defaultSafety: pack.defaultSafety,
    defaultSymptoms: pack.defaultSymptoms,
    machines,
    brands,
    parts,
    symptoms: [...base.symptoms, ...faults],
    concepts: base.concepts,
    actions: base.actions,
  };
}

/**
 * The key of a shop's word list. A shop that kept its type's list as it is
 * shares the type's key ("appliance"); any change gives its own key.
 */
export function tradeKey(source: CatalogSource): string {
  const pack = packOf(source.trade);
  if (!source.equipment && !hasAdded(source.catalog)) return pack.id;
  return `${pack.id}#${hash(JSON.stringify([source.equipment ?? null, source.catalog ?? null]))}`;
}

/** The shop's word list, built once and kept. */
export function tradeOf(source: CatalogSource): Trade {
  const key = tradeKey(source);
  let trade = registry.get(key);
  if (!trade) {
    trade = build(source, key);
    registry.set(key, trade);
  }
  return trade;
}

/**
 * A word list by key. Keys come from `tradeOf`, so a shop's own list is
 * always registered first; an unknown key falls back to its shop type.
 */
export function getTrade(id: string = DEFAULT_PACK): Trade {
  const known = registry.get(id);
  if (known) return known;
  return tradeOf({ trade: id.split('#')[0] });
}

/** Shop types, for onboarding and settings. */
export const SHOP_TYPES = PACKS;
export { packOf, tradeName } from './packs';

/* ------------------------------------------------------------------ */
/* Lookups by id                                                       */
/* ------------------------------------------------------------------ */

export const getMachine = (id?: string): MachineDef | undefined => (id ? (ADDED.machines.get(id) ?? MACHINES.get(id)) : undefined);
export const getBrand = (id?: string): BrandDef | undefined => (id ? (ADDED.brands.get(id) ?? BRANDS.get(id)) : undefined);
export const getPart = (id?: string): PartDef | undefined => (id ? (ADDED.parts.get(id) ?? PARTS.get(id)) : undefined);
export const getSymptom = (id?: string): SymptomDef | undefined => (id ? (ADDED.symptoms.get(id) ?? SYMPTOMS.get(id)) : undefined);

export const DEFAULT_TRADE = DEFAULT_PACK;
export type { BrandDef, MachineDef, PartDef, SymptomDef, Trade } from './types';

/** Every label in the built-in catalogue, for translation and its completeness test. */
export function allLabels(): Label[] {
  const out: Label[] = [];
  for (const m of MACHINES.values()) {
    out.push(m.label, m.safety);
    if (m.clarify) out.push(m.clarify.question, ...m.clarify.options.map((o) => o.label));
  }
  for (const p of PARTS.values()) out.push(p.label);
  for (const s of SYMPTOMS.values()) out.push(s.label, s.short);
  for (const pack of Object.values(PACKS)) {
    out.push(pack.label, pack.hint);
    if (pack.defaultSafety) out.push(pack.defaultSafety);
  }
  return out;
}

/** How much the built-in catalogue holds, counted from it: shown on the landing page. */
export function catalogCounts(): { machines: number; parts: number; brands: number; faults: number } {
  return {
    machines: MACHINES.size,
    parts: PARTS.size,
    brands: BRANDS.size,
    faults: [...SYMPTOMS.values()].filter((s) => s.kind === 'fault').length,
  };
}
