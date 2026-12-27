import { HStack, LabeledContent, Section, Spacer, Text } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';

import { mediaUrl } from '@/api/listings';
import { Avatar } from '@/components/Avatar';
import { FormButton, FormScreen, NavigationRow, Supporting } from '@/components/swiftui';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useAvatarEditor } from '@/hooks/useAvatarEditor';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export default function ProfileScreen() {
  const router = useRouter();
  const { email, avatarUrl, username, firstName, lastName, className } = useCurrentUser();
  // Odświeża też dane profilu i zdjęcie (np. zmienione na innym urządzeniu).
  useAccountCheckOnFocus();
  const { busy, error, change, confirmRemove } = useAvatarEditor();

  const profile = [
    { label: 'Nazwa użytkownika', value: username },
    { label: 'Imię', value: firstName },
    { label: 'Nazwisko', value: lastName },
    { label: 'Klasa', value: className },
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
          label={busy === 'uploading' ? 'Wysyłanie…' : 'Zmień zdjęcie'}
          busy={busy === 'uploading'}
          enabled={busy === null}
          onPress={() => void change()}
        />
        {avatarUrl && (
          <FormButton
            kind="plain"
            destructive
            label={busy === 'deleting' ? 'Usuwanie…' : 'Usuń zdjęcie'}
            busy={busy === 'deleting'}
            enabled={busy === null}
            onPress={confirmRemove}
          />
        )}
      </Section>
      {details.length > 0 && (
        <Section title="Dane">
          {details.map((item) => (
            <LabeledContent key={item.label} label={item.label}>
              <Text>{item.value ?? ''}</Text>
            </LabeledContent>
          ))}
        </Section>
      )}
      <Section title="Logowanie">
        <NavigationRow
          title="Zmień hasło"
          subtitle="Wyloguje pozostałe urządzenia"
          systemImage="key"
          onPress={() => router.push('/settings/change-password')}
        />
        <NavigationRow
          title="Połączone konta"
          subtitle="Logowanie przez Google i GorkaAPI"
          systemImage="link"
          onPress={() => router.push('/settings/linked-accounts')}
        />
      </Section>
    </FormScreen>
  );
}
