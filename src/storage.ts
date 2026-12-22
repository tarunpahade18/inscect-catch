import AsyncStorage from '@react-native-async-storage/async-storage';

import { EMPTY_PLAYER } from './game';
import type { PlayerState } from './types';

const STORAGE_KEY = 'insect-catch/player-v1';

export async function loadPlayer(): Promise<PlayerState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PLAYER;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    return {
      ...EMPTY_PLAYER,
      ...parsed,
      collection: parsed.collection ?? {},
    };
  } catch {
    return EMPTY_PLAYER;
  }
}

export async function savePlayer(player: PlayerState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(player));
  } catch {
    // Persistence is best-effort in v1; gameplay should never crash on a write.
  }
}
