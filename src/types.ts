export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type InsectKind =
  | 'ant'
  | 'ladybird'
  | 'butterfly'
  | 'bee'
  | 'grasshopper'
  | 'dragonfly'
  | 'mantis'
  | 'moth'
  | 'beetle'
  | 'firefly';

export interface Insect {
  id: string;
  name: string;
  scientificName: string;
  rarity: Rarity;
  kind: InsectKind;
  colors: { primary: string; secondary: string; accent: string };
  habitat: string;
  funFact: string;
  stats: { speed: number; camouflage: number; beauty: number };
}

export interface Spawn {
  spawnId: string;
  insectId: string;
  distanceM: number;
  /** Position on the stylised map, 0..1 in both axes. */
  x: number;
  y: number;
}

export type ThrowQuality = 'perfect' | 'great' | 'good' | 'miss';

export interface CollectionEntry {
  count: number;
  bestQuality: Exclude<ThrowQuality, 'miss'>;
  firstCaughtAt: string;
  lastCaughtAt: string;
}

export interface PlayerState {
  xp: number;
  streak: number;
  bestStreak: number;
  totalCatches: number;
  totalFled: number;
  collection: Record<string, CollectionEntry>;
}

export interface CatchResult {
  insect: Insect;
  quality: Exclude<ThrowQuality, 'miss'>;
  xpGained: number;
  isNewSpecies: boolean;
  streak: number;
}
