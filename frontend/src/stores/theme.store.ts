import { create } from 'zustand';

export type ThemeName = 'light' | 'dark';

interface ThemeState {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'jizhang.theme';

/**
 * 主题状态：阶段 1 只搭骨架。
 *
 * 阶段 4 实现：
 *   - 把 theme 写入 AntD ConfigProvider 的 `algorithm`；
 *   - 主题切换写入 SessionStorage（REQUIREMENTS §5.5）；
 *   - 提供"暗色"与"亮色"两套 CSS 变量。
 */
export const useThemeStore = create<ThemeState>((set, get) => {
  const initial: ThemeName =
    (typeof window !== 'undefined' && (sessionStorage.getItem(STORAGE_KEY) as ThemeName | null)) ||
    'light';

  return {
    theme: initial,
    setTheme: (theme) => {
      sessionStorage.setItem(STORAGE_KEY, theme);
      set({ theme });
    },
    toggleTheme: () => {
      const next: ThemeName = get().theme === 'light' ? 'dark' : 'light';
      sessionStorage.setItem(STORAGE_KEY, next);
      set({ theme: next });
    },
  };
});
