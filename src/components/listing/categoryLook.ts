import type { ImageSource } from 'expo-image';

import { bloomAt, BLOOMS, type BloomColors } from '@/palette';

type CategoryLook = { bloom: BloomColors; art: ImageSource | number };

// Kategorie pochodzą z backendu i mogą się zmienić, więc rozpoznajemy je po nazwie, a nieznana
// dostaje kolejny kolor i pudełko.
const LOOKS: [RegExp, CategoryLook][] = [
  [/książ|podręcz|notat|zeszyt/, { bloom: BLOOMS.magenta, art: require('../../../assets/art/podreczniki.webp') }],
  [/druk/, { bloom: BLOOMS.violet, art: require('../../../assets/art/drukarka3d.webp') }],
  [/elektro|komputer|telefon|audio|gry|konsol/, { bloom: BLOOMS.cyan, art: require('../../../assets/art/sluchawki.webp') }],
  [/grafik|sztuk|plasty|rysun/, { bloom: BLOOMS.red, art: require('../../../assets/art/paleta.webp') }],
  [/ubra|odzie|merch|bluz|mod[ay]|obuwi/, { bloom: BLOOMS.gold, art: require('../../../assets/art/bluza.webp') }],
  [/usług|korepet|napraw|narzędz/, { bloom: BLOOMS.blue, art: require('../../../assets/art/narzedzia.webp') }],
  [/oddam|szukam|za darmo/, { bloom: BLOOMS.green, art: require('../../../assets/art/prezent.webp') }],
];
const BOX = require('../../../assets/art/box.webp') as number;

/** Kolor i grafika kategorii głównej. `index` to jej miejsce w drzewie. */
export function categoryLook(name: string, index: number): CategoryLook {
  const known = LOOKS.find(([pattern]) => pattern.test(name.toLowerCase()));
  return known ? known[1] : { bloom: bloomAt(index), art: BOX };
}
