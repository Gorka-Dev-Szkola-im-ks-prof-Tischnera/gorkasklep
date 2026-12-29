import { useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { BloomColors } from '@/palette';

type Props = { colors: BloomColors; style?: StyleProp<ViewStyle>; children?: ReactNode };

/** Ciemne tło z rozmytymi plamami koloru. Treść na nim jest biała. Zmiana kolorów przenika się płynnie. */
export function Bloom({ colors, style, children }: Props) {
  // SVG z rozmiarem w procentach nie rośnie razem z widokiem (np. po wczytaniu treści).
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      style={[{ backgroundColor: colors[1], overflow: 'hidden' }, style]}
    >
      <Animated.View key={colors[2]} entering={FadeIn.duration(600)} pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Gradient colors={colors} {...size} />
      </Animated.View>
      {children}
    </View>
  );
}

function Gradient({ colors: [darkest, dark, vivid, light], width, height }: {
  colors: BloomColors;
  width: number;
  height: number;
}) {
  // Identyfikatory gradientów są wspólne dla całej aplikacji, a `useId` ma znaki niedozwolone w `url(#…)`.
  const id = useId().replace(/\W/g, '');
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`${id}base`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.04" stopColor={darkest} />
          <Stop offset="0.5" stopColor={dark} />
          <Stop offset="1" stopColor={vivid} />
        </LinearGradient>
        <RadialGradient id={`${id}vivid`} cx="0.7" cy="0.7" r="0.6">
          <Stop offset="0" stopColor={vivid} stopOpacity="0.85" />
          <Stop offset="1" stopColor={vivid} stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`${id}light`} cx="0" cy="1.06" r="0.6">
          <Stop offset="0" stopColor={light} stopOpacity="0.9" />
          <Stop offset="1" stopColor={light} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id}base)`} />
      <Rect width={width} height={height} fill={`url(#${id}vivid)`} />
      <Rect width={width} height={height} fill={`url(#${id}light)`} />
    </Svg>
  );
}
