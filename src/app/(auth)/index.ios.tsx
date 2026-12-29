import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { GlassEffectContainer, Host, RNHostView, VStack } from '@expo/ui/swift-ui';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GorkaButton } from '@/components/GorkaButton';
import { FormButton } from '@/components/swiftui';
import { useGoogleAuth } from '@/hooks/GoogleLogin';
import { useGorkaAuth } from '@/hooks/GorkaLogin';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function Welcome() {
  const t = useT();
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { left, right } = useScreenLayout();
  const google = useGoogleAuth();
  const gorka = useGorkaAuth();
  const busy = google.isLoading || gorka.isLoading;
  const error = gorka.error ?? google.error;
  const message = error ?? gorka.info;

  // Po udanym logowaniu Stack.Protected w src/app/_layout.tsx sam przełączy na zakładki.
  return (
    <View
      style={[
        layout.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: left + spacing.large,
          paddingRight: right + spacing.large,
        },
      ]}
    >
      <View style={[layout.centeredContent, { alignItems: 'center', gap: spacing.small }]}>
        <Image
          source={require('../../../assets/images/icon.png')}
          accessible={false}
          style={{ width: 112, height: 112, borderRadius: 26, marginBottom: spacing.medium }}
        />
        <Text accessibilityRole="header" style={[typography.title, { color: colors.onBackground }]}>Gorka Market</Text>
        <Text style={[typography.body, { color: colors.onSurfaceVariant }]}>{t('auth.welcome')}</Text>
      </View>

      <View style={[layout.bottomActions, layout.buttonColumn, { gap: spacing.medium }]}>
        {message && (
          <Text style={{ textAlign: 'center', color: error ? colors.error : colors.onSurfaceVariant }}>{message}</Text>
        )}
        <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
          <GlassEffectContainer>
            <VStack spacing={12}>
              <FormButton label={t('auth.signIn')} enabled={!busy} onPress={() => router.push('/login')} />
              <FormButton kind="glass" label={t('auth.signUp')} enabled={!busy} onPress={() => router.push('/register')} />
              <GorkaButton onPress={() => void gorka.signIn()} busy={gorka.isLoading} disabled={google.isLoading} />
              <FormButton
                kind="glass"
                label={t('auth.googleSignIn')}
                busy={google.isLoading}
                enabled={!busy}
                icon={
                  <RNHostView matchContents>
                    <View pointerEvents="none">
                      <FontAwesome5 name="google" size={18} color={colors.primary} />
                    </View>
                  </RNHostView>
                }
                onPress={() => void google.signIn()}
              />
            </VStack>
          </GlassEffectContainer>
        </Host>
      </View>
    </View>
  );
}
