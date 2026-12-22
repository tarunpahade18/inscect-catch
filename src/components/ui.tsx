import { StyleSheet, Text, View } from 'react-native';

import { colors, rarityColor, rarityLabel } from '../theme';
import type { Insect, Rarity } from '../types';
import { InsectArt } from './InsectArt';

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  return (
    <View style={[styles.badge, { backgroundColor: rarityColor[rarity] }]}>
      <Text style={styles.badgeText}>{rarityLabel[rarity].toUpperCase()}</Text>
    </View>
  );
}

export function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statTrack}>
        <View style={[styles.statFill, { width: `${Math.min(value, 100)}%` }]} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function CollectibleCard({
  insect,
  footer,
}: {
  insect: Insect;
  footer?: React.ReactNode;
}) {
  return (
    <View style={[styles.card, { borderColor: rarityColor[insect.rarity] }]}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardName}>{insect.name}</Text>
          <Text style={styles.cardScientific}>{insect.scientificName}</Text>
        </View>
        <RarityBadge rarity={insect.rarity} />
      </View>
      <View style={styles.cardArt}>
        <InsectArt insect={insect} size={132} />
      </View>
      <StatBar label="Speed" value={insect.stats.speed} />
      <StatBar label="Camouflage" value={insect.stats.camouflage} />
      <StatBar label="Beauty" value={insect.stats.beauty} />
      <Text style={styles.cardMeta}>Habitat: {insect.habitat}</Text>
      <Text style={styles.cardFact}>{insect.funFact}</Text>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  statLabel: {
    width: 92,
    fontSize: 13,
    color: colors.muted,
    fontWeight: '600',
  },
  statTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  statFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.leaf,
  },
  statValue: {
    width: 30,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 3,
    borderRadius: 24,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardName: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.ink,
  },
  cardScientific: {
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.muted,
    marginTop: 2,
  },
  cardArt: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  cardMeta: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '700',
    color: colors.forest,
  },
  cardFact: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
});
