import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bloom } from '@/components/Bloom';
import { Pill } from '@/components/Pill';
import { Text } from '@/components/Text';
import { useGoogleAuth } from '@/hooks/GoogleLogin';
import { useGorkaAuth } from '@/hooks/GorkaLogin';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { BLOOMS } from '@/palette';
import { layout, spacing } from '@/theme';

/** Ekran powitalny, wspólny dla Androida i iOS. */
export default function Welcome() {
  const t = useT();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { left, right, height } = useScreenLayout();
  const google = useGoogleAuth();
  const gorka = useGorkaAuth();
  const busy = google.isLoading || gorka.isLoading;
  const message = gorka.error ?? google.error ?? gorka.info;

  // Po udanym logowaniu Stack.Protected w src/app/_layout.tsx sam przełączy na zakładki.
  return (
    <Bloom colors={BLOOMS.magenta} style={layout.screen}>
      {isFocused && <StatusBar style="light" />}
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'space-between',
          gap: spacing.large,
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 16,
          paddingLeft: left + 20,
          paddingRight: right + 20,
        }}
      >
        <Image
          source={require('../../../assets/art/logo-dark.png')}
          contentFit="contain"
          accessibilityLabel="Gorka Market"
          style={{ alignSelf: 'center', width: 92, height: 60 }}
        />
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Image
            source={require('../../../assets/art/szafka.webp')}
            contentFit="contain"
            accessible={false}
            style={{ width: 200, height: Math.min(height * 0.28, 280) }}
          />
          <Text
            accessibilityRole="header"
            style={{
              maxWidth: 330,
              textAlign: 'center',
              fontSize: 42,
              lineHeight: 45,
              fontWeight: '700',
              letterSpacing: -1.8,
              color: 'white',
            }}
          >
            {t('home.headline')}
          </Text>
          <Text style={{ maxWidth: 320, textAlign: 'center', fontSize: 16, lineHeight: 23, color: 'white' }}>
            {t('home.about')}
          </Text>
        </View>
        <View style={[layout.buttonColumn, { gap: 10 }]}>
          {message && (
            // Czerwień na magencie jest nieczytelna, więc błąd ma własne ciemne tło.
            <Text
              accessibilityLiveRegion="polite"
              style={{
                overflow: 'hidden',
                padding: 14,
                borderRadius: 20,
                textAlign: 'center',
                color: 'white',
                backgroundColor: 'rgba(18, 16, 22, 0.8)',
              }}
            >
              {message}
            </Text>
          )}
          <Pill
            label={t('auth.gorkaSignIn')}
            busy={gorka.isLoading}
            disabled={google.isLoading}
            icon={
              <Image
                source={require('../../../assets/images/gorka-mark.png')}
                contentFit="contain"
                accessible={false}
                style={{ width: 22, height: 24 }}
              />
            }
            onPress={() => void gorka.signIn()}
          />
          <Pill
            kind="ghost"
            label={t('auth.googleSignIn')}
            busy={google.isLoading}
            disabled={gorka.isLoading}
            icon={<FontAwesome5 name="google" size={18} color="white" />}
            onPress={() => void google.signIn()}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Pill kind="ghost" label={t('auth.signIn')} disabled={busy} onPress={() => router.push('/login')} />
            </View>
            <View style={{ flex: 1 }}>
              <Pill kind="ghost" label={t('auth.signUp')} disabled={busy} onPress={() => router.push('/register')} />
            </View>
          </View>
        </View>
      </ScrollView>
    </Bloom>
  );
}
