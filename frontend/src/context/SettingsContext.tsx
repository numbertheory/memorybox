import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getSettings, updateSettings } from '../api';
import {
  applyTheme,
  DEFAULT_DARK_THEME_ID,
  DEFAULT_LIGHT_THEME_ID,
  getFallbackTheme,
  getStoredThemeId,
  getThemeById,
  type ThemeDefinition,
} from '../themes';
import type { AppSettings } from '../types';

const SETTINGS_CACHE_KEY = 'memorybox-settings';

const DEFAULT_SETTINGS: AppSettings = {
  theme: DEFAULT_LIGHT_THEME_ID,
  preferred_light_theme: DEFAULT_LIGHT_THEME_ID,
  preferred_dark_theme: DEFAULT_DARK_THEME_ID,
  search_layout: 'grid',
  show_filenames: true,
  confirm_delete: true,
  reduced_motion: false,
};

function readInitialSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
  } catch {
    // ignore malformed cache
  }
  const storedId = getStoredThemeId();
  if (storedId) {
    return { ...DEFAULT_SETTINGS, theme: storedId };
  }
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    ...DEFAULT_SETTINGS,
    theme: prefersDark ? DEFAULT_DARK_THEME_ID : DEFAULT_LIGHT_THEME_ID,
  };
}

function writeSettingsCache(settings: AppSettings) {
  try {
    window.localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

interface SettingsContextValue {
  settings: AppSettings;
  activeTheme: ThemeDefinition;
  saving: boolean;
  updatePreferences: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  selectTheme: (themeId: string) => Promise<void>;
  toggleLightDark: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(readInitialSettings);
  const [saving, setSaving] = useState(false);

  const activeTheme = useMemo(() => getThemeById(settings.theme), [settings.theme]);

  // Apply theme CSS variables and motion preference immediately on change.
  useEffect(() => {
    applyTheme(activeTheme);
    document.documentElement.setAttribute(
      'data-reduced-motion',
      settings.reduced_motion ? 'true' : 'false',
    );
    writeSettingsCache(settings);
  }, [activeTheme, settings]);

  // Hydrate persisted settings from Postgres backend on mount.
  useEffect(() => {
    let active = true;
    getSettings()
      .then((serverSettings) => {
        if (!active) return;
        setSettings((prev) => ({ ...prev, ...serverSettings }));
      })
      .catch(() => {
        // Keep local cache if backend is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<AppSettings>) => {
    // Optimistically apply immediately so UI feels snappy.
    setSettings((prev) => ({ ...prev, ...patch }));
    setSaving(true);
    try {
      const saved = await updateSettings(patch);
      setSettings(saved);
      return saved;
    } finally {
      setSaving(false);
    }
  }, []);

  const selectTheme = useCallback(
    async (themeId: string) => {
      const chosen = getThemeById(themeId);
      const patch: Partial<AppSettings> = { theme: chosen.id };
      if (chosen.mode === 'light') {
        patch.preferred_light_theme = chosen.id;
      } else {
        patch.preferred_dark_theme = chosen.id;
      }
      await updatePreferences(patch);
    },
    [updatePreferences],
  );

  const toggleLightDark = useCallback(async () => {
    const nextMode = activeTheme.mode === 'light' ? 'dark' : 'light';
    const preferredId =
      nextMode === 'dark' ? settings.preferred_dark_theme : settings.preferred_light_theme;
    const candidate = getThemeById(preferredId);
    const target = candidate.mode === nextMode ? candidate : getFallbackTheme(nextMode);
    await updatePreferences({ theme: target.id });
  }, [activeTheme.mode, settings.preferred_dark_theme, settings.preferred_light_theme, updatePreferences]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      activeTheme,
      saving,
      updatePreferences,
      selectTheme,
      toggleLightDark,
    }),
    [settings, activeTheme, saving, updatePreferences, selectTheme, toggleLightDark],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
