import { useSyncExternalStore } from 'react';

/** Wide enough for a side panel next to the conversation (tablet landscape and desktop). */
export const WIDE_QUERY = '(min-width: 1100px)';

function subscribe(listener: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const media = window.matchMedia(WIDE_QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const read = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.(WIDE_QUERY).matches;

export function useWide(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
