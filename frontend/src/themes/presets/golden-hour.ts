import type { ThemeDefinition } from '../types';

const goldenHour: ThemeDefinition = {
  id: 'golden-hour',
  name: 'Golden Hour',
  description: 'Sun-baked linen canvas with warm honey-amber highlights.',
  mode: 'light',
  category: 'creative',
  order: 10,
  tokens: {
    bg: '#f9f2e7',
    surface: '#fffaf2',
    surfaceSubtle: '#f1e5d3',
    surfaceHover: '#e8d8bf',
    border: '#e2cfb2',
    borderStrong: '#ceb48e',
    text: '#2d2116',
    textMuted: '#69533d',
    textSubtle: '#947c62',
    accent: '#c46a1f',
    accentHover: '#a45414',
    accentSoft: 'rgba(196, 106, 31, 0.14)',
    accentText: '#fffaf2',
    danger: '#b9382c',
    dangerHover: '#962920',
    dangerSoft: 'rgba(185, 56, 44, 0.12)',
    success: '#4d7c3f',
    successSoft: 'rgba(77, 124, 63, 0.14)',
    warning: '#b36b00',
    warningSoft: 'rgba(179, 107, 0, 0.15)',
    headerBg: 'rgba(249, 242, 231, 0.88)',
    brandGradient: 'linear-gradient(135deg, #d97706, #c2410c)',
    shadowSm: '0 1px 2px rgba(45, 33, 22, 0.06)',
    shadowMd: '0 10px 26px rgba(45, 33, 22, 0.1)',
  },
};

export default goldenHour;
