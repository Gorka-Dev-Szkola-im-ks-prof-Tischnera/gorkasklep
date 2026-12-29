import { Button, Column, Host, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useRouter } from 'expo-router';
import { Pressable, Text as RNText, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GorkaButton } from '@/components/GorkaButton';
import { useGorkaAuth } from '@/hooks/GorkaLogin';
import { useGoogleAuth } from '@/hooks/GoogleLogin';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function Menu() {
  const t = useT();
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { left, right } = useScreenLayout();
  const { signIn, isLoading, error } = useGoogleAuth();
  const gorka = useGorkaAuth();
  const busy = isLoading || gorka.isLoading;

  // Po udanym logowaniu Stack.Protected w src/app/_layout.tsx sam przełączy na zakładki.
  const handleGoogleLogin = () => {
    void signIn();
  };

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
      <View style={layout.centeredContent}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            <Text color={colors.onBackground} style={typography.title}>
              Gorka Market
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              {t('auth.welcome')}
            </Text>
          </Column>
        </Host>
      </View>

      <View style={[layout.bottomActions, layout.buttonColumn]}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
            {/* Drugie logowanie w trakcie pierwszego: wygrałoby to, które skończy się później. */}
            <Button enabled={!busy} onClick={() => router.push('/login')} modifiers={[fillMaxWidth()]}>
              <Text>{t('auth.signIn')}</Text>
            </Button>
            <OutlinedButton enabled={!busy} onClick={() => router.push('/register')} modifiers={[fillMaxWidth()]}>
              <Text>{t('auth.signUp')}</Text>
            </OutlinedButton>
            <GorkaButton onPress={() => void gorka.signIn()} busy={gorka.isLoading} disabled={isLoading} />
          </Column>
        </Host>

        <Pressable
          onPress={handleGoogleLogin}
          disabled={busy}
          style={({ pressed }) => ({
            marginTop: spacing.medium,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            height: 40,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.outline,
            opacity: pressed || busy ? 0.6 : 1,
          })}
        >
          <FontAwesome5 name="google" size={18} color={colors.onBackground} />
          <RNText style={{ color: colors.primary, fontSize: 14 }}>
            {t('auth.googleSignIn')}
          </RNText>
        </Pressable>
        {(gorka.error || gorka.info) && (
          <RNText
            style={{
              color: gorka.error ? colors.error : colors.onSurfaceVariant,
              marginTop: spacing.small,
              textAlign: 'center',
            }}
          >
            {gorka.error ?? gorka.info}
          </RNText>
        )}
        {error && (
          <RNText style={{ color: colors.error, marginTop: spacing.small, textAlign: 'center' }}>
            {error}
          </RNText>
        )}
      </View>
    </View>
  );
}