/**
 * Every MemoryBox theme exports a single `ThemeDefinition` object from its own file
 * inside `frontend/src/themes/presets/`.
 *
 * Themes are auto-discovered at build time by `frontend/src/themes/index.ts`.
 * No backend changes or central registration list edits are required!
 */

export type ThemeMode = 'light' | 'dark';

export interface ThemeTokens {
  /** Page canvas background */
  bg: string;
  /** Primary card / panel surface */
  surface: string;
  /** Recessed surface (chips, image backdrops, inputs) */
  surfaceSubtle: string;
  /** Hover surface for subtle buttons */
  surfaceHover: string;
  /** Standard hairline border */
  border: string;
  /** Emphasized border on hover or focus */
  borderStrong: string;
  /** Primary body text */
  text: string;
  /** Secondary labels and descriptions */
  textMuted: string;
  /** Tertiary metadata and timestamps */
  textSubtle: string;
  /** Primary action / active highlight color */
  accent: string;
  /** Hover state for primary actions */
  accentHover: string;
  /** Soft translucent / tinted accent fill */
  accentSoft: string;
  /** Text color rendered on top of `accent` */
  accentText: string;
  /** Destructive action color */
  danger: string;
  /** Destructive hover color */
  dangerHover: string;
  /** Soft background for delete confirmations / error banners */
  dangerSoft: string;
  /** Success state color */
  success: string;
  /** Soft success background */
  successSoft: string;
  /** Warning state color */
  warning: string;
  /** Soft warning background */
  warningSoft: string;
  /** Translucent sticky header background */
  headerBg: string;
  /** CSS gradient for the MemoryBox brand mark */
  brandGradient: string;
  /** Subtle card elevation shadow */
  shadowSm: string;
  /** Hover / popover elevation shadow */
  shadowMd: string;
}

export interface ThemeDefinition {
  /**
   * Unique slug ID persisted in Postgres settings.
   * Use lowercase letters, digits, hyphens, or underscores (max 64 chars).
   */
  id: string;
  /** Display name shown on the Settings page */
  name: string;
  /** Short one-line description shown below the theme name */
  description: string;
  /** Controls browser `color-scheme` and Light/Dark filter grouping */
  mode: ThemeMode;
  /** Category shown on the Settings page */
  category?: 'classic' | 'creative' | 'custom';
  /** Optional creator credit for forked/community themes */
  author?: string;
  /** Lower numbers appear first within the theme picker */
  order?: number;
  /** Color and surface tokens applied to `:root` CSS variables */
  tokens: ThemeTokens;
}
