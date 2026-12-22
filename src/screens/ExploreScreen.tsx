import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InsectArt } from '../components/InsectArt';
import { RarityBadge } from '../components/ui';
import { INSECT_BY_ID } from '../data/insects';
import { colors, rarityColor } from '../theme';
import type { PlayerState, Spawn } from '../types';

interface Props {
  spawns: Spawn[];
  player: PlayerState;
  onSelectSpawn: (spawn: Spawn) => void;
  onScan: () => void;
}

const TREES = [
  { x: '8%', y: '10%', size: 54 },
  { x: '78%', y: '6%', size: 66 },
  { x: '86%', y: '62%', size: 58 },
  { x: '4%', y: '68%', size: 62 },
  { x: '62%', y: '82%', size: 46 },
] as const;

export function ExploreScreen({ spawns, player, onSelectSpawn, onScan }: Props) {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.map}>
        {/* Stylised park: paths, a pond and tree canopies. Real GPS arrives in v2. */}
        <View style={[styles.path, styles.pathHorizontal]} />
        <View style={[styles.path, styles.pathVertical]} />
        <View style={styles.pond} />
        {TREES.map((tree, index) => (
          <View
            key={index}
            style={[
              styles.tree,
              { left: tree.x, top: tree.y, width: tree.size, height: tree.size },
            ]}
          />
        ))}

        <View style={styles.playerPin}>
          <View style={styles.playerDot} />
        </View>
        <Text style={styles.playerLabel}>You</Text>

        {spawns.map((spawn) => {
          const insect = INSECT_BY_ID[spawn.insectId];
          const isNew = !player.collection[insect.id];
          return (
            <Pressable
              key={spawn.spawnId}
              onPress={() => onSelectSpawn(spawn)}
              style={[
                styles.marker,
                {
                  left: `${spawn.x * 100}%`,
                  top: `${spawn.y * 100}%`,
                  borderColor: rarityColor[insect.rarity],
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${insect.name}, ${spawn.distanceM} metres away`}
            >
              <InsectArt insect={insect} size={38} />
              {isNew ? (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              ) : null}
              <Text style={styles.markerDistance}>{spawn.distanceM}m</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.scanRow}>
        <Text style={styles.nearbyTitle}>{spawns.length} insects nearby</Text>
        <Pressable style={styles.scanButton} onPress={onScan} accessibilityRole="button">
          <Text style={styles.scanButtonText}>Scan</Text>
        </Pressable>
      </View>

      {spawns.map((spawn) => {
        const insect = INSECT_BY_ID[spawn.insectId];
        const caught = player.collection[insect.id]?.count ?? 0;
        return (
          <Pressable
            key={`row-${spawn.spawnId}`}
            style={styles.row}
            onPress={() => onSelectSpawn(spawn)}
            accessibilityRole="button"
          >
            <InsectArt insect={insect} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName}>{insect.name}</Text>
              <Text style={styles.rowMeta}>
                {spawn.distanceM}m away{caught > 0 ? ` · caught x${caught}` : ' · not in BugDex yet'}
              </Text>
            </View>
            <RarityBadge rarity={insect.rarity} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  map: {
    height: 380,
    borderRadius: 28,
    backgroundColor: colors.grass,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.forest,
  },
  path: {
    position: 'absolute',
    backgroundColor: '#e8dcc0',
  },
  pathHorizontal: {
    left: 0,
    right: 0,
    top: '46%',
    height: 34,
    transform: [{ rotate: '-4deg' }],
  },
  pathVertical: {
    top: 0,
    bottom: 0,
    left: '46%',
    width: 34,
    transform: [{ rotate: '5deg' }],
  },
  pond: {
    position: 'absolute',
    right: '6%',
    top: '30%',
    width: 92,
    height: 64,
    borderRadius: 999,
    backgroundColor: '#7cc7e8',
    opacity: 0.9,
  },
  tree: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: colors.leaf,
    opacity: 0.55,
  },
  playerPin: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 30,
    height: 30,
    marginLeft: -15,
    marginTop: -15,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 3,
    borderColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerDot: {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: colors.forest,
  },
  playerLabel: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    marginLeft: -12,
    marginTop: 18,
    fontSize: 12,
    fontWeight: '800',
    color: colors.forestDark,
  },
  marker: {
    position: 'absolute',
    width: 62,
    height: 62,
    marginLeft: -31,
    marginTop: -31,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBadge: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#e03a2f',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  newBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
  },
  markerDistance: {
    position: 'absolute',
    bottom: -9,
    backgroundColor: colors.forestDark,
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  scanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  nearbyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.ink,
  },
  scanButton: {
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowName: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  rowMeta: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
});
