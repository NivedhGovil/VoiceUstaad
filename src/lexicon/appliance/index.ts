import type { Trade } from '../types';
import { actions } from './actions';
import { brands } from './brands';
import { concepts } from './concepts';
import { machines } from './machines';
import { parts } from './parts';
import { symptoms } from './symptoms';

/** Built-in word list for the appliance repair trade. */
export const applianceTrade: Trade = {
  id: 'appliance',
  label: { hinglish: 'Appliance repair', hi: 'अप्लायंस रिपेयर', en: 'Appliance repair' },
  machines,
  brands,
  parts,
  symptoms,
  concepts,
  actions,
};
