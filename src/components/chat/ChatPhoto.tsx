import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import { fetchUnreadCount } from '@/api/chat';
import { API_URL, getAccessToken } from '@/api/client';
import { GlassSurface } from '@/components/GlassSurface';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';

/** `uri` to plik na telefonie albo ścieżka z API (`/api/chat/…`), która wymaga tokenu. */
export type ChatPhotoSource = { uri: string; width: number; height: number };

export const CHAT_PHOTO_WIDTH = 240;

/** Zdjęcie w dymku; dotknięcie otwiera je na pełnym ekranie. */
export function ChatPhoto({ photo }: { photo: ChatPhotoSource }) {
  const t = useT();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [fullscreen, setFullscreen] = useState(false);
  const [token, setToken] = useState(getAccessToken);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  const isRemote = photo.uri.startsWith('/');
  const source = isRemote
    ? { uri: `${API_URL}${photo.uri}`, headers: { Authorization: `Bearer ${token}` }, cacheKey: photo.uri }
    : { uri: photo.uri };
  // Bardzo wąskie i bardzo szerokie zdjęcia są w dymku przycięte; całe widać na pełnym ekranie.
  const aspectRatio = Math.min(1.8, Math.max(0.6, photo.width / photo.height));

  const reload = async () => {
    // Zdjęcia nie przechodzą przez `api`, więc wygasły token odświeża za nie to małe zapytanie.
    await fetchUnreadCount().catch(() => undefined);
    setToken(getAccessToken());
    setFailed(false);
    setAttempt((value) => value + 1);
  };

  if (failed) {
    return (
      <Pressable
        onPress={() => void reload()}
        accessibilityRole="button"
        style={{
          width: CHAT_PHOTO_WIDTH,
          aspectRatio,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.small,
          backgroundColor: colors.surfaceVariant,
        }}
      >
        <Ionicons name="image-outline" size={32} color={colors.onSurfaceVariant} />
        <Text style={{ textAlign: 'center', fontSize: 13, color: colors.onSurfaceVariant }}>
          {t('photo.loadFailed')}
        </Text>
      </Pressable>
    );
  }

  return (
    <>
      <Pressable onPress={() => setFullscreen(true)} accessibilityRole="imagebutton" accessibilityLabel={t('photo.photo')}>
        <Image
          key={attempt}
          source={source}
          contentFit="cover"
          transition={isRemote ? 150 : 0}
          onError={() => {
            // Pierwszy błąd to zwykle wygasły token: ponawiamy raz bez pytania.
            if (isRemote && attempt === 0) void reload();
            else setFailed(true);
          }}
          style={{ width: CHAT_PHOTO_WIDTH, aspectRatio, backgroundColor: colors.surfaceVariant }}
        />
      </Pressable>
      <Modal visible={fullscreen} animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View style={{ flex: 1, backgroundColor: 'black' }}>
          <Image source={source} contentFit="contain" accessibilityLabel={t('photo.photo')} style={{ flex: 1 }} />
          <GlassSurface
            interactive
            style={{
              position: 'absolute',
              top: insets.top + 8,
              left: insets.left + 8,
              borderRadius: 24,
              backgroundColor: 'rgba(0, 0, 0, 0.6)',
            }}
          >
            <Pressable
              onPress={() => setFullscreen(false)}
              accessibilityRole="button"
              accessibilityLabel={t('photo.close')}
              style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={24} color="white" />
            </Pressable>
          </GlassSurface>
        </View>
      </Modal>
    </>
  );
}
