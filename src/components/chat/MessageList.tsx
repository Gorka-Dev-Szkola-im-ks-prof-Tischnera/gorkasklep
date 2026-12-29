import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';

import { Text } from '@/components/Text';
import type { Message } from '@/api/chat';
import { discardMessage, getSentPhoto, retryMessage, type OutgoingMessage, type Thread } from '@/api/chatStore';
import { parseServerDate } from '@/api/listings';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT, type Translate } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';
import { CHAT_PHOTO_WIDTH, ChatPhoto, type ChatPhotoSource } from './ChatPhoto';
import { formatDay, formatTime, isSameDay } from './chatFormat';

type Item = {
  key: string;
  body: string;
  photo: ChatPhotoSource | null;
  isMine: boolean;
  date: Date;
  /** Dzień do pokazania nad wiadomością (pierwsza danego dnia). */
  day: string | null;
  /** „Wysłano” / „Przeczytane” pod ostatnią własną wiadomością. */
  receipt: string | null;
  outgoing: OutgoingMessage | null;
};

function toPhoto({ image, is_mine, client_id }: Message): ChatPhotoSource | null {
  if (!image) return null;
  // Własne zdjęcie mamy na telefonie: dymek nie mrugnie po potwierdzeniu.
  const local = is_mine && client_id ? getSentPhoto(client_id) : undefined;
  return { uri: local ?? image.url, width: image.width, height: image.height };
}

function toItems(messages: Message[], outbox: OutgoingMessage[], otherLastReadId: number, t: Translate): Item[] {
  const lastMine = messages.findLast((message) => message.is_mine);
  const items: Item[] = [
    ...messages.map((message) => ({
      // Ten sam klucz przed i po potwierdzeniu, żeby dymek nie mrugnął.
      key: message.is_mine && message.client_id ? message.client_id : String(message.id),
      body: message.body,
      photo: toPhoto(message),
      isMine: message.is_mine,
      date: parseServerDate(message.created_at),
      day: null,
      receipt:
        message === lastMine && outbox.length === 0
          ? message.id <= otherLastReadId
            ? t('chat.read')
            : t('chat.sent')
          : null,
      outgoing: null,
    })),
    ...outbox.map((item) => ({
      key: item.clientId,
      body: item.body,
      photo: item.photo,
      isMine: true,
      date: new Date(item.createdAt),
      day: null,
      receipt: null,
      outgoing: item,
    })),
  ];
  return items.map((item, index) => {
    const previous = items[index - 1];
    return previous && isSameDay(previous.date, item.date) ? item : { ...item, day: formatDay(item.date, t) };
  });
}

type Props = { thread: Thread; otherLastReadId: number; onLoadOlder: () => void };

/** Wiadomości od dołu; starsze doładowują się przy przewijaniu w górę. */
export function MessageList({ thread, otherLastReadId, onLoadOlder }: Props) {
  const t = useT();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
  const items = toItems(thread.messages, thread.outbox, otherLastReadId, t).reverse();

  let older: ReactElement | undefined;
  if (thread.olderError) {
    older = (
      <Pressable onPress={onLoadOlder} accessibilityRole="button" style={{ padding: 16 }}>
        <Text style={{ textAlign: 'center', color: colors.error }}>{thread.olderError}</Text>
        <Text style={{ textAlign: 'center', fontWeight: '600', color: colors.primary }}>{t('common.retry')}</Text>
      </Pressable>
    );
  } else if (thread.loadingOlder) {
    older = <ActivityIndicator style={{ padding: 16 }} color={colors.primary} />;
  }

  return (
    <FlatList
      inverted
      style={{ flex: 1 }}
      data={items}
      keyExtractor={(item) => item.key}
      renderItem={({ item }) => <MessageBubble item={item} />}
      contentContainerStyle={{
        paddingLeft: readable.paddingLeft + 12,
        paddingRight: readable.paddingRight + 12,
        paddingVertical: spacing.small,
      }}
      keyboardShouldPersistTaps="handled"
      // Lista jest odwrócona, więc jej „koniec” i stopka są na górze.
      onEndReached={() => {
        if (!thread.olderError) onLoadOlder();
      }}
      onEndReachedThreshold={0.5}
      ListFooterComponent={older}
    />
  );
}

function MessageBubble({ item }: { item: Item }) {
  const t = useT();
  const { colors } = useAppTheme();
  const { outgoing } = item;
  const failed = outgoing?.status === 'failed';
  const textColor = item.isMine ? colors.onPrimary : colors.onSurface;
  return (
    <View>
      {item.day && (
        <Text style={{ alignSelf: 'center', paddingVertical: spacing.medium, fontSize: 12, color: colors.onSurfaceVariant }}>
          {item.day}
        </Text>
      )}
      <View style={{ alignItems: item.isMine ? 'flex-end' : 'flex-start', marginVertical: 2 }}>
        <View
          style={{
            maxWidth: '82%',
            overflow: 'hidden',
            borderRadius: 22,
            borderBottomRightRadius: item.isMine ? 8 : 22,
            borderBottomLeftRadius: item.isMine ? 22 : 8,
            backgroundColor: item.isMine ? colors.primary : colors.card,
            opacity: outgoing ? 0.7 : 1,
          }}
        >
          {item.photo && <ChatPhoto photo={item.photo} />}
          <View
            style={{
              // Podpis zawija się do szerokości zdjęcia.
              width: item.photo ? CHAT_PHOTO_WIDTH : undefined,
              paddingHorizontal: 14,
              paddingVertical: item.photo && !item.body ? 4 : 8,
            }}
          >
            {item.body !== '' && (
              <Text selectable style={{ fontSize: 16, lineHeight: 22, color: textColor }}>
                {item.body}
              </Text>
            )}
            <Text style={{ alignSelf: 'flex-end', fontSize: 11, color: textColor, opacity: 0.7 }}>
              {formatTime(item.date, t)}
            </Text>
          </View>
        </View>
        {(outgoing?.status === 'sending' || item.receipt) && (
          <Text style={{ fontSize: 12, paddingHorizontal: 4, color: colors.onSurfaceVariant }}>
            {item.receipt ?? t('common.sending')}
          </Text>
        )}
        {outgoing && failed && (
          <View style={{ alignItems: 'flex-end', maxWidth: '82%', paddingHorizontal: 4 }}>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Pressable onPress={() => retryMessage(outgoing.clientId)} accessibilityRole="button" hitSlop={10}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.error }}>{t('chat.notSent')}</Text>
              </Pressable>
              <Pressable
                onPress={() => discardMessage(outgoing.clientId)}
                accessibilityRole="button"
                accessibilityLabel={t('chat.discard')}
                hitSlop={10}
              >
                <Text style={{ fontSize: 13, color: colors.onSurfaceVariant }}>{t('common.delete')}</Text>
              </Pressable>
            </View>
            {outgoing.error && (
              <Text style={{ fontSize: 12, textAlign: 'right', color: colors.onSurfaceVariant }}>{outgoing.error}</Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
