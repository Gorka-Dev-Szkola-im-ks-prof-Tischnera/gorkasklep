import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import type { ChatUser, Conversation } from '@/api/chat';
import { draftKey, loadOlderMessages, openThread, sendMessage } from '@/api/chatStore';
import { ActionButton } from '@/components/ActionButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Composer } from '@/components/chat/Composer';
import { ListingBar } from '@/components/chat/ListingBar';
import { MessageList } from '@/components/chat/MessageList';
import { MoreMenu } from '@/components/MoreMenu';
import { displayName } from '@/components/listing/listingFormat';
import { UserAvatar } from '@/components/UserAvatar';
import { useDraft, useThread } from '@/hooks/useChat';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT, type Translate } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';
import { changeBlock, confirmBlock } from '@/utils/confirmBlock';

/** `id` to rozmowa albo `new` (wtedy z `listingId`): nowa powstaje dopiero z pierwszą wiadomością. */
export default function ConversationScreen() {
  const t = useT();
  const { id, listingId } = useLocalSearchParams<{ id: string; listingId?: string }>();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { readable } = useScreenLayout();
  const headerHeight = useHeaderHeight();
  const keyboardVisible = useKeyboardVisible();

  const newKey = id === 'new' && listingId ? draftKey(listingId) : null;
  const { draft, draftThread, conversationId: startedId } = useDraft(listingId, newKey);
  const conversationId = id === 'new' ? startedId : id;
  const opened = useThread(conversationId);
  const { conversation } = opened;
  const thread = opened.thread ?? draftThread;
  // Zaraz po pierwszej wiadomości szczegóły rozmowy jeszcze się pobierają.
  const info = conversation ?? draft;
  const key = conversationId ?? newKey;

  const header = (
    <Stack.Screen
      options={{
        // Pod nagłówkiem jest pasek ogłoszenia, więc treść nie może pod niego wchodzić (na iOS domyślnie wchodzi).
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.background },
        headerTitle: () => (info ? <HeaderUser user={info.other_user} /> : null),
        headerRight: conversation ? () => <MoreMenu actions={conversationActions(conversation, t)} /> : undefined,
      }}
    />
  );

  if (thread?.error || (id === 'new' && !draft)) {
    return (
      <>
        {header}
        <CenteredMessage
          fullScreen
          isError
          message={thread?.error ?? t('chat.notFound')}
          action={
            conversationId
              ? { label: t('common.retry'), onPress: () => void openThread(conversationId) }
              : { label: t('common.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/chat')) }
          }
        />
      </>
    );
  }
  if (!thread?.loaded || !info || !key) {
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        {header}
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const isEmpty = thread.messages.length === 0 && thread.outbox.length === 0;
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={[layout.screen, { backgroundColor: colors.background }]}
    >
      {header}
      <ListingBar listing={info.listing} />
      {isEmpty ? (
        <View style={[layout.screen, layout.centeredContent, readable]}>
          <Text style={{ paddingHorizontal: spacing.large, textAlign: 'center', fontSize: 15, color: colors.onSurfaceVariant }}>
            {t('chat.writeFirst')}
          </Text>
        </View>
      ) : (
        <MessageList
          thread={thread}
          otherLastReadId={conversation?.other_last_read_id ?? 0}
          onLoadOlder={() => conversationId && void loadOlderMessages(conversationId)}
        />
      )}
      <View style={[readable, { paddingBottom: keyboardVisible ? 0 : insets.bottom }]}>
        {conversation && !conversation.can_send ? (
          <CannotSend conversation={conversation} />
        ) : (
          <Composer onSend={(body, photos) => sendMessage(key, body, photos)} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function conversationActions({ id, other_user: other, blocked_by_me: blocked }: Conversation, t: Translate) {
  return [
    {
      label: t('report.title'),
      onPress: () =>
        router.push({
          pathname: '/report',
          // Bez `userId` nie proponujemy blokady osoby, która jest już zablokowana.
          params: {
            type: 'conversation',
            id,
            userId: blocked ? undefined : other.id,
            username: other.username ?? undefined,
          },
        }),
    },
    blocked
      ? { label: t('block.unblock'), onPress: () => void changeBlock(other.id, false) }
      : { label: t('block.block'), onPress: () => confirmBlock({ userId: other.id, name: displayName(other.username, t) }) },
  ];
}

/** Zamiast pola tekstowego. O blokadzie mówimy tylko wtedy, gdy założył ją ten użytkownik. */
function CannotSend({ conversation }: { conversation: Conversation }) {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing.small, padding: 16 }}>
      <Text style={{ textAlign: 'center', fontSize: 15, color: colors.onSurfaceVariant }}>
        {conversation.blocked_by_me ? t('block.youBlocked') : t('chat.cannotSend')}
      </Text>
      {conversation.blocked_by_me && (
        <ActionButton
          variant="outlined"
          label={t('block.unblock')}
          onPress={() => void changeBlock(conversation.other_user.id, false)}
        />
      )}
    </View>
  );
}

/** Rozmówca w nagłówku; otwiera jego profil. */
function HeaderUser({ user }: { user: ChatUser }) {
  const t = useT();
  const { colors } = useAppTheme();
  const name = displayName(user.username, t);
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/user/[userId]',
          params: { userId: user.id, username: user.username ?? undefined, avatar: user.avatar_url ?? undefined },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={t('profile.of', { name })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.medium }}
    >
      <UserAvatar path={user.avatar_url} username={user.username} size={36} />
      <Text numberOfLines={1} style={{ maxWidth: 200, fontSize: 18, fontWeight: '600', color: colors.onBackground }}>
        {name}
      </Text>
    </Pressable>
  );
}

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}
