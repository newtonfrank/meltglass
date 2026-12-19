import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const dark = '(prefers-color-scheme: dark)';
const CHANGE = 'themechange';

// Every page sets `data-theme` from storage in its head, before the first paint.
const isDark = () => {
  const chosen = document.documentElement.dataset.theme;
  return chosen ? chosen === 'dark' : matchMedia(dark).matches;
};
const subscribe = (notify: () => void) => {
  const system = matchMedia(dark);
  system.addEventListener('change', notify);
  addEventListener(CHANGE, notify);
  return () => {
    system.removeEventListener('change', notify);
    removeEventListener(CHANGE, notify);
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
