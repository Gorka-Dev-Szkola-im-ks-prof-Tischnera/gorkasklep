// Rozszerza app.json. Schemat URL Google dla iOS zależy od zmiennej środowiskowej, więc nie może być w JSON-ie.
const GOOGLE_PLUGIN = '@react-native-google-signin/google-signin';
const CLIENT_SUFFIX = '.apps.googleusercontent.com';

module.exports = ({ config }) => {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!clientId?.endsWith(CLIENT_SUFFIX)) return config;

  const iosUrlScheme = `com.googleusercontent.apps.${clientId.slice(0, -CLIENT_SUFFIX.length)}`;
  return {
    ...config,
    // Android dalej bierze konfigurację z `android.googleServicesFile` (dodaje ją sam prebuild).
    plugins: config.plugins.map((plugin) => (plugin === GOOGLE_PLUGIN ? [plugin, { iosUrlScheme }] : plugin)),
  };
};
