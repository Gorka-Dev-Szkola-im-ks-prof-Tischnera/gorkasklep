import { renderHook } from '@testing-library/react-native';
import { useColorScheme } from 'react-native';

import { useAppTheme } from '@/theme';

// Preset jest-expo udaje iOS, więc `@/theme` to theme.ios.ts.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn() }));

test.each([
  ['light', 'light', '#007AFF', '#FFFFFF'],
  ['dark', 'dark', '#0A84FF', '#000000'],
  [null, 'light', '#007AFF', '#FFFFFF'],
] as const)('systemowy motyw %s daje motyw %s', async (system, scheme, primary, background) => {
  jest.mocked(useColorScheme).mockReturnValue(system as ReturnType<typeof useColorScheme>);
  const { result } = await renderHook(() => useAppTheme());
  expect(result.current).toMatchObject({ scheme, colors: { primary, background } });
});
