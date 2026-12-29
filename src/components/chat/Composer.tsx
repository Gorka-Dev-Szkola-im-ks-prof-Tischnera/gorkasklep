import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { MESSAGE_MAX } from '@/api/chat';
import { GlassSurface } from '@/components/GlassSurface';
import { fonts } from '@/fonts';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';
import { toUploadPhoto, type UploadPhoto } from '@/utils/uploadImage';

const MAX_PHOTOS = 10;
const THUMB = 72;

const showError = (text1: string, text2?: string) => Toast.show({ type: 'error', text1, text2 });

/** Pole wiadomości z wyborem zdjęć i przyciskiem wysyłania. Zdjęcia widać przed wysłaniem, a tekst jest podpisem. */
export function Composer({ onSend }: { onSend: (body: string, photos: UploadPhoto[]) => void }) {
  const t = useT();
  const { colors } = useAppTheme();
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<UploadPhoto[]>([]);
  const [processing, setProcessing] = useState(false);
  const canSend = !processing && (text.trim().length > 0 || photos.length > 0);
  const remaining = MAX_PHOTOS - photos.length;
  const canAdd = !processing && remaining > 0;

  const addPhotos = async (pick: () => Promise<ImagePicker.ImagePickerResult>) => {
    setProcessing(true);
    try {
      const result = await pick();
      if (result.canceled) return;
      // Kolejno, żeby nie dekodować kilku dużych zdjęć naraz.
      const added: UploadPhoto[] = [];
      for (const asset of result.assets.slice(0, remaining)) added.push(await toUploadPhoto(asset.uri));
      setPhotos((current) => [...current, ...added]);
      if (result.assets.length > remaining) showError(t('photo.max', { max: MAX_PHOTOS }));
    } catch {
      showError(t('photo.prepareFailed'), t('photo.chooseOther'));
    } finally {
      setProcessing(false);
    }
  };

  const pickFromGallery = () =>
    addPhotos(() =>
      ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        orderedSelection: true,
        quality: 1,
      }),
    );

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showError(t('photo.noCamera'), t('photo.allowInSettings'));
      return;
    }
    await addPhotos(() => ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  return (
    <View>
      {(photos.length > 0 || processing) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: spacing.small, paddingHorizontal: spacing.small, paddingTop: spacing.small }}
        >
          {photos.map((photo, index) => (
            <View key={photo.uri}>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                accessibilityLabel={t('photo.toSend', { number: index + 1 })}
                style={{ width: THUMB, height: THUMB, borderRadius: 12, backgroundColor: colors.surfaceVariant }}
              />
              <Pressable
                onPress={() => setPhotos((current) => current.filter((item) => item.uri !== photo.uri))}
                accessibilityRole="button"
                accessibilityLabel={t('photo.deleteNumber', { number: index + 1 })}
                hitSlop={10}
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  borderRadius: 12,
                  padding: 4,
                  backgroundColor: 'rgba(0, 0, 0, 0.6)',
                }}
              >
                <Ionicons name="close" size={16} color="white" />
              </Pressable>
            </View>
          ))}
          {processing && (
            <View style={{ width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
        </ScrollView>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', padding: spacing.small }}>
        <AttachButton icon="image-outline" label={t('photo.fromGallery')} enabled={canAdd} onPress={pickFromGallery} />
        <AttachButton icon="camera-outline" label={t('photo.take')} enabled={canAdd} onPress={takePhoto} />
        <GlassSurface
          style={{
            flex: 1,
            marginHorizontal: spacing.small,
            borderRadius: 24,
            backgroundColor: colors.card,
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={MESSAGE_MAX}
            placeholder={photos.length > 0 ? t('chat.addCaption') : t('chat.write')}
            placeholderTextColor={colors.onSurfaceVariant}
            accessibilityLabel={t('chat.body')}
            style={{
              minHeight: 48,
              maxHeight: 132,
              paddingHorizontal: 16,
              paddingVertical: 12,
              fontSize: 16,
              fontFamily: fonts.medium,
              color: colors.onSurface,
            }}
          />
        </GlassSurface>
        <Pressable
          disabled={!canSend}
          onPress={() => {
            onSend(text, photos);
            setText('');
            setPhotos([]);
          }}
          accessibilityRole="button"
          accessibilityLabel={t('chat.send')}
          accessibilityState={{ disabled: !canSend }}
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: canSend ? colors.primary : colors.surfaceVariant,
          }}
        >
          <Ionicons name="send" size={20} color={canSend ? colors.onPrimary : colors.onSurfaceVariant} />
        </Pressable>
      </View>
    </View>
  );
}

function AttachButton({ icon, label, enabled, onPress }: {
  icon: 'image-outline' | 'camera-outline';
  label: string;
  enabled: boolean;
  onPress: () => Promise<void>;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      disabled={!enabled}
      onPress={() => void onPress()}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      style={{ width: 40, height: 48, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.4 }}
    >
      <Ionicons name={icon} size={24} color={colors.onSurfaceVariant} />
    </Pressable>
  );
}
