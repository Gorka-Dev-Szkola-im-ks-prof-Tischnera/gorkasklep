import { Button, Column, Host, OutlinedButton, RNHostView, Row, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useGoogleAuth } from '../hooks/GoogleLogin';
import { layout, spacing, typography, useAppTheme } from '../theme';

function GoogleLogo({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

export default function Menu() {
  const { signIn, isLoading, error } = useGoogleAuth();

const handleGoogleLogin = async () => {
  const success = await signIn();

  if (success) {
    router.replace('/'); // Zmień na trasę po zalogowaniu
  }
};
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  

  return (
    <View style={[layout.screen, layout.horizontalPadding, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={layout.centeredContent}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            <Text color={colors.onBackground} style={typography.title}>Listing App</Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>Zaloguj się lub utwórz konto.</Text>
          </Column>
        </Host>
      </View>
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={layout.bottomActions}>
        <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
          <Button onClick={() => router.push('/login')} modifiers={[fillMaxWidth()]}><Text>Zaloguj się</Text></Button>
          <OutlinedButton onClick={() => router.push('/register')} modifiers={[fillMaxWidth()]}><Text>Zarejestruj się</Text></OutlinedButton>
          <OutlinedButton onClick={handleGoogleLogin} modifiers={[fillMaxWidth()]}>
            <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: spacing.small }}>
              <RNHostView matchContents>
                <View accessible={false} importantForAccessibility="no-hide-descendants">
                  <GoogleLogo />
                </View>
              </RNHostView>
              <Text>Zaloguj się przez Google</Text>
            </Row>
          </OutlinedButton>
        </Column>
      </Host>
    </View>
  );
}
