import { renderHook } from '@testing-library/react-native';
import { useColorScheme } from 'react-native';

import { useAppTheme } from '@/theme';

// Preset jest-expo udaje iOS, więc `@/theme` to theme.ios.ts.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn() }));

test.each([
  ['light', 'light', '#121016', '#E8E6ED'],
  ['dark', 'dark', '#FFFFFF', '#121016'],
  [null, 'light', '#121016', '#E8E6ED'],
] as const)('systemowy motyw %s daje motyw %s', async (system, scheme, primary, background) => {
  jest.mocked(useColorScheme).mockReturnValue(system as ReturnType<typeof useColorScheme>);
  const { result } = await renderHook(() => useAppTheme());
  expect(result.current).toMatchObject({ scheme, colors: { primary, background } });
});
