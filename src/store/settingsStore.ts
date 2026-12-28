import { create } from 'zustand';
import { type AppLanguage, translations } from '@/i18n/translations';
import { apiGet, apiPut, getStoredAccessToken } from '@/services/api';

export type ThemeMode = 'dark' | 'light';

const SETTINGS_KEY = '@fxmovie-desktop/settings';

interface PersistedSettings {
  language?: AppLanguage;
  theme?: ThemeMode;
  heroAutoRotate?: boolean;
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

interface SettingsState {
  language: AppLanguage;
  theme: ThemeMode;
  heroAutoRotate: boolean;
  syncSettingsFromServer: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: ThemeMode) => void;
  setHeroAutoRotate: (value: boolean) => void;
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
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('dark', initial.theme !== 'light');
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  language: initial.language === 'en' ? 'en' : 'id',
  theme: initial.theme === 'light' ? 'light' : 'dark',
  heroAutoRotate: initial.heroAutoRotate ?? true,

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
        const next = {
          language: data.settings.language === 'en' ? 'en' as const : 'id' as const,
          theme: data.settings.theme === 'light' ? 'light' as const : 'dark' as const,
          heroAutoRotate: Boolean(data.settings.heroAutoRotate),
        };
        set(next);
        document.documentElement.classList.toggle('dark', next.theme === 'dark');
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
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveSettings({ ...get(), theme });
    pushSettingsToServer({ theme });
  },
  setHeroAutoRotate: (heroAutoRotate) => {
    set({ heroAutoRotate });
    saveSettings({ ...get(), heroAutoRotate });
    pushSettingsToServer({ heroAutoRotate });
  },
}));

export function useT() {
  const language = useSettingsStore((s) => s.language);
  return translations[language];
}
