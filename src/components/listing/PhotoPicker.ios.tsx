import { Ionicons } from '@expo/vector-icons';
import { ProgressView, RNHostView, Section } from '@expo/ui/swift-ui';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { NavigationRow, Supporting } from '@/components/swiftui';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';
import { MAX_PHOTOS, usePhotoPicker, type PhotoPickerProps } from './usePhotoPicker';

const THUMB = 120;

/** Sekcja ze zdjęciami ogłoszenia: galeria, aparat, usuwanie i kolejność. Renderuj w `Form`. */
export function PhotoPicker({ photos, onChange, error, photoErrors, enabled }: PhotoPickerProps) {
  const t = useT();
  const { colors } = useAppTheme();
  const { processing, pickError, editable, canAdd, pickFromGallery, takePhoto, move, remove } =
    usePhotoPicker(photos, onChange, enabled);

  return (
    <Section
      title={t('photo.count', { count: photos.length, max: MAX_PHOTOS })}
      footer={<Supporting error={pickError ?? error} hint={t('photo.firstIsMain')} />}
    >
      {photos.length > 0 && (
        <RNHostView matchContents={{ vertical: true }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.medium }}>
            {photos.map((photo, index) => {
              const photoError = photoErrors[photo.key];
              return (
                <View key={photo.key} style={{ width: THUMB, gap: 4 }}>
                  <Image
                    source={{ uri: photo.uri }}
                    contentFit="cover"
                    accessibilityLabel={t('photo.number', { number: index + 1 })}
                    style={{
                      width: THUMB,
                      height: THUMB,
                      borderRadius: 16,
                      borderWidth: photoError ? 2 : 0,
                      borderColor: colors.error,
                    }}
                  />
                  <View style={{ flexDirection: 'row' }}>
                    <PhotoAction
                      icon="chevron-back"
                      label={t('photo.moveLeft')}
                      enabled={editable && index > 0}
                      onPress={() => move(index, index - 1)}
                    />
                    <PhotoAction icon="trash-outline" label={t('photo.delete')} enabled={editable} onPress={() => remove(photo.key)} />
                    <PhotoAction
                      icon="chevron-forward"
                      label={t('photo.moveRight')}
                      enabled={editable && index < photos.length - 1}
                      onPress={() => move(index, index + 1)}
                    />
                  </View>
                  {index === 0 && <Text style={{ textAlign: 'center', fontSize: 13, color: colors.primary }}>{t('photo.main')}</Text>}
                  {photoError && <Text style={{ fontSize: 13, color: colors.error }}>{photoError}</Text>}
                </View>
              );
            })}
          </ScrollView>
        </RNHostView>
      )}
      {processing && <ProgressView />}
      <NavigationRow
        title={t('photo.chooseGallery')}
        systemImage="photo.on.rectangle"
        enabled={canAdd}
        onPress={() => void pickFromGallery()}
      />
      <NavigationRow title={t('photo.take')} systemImage="camera" enabled={canAdd} onPress={() => void takePhoto()} />
    </Section>
  );
}

function PhotoAction({ icon, label, enabled, onPress }: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  enabled: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      disabled={!enabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.3 }}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
}
