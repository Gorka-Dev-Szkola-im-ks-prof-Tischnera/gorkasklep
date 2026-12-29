import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/Text';
import type { ListingDetails } from '@/api/listings';
import { UserAvatar } from '@/components/UserAvatar';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';
import { displayName } from './listingFormat';

/** Autor w szczegółach ogłoszenia; otwiera jego profil, a przy własnym ogłoszeniu „Moje ogłoszenia”. */
export function AuthorRow({ listing }: { listing: ListingDetails }) {
  const t = useT();
  const { colors } = useAppTheme();
  const { author, is_mine: isMine } = listing;
  const name = displayName(author.username, t);

  const open = () => {
    if (isMine) {
      // Ekran jest w zakładce pod spodem: wracamy do niej, zamiast otwierać drugi zestaw zakładek.
      router.dismissTo('/settings/listings', { withAnchor: true });
      return;
    }
    router.push({
      pathname: '/user/[userId]',
      // Nick i zdjęcie profil pokaże od razu, zanim pobierze resztę.
      params: { userId: author.id, username: author.username ?? undefined, avatar: author.avatar_url ?? undefined },
    });
  };

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={isMine ? t('listing.mine') : t('profile.of', { name })}
      android_ripple={{ color: colors.outlineVariant }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.medium,
        padding: spacing.medium,
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: colors.field,
      }}
    >
      <UserAvatar path={author.avatar_url} username={author.username} size={48} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: colors.onBackground }}>
          {name}
        </Text>
        <Text style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
          {isMine ? t('listing.thatsYou') : t('listing.seeAuthor')}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}
