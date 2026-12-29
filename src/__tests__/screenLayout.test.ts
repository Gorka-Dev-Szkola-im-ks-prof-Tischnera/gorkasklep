import { renderHook } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useScreenLayout } from '@/hooks/useScreenLayout';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: jest.fn() }));

// Pasek boczny iPhone'a Duo ma 84 pt i może być z lewej (lewe okno w Split View) albo z prawej.
test.each([
  ['zwykły telefon', 390, 844, 0, 0, { gridColumns: 2, isWide: false, isSplit: false }, 0, 0],
  ['Duo złożony', 466, 678, 0, 84, { gridColumns: 2, isWide: false, isSplit: false }, 0, 84],
  ['Duo rozłożony', 951, 669, 0, 84, { gridColumns: 4, isWide: true, isSplit: true }, 73.5, 157.5],
  ['Duo rozłożony w pionie', 669, 951, 0, 0, { gridColumns: 3, isWide: true, isSplit: false }, 0, 0],
  ['Duo, lewe okno Split View', 469, 669, 84, 0, { gridColumns: 2, isWide: false, isSplit: false }, 84, 0],
])('%s', async (_name, width, height, left, right, expected, paddingLeft, paddingRight) => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height, scale: 3, fontScale: 1 });
  jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 0, bottom: 0, left, right });
  const { result } = await renderHook(() => useScreenLayout());
  expect(result.current).toMatchObject({ ...expected, readable: { paddingLeft, paddingRight } });
});
