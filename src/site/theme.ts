export type ThemeMode = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

const KEY = 'moody-theme';
const MODES: ThemeMode[] = ['system', 'light', 'dark'];
const query = matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<(theme: Theme) => void>();

function stored(): ThemeMode {
  try {
    const value = localStorage.getItem(KEY);
    return MODES.includes(value as ThemeMode) ? (value as ThemeMode) : 'system';
  } catch {
    return 'system';
  }
}

let mode: ThemeMode = stored();

export const themeMode = () => mode;
export const resolvedTheme = (): Theme => (mode === 'system' ? (query.matches ? 'dark' : 'light') : mode);

function apply(): void {
  const root = document.documentElement;
  const theme = resolvedTheme();
  root.dataset.theme = theme;
  root.dataset.themeMode = mode;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0a0c' : '#ece7dc');
  listeners.forEach((listener) => listener(theme));
}

export function setThemeMode(next: ThemeMode): void {
  mode = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // storage can be unavailable in private windows; the choice still applies for this visit
  }
  apply();
}

export function cycleThemeMode(): ThemeMode {
  setThemeMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  return mode;
}

export function onTheme(listener: (theme: Theme) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

query.addEventListener('change', () => {
  if (mode === 'system') apply();
});

apply();

// Theme tokens read back from CSS, for canvas and WebGL drawing.
export function themeColors(): { ink: string; paper: string } {
  const styles = getComputedStyle(document.documentElement);
  return {
    ink: styles.getPropertyValue('--ink').trim() || '#f4f1ea',
    paper: styles.getPropertyValue('--paper').trim() || '#0d0c0e',
  };
}
