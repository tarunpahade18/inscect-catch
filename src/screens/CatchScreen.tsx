import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { InsectArt } from '../components/InsectArt';
import { RarityBadge } from '../components/ui';
import { TIMING_ZONES } from '../game';
import { colors, rarityColor } from '../theme';
import type { Insect } from '../types';

interface Props {
  insect: Insect;
  distanceM: number;
  feedback: string | null;
  onThrow: (position: number) => void;
  onRun: () => void;
}

const NEEDLE_SPEED_MS: Record<Insect['rarity'], number> = {
  common: 1150,
  rare: 1000,
  epic: 860,
  legendary: 720,
};

export function CatchScreen({ insect, distanceM, feedback, onThrow, onRun }: Props) {
  const needle = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const positionRef = useRef(0);

  useEffect(() => {
    const listener = needle.addListener(({ value }) => {
      positionRef.current = value;
    });
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.timing(needle, {
          toValue: 1,
          duration: NEEDLE_SPEED_MS[insect.rarity],
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(needle, {
          toValue: 0,
          duration: NEEDLE_SPEED_MS[insect.rarity],
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
      ]),
    );
    const bobbing = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    sweep.start();
    bobbing.start();
    return () => {
      needle.removeListener(listener);
      sweep.stop();
      bobbing.stop();
    };
  }, [bob, insect.rarity, needle]);

  const zones = TIMING_ZONES[insect.rarity];
  const zoneStyle = (halfWidth: number, backgroundColor: string) => ({
    left: `${(0.5 - halfWidth) * 100}%` as const,
    width: `${halfWidth * 200}%` as const,
    backgroundColor,
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>A wild {insect.name}!</Text>
          <Text style={styles.meta}>
            {distanceM}m away · {insect.habitat}
          </Text>
        </View>
        <RarityBadge rarity={insect.rarity} />
      </View>

      <View style={[styles.arena, { borderColor: rarityColor[insect.rarity] }]}>
        <View style={styles.bush} />
        <Animated.View
          style={{
            transform: [
              {
                translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }),
              },
              {
                translateX: bob.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] }),
              },
            ],
          }}
        >
          <InsectArt insect={insect} size={190} />
        </Animated.View>
      </View>

      <Text style={styles.instruction}>
        Throw the net when the needle is in the gold zone. Rarer insects, smaller zone.
      </Text>

      <View style={styles.bar}>
        <View style={[styles.zone, zoneStyle(zones.good, '#cdeac0')]} />
        <View style={[styles.zone, zoneStyle(zones.great, '#8fce6e')]} />
        <View style={[styles.zone, zoneStyle(zones.perfect, colors.gold)]} />
        <Animated.View
          style={[
            styles.needle,
            {
              left: needle.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '98%'],
              }),
            },
          ]}
        />
      </View>
      <View style={styles.zoneLabels}>
        <Text style={styles.zoneLabel}>Miss</Text>
        <Text style={styles.zoneLabel}>Good · Great · PERFECT</Text>
        <Text style={styles.zoneLabel}>Miss</Text>
      </View>

      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}

      <Pressable
        style={styles.throwButton}
        onPress={() => onThrow(positionRef.current)}
        accessibilityRole="button"
      >
        <Text style={styles.throwButtonText}>Throw net</Text>
      </Pressable>
      <Pressable style={styles.runButton} onPress={onRun} accessibilityRole="button">
        <Text style={styles.runButtonText}>Run away</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  name: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.ink,
  },
  meta: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 3,
  },
  arena: {
    height: 300,
    borderRadius: 28,
    backgroundColor: colors.grassLight,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bush: {
    position: 'absolute',
    bottom: -70,
    width: '130%',
    height: 150,
    borderRadius: 999,
    backgroundColor: colors.grass,
  },
  instruction: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    textAlign: 'center',
  },
  bar: {
    height: 30,
    borderRadius: 999,
    backgroundColor: '#e8e2d2',
    overflow: 'hidden',
    position: 'relative',
  },
  zone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
  },
  needle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '2%',
    backgroundColor: colors.forestDark,
    borderRadius: 999,
  },
  zoneLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -6,
  },
  zoneLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  feedback: {
    fontSize: 16,
    fontWeight: '800',
    color: '#b3541e',
    textAlign: 'center',
  },
  throwButton: {
    backgroundColor: colors.forest,
    borderRadius: 999,
    paddingVertical: 17,
    alignItems: 'center',
  },
  throwButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
  },
  runButton: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  runButtonText: {
    color: colors.muted,
    fontSize: 15,
    fontWeight: '700',
  },
});
