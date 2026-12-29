import type { ThemeDefinition } from '../types';

const redDarkroom: ThemeDefinition = {
  id: 'red-darkroom',
  name: 'Red Darkroom',
  description: 'Analog film lab safelight — matte black with warm crimson glow.',
  mode: 'dark',
  category: 'creative',
  order: 7,
  tokens: {
    bg: '#0c0808',
    surface: '#160d0e',
    surfaceSubtle: '#221315',
    surfaceHover: '#2e191c',
    border: '#341a1d',
    borderStrong: '#54272c',
    text: '#f5e1df',
    textMuted: '#c79a96',
    textSubtle: '#8f625e',
    accent: '#e04f4f',
    accentHover: '#ef6b6b',
    accentSoft: 'rgba(224, 79, 79, 0.18)',
    accentText: '#140606',
    danger: '#ff6b6b',
    dangerHover: '#ff8a8a',
    dangerSoft: 'rgba(255, 107, 107, 0.2)',
    success: '#d99b66',
    successSoft: 'rgba(217, 155, 102, 0.16)',
    warning: '#f2b880',
    warningSoft: 'rgba(242, 184, 128, 0.16)',
    headerBg: 'rgba(12, 8, 8, 0.88)',
    brandGradient: 'linear-gradient(135deg, #c92a2a, #e8590c)',
    shadowSm: '0 1px 3px rgba(0, 0, 0, 0.45)',
    shadowMd: '0 12px 32px rgba(0, 0, 0, 0.6)',
  },
};

export default redDarkroom;
