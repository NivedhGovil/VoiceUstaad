import { describe, expect, it } from 'vitest';
import type { Shop } from '../domain/types';
import { buildLexicon } from '../nlu/lexindex';
import { tokenize, words } from '../nlu/normalize';
import { parse } from '../nlu/parse';
import { getBrand, getMachine, getPart, getSymptom, SHOP_TYPES, tradeOf } from '.';

/**
 * Every shop type gets a word list of its own, and a shop can add to it.
 * Nothing in these lists is knowledge: they only decide how speech is read.
 */

type Source = Pick<Shop, 'trade' | 'equipment' | 'catalog'>;
const read = (source: Source, line: string) => {
  const trade = tradeOf(source);
  const p = parse(line, buildLexicon(trade.id, []));
  return { machine: p.machine, brand: p.brand, symptoms: p.symptoms, fix: p.fix?.key, amount: p.amount };
};

describe('every shop type', () => {
  it.each(SHOP_TYPES.map((pack) => [pack.id]))('%s: everything it names exists, and no phrase names two things', (id) => {
    const trade = tradeOf({ trade: id });
    const symptomIds = new Set(trade.symptoms.map((s) => s.id));
    for (const machine of trade.machines) {
      expect(getMachine(machine.id), machine.id).toBeDefined();
      for (const s of machine.symptoms) expect(symptomIds.has(s), `${machine.id} → ${s}`).toBe(true);
      expect(machine.safety.hinglish && machine.safety.hi && machine.safety.en).toBeTruthy();
    }
    for (const part of trade.parts) expect(getPart(part.id), part.id).toBeDefined();
    for (const brand of trade.brands) expect(getBrand(brand.id), brand.id).toBeDefined();
    for (const s of trade.symptoms) expect(getSymptom(s.id), s.id).toBeDefined();
    const owner = new Map<string, string>();
    for (const [kind, list] of [['machine', trade.machines], ['part', trade.parts], ['brand', trade.brands]] as const) {
      for (const item of list) {
        for (const word of item.words) {
          const key = words(tokenize(word)).map((t) => t.norm).join(' ');
          const mine = `${kind}:${item.id}`;
          expect(owner.get(key) ?? mine, `"${word}" in ${id}`).toBe(mine);
          owner.set(key, mine);
        }
      }
    }
  });
});

