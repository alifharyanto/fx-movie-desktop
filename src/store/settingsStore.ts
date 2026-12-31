import { create } from 'zustand';
import { type AppLanguage, translations } from '@/i18n/translations';
import { apiGet, apiPut, getStoredAccessToken } from '@/services/api';

export type ThemeMode = 'dark' | 'light';

const SETTINGS_KEY = '@fxmovie-desktop/settings';

interface PersistedSettings {
  language?: AppLanguage;
  theme?: ThemeMode;
  heroAutoRotate?: boolean;
  liquidGlassEnabled?: boolean;
}

function loadSettings(): PersistedSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    return raw ? (JSON.parse(raw) as PersistedSettings) : {};
  } catch {
    return {};
  }
}

function saveSettings(s: PersistedSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Abaikan
  }
}

function applyRootClasses(theme: ThemeMode, liquidGlassEnabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('fx-liquid-glass', liquidGlassEnabled);
}

interface SettingsState {
  language: AppLanguage;
  theme: ThemeMode;
  heroAutoRotate: boolean;
  liquidGlassEnabled: boolean;
  syncSettingsFromServer: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: ThemeMode) => void;
  setHeroAutoRotate: (value: boolean) => void;
  setLiquidGlassEnabled: (value: boolean) => void;
}

function pushSettingsToServer(patch: {
  language?: AppLanguage;
  theme?: ThemeMode;
  heroAutoRotate?: boolean;
}) {
  if (!getStoredAccessToken()) return;
  void apiPut('/movies/me/settings', patch).catch(() => {});
}

const initial = loadSettings();
const initialTheme: ThemeMode = initial.theme === 'light' ? 'light' : 'dark';
const initialGlass = Boolean(initial.liquidGlassEnabled);
applyRootClasses(initialTheme, initialGlass);

export const useSettingsStore = create<SettingsState>((set, get) => ({
  language: initial.language === 'en' ? 'en' : 'id',
  theme: initialTheme,
  heroAutoRotate: initial.heroAutoRotate ?? true,
  liquidGlassEnabled: initialGlass,

  syncSettingsFromServer: async () => {
    try {
      const { data } = await apiGet<{
        settings: {
          language: AppLanguage;
          theme: ThemeMode;
          heroAutoRotate: boolean;
        };
      }>('/movies/me/settings');
      if (data.settings) {
        const curGlass = get().liquidGlassEnabled;
        const next = {
          language: data.settings.language === 'en' ? ('en' as const) : ('id' as const),
          theme: data.settings.theme === 'light' ? ('light' as const) : ('dark' as const),
          heroAutoRotate: Boolean(data.settings.heroAutoRotate),
          liquidGlassEnabled: curGlass,
        };
        set(next);
        applyRootClasses(next.theme, next.liquidGlassEnabled);
        saveSettings(next);
      }
    } catch {
      // Tetap gunakan cache lokal saat offline
    }
  },

  setLanguage: (language) => {
    set({ language });
    saveSettings({ ...get(), language });
    pushSettingsToServer({ language });
  },
  setTheme: (theme) => {
    set({ theme });
    applyRootClasses(theme, get().liquidGlassEnabled);
    saveSettings({ ...get(), theme });
    pushSettingsToServer({ theme });
  },
  setHeroAutoRotate: (heroAutoRotate) => {
    set({ heroAutoRotate });
    saveSettings({ ...get(), heroAutoRotate });
    pushSettingsToServer({ heroAutoRotate });
  },
  setLiquidGlassEnabled: (liquidGlassEnabled) => {
    set({ liquidGlassEnabled });
    applyRootClasses(get().theme, liquidGlassEnabled);
    saveSettings({ ...get(), liquidGlassEnabled });
  },
}));

export function useT() {
  const language = useSettingsStore((s) => s.language);
  return translations[language];
}
