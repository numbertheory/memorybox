import type { ThemeDefinition } from '../types';

const matchaPaper: ThemeDefinition = {
  id: 'matcha-paper',
  name: 'Matcha Paper',
  description: 'Handmade sage washi paper paired with botanical green and clay.',
  mode: 'light',
  category: 'creative',
  order: 8,
  tokens: {
    bg: '#f2f4ee',
    surface: '#fafbf7',
    surfaceSubtle: '#e6eadf',
    surfaceHover: '#dbe1d2',
    border: '#d3dac8',
    borderStrong: '#b6c1a5',
    text: '#1f2a1d',
    textMuted: '#4f5f4b',
    textSubtle: '#788873',
    accent: '#4a7c59',
    accentHover: '#3a6346',
    accentSoft: 'rgba(74, 124, 89, 0.14)',
    accentText: '#f7faf5',
    danger: '#b84a39',
    dangerHover: '#96392a',
    dangerSoft: 'rgba(184, 74, 57, 0.12)',
    success: '#3f7a44',
    successSoft: 'rgba(63, 122, 68, 0.14)',
    warning: '#b37a22',
    warningSoft: 'rgba(179, 122, 34, 0.14)',
    headerBg: 'rgba(242, 244, 238, 0.88)',
    brandGradient: 'linear-gradient(135deg, #4a7c59, #84a98c)',
    shadowSm: '0 1px 2px rgba(31, 42, 29, 0.06)',
    shadowMd: '0 8px 24px rgba(31, 42, 29, 0.1)',
  },
};

export default matchaPaper;
