import { Host, OutlinedButton, Text as ComposeText } from '@expo/ui/jetpack-compose';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';

import { getErrorMessage } from '@/api/client';
import { fetchBlockedUsers, type BlockedUser } from '@/api/moderation';
import { CenteredMessage } from '@/components/CenteredMessage';
import { displayName, formatServerDate } from '@/components/listing/listingFormat';
import { UserAvatar } from '@/components/UserAvatar';
import { layout, spacing, useAppTheme } from '@/theme';
import { changeBlock } from '@/utils/confirmBlock';

export default function BlockedUsersScreen() {
  const { scheme, colors } = useAppTheme();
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
        .catch((err: unknown) => setError(getErrorMessage(err, 'Nie udało się pobrać listy'))),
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
          isError
          message={error}
          action={{
            label: 'Spróbuj ponownie',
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
        contentContainerStyle={{ flexGrow: 1, paddingVertical: spacing.small }}
        ListEmptyComponent={<CenteredMessage message="Nikogo nie blokujesz." />}
        renderItem={({ item }) => (
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.medium, paddingHorizontal: 16, paddingVertical: 10 }}
          >
            <UserAvatar path={item.avatar_url} username={item.username} size={48} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: colors.onBackground }}>
                {displayName(item.username)}
              </Text>
              <Text style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
                Od {formatServerDate(item.blocked_at)}
              </Text>
            </View>
            <Host matchContents colorScheme={scheme}>
              <OutlinedButton enabled={busyId === null} onClick={() => void unblock(item.id)}>
                <ComposeText>Odblokuj</ComposeText>
              </OutlinedButton>
            </Host>
          </View>
        )}
      />
    </View>
  );
}
