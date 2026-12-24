import { FontAwesome5 } from '@expo/vector-icons';
import { Button, Column, Host, OutlinedButton, Text as ComposeText } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { getAuthStatus, getErrorMessage } from '@/api/client';
import {
  fetchLinkedAccounts,
  linkGoogle,
  unlinkGoogle,
  type LinkedAccount,
  type LinkedProvider,
} from '@/api/linkedAccounts';
import { forgetGoogleAccount, getGoogleErrorMessage, getGoogleIdToken } from '@/auth/google';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatServerDate } from '@/components/listing/listingFormat';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, spacing, useAppTheme } from '@/theme';

const NAMES: Record<LinkedProvider, string> = { google: 'Google', gorkaapi: 'GorkaAPI' };

type Operation = 'link-google' | 'unlink-google' | 'link-gorkaapi';

function ProviderIcon({ provider, color }: { provider: LinkedProvider; color: string }) {
  return (
    <View style={{ width: 28, alignItems: 'center' }}>
      {provider === 'google' ? (
        <FontAwesome5 name="google" size={24} color={color} />
      ) : (
        <Image
          source={require('../../../../assets/images/gorka-mark.png')}
          resizeMode="contain"
          style={{ width: 26, height: 28 }}
        />
      )}
    </View>
  );
}

