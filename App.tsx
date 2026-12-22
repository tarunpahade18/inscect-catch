import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { CollectibleCard } from './src/components/ui';
import { INSECTS, INSECT_BY_ID } from './src/data/insects';
import {
  EMPTY_PLAYER,
  applyCatch,
  applyFlee,
  generateSpawns,
  judgeThrow,
  levelProgress,
  rollCatch,
} from './src/game';
import { BugDexScreen } from './src/screens/BugDexScreen';
import { CatchScreen } from './src/screens/CatchScreen';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { loadPlayer, savePlayer } from './src/storage';
import { colors } from './src/theme';
import type { CatchResult, PlayerState, Spawn } from './src/types';

type Tab = 'explore' | 'bugdex';

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [player, setPlayer] = useState<PlayerState>(EMPTY_PLAYER);
  const [spawns, setSpawns] = useState<Spawn[]>(() => generateSpawns());
  const [tab, setTab] = useState<Tab>('explore');
  const [activeSpawn, setActiveSpawn] = useState<Spawn | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [result, setResult] = useState<CatchResult | null>(null);

  useEffect(() => {
    loadPlayer().then((saved) => {
      setPlayer(saved);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) void savePlayer(player);
  }, [loaded, player]);

  const progress = useMemo(() => levelProgress(player.xp), [player.xp]);
  const discovered = INSECTS.filter((insect) => player.collection[insect.id]).length;

  const removeSpawn = (spawnId: string) => {
    setSpawns((current) => {
      const next = current.filter((spawn) => spawn.spawnId !== spawnId);
      // Never leave the map empty after a catch or a flee.
      return next.length >= 3 ? next : [...next, ...generateSpawns(7 - next.length)];
    });
  };

  const handleThrow = (position: number) => {
    if (!activeSpawn) return;
    const insect = INSECT_BY_ID[activeSpawn.insectId];
    const quality = judgeThrow(position, insect.rarity);
    const outcome = rollCatch(quality, insect.rarity);

    if (outcome === 'caught' && quality !== 'miss') {
      const applied = applyCatch(player, insect, quality);
      setPlayer(applied.player);
      setResult({
        insect,
        quality,
        xpGained: applied.xpGained,
        isNewSpecies: applied.isNewSpecies,
        streak: applied.player.streak,
      });
      removeSpawn(activeSpawn.spawnId);
      setActiveSpawn(null);
      setFeedback(null);
      return;
    }

    if (outcome === 'fled') {
      setPlayer((current) => applyFlee(current));
      removeSpawn(activeSpawn.spawnId);
      setActiveSpawn(null);
      setFeedback(null);
      setBanner(`The ${insect.name} fled. Streak reset — scan and go again.`);
      return;
    }

    setFeedback(
      quality === 'miss'
        ? 'Missed! It is still there — time the needle in the gold zone.'
        : `So close — a ${quality} throw, but it broke free. Throw again!`,
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Insect Catch</Text>
            <Text style={styles.headerMeta}>
              Level {progress.level} · {player.xp} XP · streak {player.streak}
            </Text>
            <View style={styles.xpTrack}>
              <View
                style={[
                  styles.xpFill,
                  { width: `${(progress.intoLevel / progress.levelSpan) * 100}%` },
                ]}
              />
            </View>
            <Text style={styles.xpLabel}>
              {progress.intoLevel}/{progress.levelSpan} XP to level {progress.level + 1}
            </Text>
          </View>
          <View style={styles.dexPill}>
            <Text style={styles.dexPillText}>
              BugDex {discovered}/{INSECTS.length}
            </Text>
          </View>
        </View>

        {banner && !activeSpawn ? (
          <Pressable style={styles.banner} onPress={() => setBanner(null)}>
            <Text style={styles.bannerText}>{banner}</Text>
          </Pressable>
        ) : null}

        <View style={{ flex: 1 }}>
          {activeSpawn ? (
            <CatchScreen
              insect={INSECT_BY_ID[activeSpawn.insectId]}
              distanceM={activeSpawn.distanceM}
              feedback={feedback}
              onThrow={handleThrow}
              onRun={() => {
                setActiveSpawn(null);
                setFeedback(null);
              }}
            />
          ) : tab === 'explore' ? (
            <ExploreScreen
              spawns={spawns}
              player={player}
              onSelectSpawn={(spawn) => {
                setBanner(null);
                setFeedback(null);
                setActiveSpawn(spawn);
              }}
              onScan={() => setSpawns(generateSpawns())}
            />
          ) : (
            <BugDexScreen player={player} />
          )}
        </View>

        {!activeSpawn ? (
          <View style={styles.tabBar}>
            <Pressable
              style={[styles.tab, tab === 'explore' && styles.tabActive]}
              onPress={() => setTab('explore')}
              accessibilityRole="button"
            >
              <Text style={[styles.tabText, tab === 'explore' && styles.tabTextActive]}>
                Explore
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tab, tab === 'bugdex' && styles.tabActive]}
              onPress={() => setTab('bugdex')}
              accessibilityRole="button"
            >
              <Text style={[styles.tabText, tab === 'bugdex' && styles.tabTextActive]}>
                BugDex {discovered}/{INSECTS.length}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Modal visible={result !== null} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalContent}>
              {result ? (
                <CollectibleCard
                  insect={result.insect}
                  footer={
                    <View>
                      <Text style={styles.resultLine}>
                        {result.isNewSpecies ? 'New species! ' : ''}
                        {result.quality.toUpperCase()} throw · +{result.xpGained} XP · streak{' '}
                        {result.streak}
                      </Text>
                      <Pressable
                        style={styles.primaryButton}
                        onPress={() => {
                          setResult(null);
                          setTab('explore');
                        }}
                        accessibilityRole="button"
                      >
                        <Text style={styles.primaryButtonText}>Keep exploring</Text>
                      </Pressable>
                      <Pressable
                        style={styles.secondaryButton}
                        onPress={() => {
                          setResult(null);
                          setTab('bugdex');
                        }}
                        accessibilityRole="button"
                      >
                        <Text style={styles.secondaryButtonText}>View BugDex</Text>
                      </Pressable>
                    </View>
                  }
                />
              ) : null}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.forestDark,
  },
  headerMeta: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 2,
  },
  xpTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: colors.line,
    overflow: 'hidden',
    marginTop: 8,
  },
  xpFill: {
    height: '100%',
    backgroundColor: colors.gold,
    borderRadius: 999,
  },
  xpLabel: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },
  dexPill: {
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
    marginTop: 6,
  },
  dexPillText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  banner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#fdeeda',
    borderColor: '#f2c48d',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  bannerText: {
    color: '#7a4416',
    fontSize: 14,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    paddingBottom: 20,
    backgroundColor: colors.cream,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tab: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#eef3e4',
  },
  tabActive: {
    backgroundColor: colors.forest,
  },
  tabText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forestDark,
  },
  tabTextActive: {
    color: '#fff',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 25, 14, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalContent: {
    maxHeight: '94%',
  },
  resultLine: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '900',
    color: colors.forest,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 14,
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
  secondaryButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.forest,
    fontSize: 15,
    fontWeight: '800',
  },
});
