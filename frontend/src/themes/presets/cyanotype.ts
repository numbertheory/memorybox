import type { ThemeDefinition } from '../types';

const cyanotype: ThemeDefinition = {
  id: 'cyanotype',
  name: 'Cyanotype',
  description: 'Sun-printed archival blueprint tones with crisp Prussian blue.',
  mode: 'light',
  category: 'creative',
  order: 9,
  tokens: {
    bg: '#eef4fa',
    surface: '#f9fcff',
    surfaceSubtle: '#e1ecf6',
    surfaceHover: '#d3e3f2',
    border: '#c7daec',
    borderStrong: '#a2c1de',
    text: '#10253f',
    textMuted: '#3f5f82',
    textSubtle: '#6c89aa',
    accent: '#0b4f8a',
    accentHover: '#083c6a',
    accentSoft: 'rgba(11, 79, 138, 0.12)',
    accentText: '#f4f9ff',
    danger: '#c23648',
    dangerHover: '#9e2636',
    dangerSoft: 'rgba(194, 54, 72, 0.12)',
    success: '#17756a',
    successSoft: 'rgba(23, 117, 106, 0.13)',
    warning: '#b36b12',
    warningSoft: 'rgba(179, 107, 18, 0.14)',
    headerBg: 'rgba(238, 244, 250, 0.88)',
    brandGradient: 'linear-gradient(135deg, #0b4f8a, #2180c2)',
    shadowSm: '0 1px 2px rgba(16, 37, 63, 0.06)',
    shadowMd: '0 10px 24px rgba(16, 37, 63, 0.1)',
  },
};

export default cyanotype;
