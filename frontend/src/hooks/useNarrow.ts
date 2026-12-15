import { useSyncExternalStore } from 'react';

/** Breakpoints describe layout space, not the device's user agent. */
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const phone = window.matchMedia('(max-width: 767px)');
const compact = window.matchMedia('(max-width: 1199px)');
const tablet = window.matchMedia('(min-width: 768px) and (max-width: 991px)');

function useMatches(media: MediaQueryList) {
  return useSyncExternalStore(
    (listener) => {
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    },
    () => media.matches,
  );
}
export const usePhone = () => useMatches(phone);
export const useTablet = () => useMatches(tablet);
export const useCompactList = () => useMatches(compact);
export const useReduceMotion = () => useMatches(motion);

const transparency = window.matchMedia('(prefers-reduced-transparency: reduce)');
export const useReducedTransparency = () => useMatches(transparency);
