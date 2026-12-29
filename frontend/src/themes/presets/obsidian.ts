import type { ThemeDefinition } from '../types';

const obsidian: ThemeDefinition = {
  id: 'obsidian',
  name: 'Obsidian',
  description: 'Deep neutral charcoal that keeps photos front and center at night.',
  mode: 'dark',
  category: 'classic',
  order: 2,
  tokens: {
    bg: '#0e1014',
    surface: '#161920',
    surfaceSubtle: '#1e222b',
    surfaceHover: '#272c38',
    border: '#262b36',
    borderStrong: '#394050',
    text: '#f1f3f7',
    textMuted: '#a0a8b8',
    textSubtle: '#6e7687',
    accent: '#60a5fa',
    accentHover: '#93c5fd',
    accentSoft: 'rgba(96, 165, 250, 0.14)',
    accentText: '#0b111e',
    danger: '#f87171',
    dangerHover: '#fca5a5',
    dangerSoft: 'rgba(248, 113, 113, 0.14)',
    success: '#4ade80',
    successSoft: 'rgba(74, 222, 128, 0.14)',
    warning: '#fbbf24',
    warningSoft: 'rgba(251, 191, 36, 0.14)',
    headerBg: 'rgba(14, 16, 20, 0.85)',
    brandGradient: 'linear-gradient(135deg, #60a5fa, #818cf8)',
    shadowSm: '0 1px 2px rgba(0, 0, 0, 0.25)',
    shadowMd: '0 12px 32px rgba(0, 0, 0, 0.4)',
  },
};

export default obsidian;
