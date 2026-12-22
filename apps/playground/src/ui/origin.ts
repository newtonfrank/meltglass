import { useSyncExternalStore } from 'react';

/** The address of this site, for commands that have to work from someone's terminal. */
export const useOrigin = () => useSyncExternalStore(() => () => {}, () => location.origin, () => import.meta.env.VITE_SITE_URL ?? '');
