import type { DB, Shop } from '../domain/types';

/**
 * Optional, non-secret settings the server can provide through environment
 * variables (see .env.example). The app runs without any of them.
 */
export interface RuntimeConfig {
  shopName?: string;
  upiId?: string;
  upiName?: string;
  /**
   * The server has a key for internet answers. Only this yes/no reaches the
   * page; the key itself stays on the server.
   */
  assist?: boolean;
  /** The server has a key for a speech-to-text service (Sarvam). Only the provider and model reach the page. */
  stt?: { provider: 'sarvam'; model: string };
  /** Spoken replies by Sarvam's natural voices, one per language (server/speak.mjs). */
  tts?: { provider: 'sarvam'; model: string };
  /** The server can send WhatsApp messages (WhatsApp Cloud API). Only the provider reaches the page. */
  messaging?: 'whatsapp';
  /** WhatsApp reports delivered / read / failed to the server's webhook, so the page can show them. */
  delivery?: boolean;
  /** The server keeps real shops (shops.mjs), reached with each shop's own key. */
  storage?: boolean;
  /** The server can look at photos (photos.mjs; the internet-answers key). */
  photos?: boolean;
  /** The server collects "Share your experience" stories for review (stories.mjs). */
  stories?: boolean;
}

declare global {
  interface Window {
    __VU_CONFIG__?: RuntimeConfig;
  }
}

export const DEFAULT_SHOP_NAME = 'Demo Appliance Repair';

export function runtimeConfig(): RuntimeConfig {
  if (typeof window === 'undefined') return {};
  const raw = window.__VU_CONFIG__ ?? {};
  const clean = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
  const stt = raw.stt && raw.stt.provider === 'sarvam' ? { provider: 'sarvam' as const, model: clean(raw.stt.model) ?? 'saaras:v4' } : undefined;
  const tts = raw.tts && raw.tts.provider === 'sarvam' ? { provider: 'sarvam' as const, model: clean(raw.tts.model) ?? 'bulbul:v4-flash' } : undefined;
  return { shopName: clean(raw.shopName), upiId: clean(raw.upiId), upiName: clean(raw.upiName), assist: raw.assist === true, stt, tts, messaging: raw.messaging === 'whatsapp' ? 'whatsapp' : undefined, delivery: raw.messaging === 'whatsapp' && raw.delivery === true, storage: raw.storage === true, photos: raw.photos === true, stories: raw.stories === true };
}

/** A UPI ID looks like name@bank. Anything else is treated as not set. */
export function isValidUpiId(value: string | undefined): value is string {
  return !!value && /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(value.trim());
}

export interface EffectiveShop extends Shop {
  /** Where the UPI ID came from, for the settings screen. */
  upiSource: 'settings' | 'server' | 'none';
}

/** What this device should use: its own settings first, then the server's, then defaults. */
export function shopOf(db: DB, config: RuntimeConfig = runtimeConfig()): EffectiveShop {
  // A real shop whose name is not in yet has none: no other shop's name is put on its bills.
  const name = db.shop.name?.trim() || config.shopName || (db.shop.demo ? DEFAULT_SHOP_NAME : '');
  const local = isValidUpiId(db.shop.upiId) ? db.shop.upiId.trim() : undefined;
  const server = isValidUpiId(config.upiId) ? config.upiId.trim() : undefined;
  const upiId = local ?? server;
  return {
    ...db.shop,
    name,
    upiId,
    upiName: upiId ? (local ? db.shop.upiName?.trim() : config.upiName) || name : undefined,
    upiSource: local ? 'settings' : server ? 'server' : 'none',
  };
}
