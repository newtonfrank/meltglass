import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const dark = '(prefers-color-scheme: dark)';
const CHANGE = 'themechange';

// Every page sets `data-theme` from storage in its head, before the first paint.
const isDark = () => {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === 'dark' : matchMedia(dark).matches;
};
/** Keeps other open tabs on the same theme. */
const follow = (event: StorageEvent) => {
  if (event.key !== 'theme') return;
  if (event.newValue) document.documentElement.dataset.theme = event.newValue;
  else delete document.documentElement.dataset.theme;
  dispatchEvent(new Event(CHANGE));
};
const subscribe = (notify: () => void) => {
  const system = matchMedia(dark);
  system.addEventListener('change', notify);
  addEventListener(CHANGE, notify);
  addEventListener('storage', follow);
  return () => {
    system.removeEventListener('change', notify);
    removeEventListener(CHANGE, notify);
    removeEventListener('storage', follow);
  };
};

/** True when the page is showing its dark theme. False while rendering on the server. */
export const useDark = () => useSyncExternalStore(subscribe, isDark, () => false);

export function ThemeToggle() {
  const on = useDark();
  const toggle = () => {
    const next = on ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* Private windows may refuse; the choice lasts for this page. */ }
    dispatchEvent(new Event(CHANGE));
  };
  return (
    <button type="button" className="icon-button" aria-label="Dark theme" aria-pressed={on} onClick={toggle}>
      {on ? <Moon aria-hidden /> : <Sun aria-hidden />}
    </button>
  );
}
