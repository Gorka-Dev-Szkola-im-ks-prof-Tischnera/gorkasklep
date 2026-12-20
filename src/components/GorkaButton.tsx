import { useEffect } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

// Wartości z https://gorkaapi.pl/brand/gorka-button.css (wariant domyślny + --block).
// Kolory marki zostają takie same w trybie ciemnym (CSS nie ma wariantu ciemnego).
const INK = '#111111';
const PAPER = '#f7f7f4';
const WHITE = '#ffffff';
const MAGENTA = '#ff2ec4';

const HEIGHT = 58;
const RADIUS = 18;
const BORDER = 3;
const MARK_WIDTH = 30;
const MARK_HEIGHT = (MARK_WIDTH * 245) / 220; // gorka-mark.png ma 220×245; skalujemy tylko szerokością
const SHADOW_X = 6;
const SHADOW_Y = 7;
const SPREAD = 6;

const LABEL = 'Zaloguj przez GorkaAPI';

type Props = {
  onPress: () => void;
  /** Trwa logowanie: przycisk jest zablokowany, a G się obraca (aria-busy w CSS). */
  busy?: boolean;
  disabled?: boolean;
};

export function GorkaButton({ onPress, busy = false, disabled = false }: Props) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (busy && !reduceMotion) {
      rotation.value = 0;
      rotation.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(rotation);
      rotation.value = 0;
    }
  }, [busy, reduceMotion, rotation]);

  const markStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const inactive = busy || disabled;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={LABEL}
      accessibilityState={{ busy, disabled: inactive }}
      style={styles.wrapper}
    >
      {({ pressed }) => (
        <>
          {/* Twardy magentowy cień: stoi w miejscu, przycisk „wpada” w niego przy naciśnięciu. */}
          <View pointerEvents="none" style={styles.shadow} />
          <View
            style={[
              styles.body,
              pressed && !inactive && { transform: [{ translateX: SHADOW_X }, { translateY: SHADOW_Y }] },
            ]}
          >
            <View pointerEvents="none" style={styles.inkRing} />
            <View pointerEvents="none" style={styles.whiteRing} />
            <View style={styles.button}>
              {busy && reduceMotion ? (
                <ActivityIndicator color={PAPER} style={styles.mark} />
              ) : (
                <Animated.View style={markStyle}>
                  <Image
                    source={require('../../assets/images/gorka-mark.png')}
                    accessible={false}
                    resizeMode="contain"
                    style={styles.mark}
                  />
                </Animated.View>
              )}
              <Text style={styles.label} numberOfLines={1}>
                {LABEL}
              </Text>
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // margin 6px 12px 13px 6px z CSS: miejsce na obwódki i cień (rodzic nie może ich przycinać).
  wrapper: { marginTop: 6, marginRight: 12, marginBottom: 13, marginLeft: 6, alignSelf: 'stretch' },
  body: { minHeight: HEIGHT },
  // box-shadow: 6px 7px 0 6px magenta
  shadow: {
    position: 'absolute',
    top: SHADOW_Y - SPREAD,
    bottom: -SHADOW_Y - SPREAD,
    left: SHADOW_X - SPREAD,
    right: -SHADOW_X - SPREAD,
    borderRadius: RADIUS + SPREAD,
    backgroundColor: MAGENTA,
  },
  // box-shadow: 0 0 0 6px ink
  inkRing: {
    position: 'absolute',
    top: -SPREAD,
    bottom: -SPREAD,
    left: -SPREAD,
    right: -SPREAD,
    borderRadius: RADIUS + SPREAD,
    backgroundColor: INK,
  },
  // box-shadow: 0 0 0 3px white
  whiteRing: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    left: -3,
    right: -3,
    borderRadius: RADIUS + 3,
    backgroundColor: WHITE,
  },
  button: {
    minHeight: HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 22,
    borderWidth: BORDER,
    borderColor: INK,
    borderRadius: RADIUS,
    backgroundColor: INK,
    overflow: 'hidden',
  },
  mark: { width: MARK_WIDTH, height: MARK_HEIGHT },
  // Archivo nie jest w aplikacji: systemowa czcionka z tą samą grubością i rozmiarem.
  label: { color: PAPER, fontSize: 17, fontWeight: '900', lineHeight: 17 * 1.1 + 2, letterSpacing: 0 },
});
