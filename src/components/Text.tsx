import { StyleSheet, Text as NativeText, type TextProps, type TextStyle } from 'react-native';

import { fonts } from '@/fonts';

function familyFor(weight: TextStyle['fontWeight']) {
  if (weight === 'bold' || Number(weight) >= 700) return fonts.bold;
  return Number(weight) >= 600 ? fonts.semibold : fonts.medium;
}

/** `Text` z React Native w foncie aplikacji. Używaj go zamiast tego z `react-native`; `fontWeight` wybiera odmianę. */
export function Text({ style, ...props }: TextProps) {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return <NativeText {...props} style={[rest, { fontFamily: familyFor(fontWeight) }]} />;
}
