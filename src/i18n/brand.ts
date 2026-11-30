import type { Lang } from '../domain/types';

/**
 * The product's name. It is a name, so it is never translated ("Voice Master"
 * would be wrong): it is only written in each language's own script.
 */
export const BRAND: Record<Lang, string> = {
  hinglish: 'Voice Ustaad',
  en: 'Voice Ustaad',
  hi: 'वॉइस उस्ताद',
  gu: 'વૉઇસ ઉસ્તાદ',
  mr: 'व्हॉइस उस्ताद',
  kn: 'ವಾಯ್ಸ್ ಉಸ್ತಾದ್',
};

export const brandName = (lang: Lang): string => BRAND[lang] ?? BRAND.en;
