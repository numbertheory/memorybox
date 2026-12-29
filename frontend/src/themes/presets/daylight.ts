import type { ThemeDefinition } from '../types';

const daylight: ThemeDefinition = {
  id: 'daylight',
  name: 'Daylight',
  description: 'Crisp warm-white gallery built for neutral photo color accuracy.',
  mode: 'light',
  category: 'classic',
  order: 1,
  tokens: {
    bg: '#f7f7f8',
    surface: '#ffffff',
    surfaceSubtle: '#f0f1f4',
    surfaceHover: '#e9ebef',
    border: '#e3e5ea',
    borderStrong: '#cdd2dc',
    text: '#16181d',
    textMuted: '#606775',
    textSubtle: '#8b92a1',
    accent: '#2563eb',
    accentHover: '#1d4ed8',
    accentSoft: '#e8f0fe',
    accentText: '#ffffff',
    danger: '#dc2626',
    dangerHover: '#b91c1c',
    dangerSoft: '#fee2e2',
    success: '#15803d',
    successSoft: '#dcfce7',
    warning: '#b45309',
    warningSoft: '#fef3c7',
    headerBg: 'rgba(247, 247, 248, 0.86)',
    brandGradient: 'linear-gradient(135deg, #2563eb, #6366f1)',
    shadowSm: '0 1px 2px rgba(15, 23, 42, 0.05)',
    shadowMd: '0 8px 24px rgba(15, 23, 42, 0.08)',
  },
};

export default daylight;
