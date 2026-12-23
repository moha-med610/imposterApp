export const palette = {
  background: '#111322',
  backgroundDeep: '#0B0D18',
  surface: '#1C2038',
  surfaceElevated: '#252A48',
  surfaceHighlight: '#2E3458',

  primaryPurple: '#8B5CF6',
  primaryViolet: '#7C5CFC',
  electricBlue: '#3B82F6',
  neonPink: '#EC4899',
  brightOrange: '#FF9F43',
  sunnyYellow: '#FFD93D',
  mintGreen: '#2ED8A3',
  danger: '#FF5D73',

  white: '#FFFFFF',
  textSecondary: '#A8B0D3',
  textMuted: '#6D7599',

  border: 'rgba(255, 255, 255, 0.08)',
  borderBright: 'rgba(255, 255, 255, 0.16)',
  overlay: 'rgba(11, 13, 24, 0.85)',
} as const;

export const gradients = {
  primary: ['#8B5CF6', '#3B82F6'] as const,
  actionPink: ['#EC4899', '#8B5CF6'] as const,
  actionOrange: ['#FF9F43', '#EC4899'] as const,
  success: ['#2ED8A3', '#3B82F6'] as const,
  gold: ['#FFD93D', '#FF9F43'] as const,
  danger: ['#FF5D73', '#EC4899'] as const,
  surface: ['#222742', '#171A2E'] as const,
} as const;

export const avatarPresets = [
  { id: 'spy_purple', emoji: '🕵️', label: 'Agent', colors: ['#8B5CF6', '#3B82F6'] as const },
  { id: 'fox_orange', emoji: '🦊', label: 'Fox', colors: ['#FF9F43', '#EC4899'] as const },
  { id: 'cat_pink', emoji: '🐱', label: 'Shadow', colors: ['#EC4899', '#8B5CF6'] as const },
  { id: 'owl_blue', emoji: '🦉', label: 'Owl', colors: ['#3B82F6', '#2ED8A3'] as const },
  { id: 'lion_gold', emoji: '🦁', label: 'Lion', colors: ['#FFD93D', '#FF9F43'] as const },
  { id: 'alien_mint', emoji: '👾', label: 'Cyber', colors: ['#2ED8A3', '#3B82F6'] as const },
  { id: 'ninja_dark', emoji: '🥷', label: 'Ninja', colors: ['#6D7599', '#8B5CF6'] as const },
  { id: 'crown_gold', emoji: '👑', label: 'King', colors: ['#FFD93D', '#EC4899'] as const },
] as const;

export type AvatarId = (typeof avatarPresets)[number]['id'];
