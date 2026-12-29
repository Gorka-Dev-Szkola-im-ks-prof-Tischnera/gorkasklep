import { useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { Text } from '@/components/Text';
import { loadMoreConversations, refreshConversations, refreshUnread, retryConversations } from '@/api/chatStore';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConversationRow } from '@/components/chat/ConversationRow';
import { useConversationList } from '@/hooks/useChat';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

export default function ConversationsScreen() {
  const t = useT();
  const { colors } = useAppTheme();
  const { left, right } = useScreenLayout();
  const { items, loading, error, loadingMore, moreError } = useConversationList();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    refreshUnread();
    const message = await refreshConversations();
    setRefreshing(false);
    // Bez wczytanej listy błąd jest na środku ekranu.
    if (message && items.length > 0) {
      Toast.show({ type: 'error', text1: t('chat.refreshFailed'), text2: message });
    }
  };

  let empty = <CenteredMessage art={require('../../../../assets/art/szafka.webp')} message={t('chat.none')} />;
  if (error) {
    empty = (
      <CenteredMessage isError message={error} action={{ label: t('common.retry'), onPress: retryConversations }} />
    );
  } else if (loading) {
    empty = <ActivityIndicator style={{ padding: 24 }} color={colors.primary} />;
  }

  let footer: ReactElement | undefined;
  if (moreError) {
    footer = (
      <Pressable onPress={() => void loadMoreConversations()} accessibilityRole="button" style={{ padding: 16 }}>
        <Text style={{ textAlign: 'center', color: colors.error }}>{moreError}</Text>
        <Text style={{ textAlign: 'center', fontWeight: '600', color: colors.primary }}>{t('common.retry')}</Text>
      </Pressable>
    );
  } else if (loadingMore) {
    footer = <ActivityIndicator style={{ padding: 16 }} color={colors.primary} />;
  }

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <ConversationRow conversation={item} first={index === 0} last={index === items.length - 1} />
        )}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ flexGrow: 1, paddingVertical: 8, paddingLeft: left + 16, paddingRight: right + 16 }}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={() => {
          if (!moreError) void loadMoreConversations();
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surfaceContainer}
          />
        }
      />
    </View>
  );
}
