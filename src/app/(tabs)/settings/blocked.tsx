import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { Text } from '@/components/Text';
import { getErrorMessage } from '@/api/client';
import { fetchBlockedUsers, type BlockedUser } from '@/api/moderation';
import { ActionButton } from '@/components/ActionButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { displayName, formatServerDate } from '@/components/listing/listingFormat';
import { UserAvatar } from '@/components/UserAvatar';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { translate, useT } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';
import { changeBlock } from '@/utils/confirmBlock';

export default function BlockedUsersScreen() {
  const t = useT();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
  const [users, setUsers] = useState<BlockedUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi.
  const load = useCallback(
    () =>
      fetchBlockedUsers()
        .then((list) => {
          setUsers(list);
          setError(null);
        })
        .catch((err: unknown) => setError(getErrorMessage(err, translate('block.listFailed')))),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unblock = async (id: string) => {
    setBusyId(id);
    if (await changeBlock(id, false)) setUsers((current) => current && current.filter((user) => user.id !== id));
    setBusyId(null);
  };

  if (!users) {
    if (error) {
      return (
        <CenteredMessage
          fullScreen
          isError
          message={error}
          action={{
            label: t('common.retry'),
            onPress: () => {
              setError(null);
              void load();
            },
          }}
        />
      );
    }
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={users}
        keyExtractor={(user) => user.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { flexGrow: 1, paddingVertical: spacing.small }]}
        ListEmptyComponent={<CenteredMessage message={t('block.none')} />}
        renderItem={({ item }) => (
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.medium, paddingHorizontal: 16, paddingVertical: 10 }}
          >
            <UserAvatar path={item.avatar_url} username={item.username} size={48} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: colors.onBackground }}>
                {displayName(item.username, t)}
              </Text>
              <Text style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
                {t('block.since', { date: formatServerDate(item.blocked_at, t) })}
              </Text>
            </View>
            <ActionButton
              variant="outlined"
              enabled={busyId === null}
              label={t('block.unblock')}
              onPress={() => void unblock(item.id)}
            />
          </View>
        )}
      />
    </View>
  );
}
