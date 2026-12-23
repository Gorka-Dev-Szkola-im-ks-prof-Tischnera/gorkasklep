import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import type { Conversation } from '@/api/chat';
import {
  getChatState,
  openThread,
  refreshConversations,
  refreshUnread,
  startChatConnection,
  stopChatConnection,
  subscribeChat,
} from '@/api/chatStore';
import { dismissConversationNotifications } from '@/api/push';

function useChatState() {
  return useSyncExternalStore(subscribeChat, getChatState);
}

/** Liczba nieprzeczytanych wiadomości na ikonę zakładki. */
export function useUnreadCount(): number {
  return useSyncExternalStore(subscribeChat, () => getChatState().unread);
}

/** Lista rozmów, ostatnio aktywne na górze; odświeża się przy każdym wejściu na ekran. */
export function useConversationList() {
  const state = useChatState();
  useFocusEffect(
    useCallback(() => {
      void refreshConversations();
      refreshUnread();
    }, []),
  );
  const items = [...(state.listIds ?? [])]
    .flatMap((id): Conversation[] => {
      const item = state.conversations.get(id);
      return item ? [item] : [];
    })
    .sort((a, b) => b.last_message.id - a.last_message.id);
  return {
    items,
    loading: state.listIds === null && state.listError === null,
    error: state.listError,
    loadingMore: state.listLoadingMore,
    moreError: state.listMoreError,
  };
}

function useAppActive(): boolean {
  const [active, setActive] = useState(() => AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => setActive(next !== 'background'));
    return () => subscription.remove();
  }, []);
  return active;
}

/** Połączenie na żywo, dopóki użytkownik ma dostęp do aplikacji, a ta jest na pierwszym planie. */
export function useChatConnection(enabled: boolean) {
  const active = useAppActive();
  useEffect(() => {
    if (!enabled || !active) return;
    startChatConnection();
    return stopChatConnection;
  }, [enabled, active]);
}

/** Rozmowa (`null` = jeszcze nie istnieje). Dopóki ekran jest widoczny, nowe wiadomości są od razu przeczytane. */
export function useThread(conversationId: string | null) {
  const state = useChatState();
  const active = useAppActive();
  useFocusEffect(
    useCallback(() => {
      if (!conversationId || !active) return;
      void dismissConversationNotifications(conversationId);
      return openThread(conversationId);
    }, [conversationId, active]),
  );
  return {
    conversation: conversationId ? state.conversations.get(conversationId) : undefined,
    thread: conversationId ? state.threads.get(conversationId) : undefined,
  };
}

/** Nowa rozmowa o ogłoszeniu; `conversationId` pojawia się po dotarciu pierwszej wiadomości. */
export function useDraft(listingId: string | undefined, key: string | null) {
  const state = useChatState();
  return {
    draft: listingId ? state.drafts.get(listingId) : undefined,
    draftThread: key ? state.threads.get(key) : undefined,
    conversationId: (listingId && state.started.get(listingId)) || null,
  };
}
