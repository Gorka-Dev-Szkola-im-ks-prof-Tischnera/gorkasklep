import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { Conversation } from '@/api/chat';
import { parseServerDate } from '@/api/listings';
import { displayName } from '@/components/listing/listingFormat';
import { Thumbnail } from '@/components/listing/Thumbnail';
import { UserAvatar } from '@/components/UserAvatar';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';
import { formatListTime, messagePreview } from './chatFormat';

/** Rozmowa na liście „Wiadomości”. */
export function ConversationRow({ conversation, first, last: isLast }: {
  conversation: Conversation;
  /** Skrajne wiersze zaokrąglają wspólne pudełko. */
  first: boolean;
  last: boolean;
}) {
  const t = useT();
  const { colors } = useAppTheme();
  const { other_user: other, listing, last_message: last, unread_count: unread } = conversation;
  const isUnread = unread > 0;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: conversation.id } })}
      accessibilityRole="button"
      android_ripple={{ color: colors.outlineVariant }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.medium,
        paddingHorizontal: 16,
        paddingVertical: spacing.medium,
        overflow: 'hidden',
        borderTopLeftRadius: first ? 28 : 0,
        borderTopRightRadius: first ? 28 : 0,
        borderBottomLeftRadius: isLast ? 28 : 0,
        borderBottomRightRadius: isLast ? 28 : 0,
        borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: colors.outlineVariant,
        backgroundColor: colors.card,
      }}
    >
      <View style={{ marginRight: 4, marginBottom: 4 }}>
        <Thumbnail path={listing.main_image} style={{ width: 60, aspectRatio: 1, borderRadius: 18 }} />
        <View
          style={{ position: 'absolute', right: -8, bottom: -6, borderRadius: 18, borderWidth: 3, borderColor: colors.card }}
        >
          <UserAvatar path={other.avatar_url} username={other.username} size={28} />
        </View>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.small }}>
          <Text
            numberOfLines={1}
            style={{ flex: 1, fontSize: 16, fontWeight: isUnread ? '700' : '600', color: colors.onBackground }}
          >
            {displayName(other.username, t)}
          </Text>
          <Text style={{ fontSize: 12, color: isUnread ? colors.primary : colors.onSurfaceVariant }}>
            {formatListTime(parseServerDate(last.created_at), t)}
          </Text>
        </View>
        <Text numberOfLines={1} style={{ fontSize: 13, color: colors.onSurfaceVariant }}>
          {listing.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.small }}>
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontSize: 14,
              fontWeight: isUnread ? '600' : '400',
              color: isUnread ? colors.onBackground : colors.onSurfaceVariant,
            }}
          >
            {last.is_mine ? `${t('chat.you')} ` : ''}
            {messagePreview(last, t)}
          </Text>
          {isUnread && (
            <View
              style={{
                minWidth: 20,
                height: 20,
                paddingHorizontal: 6,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.primary,
              }}
            >
              <Text
                allowFontScaling={false}
                accessibilityLabel={t('chat.unread', { count: unread })}
                style={{ fontSize: 12, fontWeight: '700', color: colors.onPrimary }}
              >
                {unread > 99 ? '99+' : unread}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}
