import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export type GlassSurfaceProps = {
  children: ReactNode;
  /** Kolor tła i cień działają tam, gdzie nie ma Liquid Glass (Android, starszy iOS). */
  style?: StyleProp<ViewStyle>;
  /** Szkło reaguje na dotyk (iOS 26+). Ustaw raz: późniejsza zmiana nie działa. */
  interactive?: boolean;
};

/** Mała powierzchnia nad treścią. Na iOS 26+ to Liquid Glass (GlassSurface.ios.tsx), tutaj zwykły `View`. */
export function GlassSurface({ children, style }: GlassSurfaceProps) {
  return <View style={style}>{children}</View>;
}
