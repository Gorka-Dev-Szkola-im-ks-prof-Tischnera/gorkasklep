import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import { ActionButton } from '@/components/ActionButton';
import { Bloom } from '@/components/Bloom';
import { CenteredMessage } from '@/components/CenteredMessage';
import { displayName, formatServerMonth } from '@/components/listing/listingFormat';
import { ListingList } from '@/components/listing/ListingList';
import { UserAvatar } from '@/components/UserAvatar';
import { MoreMenu } from '@/components/MoreMenu';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePagedListings } from '@/hooks/usePagedListings';
import { usePublicProfile } from '@/hooks/usePublicProfile';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { BLOOMS } from '@/palette';
import { layout, spacing, useAppTheme } from '@/theme';
import { changeBlock, confirmBlock } from '@/utils/confirmBlock';

/** Profil autora i jego ogłoszenia. `username` i `avatar` to dane znane już z ogłoszenia. */
export default function UserProfileScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ userId: string; username?: string; avatar?: string }>();
  const { userId } = params;
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { left, right } = useScreenLayout();
  const { profile, missing, error, loading, reload } = usePublicProfile(userId);
  const listings = usePagedListings({ userId });
  const { id: myId } = useCurrentUser();

  if (missing) {
    return (
      <CenteredMessage
        fullScreen
        message={t('profile.missing')}
        action={{
          label: t('common.back'),
          onPress: () => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          },
        }}
      />
    );
  }

  const username = profile ? profile.username : (params.username ?? null);
  const avatar = profile ? profile.avatar_url : (params.avatar ?? null);

  const isBlocked = profile?.is_blocked ?? false;
  const unblock = () => void changeBlock(userId, false);
  const actions = [
    {
      label: t('report.title'),
      onPress: () =>
        router.push({
          pathname: '/report',
          // Bez `userId` nie proponujemy blokady osoby, która jest już zablokowana.
          params: {
            type: 'user',
            id: userId,
            userId: isBlocked ? undefined : userId,
            username: username ?? undefined,
          },
        }),
    },
    isBlocked
      ? { label: t('block.unblock'), onPress: unblock }
      : {
          label: t('block.block'),
          onPress: () => confirmBlock({ userId, name: displayName(username, t) }),
        },
  ];

  const header = (
    <View style={{ paddingLeft: left + 16, paddingRight: right + 16, paddingBottom: spacing.medium, gap: spacing.medium }}>
      <Bloom colors={BLOOMS.magenta} style={{ borderRadius: 36, alignItems: 'center', padding: 28, gap: 6 }}>
        <UserAvatar path={avatar} username={username} size={96} />
        <Text
          accessibilityRole="header"
          style={{ marginTop: 8, fontSize: 32, fontWeight: '700', letterSpacing: -1.2, textAlign: 'center', color: 'white' }}
        >
          {displayName(username, t)}
        </Text>
        {profile?.class_name && (
          <Text style={{ fontSize: 16, fontWeight: '600', color: 'white' }}>
            {t('profile.classValue', { name: profile.class_name })}
          </Text>
        )}
        {profile && (
          <Text style={{ fontSize: 15, textAlign: 'center', color: 'white' }}>
            {t('profile.memberSince', { date: formatServerMonth(profile.created_at, t) })}
          </Text>
        )}
      </Bloom>
      {isBlocked && (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: colors.onSurfaceVariant }}>{t('block.youBlocked')}</Text>
          <ActionButton variant="text" label={t('block.unblock')} onPress={unblock} />
        </View>
      )}
      {/* Gdy lista też się nie wczytała, wystarczy jeden komunikat pod nagłówkiem. */}
      {error && !profile && !listings.error && (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: colors.error }}>{error}</Text>
          <ActionButton variant="text" label={t('common.retry')} onPress={() => void reload()} />
        </View>
      )}
      <Text accessibilityRole="header" style={{ marginTop: spacing.small, fontSize: 26, fontWeight: '700', letterSpacing: -0.9, color: colors.onBackground }}>
        {t('listing.listings')}
      </Text>
    </View>
  );

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      {profile && userId !== myId && <Stack.Screen options={{ headerRight: () => <MoreMenu actions={actions} /> }} />}
      <ListingList
        grid
        // Odświeżenie i ponowna próba dotyczą też nagłówka.
        listings={{
          ...listings,
          refresh: async () => {
            await Promise.all([listings.refresh(), reload()]);
          },
          retry: () => {
            listings.retry();
            void reload();
          },
        }}
        header={header}
        empty={
          // Pusta lista nie mówi jeszcze, czy konto istnieje; rozstrzyga to odpowiedź profilu.
          loading ? (
            <ActivityIndicator style={{ padding: spacing.large }} color={colors.primary} />
          ) : (
            <CenteredMessage message={t('profile.noListings')} />
          )
        }
      />
    </View>
  );
}
