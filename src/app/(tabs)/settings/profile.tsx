import { Button, Column, LinearProgressIndicator, ListItem, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { clickable, fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { Host } from '@/components/ComposeHost';
import { mediaUrl } from '@/api/listings';
import { Avatar } from '@/components/Avatar';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useAvatarEditor } from '@/hooks/useAvatarEditor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function ProfileScreen() {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const router = useRouter();
  const { email, avatarUrl, username, firstName, lastName, className } = useCurrentUser();
  const details = [
    { label: t('profile.username'), value: username },
    { label: t('profile.firstName'), value: firstName },
    { label: t('profile.lastName'), value: lastName },
    { label: t('profile.class'), value: className },
  ].filter((item) => item.value);
  // Odświeża też dane profilu i zdjęcie (np. zmienione na innym urządzeniu).
  useAccountCheckOnFocus();
  const { busy, error, change, confirmRemove } = useAvatarEditor();

  return (
    <ScrollView
      style={[layout.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
    >
      <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
        <Column
          horizontalAlignment="center"
          verticalArrangement={{ spacedBy: spacing.medium }}
          modifiers={[fillMaxWidth()]}
        >
          <Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={128} />
          {/* Konto bez danych profilu: pokazujemy chociaż e-mail. */}
          {details.length === 0 && email && <Text color={colors.onSurfaceVariant} style={typography.body}>{email}</Text>}

          {error && <Text color={colors.error}>{error}</Text>}
          {(busy === 'uploading' || busy === 'deleting') && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}

          <Button enabled={busy === null} modifiers={[fillMaxWidth()]} onClick={() => void change()}>
            <Text>{busy === 'uploading' ? t('common.sending') : t('photo.change')}</Text>
          </Button>
          {avatarUrl && (
            <OutlinedButton enabled={busy === null} modifiers={[fillMaxWidth()]} onClick={confirmRemove}>
              <Text color={colors.error}>{busy === 'deleting' ? t('common.deleting') : t('photo.delete')}</Text>
            </OutlinedButton>
          )}

          <Column modifiers={[fillMaxWidth()]}>
            {details.map((item) => (
              <ListItem key={item.label} modifiers={[fillMaxWidth()]}>
                <ListItem.OverlineContent><Text>{item.label}</Text></ListItem.OverlineContent>
                <ListItem.HeadlineContent><Text>{item.value ?? ''}</Text></ListItem.HeadlineContent>
              </ListItem>
            ))}
            <ListItem modifiers={[fillMaxWidth(), clickable(() => router.push('/settings/change-password'))]}>
              <ListItem.HeadlineContent><Text>{t('password.change')}</Text></ListItem.HeadlineContent>
              <ListItem.SupportingContent><Text>{t('password.signsOutOthers')}</Text></ListItem.SupportingContent>
              <ListItem.TrailingContent><Text>›</Text></ListItem.TrailingContent>
            </ListItem>
            <ListItem modifiers={[fillMaxWidth(), clickable(() => router.push('/settings/linked-accounts'))]}>
              <ListItem.HeadlineContent><Text>{t('linked.title')}</Text></ListItem.HeadlineContent>
              <ListItem.SupportingContent><Text>{t('linked.info')}</Text></ListItem.SupportingContent>
              <ListItem.TrailingContent><Text>›</Text></ListItem.TrailingContent>
            </ListItem>
          </Column>
        </Column>
      </Host>
    </ScrollView>
  );
}
