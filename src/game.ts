import { INSECTS } from './data/insects';
import type { Insect, PlayerState, Rarity, Spawn, ThrowQuality } from './types';

export const EMPTY_PLAYER: PlayerState = {
  xp: 0,
  streak: 0,
  bestStreak: 0,
  totalCatches: 0,
  totalFled: 0,
  collection: {},
};

/** Relative spawn weight per rarity. Legendaries should feel like an event. */
const SPAWN_WEIGHT: Record<Rarity, number> = {
  common: 100,
  rare: 42,
  epic: 14,
  legendary: 4,
};

export const RARITY_XP: Record<Rarity, number> = {
  common: 40,
  rare: 70,
  epic: 110,
  legendary: 180,
};

const QUALITY_XP: Record<Exclude<ThrowQuality, 'miss'>, number> = {
  perfect: 35,
  great: 20,
  good: 10,
};

/**
 * Half-width of the "perfect" zone on the timing bar (bar is 0..1, centre 0.5).
 * Rarer insects shrink every zone, so the same throw that catches a ladybird
 * whiffs on a golden birdwing.
 */
export const TIMING_ZONES: Record<Rarity, { perfect: number; great: number; good: number }> = {
  common: { perfect: 0.07, great: 0.16, good: 0.28 },
  rare: { perfect: 0.055, great: 0.13, good: 0.23 },
  epic: { perfect: 0.04, great: 0.1, good: 0.18 },
  legendary: { perfect: 0.028, great: 0.075, good: 0.14 },
};

/** Chance a throw of this quality actually secures the catch. */
const CATCH_CHANCE: Record<Rarity, Record<Exclude<ThrowQuality, 'miss'>, number>> = {
  common: { perfect: 1, great: 0.95, good: 0.8 },
  rare: { perfect: 1, great: 0.9, good: 0.65 },
  epic: { perfect: 0.95, great: 0.8, good: 0.5 },
  legendary: { perfect: 0.9, great: 0.65, good: 0.35 },
};

/** Chance the insect flees after a failed throw (ends the streak). */
const FLEE_CHANCE: Record<Rarity, number> = {
  common: 0.15,
  rare: 0.3,
  epic: 0.45,
  legendary: 0.6,
};

function pickWeightedInsect(random: () => number): Insect {
  const total = INSECTS.reduce((sum, insect) => sum + SPAWN_WEIGHT[insect.rarity], 0);
  let roll = random() * total;
  for (const insect of INSECTS) {
    roll -= SPAWN_WEIGHT[insect.rarity];
    if (roll <= 0) return insect;
  }
  return INSECTS[0];
}

let spawnCounter = 0;

/** Generate a fresh set of nearby spawns for the stylised map. */
export function generateSpawns(count = 7, random: () => number = Math.random): Spawn[] {
  const spawns: Spawn[] = [];
  const used = new Set<string>();
  let guard = 0;
  while (spawns.length < count && guard < 200) {
    guard += 1;
    const insect = pickWeightedInsect(random);
    // Avoid duplicate species on one scan unless we are running out of tries.
    if (used.has(insect.id) && guard < 60) continue;
    used.add(insect.id);
    spawnCounter += 1;
    spawns.push({
      spawnId: `spawn-${Date.now()}-${spawnCounter}`,
      insectId: insect.id,
      distanceM: 40 + Math.round(random() * 220),
      // Keep markers off the very edges and away from the player in the centre.
      x: 0.12 + random() * 0.76,
      y: 0.14 + random() * 0.68,
    });
  }
  return spawns.sort((a, b) => a.distanceM - b.distanceM);
}

export function judgeThrow(position: number, rarity: Rarity): ThrowQuality {
  const offset = Math.abs(position - 0.5);
  const zones = TIMING_ZONES[rarity];
  if (offset <= zones.perfect) return 'perfect';
  if (offset <= zones.great) return 'great';
  if (offset <= zones.good) return 'good';
  return 'miss';
}

export function rollCatch(
  quality: ThrowQuality,
  rarity: Rarity,
  random: () => number = Math.random,
): 'caught' | 'escaped' | 'fled' {
  if (quality !== 'miss' && random() < CATCH_CHANCE[rarity][quality]) {
    return 'caught';
  }
  return random() < FLEE_CHANCE[rarity] ? 'fled' : 'escaped';
}

export function xpForCatch(
  insect: Insect,
  quality: Exclude<ThrowQuality, 'miss'>,
  streakBefore: number,
  isNewSpecies: boolean,
): number {
  const streakBonus = Math.min((streakBefore + 1) * 5, 25);
  return RARITY_XP[insect.rarity] + QUALITY_XP[quality] + streakBonus + (isNewSpecies ? 25 : 0);
}

/** Level n spans 100*n XP, so levelling slows down as you progress. */
export function levelProgress(totalXp: number): {
  level: number;
  intoLevel: number;
  levelSpan: number;
} {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= 100 * level) {
    remaining -= 100 * level;
    level += 1;
  }
  return { level, intoLevel: remaining, levelSpan: 100 * level };
}

export function applyCatch(
  player: PlayerState,
  insect: Insect,
  quality: Exclude<ThrowQuality, 'miss'>,
): { player: PlayerState; xpGained: number; isNewSpecies: boolean } {
  const existing = player.collection[insect.id];
  const isNewSpecies = !existing;
  const xpGained = xpForCatch(insect, quality, player.streak, isNewSpecies);
  const streak = player.streak + 1;
  const now = new Date().toISOString();
  const qualityRank = { good: 1, great: 2, perfect: 3 } as const;
  const bestQuality =
    existing && qualityRank[existing.bestQuality] > qualityRank[quality]
      ? existing.bestQuality
      : quality;

  return {
    xpGained,
    isNewSpecies,
    player: {
      ...player,
      xp: player.xp + xpGained,
      streak,
      bestStreak: Math.max(player.bestStreak, streak),
      totalCatches: player.totalCatches + 1,
      collection: {
        ...player.collection,
        [insect.id]: {
          count: (existing?.count ?? 0) + 1,
          bestQuality,
          firstCaughtAt: existing?.firstCaughtAt ?? now,
          lastCaughtAt: now,
        },
      },
    },
  };
}

export function applyFlee(player: PlayerState): PlayerState {
  return { ...player, streak: 0, totalFled: player.totalFled + 1 };
}
