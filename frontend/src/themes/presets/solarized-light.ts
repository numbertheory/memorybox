import type { ThemeDefinition } from '../types';

const solarizedLight: ThemeDefinition = {
  id: 'solarized-light',
  name: 'Solarized Light',
  description: 'Balanced warm cream parchment with calm archival contrast.',
  mode: 'light',
  category: 'classic',
  order: 4,
  tokens: {
    bg: '#fdf6e3',
    surface: '#fffbf0',
    surfaceSubtle: '#eee8d5',
    surfaceHover: '#e5dec8',
    border: '#dfd7be',
    borderStrong: '#c7bda0',
    text: '#073642',
    textMuted: '#586e75',
    textSubtle: '#839496',
    accent: '#268bd2',
    accentHover: '#1b6fa8',
    accentSoft: 'rgba(38, 139, 210, 0.12)',
    accentText: '#fdf6e3',
    danger: '#dc322f',
    dangerHover: '#b82522',
    dangerSoft: 'rgba(220, 50, 47, 0.12)',
    success: '#6c8a00',
    successSoft: 'rgba(133, 153, 0, 0.14)',
    warning: '#b58900',
    warningSoft: 'rgba(181, 137, 0, 0.14)',
    headerBg: 'rgba(253, 246, 227, 0.88)',
    brandGradient: 'linear-gradient(135deg, #268bd2, #2aa198)',
    shadowSm: '0 1px 2px rgba(7, 54, 66, 0.06)',
    shadowMd: '0 8px 24px rgba(7, 54, 66, 0.1)',
  },
};

export default solarizedLight;
