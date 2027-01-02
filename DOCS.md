# Dokumentacja techniczna Gorka Market

Opis budowy aplikacji mobilnej: ekranów, komponentów, hooków, modułów i konfiguracji. Ogólne informacje o projekcie i instalacji zawiera [README.md](README.md).

## Spis treści

1. [Architektura](#1-architektura)
2. [Konfiguracja i budowanie](#2-konfiguracja-i-budowanie)
3. [Nawigacja i kontrola dostępu](#3-nawigacja-i-kontrola-dostępu)
4. [Ekrany](#4-ekrany)
5. [Komponenty](#5-komponenty)
6. [Hooki](#6-hooki)
7. [Warstwa API](#7-warstwa-api)
8. [Logowanie zewnętrzne](#8-logowanie-zewnętrzne)
9. [Czat](#9-czat)
10. [Języki](#10-języki)
11. [Motyw i narzędzia pomocnicze](#11-motyw-i-narzędzia-pomocnicze)
12. [Endpointy i kody błędów](#12-endpointy-i-kody-błędów)
13. [Testy](#13-testy)
14. [Zasady rozwoju kodu](#14-zasady-rozwoju-kodu)

---

## 1. Architektura

### Warstwy

| Warstwa | Katalog | Odpowiedzialność |
| --- | --- | --- |
| Ekrany | `src/app` | Trasy Expo Router. Składają komponenty i hooki. |
| Komponenty | `src/components` | Elementy interfejsu wielokrotnego użytku. |
| Hooki | `src/hooks`, `src/components/listing/use*.ts` | Stan i logika ekranów, wspólne dla Androida i iOS. |
| API | `src/api` | Żądania HTTP, WebSocket, sesja i wspólny stan. |
| Logowanie zewnętrzne | `src/auth` | Google, GorkaAPI, PKCE. |
| Tłumaczenia | `src/i18n` | Teksty w czterech językach. |

### Wersje dla platform

Plik z interfejsem Jetpack Compose ma odpowiednik `.ios.tsx` napisany w SwiftUI. Metro wybiera go na iOS, a TypeScript zawsze czyta plik podstawowy, dlatego obie wersje muszą eksportować te same nazwy i przyjmować te same właściwości. W dalszej części dokumentu oznaczenie **A/iOS** wskazuje element z dwiema wersjami. Pozostałe są wspólne.

### Host

Komponenty natywne (`@expo/ui`) działają tylko wewnątrz `Host`. Elementy opisane jako „w `Host`” wymagają, by zapewnił go ekran. Elementy „RN” umieszcza się bezpośrednio w widokach React Native.

### Wspólny stan

Projekt nie używa biblioteki do zarządzania stanem. Wspólne dane trzymają moduły według jednego wzorca: zmienna w module, funkcja odczytu, funkcja `subscribe…` i hook oparty na `useSyncExternalStore`.

| Stan | Moduł | Odczyt w komponencie |
| --- | --- | --- |
| Status logowania | `src/api/client.ts` | `useAuthBootstrap()` |
| Blokada konta | `src/api/accountBlock.ts` | `useSyncExternalStore(subscribeAccountBlock, getAccountBlock)` |
| Zalogowany użytkownik | `src/api/user.ts` | `useCurrentUser()` |
| Polubienia | `src/api/favorites.ts` | `useIsFavorite()`, `useFavorites()` |
| Czat | `src/api/chatStore.ts` | hooki z `src/hooks/useChat.ts` |
| Kryteria wyszukiwania | `src/hooks/useSearchCriteria.ts` | `useSearchCriteria()` |
| Język | `src/i18n/index.ts` | `useT()`, `useLanguagePreference()` |

Dane użytkownika, polubienia, czat i kryteria wyszukiwania są czyszczone przy wylogowaniu.

---

## 2. Konfiguracja i budowanie

### Pliki konfiguracyjne

| Plik | Zawartość |
| --- | --- |
| `app.json` | Nazwa, wersja, identyfikator `eu.gorka.gorkamarket`, schemat `listingapp`, ikony, pluginy, typowane trasy i React Compiler. |
| `app.config.js` | Rozszerza `app.json` o schemat URL Google dla iOS, wyliczany z `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`. |
| `tsconfig.json` | Tryb `strict` oraz aliasy `@/*` → `src/*` i `@/assets/*` → `assets/*`. Metro czyta aliasy z tego pliku. |
| `eslint.config.js` | Konfiguracja `eslint-config-expo`. |
| `package.json` | Zależności, skrypty i konfiguracja Jest. |
| `.env` | Zmienne środowiskowe (wzór w `.env.example`), niewersjonowany. |
| `google-services.json` | Konfiguracja Firebase dla Androida, niewersjonowana. Bez pliku `expo prebuild` dla Androida kończy się błędem. |
| `languages/{pl,en,de,uk}.json` | Opisy uprawnień do zdjęć i aparatu wyświetlane przez iOS. |

Zmienne środowiskowe opisuje [README](README.md#konfiguracja).

### Skrypty

| Polecenie | Działanie |
| --- | --- |
| `npm start` | Serwer Metro z przekierowaniem portu dla Androida. |
| `npm run android` | Kompilacja i instalacja na Androidzie z przekierowaniem portu. |
| `npm run ios` | Kompilacja i uruchomienie na iOS. |
| `npm run web` | Serwer Metro dla przeglądarki. Platforma nie jest wspierana przez interfejs aplikacji. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | Kontrola typów TypeScript. |
| `npm test` | Testy Jest. Jeden plik: `npm test -- chat`. |

`scripts/with-adb-reverse.js` uruchamia podane polecenie, a w tle co 4 sekundy wykonuje `adb reverse tcp:8000 tcp:8000` dla każdego podłączonego urządzenia. Dzięki temu przekierowanie wraca po odłączeniu kabla lub restarcie adb. Polecenia `npx expo …` uruchamiane bezpośrednio tego nie robią.

### Projekt natywny

Katalogi `android/` i `ios/` powstają z konfiguracji Expo. Po zmianie `app.json`, `app.config.js`, `languages/*.json` lub `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` trzeba je wygenerować ponownie i zbudować aplikację:

```bash
npx expo prebuild -p android
npx expo prebuild -p ios
```

### Niepodpisany plik .ipa

Adres backendu z `.env` zostaje w pliku na stałe.

```bash
npx expo prebuild -p ios
xcodebuild -workspace ios/GorkaMarket.xcworkspace -scheme GorkaMarket -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath dist/ios \
  CODE_SIGNING_ALLOWED=NO build
mkdir -p dist/ipa/Payload
cp -R dist/ios/Build/Products/Release-iphoneos/GorkaMarket.app dist/ipa/Payload/
(cd dist/ipa && zip -qry ../gorka-market-unsigned.ipa Payload)
```

### Zasoby graficzne

| Ścieżka | Przeznaczenie |
| --- | --- |
| `assets/images/icon.png` | Ikona aplikacji i logo na ekranie powitalnym iOS. |
| `assets/images/android-icon-*.png` | Warstwy ikony adaptacyjnej Androida (pierwszy plan, tło, monochromatyczna). |
| `assets/images/splash-icon.png` | Ekran startowy. |
| `assets/images/notification-icon.png` | Ikona powiadomień na Androidzie. |
| `assets/images/favicon.png` | Ikona wersji przeglądarkowej. |
| `assets/images/gorka-mark.png` | Logo GorkaAPI. |
| `assets/brand/*.svg` | Źródła wektorowe ikon. |

---

## 3. Nawigacja i kontrola dostępu

### Zasada działania

`src/app/_layout.tsx` wybiera dostępne ekrany za pomocą `Stack.Protected`. Decydują o tym status logowania i blokada konta. Po zmianie stanu router sam usuwa niedostępne ekrany, dlatego logowanie i wylogowanie nie wywołują nawigacji.

| Stan | Dostępne ekrany |
| --- | --- |
| `unknown` (trwa sprawdzanie sesji) | Ekran startowy systemu. |
| `offline` (jest zapisana sesja, serwer nie odpowiada) | `OfflineScreen` zamiast całej nawigacji. |
| `signedOut` | Grupa `(auth)`. |
| `signedIn`, brak blokady | Zakładki, ogłoszenia, profile, rozmowy, zgłoszenia. |
| `signedIn`, `ACCOUNT_NOT_CREATED` | `(account)/complete-profile`. |
| `signedIn`, `ACCOUNT_NOT_VERIFIED` | `(account)/not-verified`. |

### Mapa tras

| Trasa | Plik w `src/app` | Ekran |
| --- | --- | --- |
| `/` (wylogowany) | `(auth)/index` | Powitalny |
| `/login` | `(auth)/login/index` | Logowanie |
| `/login/send-otp` | `(auth)/login/send-otp` | Wysłanie kodu resetu hasła |
| `/login/verify-otp` | `(auth)/login/verify-otp` | Ustawienie nowego hasła |
| `/register` | `(auth)/register/index` | Rejestracja |
| `/register/otp` | `(auth)/register/otp` | Potwierdzenie adresu e-mail |
| `/complete-profile` | `(account)/complete-profile` | Uzupełnienie profilu |
| `/not-verified` | `(account)/not-verified` | Oczekiwanie na weryfikację |
| `/` (zalogowany) | `(tabs)/(home)/index` | Strona główna |
| `/search` | `(tabs)/search/index` | Wyszukiwanie |
| `/search/filters` | `(tabs)/search/filters` | Filtry |
| `/add` | `(tabs)/add` | Przycisk zakładki „Dodaj” |
| `/chat` | `(tabs)/chat/index` | Lista rozmów |
| `/settings` | `(tabs)/settings/index` | Konto |
| `/settings/profile` | `(tabs)/settings/profile` | Profil użytkownika |
| `/settings/change-password` | `(tabs)/settings/change-password` | Zmiana hasła |
| `/settings/reset-password` | `(tabs)/settings/reset-password/index` | Reset hasła zalogowanego |
| `/settings/reset-password/verify` | `(tabs)/settings/reset-password/verify` | Nowe hasło zalogowanego |
| `/settings/linked-accounts` | `(tabs)/settings/linked-accounts` | Połączone konta |
| `/settings/devices` | `(tabs)/settings/devices` | Urządzenia |
| `/settings/language` | `(tabs)/settings/language` | Język |
| `/settings/favorites` | `(tabs)/settings/favorites` | Polubione |
| `/settings/blocked` | `(tabs)/settings/blocked` | Zablokowani |
| `/settings/listings` | `(tabs)/settings/listings/index` | Moje ogłoszenia |
| `/settings/listings/[id]` | `(tabs)/settings/listings/[id]` | Edycja ogłoszenia |
| `/listing/add` | `listing/add` | Dodawanie ogłoszenia |
| `/listing/[id]` | `listing/[id]` | Szczegóły ogłoszenia |
| `/user/[userId]` | `user/[userId]` | Profil autora |
| `/conversation/[id]` | `conversation/[id]` | Rozmowa |
| `/report` | `report` | Zgłoszenie |

### Pliki układu

**`_layout.tsx`** — główny `Stack`. Odtwarza sesję (`useAuthBootstrap`), po każdym zalogowaniu sprawdza konto (`checkAccount({ force: true })`), utrzymuje połączenie czatu i powiadomienia, rejestruje komunikat o wygaśnięciu sesji i zawsze montuje `<Toast />`.

**`(tabs)/_layout.tsx`** (A/iOS) — natywny pasek zakładek: Strona główna, Wyszukiwanie, Dodaj, Wiadomości, Konto. Na ikonie wiadomości widać liczbę nieprzeczytanych (powyżej 99 jako „99+”). „Dodaj” jest przyciskiem: zakładka ma `disabled`, a zdarzenie `tabPress` otwiera `/listing/add`. Android dopuszcza najwyżej 5 zakładek i wszystkie są wykorzystane.

**`(tabs)/(home)/_layout.tsx`, `(tabs)/search/_layout.tsx`, `(tabs)/chat/_layout.tsx`, `(tabs)/settings/_layout.tsx`** — osobne stosy zakładek z tytułami ekranów. Wygląd nagłówków daje `useStackScreenOptions()`.

**`+native-intent.tsx`** — funkcja `redirectSystemPath()` przechwytuje link powrotny `listingapp://auth`, aby router nie szukał dla niego ekranu. Działająca aplikacja zostaje na bieżącym ekranie, a uruchomiona linkiem otwiera stronę startową.

---

## 4. Ekrany

### Przed zalogowaniem

**Powitalny** — `(auth)/index.tsx` (A/iOS). Wybór metody: logowanie e-mailem, rejestracja, GorkaAPI, Google. Podczas logowania zewnętrznego wszystkie przyciski są zablokowane.

**Logowanie** — `(auth)/login/index.tsx` (A/iOS). E-mail i hasło (minimum 8 znaków). Wysyła też `deviceInfo()`. Blokada `submitLock` zapobiega podwójnemu wysłaniu, które tworzyłoby dwie sesje. Prowadzi do odzyskiwania hasła. Gdy adres nie jest potwierdzony, pokazuje przycisk „Wyślij nowy kod”.

**Wysłanie kodu** — `(auth)/login/send-otp.tsx` (A/iOS). Przyjmuje parametr `email`, wysyła kod i otwiera ekran nowego hasła. Używany także z ustawień, wtedy przechodzi do `/settings/reset-password/verify`.

**Nowe hasło** — `(auth)/login/verify-otp.tsx` (A/iOS). Sześciocyfrowy kod i dwukrotnie wpisane hasło. Reset unieważnia wszystkie sesje, więc zalogowany użytkownik zostaje wylogowany lokalnie (`signOut({ alreadyRevoked: true })`). Kod można wysłać ponownie.

**Rejestracja** — `(auth)/register/index.tsx` (A/iOS). E-mail i dwukrotnie wpisane hasło. Gdy konto istnieje, ale adres nie jest potwierdzony (409 z tekstem „weryfikacji”), aplikacja zamawia nowy kod i przechodzi do jego wpisania. Po cofnięciu się można wrócić do kodu albo podać inny adres.

**Potwierdzenie adresu** — `(auth)/register/otp.tsx` (A/iOS). Sprawdza sześciocyfrowy kod, po czym usuwa rejestrację ze stosu i otwiera logowanie. Kod można wysłać ponownie.

### Blokada konta

**Uzupełnienie profilu** — `(account)/complete-profile.tsx` (A/iOS). Nazwa użytkownika, imię, nazwisko, klasa i opcjonalne zdjęcie. Logika w `useCompleteProfile()`.

**Oczekiwanie na weryfikację** — `(account)/not-verified.tsx` (A/iOS). Weryfikacja przez GorkaAPI, link do serwera Discord, ponowne sprawdzenie stanu konta i wylogowanie.

### Zakładki

**Strona główna** — `(tabs)/(home)/index.tsx`. Siatka ogłoszeń od najnowszych (`ListingList` z `grid`). Przy wejściu sprawdza blokadę konta.

**Wyszukiwanie** — `(tabs)/search/index.tsx` (A/iOS). Pole tekstowe do 100 znaków z opóźnieniem 350 ms, przycisk filtrów z liczbą aktywnych i lista wyników. Na iOS używa systemowego pola wyszukiwania.

**Filtry** — `(tabs)/search/filters.tsx` (A/iOS). Sortowanie, kategoria, cena i filtry wybranej kategorii. Kryteria trafiają do wspólnego stanu dopiero po wybraniu „Pokaż wyniki”. „Wyczyść” tworzy formularz od nowa.

**Dodaj** — `(tabs)/add.tsx`. Pusty komponent wymagany przez router. Nigdy nie jest wyświetlany.

**Lista rozmów** — `(tabs)/chat/index.tsx`. Rozmowy od ostatnio aktywnej, z doładowywaniem i odświeżaniem przez pociągnięcie.

**Konto** — `(tabs)/settings/index.tsx` (A/iOS). Wejścia do ekranów ustawień, linki do Discorda, repozytorium, regulaminu i polityki prywatności oraz wylogowanie.

### Ustawienia

**Profil użytkownika** — `(tabs)/settings/profile.tsx` (A/iOS). Dane profilu, zmiana i usuwanie zdjęcia, przejście do zmiany hasła i połączonych kont. Konto bez danych profilu pokazuje adres e-mail.

**Zmiana hasła** — `(tabs)/settings/change-password.tsx` (A/iOS). Obecne hasło i dwukrotnie nowe. Zmiana wylogowuje pozostałe urządzenia. Konto bez hasła jest kierowane do resetu.

**Reset hasła zalogowanego** — `(tabs)/settings/reset-password/index.tsx` i `verify.tsx`. Ponownie eksportują ekrany z grupy `(auth)`, która jest niedostępna po zalogowaniu.

**Połączone konta** — `(tabs)/settings/linked-accounts.tsx`. Podpinanie Google i GorkaAPI oraz odpinanie Google po potwierdzeniu. GorkaAPI nie można odpiąć. Jeśli Google jest jedyną metodą logowania, ekran proponuje ustawienie hasła.

**Urządzenia** — `(tabs)/settings/devices.tsx`. Lista sesji z wyróżnionym bieżącym urządzeniem i zdalnym wylogowaniem. Zawiera lokalne komponenty `DeviceIcon` i `DeviceListItem`.

**Język** — `(tabs)/settings/language.tsx` (A/iOS). Język systemu albo jeden z czterech obsługiwanych.

**Polubione** — `(tabs)/settings/favorites.tsx`. Usunięte polubienie znika od razu, a po błędzie zapisu wraca na swoje miejsce.

**Zablokowani** — `(tabs)/settings/blocked.tsx`. Lista zablokowanych osób z datą blokady i odblokowaniem.

**Moje ogłoszenia** — `(tabs)/settings/listings/index.tsx`. Własne ogłoszenia ze statusem, edycją i usuwaniem. Edycja jest niedostępna w trakcie weryfikacji. Lista jest pobierana od nowa przy każdym wejściu.

**Edycja ogłoszenia** — `(tabs)/settings/listings/[id].tsx`. Wczytuje ogłoszenie i kategorie, po czym wyświetla `EditListingForm`. Cudzych ogłoszeń nie pozwala edytować.

### Ekrany nad zakładkami

**Dodawanie ogłoszenia** — `listing/add.tsx` (A/iOS). `PhotoPicker` i `ListingFields`. Logika w `useAddListing()`.

**Szczegóły ogłoszenia** — `listing/[id].tsx`. Galeria, cena, autor, opis i cechy. Na szerokim ekranie w poziomie zdjęcia i opis są obok siebie. Cudze ogłoszenie ma przycisk kontaktu i menu ze zgłoszeniem.

**Profil autora** — `user/[userId].tsx`. Nagłówek z danymi i lista ogłoszeń. Parametry `username` i `avatar` pozwalają pokazać osobę przed wczytaniem profilu. Menu umożliwia zgłoszenie i blokadę, a na własnym profilu jest ukryte.

**Rozmowa** — `conversation/[id].tsx`. `id` to identyfikator rozmowy albo `new` razem z `listingId`. Pokazuje pasek ogłoszenia, wiadomości i pole pisania. Gdy nie można pisać, zamiast pola widać komunikat. O blokadzie informuje tylko osobę, która ją założyła.

**Zgłoszenie** — `report.tsx` (A/iOS). Parametry: `type` (`user`, `listing`, `conversation`), `id` oraz opcjonalnie `userId` i `username`. Podanie `userId` powoduje, że po wysłaniu aplikacja proponuje zablokowanie tej osoby.

---

## 5. Komponenty

### Ogólne (`src/components`)

#### `ActionButton` (A/iOS, RN)

Natywny przycisk z własnym `Host`, do użycia w widokach React Native.

| Właściwość | Typ | Domyślnie | Opis |
| --- | --- | --- | --- |
| `label` | `string` | | Tekst przycisku. |
| `onPress` | `() => void` | | Obsługa naciśnięcia. |
| `variant` | `'filled' \| 'outlined' \| 'text'` | `'filled'` | Wygląd. |
| `enabled` | `boolean` | `true` | Dostępność. |
| `destructive` | `boolean` | `false` | Tekst w kolorze błędu. |
| `fullWidth` | `boolean` | `false` | Szerokość rodzica zamiast szerokości tekstu. |

#### `Avatar` (A/iOS, w `Host`)

Okrągłe zdjęcie profilowe. `uri: string | null` to pełny adres lub plik lokalny (`null` pokazuje domyślną ikonę), `size: number` to średnica.

#### `UserAvatar` (RN)

Zdjęcie innej osoby. Przyjmuje `path` (ścieżka z backendu lub `null`), `username` i `size`. Bez zdjęcia pokazuje inicjał, a bez nazwy ikonę.

#### `CenteredMessage` (RN)

Komunikat o błędzie lub braku wyników na środku ekranu.

| Właściwość | Typ | Opis |
| --- | --- | --- |
| `message` | `string` | Treść. |
| `isError` | `boolean` | Kolor błędu. |
| `action`, `secondaryAction` | `{ label, onPress }` | Opcjonalne przyciski. |
| `fullScreen` | `boolean` | Ustaw poza listą: komunikat sam omija boczny pasek systemowy. |

#### `GlassSurface` (A/iOS, RN)

Mała powierzchnia nad treścią. Na iOS 26 i nowszych Liquid Glass, w pozostałych przypadkach `View` ze stylem `style`. `interactive` włącza reakcję na dotyk i działa tylko przy pierwszym renderowaniu.

#### `GorkaButton` (A/iOS, w `Host`)

Przycisk z logo GorkaAPI. Właściwości: `onPress`, `label` (domyślnie tekst logowania), `busy` (wskaźnik postępu i blokada), `disabled`.

#### `MoreMenu` (A/iOS, RN)

Menu „więcej opcji” w nagłówku. Przyjmuje `actions: MenuAction[]`, gdzie `MenuAction` to `{ label, onPress }`.

#### `LegalConsentField` (A/iOS, w `Host`)

Zgoda na regulamin (przycisk radio) z linkami do regulaminu i polityki prywatności. Jest na ekranach rejestracji i uzupełniania profilu, przez który przechodzą też konta Google i GorkaAPI. Stan trzyma `useLegalConsent()`, a `check()` nie pozwala wysłać formularza bez zgody. Strony są tymczasowo w Claude Artifacts, a ich źródła w `legal/`. Po zmianie pliku trzeba opublikować nową wersję artefaktu pod tym samym adresem.

#### `CaptchaModal` (RN)

Okno z Cloudflare Turnstile, zamontowane raz w głównym layoucie. Otwiera je `withCaptcha()`, gdy na ekranie nie ma `InlineCaptcha`.

#### `InlineCaptcha` (A/iOS)

Turnstile w formularzu rejestracji, pod zgodą na regulamin. Właściwość `action` określa, do czego jest token. Logikę zawiera `useInlineCaptcha()`. Na Androidzie renderuje się poza `Host`, na iOS wewnątrz `FormScreen`. Gdy serwer nie ma włączonej ochrony, nic nie pokazuje.

#### `CaptchaWidget` (RN)

Sam WebView z Turnstile oraz błąd z ponowieniem. Używają go oba powyższe komponenty.

#### `OfflineScreen` (RN)

Pełny ekran przy starcie bez połączenia. Tekst zależy od `getOfflineReason()`. Ma przyciski „Spróbuj ponownie” i „Wyloguj się”, a próby połączenia prowadzi `useReconnect()`.

#### `ResendCodeButton` (A/iOS, w `Host`)

Przycisk „Wyślij kod ponownie” z odliczaniem 60 sekund. Właściwość `onSend` wysyła prośbę o kod. Logikę zawiera `useResendCode()`.

#### `PasswordField` (A/iOS, w `Host`)

Pole hasła z podglądem i autouzupełnianiem.

| Właściwość | Typ | Opis |
| --- | --- | --- |
| `label` | `string` | Etykieta. |
| `value` | `ObservableState<string>` | Natywny stan z `useNativeState`. |
| `onChange`, `onBlur` | funkcje | Połączenie z `react-hook-form`. |
| `autofill` | `'current-password' \| 'new-password'` | Podpowiedź dla menedżera haseł. |
| `error` | `string` | Komunikat pod polem. |
| `enabled` | `boolean` | Dostępność. |
| `onDone` | `() => void` | Ustaw tylko w ostatnim polu: klawisz „Gotowe” wysyła formularz. |

### Czat (`src/components/chat`)

| Komponent | Właściwości | Opis |
| --- | --- | --- |
| `ConversationRow` | `conversation` | Wiersz listy rozmów: osoba, ogłoszenie, ostatnia wiadomość, czas i liczba nieprzeczytanych. |
| `ListingBar` | `listing` | Ogłoszenie, którego dotyczy rozmowa. Niedostępnego nie można otworzyć. |
| `MessageList` | `thread`, `otherLastReadId`, `onLoadOlder` | Odwrócona lista wiadomości z nagłówkami dni, statusem „Wysłano” lub „Przeczytane” oraz ponawianiem i usuwaniem niewysłanych. |
| `ChatPhoto` | `photo` | Zdjęcie w dymku, po dotknięciu na pełnym ekranie. Zdjęcia z serwera pobiera z tokenem i po pierwszym błędzie ponawia próbę. |
| `Composer` | `onSend(body, photos)` | Pole wiadomości z galerią, aparatem i podglądem do 10 zdjęć. |
| `ContactButton` | `listing` | Otwiera istniejącą rozmowę z autorem albo szkic nowej. |

`ChatPhoto.tsx` eksportuje też typ `ChatPhotoSource` i stałą `CHAT_PHOTO_WIDTH` (240).

`chatFormat.ts` zawiera formatowanie:

| Funkcja | Wynik |
| --- | --- |
| `isSameDay(a, b)` | Czy daty przypadają tego samego dnia. |
| `formatTime(date, t)` | Godzina, np. „14:05”. |
| `formatDay(date, t)` | „Dzisiaj”, „Wczoraj” lub data. |
| `formatListTime(date, t)` | Skrócony czas na liście rozmów. |
| `messagePreview(message, t)` | Wiadomość w jednym wierszu, z oznaczeniem zdjęcia. |

### Ogłoszenia: prezentacja (`src/components/listing`)

| Komponent | Właściwości | Opis |
| --- | --- | --- |
| `ListingList` | `listings`, `items`, `grid`, `empty`, `header`, `errorAction` | Lista z doładowywaniem, odświeżaniem oraz stanami ładowania, błędu i braku wyników. `listings` to wynik `usePagedListings()`. `items` pozwala dodatkowo odsiać pozycje. `grid` włącza siatkę. |
| `ListingCard` | `listing` | Pozioma karta na liście wyników. |
| `ListingTile` | `listing` | Pionowy kafelek siatki. |
| `Thumbnail` | `path`, `style` | Zdjęcie główne z ikoną zastępczą przy braku lub błędzie. Domyślnie kwadrat 72. |
| `StatusBadge` | `status` | Status weryfikacji: opublikowane, odrzucone, oczekujące. |
| `FavoriteButton` | `listing` | Przycisk polubienia. Nie umieszczaj go wewnątrz innego `Pressable`, bo czytnik ekranu go nie odczyta. |
| `AuthorRow` | `listing` | Autor ogłoszenia. Otwiera jego profil, a przy własnym ogłoszeniu ekran „Moje ogłoszenia”. |
| `PhotoGallery` | `images`, `width`, `height`, `index`, `onIndexChange`, `onPress` | Galeria przewijana w bok z licznikiem. Numer zdjęcia trzyma ekran. |
| `FullscreenGallery` | `images`, `startIndex`, `visible`, `onClose` | Galeria pełnoekranowa. Renderuj ją poza układem zależnym od szerokości okna. |

`listingFormat.ts` zawiera formatowanie:

| Funkcja | Wynik |
| --- | --- |
| `formatPrice(price, t)` | Cena w złotych w formacie języka. |
| `formatServerDate(value, t)` | Data z backendu, np. „22 gru 2026”. |
| `formatServerMonth(value, t)` | Miesiąc i rok. |
| `displayName(username, t)` | Nazwa użytkownika lub „Użytkownik”. |
| `rangeHint(t, min, max, unit)` | Opis dozwolonego zakresu albo `undefined`. |

### Ogłoszenia: formularze (`src/components/listing`)

**`ListingFields`** (A/iOS, w `Host`) — pola tytułu, ceny, kategorii, filtrów i opisu, wspólne dla dodawania i edycji. Właściwości: `form` (z `useListingForm()`), `enabled`, `categoriesLoading`, `categoriesError`, `onReloadCategories`.

**`EditListingForm`** (A/iOS, cały ekran) — formularz edycji. Przyjmuje `listing` i `categories`. Zdjęć nie można zmieniać.

**`PhotoPicker`** (A/iOS, w `Host`) — zdjęcia ogłoszenia: galeria, aparat, usuwanie i kolejność. Właściwości `PhotoPickerProps`: `photos`, `onChange`, `error` (błąd całej listy), `photoErrors` (błędy według `Photo.key`), `enabled`. Pierwsze zdjęcie jest główne.

**`DropdownField`** (A/iOS, w `Host`) — wybór jednej pozycji. Właściwości: `label`, `options` (`{ value, label }[]`), `selectedLabel`, `onSelect`, `enabled`, `error`, `hint`.

**`FilterField`** (A/iOS, w `Host`) — pole filtra w formularzu ogłoszenia. Właściwości: `filter`, `value`, `onChange`, `error`, `enabled`. Wartość `undefined` oznacza filtr nieustawiony.

**`SearchFilterField`** (A/iOS, w `Host`) — pole filtra w wyszukiwarce, z tymi samymi właściwościami poza `enabled`. Ten sam plik eksportuje `MinMaxField` (pola „Od” i „Do”) oraz `EMPTY_MIN_MAX`.

Filtr zachowuje się zależnie od typu z definicji kategorii:

| Typ | W ogłoszeniu | W wyszukiwarce |
| --- | --- | --- |
| `select` | jedna wartość z listy | dowolna liczba wartości |
| `range` | jedna liczba w dozwolonym zakresie | granica dolna i górna |
| `boolean` | przełącznik | dowolnie, tak, nie |
| nieznany | pomijany | pomijany |

### Zestaw SwiftUI (`src/components/swiftui/index.tsx`)

Elementy ekranów iOS. Importuj je wyłącznie z plików `.ios.tsx`. Wszystkie oprócz `FormScreen` wymagają `Host`.

| Komponent | Opis |
| --- | --- |
| `FormScreen` | Cały ekran jako natywny `Form`, z własnym `Host`. |
| `Note` | Akapit. `tone`: `secondary`, `normal`, `error`. |
| `Supporting` | Mały tekst pod polem. `error` ma pierwszeństwo przed `hint`. |
| `FormButton` | Przycisk na całą szerokość. `kind`: `prominent`, `glass`, `plain`. Dodatkowo `busy`, `destructive`, `enabled`, `icon`, `systemImage`. |
| `FormActions` | Grupa przycisków pod formularzem z miejscem na `error`. |
| `FormTextField` | Pole tekstowe z błędem i podpowiedzią. Obsługuje m.in. `secure`, `multiline`, `unit`, `maxLength`, `keyboard`, `contentType`, `onDone`. |
| `NavigationRow` | Klikalny wiersz listy. Właściwość `selected` zamienia strzałkę na znacznik wyboru. |

Style szklane wymagają iOS 26. Na starszych systemach używane są style z ramką.

---

## 6. Hooki

### Sesja i konto

| Hook lub funkcja | Plik | Opis |
| --- | --- | --- |
| `useAuthBootstrap()` | `src/hooks/useAuthBootstrap.tsx` | Zwraca status logowania. Przy starcie sprawdza sesję i ukrywa ekran startowy, gdy status jest znany. |
| `Startup()` | `src/hooks/start.ts` | Sprawdza zapisaną sesję i zwraca, czy jest ważna. Równoległe wywołania współdzielą jedno sprawdzenie. |
| `useReconnect()` | `src/hooks/useReconnect.ts` | Ponawia `Startup()`, dopóki status to `offline`: `connecting`, `retry`. Przerwy rosną od 2 do 30 sekund, a powrót do aplikacji ponawia od razu. |
| `useResendCode(onSend)` | `src/hooks/useResendCode.ts` | Stan przycisku ponownego wysłania kodu. |
| `useGorkaReturn(onReturn)` | `src/hooks/useGorkaReturn.ts` | Odbiera spóźniony link powrotny z GorkaAPI. |
| `checkAccount({ force })` | `src/hooks/useAccountCheck.ts` | Pobiera `/api/user/me` i aktualizuje blokadę. Zwraca status `ok`, `blocked`, `error` lub `skipped`. Bez `force` działa najwyżej raz na 3 sekundy. |
| `useAccountCheckOnFocus()` | `src/hooks/useAccountCheck.ts` | Wywołuje `checkAccount()` przy wejściu na ekran. Dla ekranów bez własnych żądań. |
| `useCurrentUser()` | `src/hooks/useCurrentUser.ts` | Dane zalogowanego użytkownika. |
| `useGoogleAuth()` | `src/hooks/GoogleLogin.ts` | Logowanie Google: `signIn`, `isLoading`, `error`. |
| `useGorkaAuth()` | `src/hooks/GorkaLogin.ts` | Logowanie GorkaAPI: `signIn`, `isLoading`, `error`, `info`. |
| `useGorkaVerify(onResumed)` | `src/hooks/GorkaVerify.ts` | Weryfikacja i podpinanie GorkaAPI: `verify`, `isLoading`, `error`, `info`. |

`info` zawiera informację o świadomym anulowaniu, która nie jest błędem.

### Formularze konta

| Hook | Plik | Opis |
| --- | --- | --- |
| `useCompleteProfile(onClassReset)` | `src/hooks/useCompleteProfile.ts` | Formularz profilu, lista klas i zdjęcie wysyłane po utworzeniu profilu. Plik eksportuje też reguły `profileRules(t)` i `validateClass`. |
| `useChangePasswordForm(onChanged)` | `src/hooks/useChangePasswordForm.ts` | Zmiana hasła. `passwordNotSet` oznacza konto bez hasła. Reguły pól zwraca `changePasswordRules(t)`. |
| `useAvatarEditor()` | `src/hooks/useAvatarEditor.ts` | Zmiana i usuwanie zdjęcia: `busy`, `error`, `change`, `confirmRemove`. |
| `useReportForm(params)` | `src/hooks/useReportForm.ts` | Formularz zgłoszenia. Dla powodu „inne” opis jest wymagany. Teksty wstępu zawiera `REPORT_INTRO`. |

### Ogłoszenia

| Hook | Plik | Opis |
| --- | --- | --- |
| `usePagedListings(params)` | `src/hooks/usePagedListings.ts` | Stronicowana lista ogłoszeń. |
| `useListingCategories()` | `src/hooks/useListingCategories.ts` | Drzewo kategorii: `categories`, `loading`, `error`, `reload`. |
| `usePublicProfile(userId)` | `src/hooks/usePublicProfile.ts` | Profil innej osoby. `missing` oznacza konto nieistniejące lub zbanowane. Odświeża się po zmianie blokady. |
| `useIsFavorite(id, fallback)` | `src/hooks/useFavorites.ts` | Bieżący stan polubienia ogłoszenia. |
| `useFavorites()` | `src/hooks/useFavorites.ts` | Mapa znanych polubień. |
| `useSearchCriteria()` | `src/hooks/useSearchCriteria.ts` | Kryteria z panelu filtrów. Zmieniają je `setSearchCriteria()` i `clearSearchFilters()`, a `countActiveFilters()` liczy aktywne. Pusty zestaw to `EMPTY_CRITERIA`. |
| `useListingForm(categories, initial)` | `src/components/listing/useListingForm.ts` | Stan i walidacja pól ogłoszenia. |
| `useAddListing()` | `src/components/listing/useAddListing.ts` | Dodawanie ogłoszenia ze zdjęciami. |
| `useEditListing(listing, categories)` | `src/components/listing/useEditListing.ts` | Edycja i usuwanie. Wysyła tylko zmienione pola. |
| `usePhotoPicker(photos, onChange, enabled)` | `src/components/listing/usePhotoPicker.ts` | Wybór, kolejność i usuwanie zdjęć (`MAX_PHOTOS` = 10). |
| `useSearchFilterForm(categories, initial)` | `src/components/listing/useSearchFilterForm.ts` | Szkic kryteriów w panelu filtrów. |

**`usePagedListings`** zwraca `items`, `hasMore`, `loading`, `refreshing`, `loadingMore`, `error`, `moreError`, `key` oraz funkcje `refresh`, `retry` i `loadMore`. Zmiana kryteriów anuluje trwające żądanie. Powtórzone pozycje są usuwane według `id`. Po powrocie na ekran lista odświeża się w tle, o ile nie jest dłuższa niż jedna strona.

**`useListingForm`** udostępnia wartości pól i funkcje:

| Funkcja | Działanie |
| --- | --- |
| `setName`, `setPrice`, `setDescription`, `setFilter` | Zmienia pole i usuwa jego błąd. |
| `selectCategory(level, id)` | Wybiera kategorię na danym poziomie i odrzuca niepasujące filtry. |
| `syncCategories(next)` | Dopasowuje wybór do nowo pobranego drzewa. |
| `validate(extra)` | Zwraca dane w formacie API albo `null` i pokazuje błędy. |
| `showServerError(parsed, onOtherTarget)` | Przypisuje błędy serwera do pól. |

Limity: tytuł 3–200 znaków (`NAME_MIN`, `NAME_MAX`), opis do 5000 znaków (`DESCRIPTION_MAX`), cena z najwyżej dwoma miejscami po przecinku. Plik eksportuje też wzorzec `NUMBER_PATTERN` oraz funkcje `normalizeNumber()`, `formatNumberInput()`, `resolvePath()` i `findPath()`.

### Czat, powiadomienia i interfejs

| Hook | Plik | Opis |
| --- | --- | --- |
| `useChatConnection(enabled)` | `src/hooks/useChat.ts` | Utrzymuje WebSocket, gdy aplikacja jest na pierwszym planie. |
| `useConversationList()` | `src/hooks/useChat.ts` | Lista rozmów posortowana według ostatniej wiadomości. |
| `useThread(conversationId)` | `src/hooks/useChat.ts` | Rozmowa i jej wiadomości. Otwarta oznacza nowe jako przeczytane i usuwa jej powiadomienia. |
| `useDraft(listingId, key)` | `src/hooks/useChat.ts` | Szkic nowej rozmowy. `conversationId` pojawia się po pierwszej wiadomości. |
| `useUnreadCount()` | `src/hooks/useChat.ts` | Liczba nieprzeczytanych wiadomości. |
| `usePushNotifications(status, enabled)` | `src/hooks/usePushNotifications.ts` | Rejestruje telefon i otwiera rozmowę po dotknięciu powiadomienia. |
| `useScreenLayout()` | `src/hooks/useScreenLayout.ts` | Wymiary i układ bieżącego okna. |
| `useLanguageOptions()`, `useLanguageLabel()` | `src/hooks/useLanguageOptions.ts` | Pozycje wyboru języka i nazwa bieżącego wyboru. |

**`useScreenLayout`** zwraca:

| Pole | Znaczenie |
| --- | --- |
| `width`, `height` | Wymiary okna. |
| `left`, `right` | Boczne marginesy systemowe. |
| `isWide` | Treść ma co najmniej 600 szerokości. |
| `isSplit` | Szeroki ekran w poziomie, miejsce na dwa panele. |
| `gridColumns` | Liczba kolumn siatki, co najmniej 2. |
| `readable` | Odstępy wyśrodkowujące treść do szerokości 720. |

---

## 7. Warstwa API

### `client.ts`: klient HTTP i sesja

Wszystkie żądania przechodzą przez `api`, instancję `axios` z limitem czasu 15 sekund. Wyjątkiem są odświeżanie sesji i pobieranie zdjęć czatu.

| Eksport | Opis |
| --- | --- |
| `API_URL` | Adres backendu bez końcowego ukośnika. |
| `api` | Klient HTTP. |
| `getAuthStatus()`, `setAuthStatus()`, `subscribeAuth()` | Status `unknown`, `offline`, `signedIn` lub `signedOut`.
| `setOffline(reason)`, `getOfflineReason()` | Start bez połączenia i jego powód: `connecting`, `noConnection` lub `storage`. |
| `getAccessToken()`, `setAccessToken()` | Access Token w pamięci i nagłówku `Authorization`. |
| `startSession(request)` | Logowanie. Pomija odpowiedź, jeśli w międzyczasie ktoś się zalogował lub wylogował. Każda metoda logowania używa tej funkcji. |
| `getSessionVersion()` | Numer sesji, rosnący przy każdym zalogowaniu i wylogowaniu. Pozwala rozpoznać spóźnioną odpowiedź. |
| `storeSession(data)` | Zapisuje parę tokenów i ustawia `signedIn`. |
| `clearSession()` | Usuwa tokeny lokalnie i ustawia `signedOut`. |
| `refreshSession()` | Odświeża tokeny. Wynik: `ok`, `expired`, `failed` lub `cancelled` (w międzyczasie zmieniła się sesja). Limit czasu to 60 sekund. |
| `refreshSessionOrExpire()` | To samo, z komunikatem dla użytkownika przy niepowodzeniu. |
| `setOnSessionExpired(handler)` | Reakcja na wygaśnięcie sesji. |
| `getErrorMessage(error, fallback)` | Komunikat błędu w języku użytkownika. |
| `EMAIL_PATTERN` | Wzorzec adresu e-mail. |

Odpowiedź HTML z kodem 200 jest traktowana jak brak połączenia. Błędy 401 i 403 z poprzedniej sesji są pomijane. Działają dwa interceptory błędów:

1. **401** — jednorazowo odświeża sesję i ponawia żądanie. Pomija `/api/auth/*` z wyjątkiem adresów na liście `AUTHENTICATED_AUTH_PATHS`.
2. **403** — jeśli odpowiedź zawiera kod blokujący, zapisuje blokadę konta, co przełącza ekran.

Backend rotuje Refresh Tokeny, a użycie starego unieważnia sesję. Dlatego równoległe odświeżenia współdzielą jedno żądanie i nie wolno wywoływać `/api/auth/session_token` bezpośrednio. Brak sieci nie usuwa zapisanego tokenu.

### `refreshToken.ts`

`readRefreshToken()`, `saveRefreshToken()` i `clearRefreshToken()` obsługują `expo-secure-store`. Odczyt przenosi token zapisany pod starszym kluczem. Token, którego nie udało się zapisać, działa do zamknięcia aplikacji.

### `emailCode.ts`

`registerAccount()` zakłada konto, `sendRegisterCode()` i `sendResetCode()` proszą o kod, a `confirmEmail()` i `setNewPassword()` go używają. Gdy odpowiedź zginęła, a ten sam kod zostaje potem odrzucony, rzucają `CodeMaybeUsedError`. `needsEmailCode()` rozpoznaje logowanie na konto z niepotwierdzonym adresem.

### `captcha.ts`

`withCaptcha(action, send)` wysyła żądanie, a po odpowiedzi `CAPTCHA_REQUIRED` bierze token z `InlineCaptcha` albo otwiera `CaptchaModal` i ponawia je z tokenem Cloudflare Turnstile w nagłówku `captcha-token`. Widget jest na stronie backendu (`GET /api/auth/captcha`), otwieranej w WebView. Ochronę włączają klucze na backendzie, a aplikacja nie ma własnego ustawienia.

### `session.ts`

`deviceInfo()` zwraca nazwę i typ urządzenia, wymagane przy każdym logowaniu. `signOut({ alreadyRevoked })` unieważnia sesję na serwerze, wylogowuje z Google i czyści tokeny. Lokalne wylogowanie następuje także wtedy, gdy serwer nie odpowie. `showSessionExpired()` pokazuje komunikat o wygaśnięciu sesji.

### `accountBlock.ts`

| Eksport | Opis |
| --- | --- |
| `BLOCKING_CODES` | Kody 403, które mają własny ekran. |
| `getErrorDetail(error)` | Odczytuje `{ code, message }` z odpowiedzi. |
| `parseAccountBlock(error)` | Zwraca blokadę albo `null`. |
| `getAccountBlock()`, `setAccountBlock()`, `subscribeAccountBlock()` | Wspólny stan blokady. |

### `user.ts`

| Eksport | Opis |
| --- | --- |
| `getCurrentUser()`, `subscribeCurrentUser()` | Wspólny stan użytkownika. |
| `fetchCurrentUser()` | Pobiera `/api/user/me`. Odpowiedź starsza niż ostatnia zmiana lokalna jest pomijana. |
| `fetchPublicProfile(userId)` | Profil innej osoby. |
| `uploadAvatar(uri)`, `deleteAvatar()` | Zdjęcie profilowe. |
| `getAvatarErrorMessage(error, fallback)` | Komunikaty błędów zdjęcia. |

### `password.ts`

`checkNewPassword()` sprawdza zasady serwera: co najmniej 8 znaków i najwyżej 72 bajty UTF-8 (`MIN_PASSWORD_LENGTH`, `MAX_PASSWORD_BYTES`). `changePassword()` zmienia hasło, a `parseChangePasswordError()` przypisuje błędy do pól. Błędów tych żądań nie wolno logować, ponieważ zawierają hasła.

### `linkedAccounts.ts`

`fetchLinkedAccounts()`, `linkGoogle(idToken)` i `unlinkGoogle()`. O podpięciu decyduje wyłącznie pole `is_linked`, ponieważ `email` może być pusty.

### `listings.ts`

| Eksport | Opis |
| --- | --- |
| `fetchCategories({ force })` | Drzewo kategorii, pamiętane przez 60 sekund. |
| `supportedFilters(category)` | Filtry o znanym typie. |
| `createListing(listing)` | Dodaje ogłoszenie (`multipart/form-data`, limit czasu 120 sekund). |
| `fetchListings(params, offset, signal)` | Strona wyników (`LISTINGS_PAGE_SIZE` = 20). Pomija puste filtry. |
| `fetchMyListings(offset)` | Własne ogłoszenia. |
| `fetchListing(id)`, `updateListing(id, patch)`, `deleteListing(id)` | Pojedyncze ogłoszenie. |
| `isBeingVerified(status)` | Czy trwa weryfikacja (`pending`, `processing`). |
| `mediaUrl(path)` | Pełny adres publicznego pliku. |
| `parseServerDate(value)` | Zamienia datę UTC bez strefy na `Date`. |
| `getSearchErrorMessage(error, fallback)` | Komunikat błędu wyszukiwania. |
| `parseListingError(error, fallback)` | Błędy przypisane do pól. `reloadCategories` oznacza nieaktualne drzewo kategorii. |

### `favorites.ts`

`setFavorite(id, favorite)` zmienia stan od razu, zapisuje go w tle i cofa po błędzie. Zapisy jednego ogłoszenia są wykonywane po kolei, więc zawsze wygrywa ostatni wybór.

| Eksport | Opis |
| --- | --- |
| `getFavorites()`, `subscribeFavorites()` | Wspólny stan polubień. |
| `syncFavorites(items, version)` | Przyjmuje `is_favorite` z odpowiedzi, o ile nie jest starsze od zmiany lokalnej. |
| `getFavoritesVersion()`, `hasFavoritesAddedSince(since)` | Wykrywanie zmian od danego pobrania. |
| `waitForFavorites()` | Czeka na trwające zapisy. |

### `moderation.ts`

| Eksport | Opis |
| --- | --- |
| `setBlocked(userId, blocked)` | Blokuje lub odblokowuje osobę i odświeża rozmowy z nią. |
| `subscribeBlocks(listener)` | Powiadamia o zmianach blokad. |
| `fetchBlockedUsers()` | Lista zablokowanych. |
| `sendReport(target, reason, description)` | Wysyła zgłoszenie i zwraca komunikat serwera. |
| `REPORT_REASONS`, `REPORT_DESCRIPTION_MAX` | Powody zgłoszeń i limit opisu (1000 znaków). |
| `getReportErrorMessage(error)` | Komunikat błędu zgłoszenia. |

Blokada dotyczy wyłącznie czatu i działa w obie strony.

### `push.ts`

Powiadomienia działają tylko na Androidzie. Backend wysyła je bezpośrednio przez FCM, bez usług Expo.

| Eksport | Opis |
| --- | --- |
| `registerPush()`, `unregisterPush()` | Rejestracja i wyrejestrowanie telefonu, wykonywane po kolei. Wyrejestrowanie bez internetu jest ponawiane, a zwrócona funkcja kończy próby. |
| `subscribePushToken()` | Reaguje na zmianę tokenu FCM. |
| `getConversationId(notification)` | Rozmowa, której dotyczy powiadomienie. |
| `dismissConversationNotifications(id)` | Usuwa powiadomienia otwartej rozmowy. |

Kanał `messages` musi mieć tę samą nazwę w `push.ts`, w `app.json` (`defaultChannel`) i w backendzie. Powiadomienie o rozmowie widocznej na ekranie nie jest wyświetlane.

---

## 8. Logowanie zewnętrzne

### `src/auth/google.ts`

`getGoogleIdToken({ chooseAccount })` otwiera okno Google i zwraca token albo `null` po anulowaniu. `chooseAccount` wymusza wybór konta i jest używane przy podpinaniu. `forgetGoogleAccount()` usuwa zapamiętane konto, a `getGoogleErrorMessage()` tłumaczy błędy. Konfiguracja następuje przy pierwszym użyciu, więc brak zmiennej środowiskowej nie zatrzymuje aplikacji.

### `src/auth/gorkaapi.ts`

`loginWithGorka()` loguje użytkownika, a `verifyWithGorka()` weryfikuje już zalogowane konto. Przebieg:

1. Aplikacja tworzy parę PKCE.
2. Otwiera w przeglądarce adres logowania. Przy weryfikacji adres zwraca backend.
3. Po zalogowaniu wraca linkiem `listingapp://auth?code=…`.
4. Przekazuje backendowi kod i `code_verifier`. Kod logowania jest jednorazowy i ważny 2 minuty.
5. Logowanie zwraca tokeny. Weryfikacja zwraca komunikat i stan konta, bez zmiany sesji.

Adres powrotu zwraca `gorkaRedirectUrl()` (ścieżka `GORKA_REDIRECT_PATH`) i musi on znajdować się na liście `GORKA_APP_REDIRECTS` backendu. Błędy przyjmują postać `GorkaError` z polem `code`. Aplikacja nigdy nie łączy się bezpośrednio z gorkaapi.pl.

Logowanie można dokończyć także po zajrzeniu do aplikacji albo po jej zamknięciu przez system. `gorkaAttempt.ts` przechowuje `verifier` w `expo-secure-store` najwyżej 10 minut i do jednego użycia, a `resumeGorkaLogin()` i `resumeGorkaVerify()` kończą próbę spóźnionym linkiem.

### `src/auth/pkce.ts`

`createPkcePair()` tworzy losowy `verifier` (43 znaki) i `challenge` (SHA-256 w base64url). Para powstaje przy każdej próbie i służy tylko do niej.

---

## 9. Czat

### `src/api/chat.ts`: żądania REST

| Funkcja | Działanie |
| --- | --- |
| `fetchConversations(params)`, `fetchConversation(id)` | Lista rozmów i pojedyncza rozmowa. |
| `fetchMessages(id, { before, after, limit })` | Strona wiadomości, od najstarszej. |
| `fetchUnreadCount()` | Licznik nieprzeczytanych. |
| `postMessage()`, `postImage()` | Wiadomość tekstowa i ze zdjęciem. |
| `postFirstMessage()`, `postFirstImage()` | Pierwsza wiadomość, tworząca rozmowę. |
| `putRead(id, messageId)` | Oznaczenie jako przeczytane. |
| `mergeMessages(current, incoming)` | Łączy wiadomości bez powtórzeń. |
| `withRetryAfter(error, message)` | Dodaje czas oczekiwania do błędu 429. |
| `getSendErrorMessage(error)` | Komunikat błędu wysyłania. |

Wiadomość ma najwyżej 2000 znaków (`MESSAGE_MAX`) i jedno zdjęcie. Strona listy rozmów ma 20 pozycji (`CONVERSATIONS_PAGE_SIZE`), a backend zwraca najwyżej 100 (`CHAT_MAX_PAGE_SIZE`).

### `src/api/chatSocket.ts`: połączenie na żywo

Klasa `ChatSocket` utrzymuje jedno połączenie i tylko odbiera zdarzenia `message` i `read`. Wysyłanie odbywa się przez REST, dlatego zerwanie połączenia nie powoduje utraty wiadomości.

- Token jest wysyłany w pierwszej ramce, nigdy w adresie.
- Ponowne łączenie następuje z rosnącym opóźnieniem do 30 sekund.
- Co 25 sekund wysyłany jest `ping`. Brak odpowiedzi przez 10 sekund oznacza zerwane połączenie.
- Kod zamknięcia 4401 powoduje odświeżenie sesji, a 4403 kończy próby łączenia.

### `src/api/chatStore.ts`: wspólny stan

| Funkcja | Działanie |
| --- | --- |
| `getChatState()`, `subscribeChat()` | Odczyt i obserwowanie stanu. |
| `refreshConversations()`, `loadMoreConversations()`, `retryConversations()` | Lista rozmów. |
| `refreshConversation(id)`, `refreshConversationsWith(userId)` | Odświeżenie jednej rozmowy lub wszystkich z daną osobą. |
| `refreshUnread()` | Odświeżenie licznika. Kilka wywołań pod rząd daje jedno żądanie. |
| `openThread(id)` | Otwiera rozmowę i zwraca funkcję zamykającą. |
| `isThreadOpen(id)` | Czy rozmowa jest widoczna. |
| `loadOlderMessages(id)` | Starsze wiadomości. |
| `startDraft(listingId, draft)`, `draftKey(listingId)` | Szkic nowej rozmowy i jego klucz. |
| `findConversation(listingId)` | Istniejąca rozmowa o ogłoszeniu. |
| `sendMessage(key, body, photos)` | Pokazuje wiadomość od razu i wysyła ją w tle. |
| `retryMessage(clientId)`, `discardMessage(clientId)` | Ponowienie lub usunięcie niewysłanej. |
| `getSentPhoto(clientId)` | Lokalny plik wysłanego zdjęcia. |
| `startChatConnection()`, `stopChatConnection()` | Sterowanie połączeniem. |

Reguły, od których zależy poprawność czatu:

1. Każda wiadomość z serwera trafia do stanu przez `ingest()`, które usuwa powtórzenia według `id`.
2. Kursor `syncedTo` przesuwają tylko odpowiedzi REST. Dzięki temu po odzyskaniu połączenia aplikacja pobiera wszystko, co ją ominęło.
3. Ponowienie używa tego samego `client_id`, więc serwer nie zapisze wiadomości dwukrotnie.
4. Wiadomości są wysyłane po kolei. Kilka zdjęć tworzy kilka wiadomości, a podpis trafia do pierwszej.

---

## 10. Języki

### `src/i18n/index.ts`

| Eksport | Zastosowanie |
| --- | --- |
| `useT()` | Tłumaczenia w trakcie renderowania. |
| `translate(key, params)` | Tłumaczenia poza renderowaniem: obsługa zdarzeń, efekty, błędy. |
| `getTranslate()` | Bieżąca funkcja tłumacząca, do przekazania jako argument. |
| `useLanguagePreference()`, `getLanguagePreference()`, `setLanguagePreference()` | Wybór użytkownika: język lub `system`. |
| `LANGUAGES` | Obsługiwane języki z ich nazwami. |

React Compiler zapamiętuje wynik `translate()` wywołanego podczas renderowania, dlatego po zmianie języka tekst pozostałby stary. W komponentach należy używać `useT()`, a funkcjom pomocniczym przekazywać `t`.

Domyślny jest język telefonu, a dla nieobsługiwanego angielski. Wybór jest zapisywany w `expo-secure-store`.

### Teksty

Tłumaczenia znajdują się w `src/i18n/messages/pl.ts`, `en.ts`, `de.ts` i `uk.ts`. Plik polski jest źródłem kluczy i parametrów `{nazwa}`, a TypeScript wymaga ich w pozostałych językach.

### `src/i18n/serverMessage.ts`

Backend odpowiada po polsku. `serverMessage(text, t)` rozpoznaje komunikat po treści z `pl.ts` i zwraca tłumaczenie, a nieznany pozostawia bez zmian. Po dodaniu komunikatu w backendzie trzeba uzupełnić grupę `server.*`. Nazwy kategorii i filtrów pochodzą z backendu i nie są tłumaczone.

---

## 11. Motyw i narzędzia pomocnicze

### `src/theme.ts` i `src/theme.ios.ts`

| Eksport | Opis |
| --- | --- |
| `useAppTheme()` | `{ scheme, colors }`. Android: Material You, iOS: stałe kolory systemowe. |
| `spacing` | Odstępy: `small` 8, `medium` 12, `large` 24. |
| `typography` | Style tekstu `title`, `screenTitle`, `body`. |
| `layout` | Wspólne style kontenerów React Native. |
| `useStackScreenOptions()` | Wygląd nagłówków. Na iOS nagłówek jest przezroczysty. |
| `rootTabOptions` | Opcje pierwszego ekranu zakładki (duży tytuł na iOS). |

### `src/utils`

| Funkcja | Plik | Opis |
| --- | --- | --- |
| `confirmBlock(options)` | `confirmBlock.ts` | Pyta o potwierdzenie i blokuje osobę. |
| `changeBlock(userId, blocked)` | `confirmBlock.ts` | Zmienia blokadę i pokazuje wynik. |
| `openExternalLink(url)` | `externalLinks.ts` | Otwiera adres poza aplikacją. Plik zawiera też `DISCORD_URL`, `REPO_URL`, `TERMS_URL` i `PRIVACY_URL`. |
| `pickAvatar()` | `pickAvatar.ts` | Wybór zdjęcia profilowego, zapis jako kwadratowy JPEG do 1024 px. |
| `toUploadPhoto(uri)` | `uploadImage.ts` | Konwersja do JPEG o boku do 2000 px, z wymiarami. |
| `toUploadJpeg(uri)` | `uploadImage.ts` | To samo, zwraca tylko adres pliku. |

Konwersja jest konieczna, ponieważ backend nie przyjmuje formatu HEIC.

---

## 12. Endpointy i kody błędów

Lista obejmuje żądania wykonywane przez aplikację. Treść ma format JSON, chyba że zaznaczono inaczej.

### Uwierzytelnianie

| Metoda i ścieżka | Zastosowanie |
| --- | --- |
| `POST /api/auth/login` | Logowanie e-mailem |
| `GET /api/auth/captcha` | Strona z Turnstile dla WebView |
| `POST /api/auth/register` | Rejestracja |
| `POST /api/auth/register/new-otp` | Nowy kod potwierdzający |
| `POST /api/auth/verify-email` | Potwierdzenie adresu |
| `POST /api/auth/reset-password` | Wysłanie kodu resetu |
| `POST /api/auth/reset-password/verify` | Ustawienie nowego hasła |
| `POST /api/auth/change-password` | Zmiana hasła |
| `POST /api/auth/session_token` | Odświeżenie sesji (nagłówek `refresh-token`) |
| `DELETE /api/auth/logout` | Wylogowanie |
| `DELETE /api/auth/logout/device` | Wylogowanie urządzenia (nagłówek `session-id`) |
| `POST /api/auth/google` | Logowanie przez Google |
| `POST`, `DELETE /api/auth/google/link` | Podpięcie i odpięcie Google |
| `GET /api/auth/linked-accounts` | Połączone konta |
| `GET /api/auth/gorkaapi/login` | Logowanie GorkaAPI (w przeglądarce) |
| `POST /api/auth/gorkaapi/token` | Wymiana kodu na tokeny |
| `POST /api/auth/gorkaapi/verify` | Rozpoczęcie weryfikacji |
| `POST /api/auth/gorkaapi/verify/complete` | Zakończenie weryfikacji |

### Użytkownicy i moderacja

| Metoda i ścieżka | Zastosowanie |
| --- | --- |
| `GET /api/user/me` | Dane i stan konta |
| `GET /api/user/{id}` | Profil publiczny |
| `POST /api/user/profile` | Utworzenie profilu |
| `PUT`, `DELETE /api/user/profile/avatar` | Zdjęcie profilowe (`PUT` jako multipart) |
| `GET /api/user/class` | Lista klas |
| `GET /api/user/devices` | Aktywne sesje |
| `PUT /api/user/push-token` | Token powiadomień |
| `GET /api/user/blocked` | Zablokowane osoby |
| `PUT`, `DELETE /api/user/{id}/block` | Blokada i odblokowanie |
| `POST /api/report` | Zgłoszenie |

### Ogłoszenia

| Metoda i ścieżka | Zastosowanie |
| --- | --- |
| `GET /api/listing/categories` | Drzewo kategorii i filtrów |
| `GET /api/listing` | Lista i wyszukiwanie |
| `POST /api/listing` | Dodanie (multipart) |
| `GET`, `PATCH`, `DELETE /api/listing/{id}` | Szczegóły, edycja, usunięcie |
| `PUT`, `DELETE /api/listing/{id}/favorite` | Polubienie |

### Czat

| Metoda i ścieżka | Zastosowanie |
| --- | --- |
| `GET /api/chat` | Lista rozmów |
| `POST /api/chat` | Pierwsza wiadomość |
| `POST /api/chat/image` | Pierwsza wiadomość ze zdjęciem (multipart) |
| `GET /api/chat/unread` | Licznik nieprzeczytanych |
| `GET /api/chat/{id}` | Szczegóły rozmowy |
| `GET`, `POST /api/chat/{id}/messages` | Wiadomości |
| `POST /api/chat/{id}/messages/image` | Wiadomość ze zdjęciem (multipart) |
| `PUT /api/chat/{id}/read` | Oznaczenie jako przeczytane |
| `WS /api/chat/ws` | Zdarzenia na żywo |

### Kody błędów

Backend zwraca `{ "detail": "tekst" }`, `{ "detail": { "code", "message" } }` albo listę błędów walidacji. Aplikacja rozpoznaje kody:

| Kod | Reakcja |
| --- | --- |
| `ACCOUNT_NOT_CREATED`, `ACCOUNT_NOT_VERIFIED` | Ekran blokady konta |
| `USERNAME_TAKEN` | Błąd przy nazwie użytkownika |
| `CLASS_NOT_FOUND` | Ponowne pobranie listy klas |
| `PROFILE_EXISTS` | Ponowne sprawdzenie konta |
| `PROFILE_NOT_FOUND` | Prośba o uzupełnienie profilu |
| `WRONG_PASSWORD`, `SAME_PASSWORD` | Błąd przy polu hasła |
| `PASSWORD_NOT_SET` | Przekierowanie do resetu hasła |
| `TOO_MANY_ATTEMPTS` | Komunikat z czasem oczekiwania |
| `CATEGORY_NOT_FOUND`, `CATEGORY_NOT_LEAF`, `FILTER_NOT_ALLOWED`, `FILTER_NOT_FOUND`, `INVALID_FILTER_VALUE` | Ponowne pobranie kategorii |
| `INVALID_IMAGE_COUNT`, `INVALID_IMAGE`, `IMAGE_TOO_LARGE` | Błąd przy zdjęciach |
| `LISTING_NOT_FOUND` | Komunikat o niedostępnym ogłoszeniu |
| `LISTING_BEING_VERIFIED` | Zablokowanie edycji |
| `USER_BLOCKED`, `RECIPIENT_UNAVAILABLE` | Odświeżenie rozmowy i ukrycie pola pisania |
| `GORKAAPI_ALREADY_USED`, `GORKAAPI_OTHER_LINKED` | Komunikat przy podpinaniu GorkaAPI |

---

## 13. Testy

Testy znajdują się w `src/__tests__` i korzystają z `jest-expo`. Pliki z tego katalogu używają wersji iOS, a pliki z podkatalogu `android` wersji na Androida. Oba zestawy uruchamia `npm test`, także w GitHub Actions (`.github/workflows/ci.yml`).

| Plik | Zakres |
| --- | --- |
| `chat.test.ts` | Usuwanie powtórzeń, dociąganie pominiętych wiadomości, ponawianie, szkice, wylogowanie |
| `favorites.test.ts` | Natychmiastowa zmiana, cofanie po błędzie, kolejność zapisów |
| `i18n.test.ts` | Wybór języka, kompletność tłumaczeń, komunikaty backendu, formaty |
| `listings.test.ts` | Przypisywanie błędów do pól, parametry wyszukiwania, daty i adresy |
| `screenLayout.test.ts` | Układ na telefonach, ekranach składanych i w Split View |
| `session.test.ts` | Odświeżanie sesji, wygasanie, blokady konta |
| `theme.test.ts` | Jasny i ciemny motyw |
| `android/client.test.ts`, `android/session.test.ts` | Tokeny, spóźnione odpowiedzi, wylogowanie, awarie magazynu tokenów |
| `android/offlineStart.test.ts`, `android/offlineScreen.test.tsx` | Start bez połączenia i ponawianie |
| `android/signIn.test.tsx` | Ekrany logowania, rejestracji i resetu hasła z prawdziwym routerem |
| `android/gorkaReturn.test.ts` | Spóźniony powrót z GorkaAPI |
| `android/push.test.ts` | Wyrejestrowanie powiadomień bez internetu |
| `android/chatStore.test.ts` | Wysyłanie i ponawianie wiadomości, połączenie czatu |
| `android/listings.test.ts`, `android/listingForm.test.ts`, `android/searchFilters.test.ts` | Ceny, filtry, formularz ogłoszenia i wyszukiwanie |

`src/test/server.ts` zastępuje warstwę sieciową pod `axios`, więc interceptory działają jak w aplikacji. `on()` definiuje odpowiedź, `requestsTo()` zwraca żądania wysłane pod dany adres, `requests` zawiera wszystkie, `resetServer()` czyści stan, a `deferred()`, `flush()` i `httpError()` ułatwiają sterowanie testem. Żądanie bez zdefiniowanej odpowiedzi kończy się błędem.

`src/test/setup.ts` ustawia fikcyjny adres API i atrapy modułów natywnych. Testy nigdy nie łączą się z prawdziwym backendem. Narzędzia testów na Androida są w `src/test/android`: `fakeServer.ts` udaje serwer razem z limitem czasu, a `fakeCompose.tsx` zastępuje komponenty Compose zwykłymi widokami.

---

## 14. Zasady rozwoju kodu

- **Interfejs.** Nie importuj `@expo/ui/jetpack-compose` ani `@expo/material-symbols` w pliku bez odpowiednika `.ios`. Zmianę w jednej wersji wprowadź także w drugiej.
- **Kolory i układ.** Używaj `useAppTheme()` i `useScreenLayout()` zamiast stałych kolorów, liczby kolumn i wymiarów urządzeń.
- **Teksty.** Nie wpisuj tekstów interfejsu w kodzie. Każdy nowy klucz dodaj do czterech plików językowych.
- **Żądania.** Korzystaj z `api`. Nowy adres `/api/auth/*` wymagający zalogowania dopisz do `AUTHENTICATED_AUTH_PATHS`.
- **Błędy.** Każdy błąd pokazuj użytkownikowi raz: przy polu lub na ekranie, a gdy nie ma na to miejsca, przez `Toast`. Nie używaj `console.error` i nie loguj błędów uwierzytelniania.
- **Zdjęcia.** Pliki publiczne wyświetlaj przez `mediaUrl()`, a zdjęcia z rozmów wyłącznie przez `ChatPhoto`.
- **Zależności.** Instaluj je poleceniem `npx expo install <pakiet>`.

### Dodanie ekranu

1. Utwórz plik w `src/app`, a dla interfejsu Compose także wersję `.ios.tsx`.
2. Zarejestruj ekran z tytułem w odpowiednim `_layout.tsx`. W głównym stosie umieść go we właściwym `Stack.Protected`.
3. Dodaj teksty w czterech językach.
4. Logikę wspólną dla obu platform umieść w hooku.

### Dodanie blokady konta

1. Dopisz kod do `BLOCKING_CODES` w `src/api/accountBlock.ts`.
2. Dodaj ekran w `src/app/(account)`.
3. Dodaj `Stack.Protected` w `src/app/_layout.tsx`.

### Dodanie języka

1. Utwórz plik w `src/i18n/messages`.
2. Uzupełnij `Language`, `LANGUAGES`, `MESSAGES`, `LOCALES` i `TRANSLATES` w `src/i18n/index.ts`.
3. Dodaj plik w `languages/` i wpisy `locales` oraz `supportedLocales` w `app.json`, a następnie wygeneruj projekt natywny.
