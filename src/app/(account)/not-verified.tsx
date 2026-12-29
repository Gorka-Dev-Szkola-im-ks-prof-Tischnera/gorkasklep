import { Button, Column, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useState, useSyncExternalStore } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Host } from '@/components/ComposeHost';
import { getAccountBlock, subscribeAccountBlock } from '@/api/accountBlock';
import { signOut } from '@/api/session';
import { mediaUrl } from '@/api/listings';
import { Avatar } from '@/components/Avatar';
import { GorkaButton } from '@/components/GorkaButton';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { DISCORD_URL, openExternalLink } from '@/utils/externalLinks';

type ReloadInfo = 'unchanged' | 'error' | null;

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_VERIFIED.
// Konto weryfikuje się przez GorkaAPI (useGorkaVerify) albo u administracji na Discordzie („Przeładuj ponownie”).
// Gdy /api/user/me odpowie 200, guard sam wróci do zakładek (przy innym kodzie blokady przełączy
// na jego ekran, np. profil po `uncreated_account`).
export default function NotVerified() {
  const t = useT();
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
              {t('verify.waiting')}
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              {block?.message ? serverMessage(block.message, t) : t('verify.notVerified')}
            </Text>
            <Text color={colors.onSurfaceVariant} style={typography.body}>
              {t('verify.howTo')}
            </Text>
            {info === 'unchanged' && (
              <Text color={colors.error} style={typography.body}>
                {t('verify.unchanged')}
              </Text>
            )}
            {(gorka.error || gorka.info) && (
              <Text color={gorka.error ? colors.error : colors.onSurfaceVariant} style={typography.body}>
                {gorka.error ?? gorka.info}
              </Text>
            )}
            {info === 'error' && (
              <Text color={colors.error} style={typography.body}>
                {t('verify.checkFailed')}
              </Text>
            )}
          </Column>
        </Host>
      </ScrollView>

      <View style={layout.bottomActions}>
        <Host matchContents={{ vertical: true }} colorScheme={scheme}>
          <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
            <GorkaButton
              label={t('verify.gorka')}
              onPress={() => void gorka.verify()}
              busy={gorka.isLoading}
              disabled={checking}
            />
            <OutlinedButton
              enabled={!busy}
              onClick={() => void openExternalLink(DISCORD_URL)}
              modifiers={[fillMaxWidth()]}
            >
              <Text>{t('verify.discord')}</Text>
            </OutlinedButton>
            <Button enabled={!busy} onClick={() => void reload()} modifiers={[fillMaxWidth()]}>
              <Text>{checking ? t('verify.checking') : t('verify.reload')}</Text>
            </Button>
            <OutlinedButton enabled={!busy} onClick={() => void signOut()} modifiers={[fillMaxWidth()]}>
              <Text>{t('auth.signOut')}</Text>
            </OutlinedButton>
          </Column>
        </Host>
      </View>
    </View>
  );
}
