import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Serwer i tak kompresuje do WebP 1920 px; mniejszy plik to szybsza wysyłka.
const MAX_SIDE = 2000;
const JPEG_QUALITY = 0.8;

/** Zdjęcie gotowe do wysłania: lokalny JPEG i jego wymiary. */
export type UploadPhoto = { uri: string; width: number; height: number };

/**
 * Zapisuje zdjęcie jako JPEG o dłuższym boku najwyżej 2000 px. Serwer nie przyjmuje HEIC,
 * a galeria może go zwrócić, więc konwertujemy każde zdjęcie.
 */
export async function toUploadPhoto(uri: string): Promise<UploadPhoto> {
  // maxWidth/maxHeight zmniejszają obraz już przy dekodowaniu, więc pełne 50 Mpx nie trafia do pamięci.
  const image = await ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE }).renderAsync();
  const { uri: saved, width, height } = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return { uri: saved, width, height };
}

/** `toUploadPhoto()`, gdy wystarczy URI nowego pliku. */
export async function toUploadJpeg(uri: string): Promise<string> {
  return (await toUploadPhoto(uri)).uri;
}
