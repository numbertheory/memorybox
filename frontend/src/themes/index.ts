import type { ThemeDefinition } from './types';

export type { ThemeDefinition, ThemeMode, ThemeTokens } from './types';
export { applyTheme, getStoredThemeId } from './applyTheme';

export const DEFAULT_LIGHT_THEME_ID = 'daylight';
export const DEFAULT_DARK_THEME_ID = 'obsidian';

/**
 * Auto-discover every theme file inside `./presets/*.ts`.
 *
 * To add a new custom theme:
 *   1. Copy any file in `frontend/src/themes/presets/` (or see `README.md` here).
 *   2. Give it a unique `id`, `name`, `mode`, and color `tokens`.
 *   3. Save! It will automatically show up in `/settings` — no other files need editing.
 */
const presetModules = import.meta.glob<{ default?: ThemeDefinition }>(
  './presets/*.ts',
  { eager: true },
);

const loaded: ThemeDefinition[] = [];
const seenIds = new Set<string>();

for (const [path, mod] of Object.entries(presetModules)) {
  const theme = mod.default;
  if (!theme || !theme.id || !theme.tokens) {
    console.warn(`[MemoryBox themes] Skipping invalid preset at ${path}`);
    continue;
  }
  if (seenIds.has(theme.id)) {
    console.warn(`[MemoryBox themes] Duplicate theme id "${theme.id}" in ${path}`);
    continue;
  }
  seenIds.add(theme.id);
  loaded.push(theme);
}

export const THEMES: ThemeDefinition[] = loaded.sort((a, b) => {
  const orderA = a.order ?? 100;
  const orderB = b.order ?? 100;
  if (orderA !== orderB) return orderA - orderB;
  return a.name.localeCompare(b.name);
});

const themeMap = new Map<string, ThemeDefinition>(THEMES.map((t) => [t.id, t]));

export function getThemeById(id: string | null | undefined): ThemeDefinition {
  if (id && themeMap.has(id)) {
    return themeMap.get(id)!;
  }
  return (
    themeMap.get(DEFAULT_LIGHT_THEME_ID) ??
    THEMES[0]
  );
}

export function getFallbackTheme(mode: 'light' | 'dark'): ThemeDefinition {
  const preferred = mode === 'dark' ? DEFAULT_DARK_THEME_ID : DEFAULT_LIGHT_THEME_ID;
  return themeMap.get(preferred) ?? THEMES.find((t) => t.mode === mode) ?? THEMES[0];
}
