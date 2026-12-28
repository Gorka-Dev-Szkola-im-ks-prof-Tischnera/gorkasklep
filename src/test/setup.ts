// Uruchamiane przed każdym plikiem testów. Adres, który nie istnieje: testy nigdy nie mogą
// trafić na prawdziwy backend z `.env`.
process.env.EXPO_PUBLIC_API_URL = 'http://backend.test/';

jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void values.set(key, value)),
    getItem: jest.fn((key: string) => values.get(key) ?? null),
    setItem: jest.fn((key: string, value: string) => void values.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void values.delete(key)),
  };
});

// Testy sprawdzają polskie teksty; inny język ustawia sam test.
jest.mock('expo-localization', () => ({ getLocales: jest.fn(() => [{ languageCode: 'pl' }]) }));

jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));
