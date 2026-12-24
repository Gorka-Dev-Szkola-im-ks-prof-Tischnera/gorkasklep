// Uruchamiane przed każdym plikiem testów (`jest.setupFiles` w package.json).

// Ukośnik na końcu celowo: client.ts ma go obciąć.
process.env.EXPO_PUBLIC_API_URL = 'http://api.test/';
process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client';

// SecureStore w pamięci: działa jak prawdziwy, ale każdy plik testów zaczyna od pustego.
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      items.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      items.delete(key);
    }),
  };
});

// Gotowy mock z expo-crypto zwraca `undefined`, a każda wiadomość na czacie musi mieć inne id.
jest.mock('expo-crypto', () => {
  let last = 0;
  return { randomUUID: () => `uuid-${(last += 1)}` };
});

jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));

// Zob. fakeCompose.tsx: ekrany są prawdziwe, tylko zamiast Compose rysują je zwykłe widoki.
jest.mock('@expo/ui/jetpack-compose', () => jest.requireActual('./fakeCompose').compose);
jest.mock('@expo/ui/jetpack-compose/modifiers', () => ({ fillMaxWidth: jest.fn(), size: jest.fn(), width: jest.fn() }));
