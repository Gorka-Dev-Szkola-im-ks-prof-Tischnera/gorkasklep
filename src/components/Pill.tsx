import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';

import { lightColors } from '@/palette';
import { Text } from './Text';

type Props = {
  label: string;
  onPress: () => void;
  /** `white` to główny przycisk, `ghost` poboczny. */
  kind?: 'white' | 'ghost';
  icon?: ReactNode;
  busy?: boolean;
  disabled?: boolean;
};

/** Przycisk na tle `Bloom`. Na zwykłym tle używaj `ActionButton`. */
export function Pill({ label, onPress, kind = 'white', icon, busy = false, disabled = false }: Props) {
  const color = kind === 'white' ? lightColors.primary : '#FFFFFF';
  const inactive = busy || disabled;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      style={({ pressed }) => ({
        minHeight: 56,
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 28,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: kind === 'white' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.18)',
        opacity: disabled ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {busy ? <ActivityIndicator color={color} /> : icon}
      <Text style={{ flexShrink: 1, fontSize: 17, fontWeight: '600', textAlign: 'center', color }}>{label}</Text>
    </Pressable>
  );
}
