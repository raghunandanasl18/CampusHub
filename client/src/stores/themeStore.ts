import { create } from 'zustand';

interface ThemeState {
  isDark: boolean;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const stored = typeof window !== 'undefined' ? localStorage.getItem('campushub-theme') : null;
  const initialDark = stored === 'dark';
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', initialDark);
  }
  return {
    isDark: initialDark,
    toggle: () => {
      const next = !get().isDark;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('campushub-theme', next ? 'dark' : 'light');
      set({ isDark: next });
    },
  };
});
