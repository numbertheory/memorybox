import type { ThemeDefinition } from '../types';

const catppuccinMocha: ThemeDefinition = {
  id: 'catppuccin-mocha',
  name: 'Mocha',
  description: 'Soft velvet dark palette with gentle lavender and pastel accents.',
  mode: 'dark',
  category: 'classic',
  order: 5,
  tokens: {
    bg: '#1e1e2e',
    surface: '#252538',
    surfaceSubtle: '#313244',
    surfaceHover: '#3d3f54',
    border: '#3b3d54',
    borderStrong: '#585b70',
    text: '#cdd6f4',
    textMuted: '#a6adc8',
    textSubtle: '#7f849c',
    accent: '#cba6f7',
    accentHover: '#ddc2ff',
    accentSoft: 'rgba(203, 166, 247, 0.16)',
    accentText: '#1b1429',
    danger: '#f38ba8',
    dangerHover: '#f7a5bd',
    dangerSoft: 'rgba(243, 139, 168, 0.16)',
    success: '#a6e3a1',
    successSoft: 'rgba(166, 227, 161, 0.16)',
    warning: '#f9e2af',
    warningSoft: 'rgba(249, 226, 175, 0.16)',
    headerBg: 'rgba(30, 30, 46, 0.86)',
    brandGradient: 'linear-gradient(135deg, #cba6f7, #89b4fa)',
    shadowSm: '0 1px 2px rgba(10, 10, 18, 0.3)',
    shadowMd: '0 12px 30px rgba(10, 10, 18, 0.42)',
  },
};

export default catppuccinMocha;
