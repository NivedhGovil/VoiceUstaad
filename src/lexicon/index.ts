import type { BrandDef, MachineDef, PartDef, SymptomDef, Trade } from './types';
import { applianceTrade } from './appliance';

/**
 * Trade registry. Each trade brings its own built-in word list; adding an
 * auto garage or a machining shop means adding one more entry here.
 */
export const TRADES: Record<string, Trade> = {
  [applianceTrade.id]: applianceTrade,
};

export const DEFAULT_TRADE = applianceTrade.id;

export function getTrade(id: string = DEFAULT_TRADE): Trade {
  return TRADES[id] ?? applianceTrade;
}

function indexBy<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

const cache = new Map<
  string,
  {
    machines: Map<string, MachineDef>;
    brands: Map<string, BrandDef>;
    parts: Map<string, PartDef>;
    symptoms: Map<string, SymptomDef>;
  }
>();

function lookup(tradeId: string = DEFAULT_TRADE) {
  let hit = cache.get(tradeId);
  if (!hit) {
    const trade = getTrade(tradeId);
    hit = {
      machines: indexBy(trade.machines),
      brands: indexBy(trade.brands),
      parts: indexBy(trade.parts),
      symptoms: indexBy(trade.symptoms),
    };
    cache.set(tradeId, hit);
  }
  return hit;
}

export const getMachine = (id?: string, trade?: string) => (id ? lookup(trade).machines.get(id) : undefined);
export const getBrand = (id?: string, trade?: string) => (id ? lookup(trade).brands.get(id) : undefined);
export const getPart = (id?: string, trade?: string) => (id ? lookup(trade).parts.get(id) : undefined);
export const getSymptom = (id?: string, trade?: string) => (id ? lookup(trade).symptoms.get(id) : undefined);

export type { BrandDef, MachineDef, PartDef, SymptomDef, Trade } from './types';
