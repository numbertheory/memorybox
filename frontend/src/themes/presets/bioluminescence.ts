import type { ThemeDefinition } from '../types';

const bioluminescence: ThemeDefinition = {
  id: 'bioluminescence',
  name: 'Bioluminescence',
  description: 'Abyssal midnight ocean illuminated by soft seafoam teal.',
  mode: 'dark',
  category: 'creative',
  order: 12,
  tokens: {
    bg: '#07131a',
    surface: '#0d1f29',
    surfaceSubtle: '#142c38',
    surfaceHover: '#1b3a4a',
    border: '#1d3c4d',
    borderStrong: '#2c586f',
    text: '#e3f6f8',
    textMuted: '#99c2cc',
    textSubtle: '#628e9b',
    accent: '#2dd4bf',
    accentHover: '#5eead4',
    accentSoft: 'rgba(45, 212, 191, 0.16)',
    accentText: '#04201c',
    danger: '#fb7185',
    dangerHover: '#fda4af',
    dangerSoft: 'rgba(251, 113, 133, 0.16)',
    success: '#4ade80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    warning: '#fcd34d',
    warningSoft: 'rgba(252, 211, 77, 0.15)',
    headerBg: 'rgba(7, 19, 26, 0.86)',
    brandGradient: 'linear-gradient(135deg, #2dd4bf, #38bdf8)',
    shadowSm: '0 1px 3px rgba(0, 0, 0, 0.35)',
    shadowMd: '0 12px 32px rgba(0, 0, 0, 0.5)',
  },
};

export default bioluminescence;
