import { create } from 'zustand';

export type ThemeName = 'light' | 'dark';
interface ThemeState {
  theme: ThemeName;
  clarity: number;
  reduceTransparency: boolean;
  setTheme: (value: ThemeName) => void;
  toggleTheme: () => void;
  setClarity: (value: number) => void;
  setReduceTransparency: (value: boolean) => void;
}

// Keep the original tab-scoped theme key. Appearance is never written to the ledger API.
function read(key: string) {
  try {
    return sessionStorage.getItem(`jizhang.${key}`);
  } catch {
    return null;
  }
}
function store(key: string, value: string | number | boolean) {
  try {
    sessionStorage.setItem(`jizhang.${key}`, String(value));
  } catch {
    /* Private browsing: use the in-memory selection. */
  }
}
function clamp(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 60;
}
export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: read('theme') === 'dark' ? 'dark' : 'light',
  clarity: clamp(Number(read('clarity') ?? 60)),
  reduceTransparency: read('solid') === 'true',
  setTheme(theme) {
    store('theme', theme);
    set({ theme });
  },
  toggleTheme() {
    get().setTheme(get().theme === 'light' ? 'dark' : 'light');
  },
  setClarity(value) {
    const clarity = clamp(value);
    store('clarity', clarity);
    set({ clarity });
  },
  setReduceTransparency(reduceTransparency) {
    store('solid', reduceTransparency);
    set({ reduceTransparency });
  },
}));
