import { Section } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';

import { mediaUrl } from '@/api/listings';
import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { FormScreen, NavigationRow } from '@/components/swiftui';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { DISCORD_URL, openExternalLink, REPO_URL } from '@/utils/externalLinks';

// Bez wiersza „Powiadomienia”: push działa na razie tylko na Androidzie (src/api/push.ts).
export default function Settings() {
  const router = useRouter();
  const { avatarUrl, username } = useCurrentUser();
  useAccountCheckOnFocus();

  return (
    <FormScreen>
      <Section>
        <NavigationRow
          title={username ?? 'Użytkownik'}
          subtitle="Dane profilu, zdjęcie, hasło i połączone konta"
          icon={<Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={48} />}
          onPress={() => router.push('/settings/profile')}
        />
      </Section>
      <Section title="Ogłoszenia">
        <NavigationRow
          title="Moje ogłoszenia"
          subtitle="Przeglądaj, edytuj i usuwaj"
          systemImage="tag"
          onPress={() => router.push('/settings/listings')}
        />
        <NavigationRow
          title="Polubione"
          subtitle="Ogłoszenia oznaczone serduszkiem"
          systemImage="heart"
          onPress={() => router.push('/settings/favorites')}
        />
      </Section>
      <Section title="Prywatność i bezpieczeństwo">
        <NavigationRow
          title="Zablokowani"
          subtitle="Osoby, które nie mogą do Ciebie pisać"
          systemImage="hand.raised"
          onPress={() => router.push('/settings/blocked')}
        />
        <NavigationRow
          title="Urządzenia"
          subtitle="Zarządzaj zalogowanymi urządzeniami"
          systemImage="iphone"
          onPress={() => router.push('/settings/devices')}
        />
      </Section>
      <Section title="O aplikacji">
        <NavigationRow
          title="Discord"
          subtitle="Dołącz do naszego serwera"
          systemImage="bubble.left.and.bubble.right"
          onPress={() => void openExternalLink(DISCORD_URL)}
        />
        <NavigationRow
          title="Kod źródłowy"
          subtitle="Repozytorium aplikacji na GitHubie"
          systemImage="chevron.left.forwardslash.chevron.right"
          onPress={() => void openExternalLink(REPO_URL)}
        />
      </Section>
      <Section>
        {/* Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy. */}
        <NavigationRow
          destructive
          title="Wyloguj się"
          systemImage="rectangle.portrait.and.arrow.right"
          onPress={() => void signOut()}
        />
      </Section>
    </FormScreen>
  );
}
