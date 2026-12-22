import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';

import type { Insect } from '../types';

interface Props {
  insect: Insect;
  size?: number;
  /** Render as a dark silhouette (undiscovered BugDex entries). */
  silhouette?: boolean;
}

/**
 * Stylised SVG illustration per insect kind, tinted with the species colours.
 * No stock photos, no emoji — every species reads differently at a glance.
 */
export function InsectArt({ insect, size = 72, silhouette = false }: Props) {
  const primary = silhouette ? '#9db3a1' : insect.colors.primary;
  const secondary = silhouette ? '#7d947f' : insect.colors.secondary;
  const accent = silhouette ? '#b9c9ba' : insect.colors.accent;
  const wing = silhouette ? '#c4d4c2' : insect.colors.accent;

  const antennae = (
    <>
      <Path d="M46 26 Q38 12 30 10" stroke={secondary} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M54 26 Q62 12 70 10" stroke={secondary} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Circle cx={30} cy={10} r={3.5} fill={secondary} />
      <Circle cx={70} cy={10} r={3.5} fill={secondary} />
    </>
  );

  const legs = (
    <>
      {[38, 52, 66].map((y) => (
        <Line key={`l${y}`} x1={40} y1={y} x2={22} y2={y + 10} stroke={secondary} strokeWidth={3.5} strokeLinecap="round" />
      ))}
      {[38, 52, 66].map((y) => (
        <Line key={`r${y}`} x1={60} y1={y} x2={78} y2={y + 10} stroke={secondary} strokeWidth={3.5} strokeLinecap="round" />
      ))}
    </>
  );

  let body: React.ReactNode;
  switch (insect.kind) {
    case 'butterfly':
    case 'moth': {
      const big = insect.kind === 'moth';
      body = (
        <>
          <Ellipse cx={28} cy={38} rx={big ? 26 : 23} ry={big ? 20 : 17} fill={primary} transform="rotate(-24 28 38)" />
          <Ellipse cx={72} cy={38} rx={big ? 26 : 23} ry={big ? 20 : 17} fill={primary} transform="rotate(24 72 38)" />
          <Ellipse cx={32} cy={66} rx={18} ry={14} fill={secondary} transform="rotate(20 32 66)" />
          <Ellipse cx={68} cy={66} rx={18} ry={14} fill={secondary} transform="rotate(-20 68 66)" />
          <Circle cx={30} cy={36} r={6} fill={accent} opacity={0.9} />
          <Circle cx={70} cy={36} r={6} fill={accent} opacity={0.9} />
          <Ellipse cx={50} cy={54} rx={7} ry={24} fill={secondary} />
          <Circle cx={50} cy={28} r={8} fill={secondary} />
          {antennae}
        </>
      );
      break;
    }
    case 'dragonfly':
      body = (
        <>
          <Ellipse cx={24} cy={34} rx={24} ry={8} fill={wing} opacity={0.75} transform="rotate(-18 24 34)" />
          <Ellipse cx={76} cy={34} rx={24} ry={8} fill={wing} opacity={0.75} transform="rotate(18 76 34)" />
          <Ellipse cx={28} cy={48} rx={20} ry={7} fill={wing} opacity={0.55} transform="rotate(14 28 48)" />
          <Ellipse cx={72} cy={48} rx={20} ry={7} fill={wing} opacity={0.55} transform="rotate(-14 72 48)" />
          <Ellipse cx={50} cy={62} rx={6} ry={30} fill={primary} />
          <Circle cx={50} cy={30} r={10} fill={primary} />
          <Circle cx={43} cy={28} r={5} fill={secondary} />
          <Circle cx={57} cy={28} r={5} fill={secondary} />
        </>
      );
      break;
    case 'ladybird':
      body = (
        <>
          {legs}
          <Circle cx={50} cy={56} r={30} fill={primary} />
          <Line x1={50} y1={28} x2={50} y2={86} stroke={secondary} strokeWidth={4} />
          <Circle cx={50} cy={28} r={13} fill={secondary} />
          {[
            [36, 48],
            [64, 48],
            [32, 66],
            [68, 66],
            [50, 60],
            [42, 78],
            [58, 78],
          ].map(([cx, cy]) => (
            <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={5} fill={secondary} />
          ))}
          {antennae}
        </>
      );
      break;
    case 'ant':
      body = (
        <>
          {legs}
          <Ellipse cx={50} cy={76} rx={17} ry={20} fill={primary} />
          <Ellipse cx={50} cy={52} rx={11} ry={14} fill={primary} />
          <Circle cx={50} cy={30} r={13} fill={primary} />
          <Path d="M42 38 Q34 44 32 50" stroke={secondary} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <Path d="M58 38 Q66 44 68 50" stroke={secondary} strokeWidth={3.5} fill="none" strokeLinecap="round" />
          {antennae}
        </>
      );
      break;
    case 'bee':
    case 'firefly':
      body = (
        <>
          <Ellipse cx={28} cy={36} rx={20} ry={10} fill={wing} opacity={0.7} transform="rotate(-28 28 36)" />
          <Ellipse cx={72} cy={36} rx={20} ry={10} fill={wing} opacity={0.7} transform="rotate(28 72 36)" />
          {legs}
          <Ellipse cx={50} cy={62} rx={20} ry={26} fill={primary} />
          {insect.kind === 'bee' ? (
            <>
              <Path d="M32 52 Q50 60 68 52 L68 62 Q50 70 32 62 Z" fill={secondary} />
              <Path d="M34 72 Q50 79 66 72 L64 82 Q50 88 36 82 Z" fill={secondary} />
            </>
          ) : (
            <Ellipse cx={50} cy={80} rx={13} ry={9} fill={accent} />
          )}
          <Circle cx={50} cy={32} r={12} fill={secondary} />
          {antennae}
        </>
      );
      break;
    case 'grasshopper':
    case 'mantis':
      body = (
        <>
          <Path d="M38 62 L18 46 L26 82" stroke={secondary} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M62 62 L82 46 L74 82" stroke={secondary} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Ellipse cx={50} cy={60} rx={15} ry={28} fill={primary} />
          <Ellipse cx={42} cy={56} rx={8} ry={24} fill={accent} opacity={0.55} transform="rotate(12 42 56)" />
          <Ellipse cx={58} cy={56} rx={8} ry={24} fill={accent} opacity={0.55} transform="rotate(-12 58 56)" />
          {insect.kind === 'mantis' ? (
            <>
              <Path d="M40 40 L26 26 L34 14" stroke={primary} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d="M60 40 L74 26 L66 14" stroke={primary} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Path d="M50 18 L62 34 L38 34 Z" fill={primary} />
              <Circle cx={43} cy={27} r={4.5} fill={secondary} />
              <Circle cx={57} cy={27} r={4.5} fill={secondary} />
            </>
          ) : (
            <>
              <Circle cx={50} cy={30} r={12} fill={primary} />
              <Circle cx={43} cy={28} r={4.5} fill={secondary} />
              <Circle cx={57} cy={28} r={4.5} fill={secondary} />
              {antennae}
            </>
          )}
        </>
      );
      break;
    case 'beetle':
    default:
      body = (
        <>
          {legs}
          <Ellipse cx={50} cy={60} rx={24} ry={30} fill={primary} />
          <Line x1={50} y1={34} x2={50} y2={90} stroke={secondary} strokeWidth={4} />
          <Ellipse cx={40} cy={58} rx={7} ry={18} fill={accent} opacity={0.5} />
          <Circle cx={50} cy={30} r={12} fill={secondary} />
          {insect.id === 'rhinoceros-beetle' ? (
            <Path d="M50 20 Q50 4 62 2 Q54 12 55 22 Z" fill={secondary} />
          ) : (
            antennae
          )}
        </>
      );
      break;
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {body}
    </Svg>
  );
}
