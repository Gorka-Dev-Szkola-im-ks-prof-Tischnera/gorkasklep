import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { View } from 'react-native';

import type { GlassSurfaceProps } from './GlassSurface';

// Niektóre bety iOS 26 nie mają tego API, stąd oba sprawdzenia.
const HAS_GLASS = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

/** Liquid Glass na iOS 26+, a na starszych zwykły `View` z tłem ze `style`. */
export function GlassSurface({ children, style, interactive = false }: GlassSurfaceProps) {
  if (!HAS_GLASS) return <View style={style}>{children}</View>;
  return (
    <GlassView isInteractive={interactive} style={[style, { backgroundColor: 'transparent' }]}>
      {children}
    </GlassView>
  );
}
