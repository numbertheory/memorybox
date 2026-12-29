import type { ThemeDefinition, ThemeTokens } from './types';

export const THEME_VARS_STORAGE_KEY = 'memorybox-theme-vars';
export const THEME_ID_STORAGE_KEY = 'memorybox-theme-id';
export const THEME_MODE_STORAGE_KEY = 'memorybox-theme';

const TOKEN_TO_CSS_VAR: Record<keyof ThemeTokens, string> = {
  bg: '--bg',
  surface: '--surface',
  surfaceSubtle: '--surface-subtle',
  surfaceHover: '--surface-hover',
  border: '--border',
  borderStrong: '--border-strong',
  text: '--text',
  textMuted: '--text-muted',
  textSubtle: '--text-subtle',
  accent: '--accent',
  accentHover: '--accent-hover',
  accentSoft: '--accent-soft',
  accentText: '--accent-text',
  danger: '--danger',
  dangerHover: '--danger-hover',
  dangerSoft: '--danger-soft',
  success: '--success',
  successSoft: '--success-soft',
  warning: '--warning',
  warningSoft: '--warning-soft',
  headerBg: '--header-bg',
  brandGradient: '--brand-gradient',
  shadowSm: '--shadow-sm',
  shadowMd: '--shadow-md',
};

export function applyTheme(theme: ThemeDefinition): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.mode);
  root.setAttribute('data-theme-id', theme.id);

  const cssVars: Record<string, string> = {};
  for (const [tokenKey, cssVar] of Object.entries(TOKEN_TO_CSS_VAR) as Array<
    [keyof ThemeTokens, string]
  >) {
    const value = theme.tokens[tokenKey];
    root.style.setProperty(cssVar, value);
    cssVars[cssVar] = value;
  }

  // Persist snapshot so index.html can paint exact colors before React boots (zero flash).
  try {
    window.localStorage.setItem(THEME_ID_STORAGE_KEY, theme.id);
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, theme.mode);
    window.localStorage.setItem(THEME_VARS_STORAGE_KEY, JSON.stringify(cssVars));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function getStoredThemeId(): string | null {
  try {
    return window.localStorage.getItem(THEME_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}
