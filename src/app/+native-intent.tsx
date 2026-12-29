// Deep link powrotu z logowania GorkaAPI (`listingapp://auth?code=...`, w Expo Go `exp://…/--/auth`)
// odbiera WebBrowser.openAuthSessionAsync w src/auth/gorkaapi.ts, a spóźniony src/hooks/useGorkaReturn.ts.
// Router nie ma ekranu `/auth`, więc bez tego pokazałby „nie znaleziono”. Dla działającej aplikacji zostajemy
// na bieżącym ekranie; gdy link uruchomił aplikację od zera, otwieramy start.
const AUTH_CALLBACK = /^(?:[a-z][\w+.-]*:\/\/(?:[^/?#]*\/--\/)?)?\/?auth(?:[/?#]|$)/i;

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (AUTH_CALLBACK.test(path)) return initial ? '/' : null;
    return path;
  } catch {
    return '/';
  }
}
