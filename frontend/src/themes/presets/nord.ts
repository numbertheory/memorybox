import type { ThemeDefinition } from '../types';

const nord: ThemeDefinition = {
  id: 'nord',
  name: 'Nord',
  description: 'Arctic blue-gray calm inspired by the classic polar palette.',
  mode: 'dark',
  category: 'classic',
  order: 3,
  tokens: {
    bg: '#2e3440',
    surface: '#3b4252',
    surfaceSubtle: '#434c5e',
    surfaceHover: '#4c566a',
    border: '#4c566a',
    borderStrong: '#616e88',
    text: '#eceff4',
    textMuted: '#d8dee9',
    textSubtle: '#9aa5b8',
    accent: '#88c0d0',
    accentHover: '#8fbcbb',
    accentSoft: 'rgba(136, 192, 208, 0.18)',
    accentText: '#1e242e',
    danger: '#bf616a',
    dangerHover: '#d0747d',
    dangerSoft: 'rgba(191, 97, 106, 0.22)',
    success: '#a3be8c',
    successSoft: 'rgba(163, 190, 140, 0.18)',
    warning: '#ebcb8b',
    warningSoft: 'rgba(235, 203, 139, 0.18)',
    headerBg: 'rgba(46, 52, 64, 0.88)',
    brandGradient: 'linear-gradient(135deg, #88c0d0, #5e81ac)',
    shadowSm: '0 1px 2px rgba(15, 20, 28, 0.25)',
    shadowMd: '0 12px 28px rgba(15, 20, 28, 0.35)',
  },
};

export default nord;
