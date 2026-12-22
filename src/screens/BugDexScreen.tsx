import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InsectArt } from '../components/InsectArt';
import { CollectibleCard, RarityBadge } from '../components/ui';
import { INSECTS } from '../data/insects';
import { colors, rarityColor } from '../theme';
import type { Insect, PlayerState } from '../types';

interface Props {
  player: PlayerState;
}

export function BugDexScreen({ player }: Props) {
  const [selected, setSelected] = useState<Insect | null>(null);
  const discovered = INSECTS.filter((insect) => player.collection[insect.id]).length;

  return (
    <>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>
          BugDex {discovered}/{INSECTS.length}
        </Text>
        <Text style={styles.subtitle}>
          {player.totalCatches} total catches · best streak {player.bestStreak}
        </Text>
        <View style={styles.grid}>
          {INSECTS.map((insect) => {
            const entry = player.collection[insect.id];
            return (
              <Pressable
                key={insect.id}
                style={[
                  styles.cell,
                  { borderColor: entry ? rarityColor[insect.rarity] : colors.line },
                ]}
                onPress={() => entry && setSelected(insect)}
                accessibilityRole="button"
                accessibilityLabel={entry ? insect.name : 'Undiscovered insect'}
              >
                <InsectArt insect={insect} size={72} silhouette={!entry} />
                <Text style={styles.cellName}>{entry ? insect.name : '???'}</Text>
                {entry ? (
                  <>
                    <RarityBadge rarity={insect.rarity} />
                    <Text style={styles.cellMeta}>
                      x{entry.count} · best {entry.bestQuality}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.cellMeta}>Not caught yet</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <Modal visible={selected !== null} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            {selected ? (
              <CollectibleCard
                insect={selected}
                footer={
                  <Pressable
                    style={styles.closeButton}
                    onPress={() => setSelected(null)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.closeButtonText}>Close</Text>
                  </Pressable>
                }
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 28,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.ink,
  },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  cell: {
    width: '48%',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderRadius: 22,
    padding: 14,
    alignItems: 'center',
    gap: 7,
  },
  cellName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  cellMeta: {
    fontSize: 12,
    color: colors.muted,
    textTransform: 'capitalize',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 25, 14, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalContent: {
    maxHeight: '92%',
  },
  closeButton: {
    marginTop: 16,
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '800',
  },
});