describe('speech in each trade', () => {
  it.each([
    ['electronics', 'Samsung TV mein picture nahi aa rahi', { machine: 'tv', brand: 'samsung', symptoms: ['no_picture'] }],
    ['electronics', 'Dell laptop charge nahi ho raha', { machine: 'laptop', brand: 'dell', symptoms: ['not_charging'] }],
    ['electronics', 'laptop bahut garam ho raha hai', { machine: 'laptop', symptoms: ['overheating'] }],
    ['electronics', 'Sony TV ki screen par lines aa rahi hain', { machine: 'tv', brand: 'sony', symptoms: ['lines_on_screen'] }],
    ['mobile_computer', 'Redmi mobile ki screen toot gayi', { machine: 'mobile', brand: 'mi', symptoms: ['screen_damaged'] }],
    ['mobile_computer', 'phone hang ho raha hai', { machine: 'mobile', symptoms: ['hanging'] }],
    ['mobile_computer', 'mobile mein paani chala gaya', { machine: 'mobile', symptoms: ['water_damage'] }],
    ['mobile_computer', 'iphone ka touch kaam nahi kar raha', { machine: 'mobile', symptoms: ['touch_not_working'] }],
    ['automobile', 'Honda activa start nahi ho rahi', { machine: 'scooter', brand: 'honda', symptoms: ['not_starting'] }],
    ['automobile', 'bike ka brake nahi lag raha', { machine: 'bike', symptoms: ['brake_problem'] }],
    ['automobile', 'car se dhuan nikal raha hai', { machine: 'car', symptoms: ['smoke'] }],
    ['automobile', 'Hero bike ka average kam hai', { machine: 'bike', brand: 'hero', symptoms: ['low_mileage'] }],
    ['automobile', 'car se oil leak ho raha hai', { machine: 'car', symptoms: ['oil_leak'] }],
    ['automobile', 'bike, clutch plate badli, 800 rupaye', { machine: 'bike', fix: 'replace:clutch_plate', amount: 800 }],
    ['electrical', 'pankha dheere chal raha hai', { machine: 'fan', symptoms: ['slow_speed'] }],
    ['electrical', 'switchboard mein sparking ho rahi hai', { machine: 'switchboard', symptoms: ['sparking'] }],
    ['electrical', 'tubelight jhapak rahi hai', { machine: 'lighting', symptoms: ['light_flickering'] }],
    ['electrical', 'motor bahut garam ho rahi hai', { machine: 'electric_motor', symptoms: ['overheating'] }],
    ['plumbing', 'nal se paani tapak raha hai', { machine: 'tap', symptoms: ['water_leak'] }],
    ['plumbing', 'toilet ka flush kaam nahi kar raha', { machine: 'toilet', symptoms: ['flush_not_working'] }],
    ['plumbing', 'nali block ho gayi hai', { machine: 'drainage', symptoms: ['blocked'] }],
    ['plumbing', 'nal ka washer badla, 50 rupaye', { machine: 'tap', fix: 'replace:washer', amount: 50 }],
    ['plumbing', 'pump paani nahi utha raha', { machine: 'water_pump', symptoms: ['not_lifting'] }],
    ['ac_refrigeration', 'deep freezer thanda nahi kar raha', { machine: 'deep_freezer', symptoms: ['not_cooling'] }],
    ['general', 'LG microwave garam nahi ho raha', { machine: 'microwave', brand: 'lg', symptoms: ['not_heating'] }],
    ['general', 'nal se paani tapak raha hai', { machine: 'tap', symptoms: ['water_leak'] }],
  ] as const)('%s: "%s"', (trade, line, expected) => {
    expect(read({ trade }, line)).toMatchObject(expected);
  });

  it('a shop type does not read words of another trade as its equipment', () => {
    expect(read({ trade: 'automobile' }, 'microwave garam nahi ho raha').machine).toBeUndefined();
    expect(read({ trade: 'plumbing' }, 'bike start nahi ho rahi').machine).toBeUndefined();
  });
});

describe("a shop's own list", () => {
  const shop: Source = {
    trade: 'other',
    equipment: ['water_pump'],
    catalog: {
      machines: [{ id: 'cm_kiosk', name: 'Ticket kiosk', words: ['kiosk', 'ticket machine'] }],
      parts: [{ id: 'cp_roller', name: 'Paper roller', words: ['roller'] }],
      brands: [{ id: 'cb_zebra', name: 'Zebra', words: ['zebra'] }],
      faults: [{ id: 'cf_jam', name: 'Paper jam', words: ['kagaz atak gaya', 'paper atak gaya'] }],
    },
  };

  it('is read like the built-in one', () => {
    expect(read(shop, 'Zebra kiosk mein paper jam')).toMatchObject({ machine: 'cm_kiosk', brand: 'cb_zebra', symptoms: ['cf_jam'] });
    expect(read(shop, 'ticket machine mein kagaz atak gaya')).toMatchObject({ machine: 'cm_kiosk', symptoms: ['cf_jam'] });
    expect(read(shop, 'kiosk ka roller badla, 300 rupaye')).toMatchObject({ machine: 'cm_kiosk', fix: 'replace:cp_roller', amount: 300 });
    expect(read(shop, 'pump paani nahi utha raha')).toMatchObject({ machine: 'water_pump', symptoms: ['not_lifting'] });
  });

  it('names its own things in replies, and offers its own faults on its machines', () => {
    const trade = tradeOf(shop);
    expect(getMachine('cm_kiosk')?.label.en).toBe('Ticket kiosk');
    expect(trade.machines.find((m) => m.id === 'water_pump')?.symptoms).toContain('cf_jam');
    expect(trade.machines.find((m) => m.id === 'cm_kiosk')?.safety.en).toBe('Switch off the power before you start.');
  });

  it('only what the shop repairs is equipment', () => {
    expect(read(shop, 'nal se paani tapak raha hai').machine).toBeUndefined();
    // Another shop never sees this shop's additions.
    expect(read({ trade: 'other' }, 'Zebra kiosk mein paper jam')).toMatchObject({ machine: undefined, brand: undefined, symptoms: [] });
  });
});
