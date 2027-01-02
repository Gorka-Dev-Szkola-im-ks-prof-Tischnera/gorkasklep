// Uzupełnia src/test/setup.ts w testach z `src/__tests__/android`, które używają plików w wersji na Androida.
process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client';

// Gotowy mock z expo-crypto zwraca `undefined`, a każda wiadomość na czacie musi mieć inne id.
jest.mock('expo-crypto', () => {
  let last = 0;
  return { randomUUID: () => `uuid-${(last += 1)}` };
});

// Turnstile (`CaptchaWidget`): test sam wysyła wiadomości, które wysłałaby strona.
jest.mock('react-native-webview', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return { WebView: (props: object) => createElement(View, { testID: 'webview', ...props }) };
});

// Zob. fakeCompose.tsx: ekrany są prawdziwe, tylko zamiast Compose rysują je zwykłe widoki.
jest.mock('@expo/ui/jetpack-compose', () => jest.requireActual('./fakeCompose').compose);
jest.mock('@expo/ui/jetpack-compose/modifiers', () => ({
  fillMaxWidth: jest.fn(),
  size: jest.fn(),
  width: jest.fn(),
  weight: jest.fn(),
  toggleable: (_value: boolean, onToggle: () => void) => ({ onToggle }),
}));
