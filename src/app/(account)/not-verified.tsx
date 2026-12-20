import { Button, Column, Host, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getAccountBlock, subscribeAccountBlock } from '@/api/accountBlock';
import { signOut } from '@/api/session';
import { checkAccount } from '@/hooks/useAccountCheck';
import { layout, spacing, typography, useAppTheme } from '@/theme';

const DEFAULT_MESSAGE = 'Konto nie zostało jeszcze zweryfikowane.';

type ReloadInfo = 'unchanged' | 'error' | null;

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_VERIFIED.
// Gdy administracja zweryfikuje konto, /api/user/me odpowie 200 i guard sam wróci do zakładek
// (a przy innym kodzie blokady przełączy na jego ekran).
export default function NotVerified() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const block = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);
  const [checking, setChecking] = useState(false);
  const [info, setInfo] = useState<ReloadInfo>(null);

  async function reload() {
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
      <View style={layout.centeredContent}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            <Text color={colors.onBackground} style={typography.screenTitle}>
              Konto czeka na weryfikację
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              {block?.message || DEFAULT_MESSAGE}
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              Możesz zweryfikować konto u administracji. Po weryfikacji naciśnij „Przeładuj ponownie”.
            </Text>
            {info === 'unchanged' && (
              <Text color={colors.error} style={typography.body}>
                Nic się nie zmieniło. Konto nadal nie jest zweryfikowane.
              </Text>
            )}
            {info === 'error' && (
              <Text color={colors.error} style={typography.body}>
                Nie udało się sprawdzić konta. Sprawdź połączenie i spróbuj ponownie.
              </Text>
            )}
          </Column>
        </Host>
      </View>

      <View style={layout.bottomActions}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
            <Button enabled={!checking} onClick={() => void reload()} modifiers={[fillMaxWidth()]}>
              <Text>{checking ? 'Sprawdzanie…' : 'Przeładuj ponownie'}</Text>
            </Button>
            <OutlinedButton enabled={!checking} onClick={() => void signOut()} modifiers={[fillMaxWidth()]}>
              <Text>Wyloguj się</Text>
            </OutlinedButton>
          </Column>
        </Host>
      </View>
    </View>
  );
}