export default function LinkedAccountsScreen() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const { email } = useCurrentUser();

  const [accounts, setAccounts] = useState<LinkedAccount[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  // Blokada synchroniczna: dwa szybkie tapnięcia nie mogą rozpocząć dwóch operacji.
  const lock = useRef(false);
  // Odpowiedź starszego zapytania nie może nadpisać nowszej.
  const lastRequest = useRef(0);

  // Stan zmieniamy dopiero w callbackach odpowiedzi.
  const load = useCallback(() => {
    const request = ++lastRequest.current;
    return fetchLinkedAccounts()
      .then((list) => {
        if (request !== lastRequest.current) return;
        setAccounts(list);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (request === lastRequest.current) setLoadError(getErrorMessage(err, 'Nie udało się pobrać połączonych kont'));
      });
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const gorka = useGorkaVerify(load);

  /** `action` zwraca `false`, gdy nic się nie zmieniło (np. anulowanie) i nie trzeba odświeżać listy. */
  const run = async (name: Operation, action: () => Promise<boolean>) => {
    if (lock.current) return;
    lock.current = true;
    setOperation(name);
    setGoogleError(null);
    try {
      if (await action()) await load();
    } finally {
      lock.current = false;
      setOperation(null);
    }
  };

  const onGoogleError = (err: unknown, fallback: string) => {
    // Sesja wygasła: interceptor już wylogował i pokazał komunikat.
    if (getAuthStatus() !== 'signedIn') return false;
    setGoogleError(getGoogleErrorMessage(err, fallback));
    // Lista mogła być nieaktualna (np. zmiana na innym urządzeniu), więc odświeżamy ją także po błędzie.
    return true;
  };

  const connectGoogle = async () => {
    try {
      const idToken = await getGoogleIdToken({ chooseAccount: true });
      if (!idToken) return false;
      await linkGoogle(idToken);
      Toast.show({ type: 'success', text1: 'Konto Google podpięte' });
      return true;
    } catch (err) {
      return onGoogleError(err, 'Nie udało się podpiąć konta Google');
    }
  };

  const disconnectGoogle = async () => {
    try {
      await unlinkGoogle();
      // Bez tego następne logowanie przez Google po cichu wzięłoby odpięte konto.
      await forgetGoogleAccount();
      Toast.show({ type: 'success', text1: 'Konto Google odpięte', text2: 'Pozostałe urządzenia zostały wylogowane.' });
      return true;
    } catch (err) {
      return onGoogleError(err, 'Nie udało się odpiąć konta Google');
    }
  };

  const confirmDisconnectGoogle = () => {
    Alert.alert(
      'Odpiąć konto Google?',
      'Nie zalogujesz się już przez Google, a pozostałe urządzenia zostaną wylogowane.',
      [
        { text: 'Anuluj', style: 'cancel' },
        { text: 'Odepnij', style: 'destructive', onPress: () => void run('unlink-google', disconnectGoogle) },
      ],
    );
  };

  const connect = (provider: LinkedProvider) =>
    provider === 'google' ? run('link-google', connectGoogle) : run('link-gorkaapi', gorka.verify);

  if (loadError) {
    return (
      <CenteredMessage
        isError
        message={loadError}
        action={{
          label: 'Spróbuj ponownie',
          onPress: () => {
            setLoadError(null);
            setAccounts(null);
            void load();
          },
        }}
      />
    );
  }

  if (!accounts) {
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const secondaryText = { fontSize: 14, color: colors.onSurfaceVariant };

  return (
    <ScrollView
      style={[layout.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ padding: 16, gap: spacing.medium }}
    >
      {accounts.map((account) => {
        const { provider } = account;
        const name = NAMES[provider];
        if (!name) return null; // dostawca, którego ta wersja aplikacji nie zna
        // Anulowanie (`gorka.info`) celowo pomijamy: to nie błąd.
        const error = provider === 'google' ? googleError : gorka.error;
        const isOnlyLogin = provider === 'google' && account.is_linked && !account.can_unlink;
        const canUnlink = provider === 'google' && account.is_linked && account.can_unlink;

        return (
          <View
            key={provider}
            style={{ padding: 16, gap: spacing.medium, borderRadius: 12, backgroundColor: colors.surfaceContainer }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.medium }}>
              <ProviderIcon provider={provider} color={colors.onSurface} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.onSurface }}>{name}</Text>
                {account.is_linked ? (
                  <>
                    {account.email && <Text style={secondaryText}>{account.email}</Text>}
                    <Text style={secondaryText}>
                      {account.linked_at ? `Podpięte ${formatServerDate(account.linked_at)}` : 'Podpięte'}
                    </Text>
                  </>
                ) : (
                  <Text style={secondaryText}>Niepodpięte</Text>
                )}
              </View>
            </View>

            {provider === 'gorkaapi' && !account.is_linked && (
              <Text style={secondaryText}>Uwaga: podpiętego konta GorkaAPI nie da się później odpiąć.</Text>
            )}
            {isOnlyLogin && (
              <Text style={secondaryText}>
                To Twój jedyny sposób logowania. Aby odpiąć Google, najpierw ustaw hasło. Reset hasła wylogowuje ze
                wszystkich urządzeń, także z tego.
              </Text>
            )}
            {error && <Text style={{ fontSize: 14, color: colors.error }}>{error}</Text>}

            {(!account.is_linked || canUnlink || isOnlyLogin) && (
              <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
                <Column modifiers={[fillMaxWidth()]}>
                  {!account.is_linked && (
                    <Button
                      enabled={operation === null}
                      modifiers={[fillMaxWidth()]}
                      onClick={() => void connect(provider)}
                    >
                      <ComposeText>{operation === `link-${provider}` ? 'Podpinanie…' : 'Podepnij'}</ComposeText>
                    </Button>
                  )}
                  {canUnlink && (
                    <OutlinedButton
                      enabled={operation === null}
                      modifiers={[fillMaxWidth()]}
                      onClick={confirmDisconnectGoogle}
                    >
                      <ComposeText>{operation === 'unlink-google' ? 'Odpinanie…' : 'Odepnij'}</ComposeText>
                    </OutlinedButton>
                  )}
                  {isOnlyLogin && (
                    <OutlinedButton
                      enabled={operation === null}
                      modifiers={[fillMaxWidth()]}
                      onClick={() =>
                        router.push({ pathname: '/settings/reset-password', params: { email: email ?? '' } })
                      }
                    >
                      <ComposeText>Przejdź do resetu hasła</ComposeText>
                    </OutlinedButton>
                  )}
                </Column>
              </Host>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}
