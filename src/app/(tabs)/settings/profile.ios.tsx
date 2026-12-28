import { HStack, LabeledContent, Section, Spacer, Text } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';

import { mediaUrl } from '@/api/listings';
import { Avatar } from '@/components/Avatar';
import { FormButton, FormScreen, NavigationRow, Supporting } from '@/components/swiftui';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useAvatarEditor } from '@/hooks/useAvatarEditor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';

export default function ProfileScreen() {
  const t = useT();
  const router = useRouter();
  const { email, avatarUrl, username, firstName, lastName, className } = useCurrentUser();
  // Odświeża też dane profilu i zdjęcie (np. zmienione na innym urządzeniu).
  useAccountCheckOnFocus();
  const { busy, error, change, confirmRemove } = useAvatarEditor();

  const profile = [
    { label: t('profile.username'), value: username },
    { label: t('profile.firstName'), value: firstName },
    { label: t('profile.lastName'), value: lastName },
    { label: t('profile.class'), value: className },
  ].filter((item) => item.value);
  // Konto bez danych profilu: pokazujemy chociaż e-mail.
  const details = profile.length > 0 || !email ? profile : [{ label: 'E-mail', value: email }];

  return (
    <FormScreen>
      <Section footer={<Supporting error={error ?? undefined} />}>
        <HStack>
          <Spacer />
          <Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={128} />
          <Spacer />
        </HStack>
        <FormButton
          kind="plain"
          label={busy === 'uploading' ? t('common.sending') : t('photo.change')}
          busy={busy === 'uploading'}
          enabled={busy === null}
          onPress={() => void change()}
        />
        {avatarUrl && (
          <FormButton
            kind="plain"
            destructive
            label={busy === 'deleting' ? t('common.deleting') : t('photo.delete')}
            busy={busy === 'deleting'}
            enabled={busy === null}
            onPress={confirmRemove}
          />
        )}
      </Section>
      {details.length > 0 && (
        <Section title={t('profile.data')}>
          {details.map((item) => (
            <LabeledContent key={item.label} label={item.label}>
              <Text>{item.value ?? ''}</Text>
            </LabeledContent>
          ))}
        </Section>
      )}
      <Section title={t('nav.login')}>
        <NavigationRow
          title={t('password.change')}
          subtitle={t('password.signsOutOthers')}
          systemImage="key"
          onPress={() => router.push('/settings/change-password')}
        />
        <NavigationRow
          title={t('linked.title')}
          subtitle={t('linked.info')}
          systemImage="link"
          onPress={() => router.push('/settings/linked-accounts')}
        />
      </Section>
    </FormScreen>
  );
}
