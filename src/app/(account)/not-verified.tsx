import { Button, Column, Host, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useState, useSyncExternalStore } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAccountBlock, subscribeAccountBlock } from '@/api/accountBlock';
import { signOut } from '@/api/session';
import { mediaUrl } from '@/api/listings';
import { Avatar } from '@/components/Avatar';
import { GorkaButton } from '@/components/GorkaButton';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { DISCORD_URL, openExternalLink } from '@/utils/externalLinks';

const DEFAULT_MESSAGE = 'Konto nie zostało jeszcze zweryfikowane.';

type ReloadInfo = 'unchanged' | 'error' | null;

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_VERIFIED.
// Konto weryfikuje się przez GorkaAPI (useGorkaVerify) albo u administracji na Discordzie („Przeładuj ponownie”).
// Gdy /api/user/me odpowie 200, guard sam wróci do zakładek (przy innym kodzie blokady przełączy
// na jego ekran, np. profil po `uncreated_account`).
export default function NotVerified() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const block = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);
  const [checking, setChecking] = useState(false);
  const [info, setInfo] = useState<ReloadInfo>(null);
  const { avatarUrl } = useCurrentUser();
  const gorka = useGorkaVerify();
  const busy = checking || gorka.isLoading;

  async function reload() {
    if (busy) return;
    setChecking(true);
    setInfo(null);
    try {
      const result = await checkAccount({ force: true });
      if (result.status === 'blocked' && result.block.code === 'ACCOUNT_NOT_VERIFIED') setInfo('unchanged');
      else if (result.status === 'error') setInfo('error');
    } finally {
      setChecking(false);
    }
  }

  return (
    <View
      style={[
        layout.screen,
        layout.horizontalPadding,
        { backgroundColor: colors.background, paddingBottom: insets.bottom },
      ]}
    >
      {/* Przewijane, żeby na małych ekranach tekst nie wchodził pod przyciski. */}
      <ScrollView style={layout.screen} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            {avatarUrl && <Avatar uri={mediaUrl(avatarUrl)} size={72} />}
            <Text color={colors.onBackground} style={typography.screenTitle}>
              Konto czeka na weryfikację
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              {block?.message || DEFAULT_MESSAGE}
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              Zweryfikuj konto przez GorkaAPI albo na naszym serwerze Discord: wyślij tam zrzut ekranu z aplikacji
              Librus. Gdy administracja potwierdzi konto, naciśnij „Przeładuj ponownie”.
            </Text>
            {info === 'unchanged' && (
              <Text color={colors.error} style={typography.body}>
                Nic się nie zmieniło. Konto nadal nie jest zweryfikowane.
              </Text>
            )}
            {(gorka.error || gorka.info) && (
              <Text color={gorka.error ? colors.error : colors.onSurfaceVariant} style={typography.body}>
                {gorka.error ?? gorka.info}
              </Text>
            )}
            {info === 'error' && (
              <Text color={colors.error} style={typography.body}>
                Nie udało się sprawdzić konta. Sprawdź połączenie i spróbuj ponownie.
              </Text>
            )}
          </Column>
        </Host>
      </ScrollView>

      <View style={layout.bottomActions}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
            <GorkaButton
              label="Zweryfikuj przez GorkaAPI"
              onPress={() => void gorka.verify()}
              busy={gorka.isLoading}
              disabled={checking}
            />
            <OutlinedButton
              enabled={!busy}
              onClick={() => void openExternalLink(DISCORD_URL)}
              modifiers={[fillMaxWidth()]}
            >
              <Text>Zweryfikuj na Discordzie</Text>
            </OutlinedButton>
            <Button enabled={!busy} onClick={() => void reload()} modifiers={[fillMaxWidth()]}>
              <Text>{checking ? 'Sprawdzanie…' : 'Przeładuj ponownie'}</Text>
            </Button>
            <OutlinedButton enabled={!busy} onClick={() => void signOut()} modifiers={[fillMaxWidth()]}>
              <Text>Wyloguj się</Text>
            </OutlinedButton>
          </Column>
        </Host>
      </View>
    </View>
  );
}
