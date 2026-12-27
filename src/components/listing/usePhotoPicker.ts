import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { toUploadJpeg } from '@/utils/uploadImage';

export const MAX_PHOTOS = 10;

export type Photo = { key: string; uri: string };

export type PhotoPickerProps = {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  /** Błąd całej listy (np. brak zdjęć). */
  error?: string;
  /** Błędy poszczególnych zdjęć, po `Photo.key`. */
  photoErrors: Record<string, string>;
  enabled: boolean;
};

let nextKey = 0;

/** Wybór, usuwanie i kolejność zdjęć ogłoszenia, wspólne dla Androida i iOS. */
export function usePhotoPicker(photos: Photo[], onChange: (photos: Photo[]) => void, enabled: boolean) {
  const [processing, setProcessing] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const remaining = MAX_PHOTOS - photos.length;
  // W trakcie przetwarzania lista jest zablokowana, bo addAssets dopisze zdjęcia do obecnej.
  const editable = enabled && !processing;
  const canAdd = editable && remaining > 0;

  const addAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    if (assets.length === 0) return;
    setProcessing(true);
    setPickError(null);
    try {
      // Kolejno, żeby nie dekodować kilku dużych zdjęć naraz.
      const added: Photo[] = [];
      for (const asset of assets.slice(0, remaining)) {
        added.push({ key: `photo-${nextKey++}`, uri: await toUploadJpeg(asset.uri) });
      }
      onChange([...photos, ...added]);
      if (assets.length > remaining) setPickError(`Można dodać maksymalnie ${MAX_PHOTOS} zdjęć.`);
    } catch {
      setPickError('Nie udało się przygotować zdjęcia. Wybierz inne.');
    } finally {
      setProcessing(false);
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      orderedSelection: true,
      quality: 1,
    });
    if (!result.canceled) await addAssets(result.assets);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPickError('Brak dostępu do aparatu. Zezwól na niego w ustawieniach systemu.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled) await addAssets(result.assets);
  };

  const move = (from: number, to: number) => {
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const remove = (key: string) => onChange(photos.filter((photo) => photo.key !== key));

  return { processing, pickError, editable, canAdd, pickFromGallery, takePhoto, move, remove };
}
