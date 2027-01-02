import { Section } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';

import { mediaUrl } from '@/api/listings';
import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { FormScreen, NavigationRow } from '@/components/swiftui';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useLanguageLabel } from '@/hooks/useLanguageOptions';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { DISCORD_URL, openExternalLink, PRIVACY_URL, REPO_URL, TERMS_URL } from '@/utils/externalLinks';

// Bez wiersza „Powiadomienia”: push działa na razie tylko na Androidzie (src/api/push.ts).
export default function Settings() {
  const t = useT();
  const router = useRouter();
  const { avatarUrl, username } = useCurrentUser();
  const languageLabel = useLanguageLabel();
  useAccountCheckOnFocus();

  return (
    <FormScreen>
      <Section>
        <NavigationRow
          title={username ?? t('common.user')}
          subtitle={t('settings.userInfo')}
          icon={<Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={48} />}
          onPress={() => router.push('/settings/profile')}
        />
      </Section>
      <Section title={t('listing.listings')}>
        <NavigationRow
          title={t('listing.mine')}
          subtitle={t('settings.listingsInfoShort')}
          systemImage="tag"
          onPress={() => router.push('/settings/listings')}
        />
        <NavigationRow
          title={t('favorites.title')}
          subtitle={t('settings.favoritesInfo')}
          systemImage="heart"
          onPress={() => router.push('/settings/favorites')}
        />
      </Section>
      <Section title={t('settings.privacy')}>
        <NavigationRow
          title={t('settings.blocked')}
          subtitle={t('settings.blockedInfo')}
          systemImage="hand.raised"
          onPress={() => router.push('/settings/blocked')}
        />
        <NavigationRow
          title={t('settings.devices')}
          subtitle={t('settings.devicesInfo')}
          systemImage="iphone"
          onPress={() => router.push('/settings/devices')}
        />
      </Section>
      <Section title={t('settings.preferences')}>
        <NavigationRow
          title={t('settings.language')}
          subtitle={languageLabel}
          systemImage="globe"
          onPress={() => router.push('/settings/language')}
        />
      </Section>
      <Section title={t('settings.about')}>
        <NavigationRow
          title="Discord"
          subtitle={t('settings.discordInfo')}
          systemImage="bubble.left.and.bubble.right"
          onPress={() => void openExternalLink(DISCORD_URL)}
        />
        <NavigationRow
          title={t('settings.source')}
          subtitle={t('settings.sourceInfo')}
          systemImage="chevron.left.forwardslash.chevron.right"
          onPress={() => void openExternalLink(REPO_URL)}
        />
        <NavigationRow
          title={t('legal.terms')}
          subtitle={t('legal.termsInfo')}
          systemImage="doc.text"
          onPress={() => void openExternalLink(TERMS_URL)}
        />
        <NavigationRow
          title={t('legal.privacy')}
          subtitle={t('legal.privacyInfo')}
          systemImage="lock.shield"
          onPress={() => void openExternalLink(PRIVACY_URL)}
        />
      </Section>
      <Section>
        {/* Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy. */}
        <NavigationRow
          destructive
          title={t('auth.signOut')}
          systemImage="rectangle.portrait.and.arrow.right"
          onPress={() => void signOut()}
        />
      </Section>
    </FormScreen>
  );
}
