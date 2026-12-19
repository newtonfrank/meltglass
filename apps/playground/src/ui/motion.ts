import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce)';
const subscribe = (notify: () => void) => {
  const list = matchMedia(query);
  list.addEventListener('change', notify);
  return () => list.removeEventListener('change', notify);
};

/** False while rendering on the server, then the visitor's real preference. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
