import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import { translate } from '@/i18n';
import { isThreadOpen } from './chatStore';
import { api, getErrorMessage } from './client';

// ---- Powiadomienia push o wiadomościach (na razie tylko Android, bezpośrednio przez FCM) ----
//
// Backend wysyła `data: { type: 'message', conversation_id, tag }`, a token telefonu trzyma przy sesji.
// Hook: src/hooks/usePushNotifications.ts.

/** Ten sam identyfikator wysyła backend (push/fcm.py) i jest w app.json jako `defaultChannel`. */
const CHANNEL_ID = 'messages';

/** Rozmowa, której dotyczy powiadomienie, albo `null`. */
export function getConversationId(notification: Notifications.Notification): string | null {
  const { data } = notification.request.content;
  return data?.type === 'message' && typeof data.conversation_id === 'string' ? data.conversation_id : null;
}

// Dotyczy tylko aplikacji na pierwszym planie; w tle powiadomienie pokazuje sam system.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const conversationId = getConversationId(notification);
    const show = !conversationId || !isThreadOpen(conversationId);
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

async function sendToken(token: string) {
  await api.put('/api/user/push-token', { token });
}

async function register() {
  // Kanał musi istnieć przed prośbą o zgodę (Android 13+).
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: translate('nav.messages'),
    importance: AndroidImportance.HIGH,
  });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return;
  const { data } = await Notifications.getDevicePushTokenAsync();
  if (typeof data === 'string') await sendToken(data);
}

async function unregister() {
  await Notifications.dismissAllNotificationsAsync();
  // Token przestaje działać także wtedy, gdy nasz serwer nie potwierdził wylogowania. FCM musi jednak odpowiedzieć.
  await Notifications.unregisterForNotificationsAsync();
}

// Po kolei, żeby szybkie wylogowanie i zalogowanie nie usunęło świeżego tokenu.
let queue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>) {
  if (Platform.OS !== 'android') return;
  // Bez powiadomień aplikacja działa normalnie, więc nie przeszkadzamy użytkownikowi komunikatem.
  queue = queue.then(task).catch((error) => {
    console.log('Powiadomienia push są niedostępne:', getErrorMessage(error, 'błąd'));
  });
}

/** Prosi o zgodę i przypina telefon do bieżącej sesji. */
export const registerPush = () => enqueue(register);

const UNREGISTER_RETRY_MS = 30_000;

/**
 * Po wylogowaniu: usuwa powiadomienia i unieważnia token telefonu. Bez internetu to się nie uda, a serwer dalej
 * wysyłałby tu wiadomości poprzedniej osoby, więc próbuje do skutku, póki aplikacja jest otwarta.
 * Zwraca funkcję, która kończy próby (następne logowanie).
 */
export function unregisterPush(): () => void {
  if (Platform.OS !== 'android') return () => undefined;
  let waiting = false;
  let failed = false;

  const attempt = () => {
    if (waiting) return;
    waiting = true;
    enqueue(async () => {
      try {
        await unregister();
        stop();
      } catch (error) {
        // Do logów tylko pierwszy błąd: bez google-services.json każda próba kończy się tak samo.
        if (!failed) throw error;
      } finally {
        failed = true;
        waiting = false;
      }
    });
  };

  const timer = setInterval(attempt, UNREGISTER_RETRY_MS);
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') attempt();
  });
  const stop = () => {
    clearInterval(timer);
    subscription.remove();
  };

  attempt();
  return stop;
}

/** FCM czasem zmienia token w trakcie działania aplikacji. */
export function subscribePushToken() {
  return Notifications.addPushTokenListener(({ data }) => {
    if (typeof data === 'string') enqueue(() => sendToken(data));
  });
}

/** Usuwa z paska powiadomienia o rozmowie, którą użytkownik właśnie otworzył. */
export async function dismissConversationNotifications(conversationId: string) {
  if (Platform.OS !== 'android') return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    // Powiadomienie pokazane przez system nie ma `data`, ale jego identyfikator zawiera `tag`, czyli id rozmowy.
    const ids = presented.map(({ request }) => request.identifier).filter((id) => id.includes(conversationId));
    await Promise.all(ids.map((id) => Notifications.dismissNotificationAsync(id)));
  } catch (error) {
    console.log('Nie udało się usunąć powiadomień:', getErrorMessage(error, 'błąd'));
  }
}
