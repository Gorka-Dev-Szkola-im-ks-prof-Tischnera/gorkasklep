import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Od tej szerokości treści układ się rozszerza: rozłożony iPhone Duo, składane telefony z Androidem, tablety. */
const WIDE_CONTENT = 600;
/** Kafelek siatki nie jest węższy, chyba że nie mieszczą się dwie kolumny. */
const MIN_TILE = 180;
/** Najszersza wygodna kolumna rozmowy, listy ustawień i komunikatu. */
const READABLE_WIDTH = 720;

/**
 * Miejsce na treść w aktualnym oknie. Zmienia się w trakcie działania (składanie, obrót, Split View).
 * Na iPhonie Duo system rysuje zegar i zakładki w pionowym pasku z boku ekranu i zgłasza go jako margines
 * `left` albo `right`. Listy w React Native same go nie omijają, więc dodaj te odstępy do ich zawartości.
 */
export function useScreenLayout() {
  const { width, height } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const contentWidth = width - left - right;
  const isWide = contentWidth >= WIDE_CONTENT;
  const extra = Math.max(0, (contentWidth - READABLE_WIDTH) / 2);
  return {
    width,
    height,
    left,
    right,
    isWide,
    /** Dwa panele obok siebie; w pionie na szerokim ekranie lepszy jest układ jeden pod drugim. */
    isSplit: isWide && width > height,
    gridColumns: Math.max(2, Math.floor(contentWidth / MIN_TILE)),
    /** Omija pasek boczny i wyśrodkowuje treść, która na całej szerokości byłaby za szeroka. */
    readable: { paddingLeft: left + extra, paddingRight: right + extra },
  };
}
