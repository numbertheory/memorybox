import type { ThemeDefinition } from '../types';

const polaroidCream: ThemeDefinition = {
  id: 'polaroid-cream',
  name: 'Polaroid Cream',
  description: 'Instant-film cream border, soft espresso ink, and coral pop.',
  mode: 'light',
  category: 'creative',
  order: 11,
  tokens: {
    bg: '#f5f0e8',
    surface: '#fffdf9',
    surfaceSubtle: '#ebe4d8',
    surfaceHover: '#e1d7c7',
    border: '#dcd2c2',
    borderStrong: '#c5b8a4',
    text: '#2b2421',
    textMuted: '#685b54',
    textSubtle: '#918279',
    accent: '#d94f4f',
    accentHover: '#bd3b3b',
    accentSoft: 'rgba(217, 79, 79, 0.12)',
    accentText: '#fffdf9',
    danger: '#c92a2a',
    dangerHover: '#a61e1e',
    dangerSoft: 'rgba(201, 42, 42, 0.12)',
    success: '#2f7a5b',
    successSoft: 'rgba(47, 122, 91, 0.13)',
    warning: '#c47b14',
    warningSoft: 'rgba(196, 123, 20, 0.14)',
    headerBg: 'rgba(245, 240, 232, 0.88)',
    brandGradient: 'linear-gradient(135deg, #d94f4f, #e88f38)',
    shadowSm: '0 2px 6px rgba(43, 36, 33, 0.06)',
    shadowMd: '0 10px 28px rgba(43, 36, 33, 0.1)',
  },
};

export default polaroidCream;
