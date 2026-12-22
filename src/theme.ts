import type { Rarity } from './types';

export const colors = {
  forest: '#1d4d2b',
  forestDark: '#12331c',
  leaf: '#3e9b4f',
  grass: '#8fce6e',
  grassLight: '#b7e39a',
  cream: '#fff8e7',
  card: '#ffffff',
  ink: '#17251a',
  muted: '#5c6b5f',
  line: '#e3ead9',
  gold: '#f5b301',
};

export const rarityColor: Record<Rarity, string> = {
  common: '#7a8b7d',
  rare: '#2f80ed',
  epic: '#9b51e0',
  legendary: '#f2994a',
};

export const rarityLabel: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
