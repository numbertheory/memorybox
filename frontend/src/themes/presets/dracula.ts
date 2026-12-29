import type { ThemeDefinition } from '../types';

const dracula: ThemeDefinition = {
  id: 'dracula',
  name: 'Dracula',
  description: 'Deep plum night sky accented with crisp violet and rose.',
  mode: 'dark',
  category: 'classic',
  order: 6,
  tokens: {
    bg: '#1e1f29',
    surface: '#282a36',
    surfaceSubtle: '#343746',
    surfaceHover: '#414558',
    border: '#3e4256',
    borderStrong: '#5b617d',
    text: '#f8f8f2',
    textMuted: '#c5c9dc',
    textSubtle: '#8c94b4',
    accent: '#ff79c6',
    accentHover: '#ff98d4',
    accentSoft: 'rgba(255, 121, 198, 0.16)',
    accentText: '#21131f',
    danger: '#ff5555',
    dangerHover: '#ff7777',
    dangerSoft: 'rgba(255, 85, 85, 0.16)',
    success: '#50fa7b',
    successSoft: 'rgba(80, 250, 123, 0.14)',
    warning: '#f1fa8c',
    warningSoft: 'rgba(241, 250, 140, 0.14)',
    headerBg: 'rgba(30, 31, 41, 0.88)',
    brandGradient: 'linear-gradient(135deg, #bd93f9, #ff79c6)',
    shadowSm: '0 1px 2px rgba(0, 0, 0, 0.3)',
    shadowMd: '0 12px 32px rgba(0, 0, 0, 0.45)',
  },
};

export default dracula;
