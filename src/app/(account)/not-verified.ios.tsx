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
import { useT } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { DISCORD_URL, openExternalLink } from '@/utils/externalLinks';

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_VERIFIED.
// Gdy /api/user/me odpowie 200, guard sam wróci do zakładek.
export default function NotVerified() {
  const t = useT();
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
        setError(t('verify.unchanged'));
      } else if (result.status === 'error') {
        setError(t('verify.checkFailed'));
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <FormScreen>
      <Section>
        {avatarUrl && <Avatar uri={mediaUrl(avatarUrl)} size={72} />}
        <Text modifiers={[font({ textStyle: 'title2', weight: 'bold' })]}>{t('verify.waiting')}</Text>
        <Note>{block?.message ? serverMessage(block.message, t) : t('verify.notVerified')}</Note>
        <Note>
          {t('verify.howTo')}
        </Note>
        {gorka.info && <Note>{gorka.info}</Note>}
      </Section>
      <FormActions error={error ?? gorka.error}>
        <FormButton
          label={checking ? t('verify.checking') : t('verify.reload')}
          busy={checking}
          enabled={!busy}
          onPress={() => void reload()}
        />
        <GorkaButton
          label={t('verify.gorka')}
          onPress={() => void gorka.verify()}
          busy={gorka.isLoading}
          disabled={checking}
        />
        <FormButton
          kind="glass"
          label={t('verify.discord')}
          enabled={!busy}
          onPress={() => void openExternalLink(DISCORD_URL)}
        />
        <FormButton kind="plain" destructive label={t('auth.signOut')} enabled={!busy} onPress={() => void signOut()} />
      </FormActions>
    </FormScreen>
  );
}
