import { Section, Text } from '@expo/ui/swift-ui';
import { font } from '@expo/ui/swift-ui/modifiers';
import { useState, useSyncExternalStore } from 'react';

import { getAccountBlock, subscribeAccountBlock } from '@/api/accountBlock';
import { mediaUrl } from '@/api/listings';
import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { GorkaButton } from '@/components/GorkaButton';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { DISCORD_URL, openExternalLink } from '@/utils/externalLinks';

const DEFAULT_MESSAGE = 'Konto nie zostało jeszcze zweryfikowane.';

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_VERIFIED.
// Gdy /api/user/me odpowie 200, guard sam wróci do zakładek.
export default function NotVerified() {
  const block = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { avatarUrl } = useCurrentUser();
  const gorka = useGorkaVerify();
  const busy = checking || gorka.isLoading;

  const reload = async () => {
    if (busy) return;
    setChecking(true);
    setError(null);
    try {
      const result = await checkAccount({ force: true });
      if (result.status === 'blocked' && result.block.code === 'ACCOUNT_NOT_VERIFIED') {
        setError('Nic się nie zmieniło. Konto nadal nie jest zweryfikowane.');
      } else if (result.status === 'error') {
        setError('Nie udało się sprawdzić konta. Sprawdź połączenie i spróbuj ponownie.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <FormScreen>
      <Section>
        {avatarUrl && <Avatar uri={mediaUrl(avatarUrl)} size={72} />}
        <Text modifiers={[font({ textStyle: 'title2', weight: 'bold' })]}>Konto czeka na weryfikację</Text>
        <Note>{block?.message || DEFAULT_MESSAGE}</Note>
        <Note>
          Zweryfikuj konto przez GorkaAPI albo na naszym serwerze Discord: wyślij tam zrzut ekranu z aplikacji Librus. Gdy administracja potwierdzi konto, naciśnij „Przeładuj ponownie”.
        </Note>
        {gorka.info && <Note>{gorka.info}</Note>}
      </Section>
      <FormActions error={error ?? gorka.error}>
        <FormButton
          label={checking ? 'Sprawdzanie…' : 'Przeładuj ponownie'}
          busy={checking}
          enabled={!busy}
          onPress={() => void reload()}
        />
        <GorkaButton
          label="Zweryfikuj przez GorkaAPI"
          onPress={() => void gorka.verify()}
          busy={gorka.isLoading}
          disabled={checking}
        />
        <FormButton
          kind="glass"
          label="Zweryfikuj na Discordzie"
          enabled={!busy}
          onPress={() => void openExternalLink(DISCORD_URL)}
        />
        <FormButton kind="plain" destructive label="Wyloguj się" enabled={!busy} onPress={() => void signOut()} />
      </FormActions>
    </FormScreen>
  );
}
