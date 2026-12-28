# Gorkasklep (nazwa tymczasowa)

Aplikacja mobilna z ogłoszeniami dla społeczności szkolnej. To repozytorium zawiera klienta na **Androida** i **iOS** (React Native + Expo), który korzysta z osobnego backendu w FastAPI.

## Spis treści
1. [Założenia projektu](#1-założenia-projektu)
2. [Backend](#2-backend)
3. [Wersja na Android](#3-wersja-na-android)
   - [Technologie](#technologie)
   - [Aktualny stan prac](#aktualny-stan-prac)
   - [Uruchomienie projektu](#uruchomienie-projektu)
   - [Struktura projektu](#struktura-projektu)
   - [Uwierzytelnianie i sesje](#uwierzytelnianie-i-sesje)
   - [Plany rozwoju](#plany-rozwoju)
4. [Wersja na iOS](#4-wersja-na-ios)
   - [Instalacja na iPhonie](#instalacja-na-iphonie)
   - [Różnice względem Androida](#różnice-względem-androida)
   - [Budowanie na iOS](#budowanie-na-ios)
5. [Panel administracyjny](#5-panel-administracyjny)
6. [Możliwości wsparcia projektu](#6-możliwości-wsparcia-projektu)
7. [Licencja](#7-licencja)

---

## 1. Założenia projektu

Gorkasklep to projekt aplikacji mobilnej, której celem jest stworzenie platformy umożliwiającej użytkownikom publikowanie, przeglądanie oraz wyszukiwanie ogłoszeń. Projekt zakłada wykorzystanie nowoczesnych technologii oraz zapewnienie bezpieczeństwa i wygody użytkowania.

Do najważniejszych funkcjonalności aplikacji należą:

- **System uwierzytelniania użytkowników** – własny system logowania i rejestracji, bez wykorzystania gotowych rozwiązań takich jak Supabase Auth czy Firebase Authentication. Uwierzytelnianie odbywa się z wykorzystaniem OAuth 2.0 / OpenID Connect, z obsługą kont Google, szkolnego konta GorkaAPI oraz (w przyszłości) Apple.
- **Zarządzanie sesjami użytkowników** – obsługa kluczy Access Token oraz Refresh Token, identyfikacja urządzeń (Device Info), a także możliwość wylogowania użytkownika i zarządzania aktywnymi sesjami.
- **Weryfikacja kont** – potwierdzenie, że użytkownik należy do społeczności szkolnej (przez konto GorkaAPI lub u administracji na Discordzie), oraz uzupełnienie profilu (nazwa użytkownika, imię, nazwisko, klasa).
- **Publikowanie ogłoszeń** – możliwość dodawania i zarządzania własnymi ogłoszeniami.
- **Weryfikacja ogłoszeń z wykorzystaniem AI** – automatyczna analiza publikowanych treści w celu ograniczenia niepożądanych lub niezgodnych z regulaminem materiałów.
- **Zaawansowane wyszukiwanie** – system filtrów pozwalający na szybkie odnalezienie konkretnych ogłoszeń według wybranych kryteriów.
- **Komunikacja w czasie rzeczywistym** – bezpośrednia komunikacja pomiędzy użytkownikami za pośrednictwem technologii WebSocket.

Projekt pozostaje otwarty na dalszy rozwój. Jesteśmy również otwarci na propozycje nowych funkcjonalności i usprawnień, które mogłyby zwiększyć jego możliwości.

## 2. Backend

Backend projektu jest rozwijany jako osobne repozytorium i opiera się na technologii FastAPI.

Repozytorium GitHub:

[listing-app-backend](https://github.com/daniel-kub/listing-app-backend)

Aplikacja komunikuje się z backendem przez REST API (ścieżki `/api/...`, treść żądań w formacie JSON, a zdjęcia jako `multipart/form-data`). Nowe wiadomości na czacie odbiera przez WebSocket. Cała wymiana tokenów z GorkaAPI odbywa się po stronie backendu – aplikacja nigdy nie przechowuje sekretów klienta OIDC.

## 3. Wersja na Android

Aplikacja na system Android jest tworzona z wykorzystaniem **React Native oraz Expo**, z zastosowaniem biblioteki Expo UI (Jetpack Compose).

Głównym założeniem jest uzyskanie interfejsu możliwie najbardziej zbliżonego do natywnego wyglądu czystego systemu Android, zgodnego z wytycznymi **Material Design 3**, łącznie z dynamicznymi kolorami Material You.

### Technologie

| Obszar | Rozwiązanie |
| --- | --- |
| Platforma | Expo SDK 58, React Native 0.88, React 19.3 (React Compiler) |
| Interfejs | `@expo/ui/jetpack-compose` – natywne komponenty Material 3 |
| Nawigacja | Expo Router (typowane trasy, `Stack.Protected`, natywne zakładki `NativeTabs`) |
| Komunikacja z API | `axios` ze wspólnym klientem i automatycznym odświeżaniem tokenów |
| Przechowywanie tokenów | `expo-secure-store` (Refresh Token), pamięć operacyjna (Access Token) |
| Logowanie zewnętrzne | `@react-native-google-signin/google-signin`, `expo-web-browser` + PKCE (GorkaAPI) |
| Formularze | `react-hook-form` |
| Języki aplikacji | własny moduł `src/i18n` (typowane klucze), `expo-localization` |
| Język | TypeScript |

### Aktualny stan prac

Na obecnym etapie zaimplementowano:

- Ekran powitalny z wyborem metody logowania.
- Logowanie i rejestrację przy użyciu adresu e-mail i hasła, z potwierdzeniem adresu kodem OTP.
- Odzyskiwanie hasła (wysłanie kodu OTP i ustawienie nowego hasła).
- Logowanie za pośrednictwem konta Google.
- Logowanie za pośrednictwem szkolnego konta **GorkaAPI** (OpenID Connect z PKCE).
- Obsługę blokad konta zwracanych przez backend:
  - ekran uzupełniania profilu (nazwa użytkownika, imię, nazwisko, wybór klasy),
  - ekran konta niezweryfikowanego z możliwością weryfikacji przez GorkaAPI albo na serwerze Discord (zrzut ekranu z aplikacji Librus).
- Natywny dolny pasek nawigacyjny (Material 3) z zakładkami: Strona główna, Wyszukiwanie, Dodaj, Wiadomości (z licznikiem nieprzeczytanych), Konto.
- Dodawanie ogłoszeń ze zdjęciami oraz przeglądanie, edycję i usuwanie własnych (zakładka Konto → Moje ogłoszenia).
- Wyszukiwanie ogłoszeń z filtrami kategorii, zakresem cen i sortowaniem oraz ekran szczegółów ogłoszenia.
- Polubione ogłoszenia (zakładka Konto → Polubione).
- Profil autora z listą jego ogłoszeń (wejście ze szczegółów ogłoszenia).
- Czat o ogłoszeniu na żywo (WebSocket): lista rozmów, status „Przeczytane”, zdjęcia, ponawianie niewysłanych wiadomości, powiadomienia push (Android, FCM).
- Blokowanie osób (lista w zakładce Konto → Zablokowani) oraz zgłaszanie osób, ogłoszeń i rozmów.
- Zakładkę „Konto” z linkami do Discorda i repozytorium oraz opcją wylogowania.
- Zmianę hasła w zakładce „Konto” oraz opcjonalne zdjęcie profilowe (dodawanie, podmiana, usuwanie).
- Ekran „Połączone konta” (Konto → Użytkownik): podpinanie Google i GorkaAPI oraz odpinanie Google.
- Ekran „Twoje urządzenia” – lista aktywnych sesji z możliwością wylogowania wybranego urządzenia.
- Interfejs po polsku, angielsku, niemiecku i ukraińsku: domyślnie w języku telefonu (nieobsługiwany = angielski), z możliwością zmiany w zakładce Konto → Język.
- Automatyczne odświeżanie sesji i komunikat o jej wygaśnięciu.

Ekran główny pokazuje ogłoszenia od najnowszego, w dwóch kolumnach.

Wylogowanie unieważnia sesję po stronie backendu, usuwa zapisane klucze uwierzytelniające oraz wylogowuje z konta Google, a aplikacja automatycznie wraca do ekranu powitalnego.

Projekt znajduje się na wczesnym etapie rozwoju, a kolejne funkcjonalności będą sukcesywnie dodawane.

### Uruchomienie projektu

**Wymagania:**

- Node.js (wersja LTS) i npm,
- Android Studio z Android SDK oraz emulatorem lub fizyczne urządzenie z włączonym debugowaniem USB,
- uruchomiony backend [listing-app-backend](https://github.com/daniel-kub/listing-app-backend).

**1. Instalacja zależności**

```bash
npm install
```

**2. Zmienne środowiskowe**

Skopiuj `.env.example` do pliku `.env` w katalogu głównym projektu i uzupełnij wartości:

```env
EXPO_PUBLIC_API_URL=http://localhost:8000
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<identyfikator klienta OAuth typu "Web" z Google Cloud>
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<opcjonalnie: identyfikator klienta OAuth typu "iOS">
```

| Zmienna | Opis |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Adres backendu FastAPI. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Identyfikator klienta Google. Bez niego nie działa logowanie przez Google ani podpinanie konta Google. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Opcjonalny, tylko iOS. Bez niego na iPhonie nie działa logowanie przez Google. Po zmianie trzeba ponownie wygenerować katalog `ios/`. |

Przy lokalnym backendzie `npm start` i `npm run android` same przekierowują port 8000 na emulator lub telefon podłączony przez USB. Jeśli uruchamiasz Expo bezpośrednio (`npx expo …`), zrób to ręcznie:

```bash
adb reverse tcp:8000 tcp:8000
```

**3. Budowanie i uruchamianie**

Projekt korzysta z `expo-dev-client`, dlatego **nie działa w aplikacji Expo Go** – potrzebny jest własny build deweloperski:

```bash
npm run android   # zbudowanie i instalacja aplikacji na emulatorze/urządzeniu
npm start         # uruchomienie serwera Metro przy kolejnych uruchomieniach
```

Katalogi `android/` i `ios/` są generowane automatycznie (Continuous Native Generation) i nie trafiają do repozytorium. Konfigurację natywną zmienia się wyłącznie w `app.json`, `app.config.js` i pluginach.

**4. Kontrola jakości**

Przed wysłaniem zmian uruchom:

```bash
npx expo lint
npx tsc --noEmit
npm test
```

Nowe zależności instaluj poleceniem `npx expo install <pakiet>`, aby otrzymać wersje zgodne z SDK.

### Struktura projektu

```
src/
├── app/                    # ekrany i nawigacja (Expo Router)
│   ├── _layout.tsx         # główny Stack, ochrona tras, obsługa sesji
│   ├── (auth)/             # ekran powitalny, logowanie, rejestracja, reset hasła
│   ├── (account)/          # uzupełnianie profilu, konto niezweryfikowane
│   ├── (tabs)/             # zakładki: (home), search, chat, settings („Konto”)
│   ├── listing/            # szczegóły i dodawanie ogłoszenia
│   ├── conversation/       # rozmowa na czacie
│   ├── user/               # profil autora
│   └── report.tsx          # zgłaszanie osób, ogłoszeń i rozmów
├── api/                    # klient HTTP, sesje, tokeny, blokady konta, ogłoszenia, czat
├── auth/                   # Google Sign-In, logowanie i weryfikacja przez GorkaAPI, PKCE
├── components/             # komponenty współdzielone (np. GorkaButton)
├── hooks/                  # logowanie Google/GorkaAPI, start aplikacji, kontrola konta
├── i18n/                   # tłumaczenia i wybór języka
├── utils/                  # linki zewnętrzne, wybór i przygotowanie zdjęć
└── theme.ts                # kolory Material You, typografia, style układu
```

### Uwierzytelnianie i sesje

- **Access Token** (ważny 15 minut) jest przechowywany wyłącznie w pamięci aplikacji, a **Refresh Token** (ważny 30 dni) – w szyfrowanym magazynie `expo-secure-store`.
- Przy odpowiedzi 401 aplikacja jednorazowo odświeża sesję i ponawia żądanie. Backend rotuje Refresh Tokeny i traktuje ponowne użycie starego tokenu jako próbę kradzieży, dlatego odświeżanie jest zawsze wykonywane pojedynczo.
- Dostęp do ekranów jest kontrolowany przez `Stack.Protected`: zalogowany użytkownik nie może wrócić do ekranu logowania, a niezalogowany nie zobaczy zakładek.
- Każde logowanie tworzy nową sesję powiązaną z informacjami o urządzeniu, widoczną na liście „Twoje urządzenia”.
- Jeśli backend zwróci blokadę konta (403 z kodem `ACCOUNT_NOT_CREATED` lub `ACCOUNT_NOT_VERIFIED`), aplikacja przełącza użytkownika na odpowiedni ekran (uzupełnienie profilu lub weryfikacja).
- Logowanie przez GorkaAPI odbywa się w przeglądarce systemowej z użyciem PKCE; powrót do aplikacji następuje przez deep link `listingapp://auth`.

### Plany rozwoju

- Moderacja ogłoszeń z wykorzystaniem AI.
- Powiadomienia.
- Logowanie kontem Apple.
- Ochrona przed botami (np. Cloudflare Turnstile lub Play Integrity).

Szczegółowe pomysły do przeanalizowania znajdują się w pliku [IDEAS.md](IDEAS.md).

## 4. Wersja na iOS

Repozytorium projektu:

[gorkasklep-ios](https://youtu.be/dQw4w9WgXcQ)

A tak poważnie: wersja na iPhone'a jest w tym repozytorium i ma wspólny kod z wersją na Androida. Interfejs jest napisany w SwiftUI (`@expo/ui/swift-ui`), a na iOS 26 i nowszych korzysta z Liquid Glass.

> **To wersja eksperymentalna.** Uruchamialiśmy ją tylko na symulatorze, nie na prawdziwym iPhonie. Błędy zgłaszaj w [Issues](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/issues).

**Wymagania:** iOS 16.4 lub nowszy i połączenie z internetem.

### Instalacja na iPhonie

Aplikacji nie ma w App Store. Plik `.ipa` z zakładki [Releases](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/releases) jest **niepodpisany**, więc iPhone nie zainstaluje go bezpośrednio. Trzeba go podpisać własnym Apple ID; wystarczy darmowe konto.

Najprościej przez [Sideloadly](https://sideloadly.io) (Windows i macOS):

1. Pobierz na komputer plik `gorka-market-<wersja>-unsigned.ipa`.
2. Podłącz iPhone'a kablem i potwierdź na nim, że ufasz temu komputerowi.
3. Przeciągnij plik `.ipa` do Sideloadly, wpisz swój Apple ID i naciśnij **Start**.
4. Na iPhonie wejdź w **Ustawienia → Ogólne → VPN i zarządzanie urządzeniem**, wybierz swój Apple ID i zaufaj mu.
5. Włącz **Ustawienia → Prywatność i ochrona → Tryb dewelopera** i uruchom telefon ponownie. Ta opcja pojawia się dopiero po instalacji.

Podobnie działają [AltStore](https://altstore.io) i [SideStore](https://sidestore.io), które potrafią same odnawiać podpis.

**Ograniczenia darmowego Apple ID:**

- Podpis wygasa po **7 dniach**. Aplikacja przestaje się wtedy uruchamiać, dopóki nie podpiszesz jej ponownie. Ogłoszenia i wiadomości są na serwerze, więc nie znikną.
- Na telefonie mogą być naraz najwyżej 3 tak zainstalowane aplikacje.

Apple ID podajesz zewnętrznemu programowi, z którym nie jesteśmy związani. Jeśli wolisz nie ryzykować, użyj osobnego konta.

### Różnice względem Androida

Ogłoszenia, wyszukiwanie, polubione, czat ze zdjęciami, profil, blokowanie, zgłoszenia i zmiana języka są w obu wersjach. Na iOS brakuje:

| | Android | iOS |
| --- | --- | --- |
| Powiadomienia o wiadomościach | Tak | **Nie.** Nowe wiadomości zobaczysz dopiero po otwarciu aplikacji |
| Instalacja | Plik `.apk` prosto na telefonie | Podpisanie pliku `.ipa` na komputerze |
| Ważność instalacji | Bez limitu | 7 dni z darmowym Apple ID |
| Logowanie przez Google | Tak | Może nie działać po podpisaniu, bo zmienia się wtedy identyfikator aplikacji. Użyj e-maila lub GorkaAPI |
| Kolory | Material You, z tapety telefonu | Stałe, systemowy niebieski |

### Budowanie na iOS

Potrzebny jest Mac z Xcode i CocoaPods.

```bash
npx expo prebuild -p ios   # wygenerowanie albo odświeżenie katalogu ios/
npm run ios                # symulator
```

`npm run ios` nie odświeża istniejącego katalogu `ios/`, więc po zmianie `app.json`, `app.config.js` lub `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` najpierw uruchom prebuild.

Niepodpisany plik `.ipa` (adres backendu z `.env` zostaje w nim na stałe):

```bash
xcodebuild -workspace ios/GorkaMarket.xcworkspace -scheme GorkaMarket -configuration Release \
  -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath dist/ios \
  CODE_SIGNING_ALLOWED=NO build
mkdir -p dist/ipa/Payload
cp -R dist/ios/Build/Products/Release-iphoneos/GorkaMarket.app dist/ipa/Payload/
(cd dist/ipa && zip -qry ../gorka-market-unsigned.ipa Payload)
```

## 5. Panel administracyjny

Do zarządzania użytkownikami, ogłoszeniami, zgłoszeniami, kategoriami i filtrami administracja ma osobne narzędzie:

[listing-app-admin-swiftui](https://github.com/daniel-kub/listing-app-admin-swiftui)

Jest to natywna aplikacja SwiftUI, więc obecnie działa **tylko na macOS** (14 lub nowszym). W przyszłości pojawi się też wersja w PyQt5.

## 6. Możliwości wsparcia projektu

Rozwój Gorkasklep nie wymaga wyłącznie wsparcia finansowego. Każda forma zaangażowania może przyczynić się do poprawy jakości i funkcjonalności aplikacji.

### Wsparcie techniczne i merytoryczne

Projekt można wesprzeć poprzez:

- Zgłaszanie napotkanych błędów i problemów.
- Testowanie aplikacji i przekazywanie opinii na temat jej działania.
- Proponowanie nowych funkcjonalności oraz usprawnień.
- Dzielenie się wiedzą i doświadczeniem technicznym.
- Aktywny udział w rozwoju aplikacji i jej poszczególnych komponentów.

Błędy, sugestie oraz propozycje zmian można zgłaszać w systemie GitHub Issues:

[Zgłoś problem lub zaproponuj funkcjonalność](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/issues)

Możesz też dołączyć do naszego [serwera Discord](https://discord.gg/Je7fwYZKgt).

### Jak zgłosić zmiany w kodzie

1. Utwórz nową gałąź od `main` (np. `feature/nazwa-funkcji`).
2. Wprowadź zmiany – teksty widoczne dla użytkownika dodaj w czterech językach w `src/i18n/messages/`.
3. Upewnij się, że `npx expo lint`, `npx tsc --noEmit` i `npm test` przechodzą bez błędów.
4. Otwórz Pull Request z opisem zmian.

## 7. Licencja

Projekt jest udostępniany na licencji MIT – szczegóły w pliku [LICENSE](LICENSE).

---

**Każda forma pomocy jest dla nas cenna.** Niezależnie od tego, czy zdecydujesz się pomóc w programowaniu, testowaniu, zgłaszaniu błędów, czy wesprzeć nas sprzętowo lub finansowo – dziękujemy za zainteresowanie i zaangażowanie w rozwój Gorkasklep.
