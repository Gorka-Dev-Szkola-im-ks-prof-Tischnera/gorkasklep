import { FontAwesome5 } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { Text } from '@/components/Text';
import { getAuthStatus, getErrorMessage } from '@/api/client';
import {
  fetchLinkedAccounts,
  linkGoogle,
  unlinkGoogle,
  type LinkedAccount,
  type LinkedProvider,
} from '@/api/linkedAccounts';
import { forgetGoogleAccount, getGoogleErrorMessage, getGoogleIdToken } from '@/auth/google';
import { ActionButton } from '@/components/ActionButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { formatServerDate } from '@/components/listing/listingFormat';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { translate, useT } from '@/i18n';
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
  const t = useT();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
  const { email } = useCurrentUser();
  const gorka = useGorkaVerify();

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
        if (request === lastRequest.current) setLoadError(getErrorMessage(err, translate('linked.loadFailed')));
      });
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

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
      Toast.show({ type: 'success', text1: t('linked.googleLinked') });
      return true;
    } catch (err) {
      return onGoogleError(err, t('linked.googleLinkFailed'));
    }
  };

  const disconnectGoogle = async () => {
    try {
      await unlinkGoogle();
      // Bez tego następne logowanie przez Google po cichu wzięłoby odpięte konto.
      await forgetGoogleAccount();
      Toast.show({ type: 'success', text1: t('linked.googleUnlinked'), text2: t('password.othersSignedOut') });
      return true;
    } catch (err) {
      return onGoogleError(err, t('linked.googleUnlinkFailed'));
    }
  };

  const confirmDisconnectGoogle = () => {
    Alert.alert(
      t('linked.unlinkAsk'),
      t('linked.unlinkInfo'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('linked.unlink'), style: 'destructive', onPress: () => void run('unlink-google', disconnectGoogle) },
      ],
    );
  };

  const connect = (provider: LinkedProvider) =>
    provider === 'google' ? run('link-google', connectGoogle) : run('link-gorkaapi', gorka.verify);

  if (loadError) {
    return (
      <CenteredMessage
        fullScreen
        isError
        message={loadError}
        action={{
          label: t('common.retry'),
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
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        paddingVertical: 16,
        paddingLeft: readable.paddingLeft + 16,
        paddingRight: readable.paddingRight + 16,
        gap: spacing.medium,
      }}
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
                      {account.linked_at ? t('linked.linkedOn', { date: formatServerDate(account.linked_at, t) }) : t('linked.linked')}
                    </Text>
                  </>
                ) : (
                  <Text style={secondaryText}>{t('linked.notLinked')}</Text>
                )}
              </View>
            </View>

            {provider === 'gorkaapi' && !account.is_linked && (
              <Text style={secondaryText}>{t('linked.gorkaPermanent')}</Text>
            )}
            {isOnlyLogin && (
              <Text style={secondaryText}>
                {t('linked.onlyMethod')}
              </Text>
            )}
            {error && <Text style={{ fontSize: 14, color: colors.error }}>{error}</Text>}

            {!account.is_linked && (
              <ActionButton
                fullWidth
                enabled={operation === null}
                label={operation === `link-${provider}` ? t('linked.linking') : t('linked.link')}
                onPress={() => void connect(provider)}
              />
            )}
            {canUnlink && (
              <ActionButton
                fullWidth
                variant="outlined"
                enabled={operation === null}
                label={operation === 'unlink-google' ? t('linked.unlinking') : t('linked.unlink')}
                onPress={confirmDisconnectGoogle}
              />
            )}
            {isOnlyLogin && (
              <ActionButton
                fullWidth
                variant="outlined"
                enabled={operation === null}
                label={t('password.goToReset')}
                onPress={() => router.push({ pathname: '/settings/reset-password', params: { email: email ?? '' } })}
              />
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}
