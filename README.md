# Gorka Market

Aplikacja mobilna z ogłoszeniami dla społeczności szkolnej, na systemy Android i iOS. Umożliwia publikowanie i wyszukiwanie ogłoszeń oraz bezpośredni kontakt między użytkownikami, których przynależność do szkoły została potwierdzona.

Repozytorium zawiera klienta mobilnego napisanego w React Native i Expo. Backend oraz panel administracyjny są rozwijane w osobnych repozytoriach.

| | |
| --- | --- |
| Bieżąca wersja | 1.0.4, do pobrania w zakładce [Releases](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/releases) |
| Platformy | Android 7.0 lub nowszy, iOS 16.4 lub nowszy (wersja eksperymentalna) |
| Języki interfejsu | polski, angielski, niemiecki, ukraiński |
| Dokumentacja techniczna | [DOCS.md](DOCS.md) |
| Licencja | [MIT](LICENSE) |

## Spis treści

- [Funkcje](#funkcje)
- [Architektura systemu](#architektura-systemu)
- [Technologie](#technologie)
- [Instalacja aplikacji](#instalacja-aplikacji)
- [Uruchomienie środowiska deweloperskiego](#uruchomienie-środowiska-deweloperskiego)
- [Struktura repozytorium](#struktura-repozytorium)
- [Bezpieczeństwo](#bezpieczeństwo)
- [Plany rozwoju](#plany-rozwoju)
- [Współpraca](#współpraca)
- [Licencja](#licencja)

## Funkcje

**Konto i dostęp**

- Rejestracja i logowanie adresem e-mail, kontem Google lub szkolnym kontem GorkaAPI (OpenID Connect).
- Potwierdzanie adresu e-mail i odzyskiwanie hasła jednorazowym kodem.
- Weryfikacja przynależności do szkoły przez GorkaAPI albo przez administrację na serwerze Discord.
- Profil ze zdjęciem, zmiana hasła, zarządzanie połączonymi kontami.
- Lista aktywnych sesji z możliwością zdalnego wylogowania urządzenia.

**Ogłoszenia**

- Dodawanie ogłoszeń z maksymalnie 10 zdjęciami, edycja i usuwanie własnych.
- Wyszukiwanie tekstowe z filtrami zależnymi od kategorii, zakresem cen i sortowaniem.
- Lista polubionych ogłoszeń oraz publiczne profile autorów.
- Status weryfikacji widoczny dla autora ogłoszenia.

**Komunikacja i moderacja**

- Czat w czasie rzeczywistym ze zdjęciami, potwierdzeniem odczytu i ponawianiem niewysłanych wiadomości.
- Powiadomienia push o nowych wiadomościach (Android).
- Blokowanie osób oraz zgłaszanie osób, ogłoszeń i rozmów.

**Interfejs**

- Android: natywne komponenty Material Design 3 z kolorami Material You.
- iOS: natywny interfejs SwiftUI, na iOS 26 i nowszych z Liquid Glass.
- Jasny i ciemny motyw, układ dopasowany do szerokich i składanych ekranów.

## Architektura systemu

| Element | Technologia | Repozytorium |
| --- | --- | --- |
| Aplikacja mobilna | React Native, Expo | to repozytorium |
| Backend | FastAPI | [listing-app-backend](https://github.com/daniel-kub/listing-app-backend) |
| Panel administracyjny | SwiftUI, macOS 14 lub nowszy | [listing-app-admin-swiftui](https://github.com/daniel-kub/listing-app-admin-swiftui) |

Aplikacja komunikuje się z backendem przez REST API (`/api/...`), a zdarzenia czatu odbiera przez WebSocket. Wymianę tokenów z GorkaAPI w całości wykonuje backend, dlatego aplikacja nie zawiera danych klienta OIDC.

## Technologie

| Obszar | Rozwiązanie |
| --- | --- |
| Platforma | Expo SDK 58, React Native 0.88, React 19.3 z React Compiler |
| Język | TypeScript w trybie `strict` |
| Interfejs | `@expo/ui` (Jetpack Compose na Androidzie, SwiftUI na iOS) |
| Nawigacja | Expo Router: typowane trasy, `Stack.Protected`, `NativeTabs` |
| Komunikacja | `axios`, WebSocket |
| Formularze | `react-hook-form` |
| Przechowywanie danych poufnych | `expo-secure-store` |
| Powiadomienia | `expo-notifications`, Firebase Cloud Messaging |
| Testy | Jest (`jest-expo`), React Native Testing Library |

## Instalacja aplikacji

### Android

1. Pobierz na telefon plik `.apk` z najnowszego [wydania](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/releases/latest).
2. Otwórz plik i zezwól na instalację z nieznanych źródeł, jeśli system o to zapyta.

Aplikacja nie aktualizuje się automatycznie. Nowe wersje są publikowane w zakładce Releases.

#### Weryfikacja deweloperów Google od stycznia 2027

Google [zapowiedziało](https://developer.android.com/blog/posts/android-developer-verification-2027), że w styczniu 2027 roku zacznie na całym świecie wprowadzać weryfikację deweloperów na certyfikowanych urządzeniach z Androidem. Na początku obejmie ona siedmiu dystrybutorów aplikacji (Google Play, Galaxy Store, Honor, Oppo, Xiaomi, Transsion i Vivo), a w ciągu kolejnych miesięcy wszystkie kraje i wszystkie źródła instalacji, czyli także pliki `.apk` pobrane z GitHuba. Google nie podało daty dla Polski.

Gorka Market **nie jest na razie zarejestrowany w Google**. Gdy ograniczenia obejmą Twój telefon, zwykła instalacja i aktualizacja z pliku `.apk` przestaną działać. Zostaną dwa sposoby:

**Sposób 1: instalacja przez adb.** Nie wymaga weryfikacji ani czekania, ale potrzebny jest komputer.

1. Zainstaluj na komputerze [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools).
2. Włącz w telefonie opcje programisty (siedem dotknięć numeru kompilacji w informacjach o telefonie), a w nich debugowanie USB.
3. Podłącz telefon kablem i potwierdź na nim zaufanie do komputera.
4. W katalogu z pobranym plikiem uruchom:

   ```bash
   adb install -r gorka-market-<wersja>.apk
   ```

Po instalacji wyłącz debugowanie USB.

**Sposób 2: zgoda na aplikacje niezweryfikowanych deweloperów** (w dokumentacji Google „advanced flow”). Bez komputera, konfiguracja jednorazowa:

1. Włącz w telefonie opcje programisty i w ustawieniach zezwól na aplikacje niezweryfikowanych deweloperów. Nazwy pozycji zależą od telefonu.
2. Potwierdź, że nikt Cię do tego nie nakłania.
3. Uruchom telefon ponownie i odblokuj go.
4. Odczekaj jeden dzień i potwierdź zmianę odciskiem palca, twarzą lub kodem PIN.
5. Wybierz zgodę na 7 dni albo bezterminową, otwórz plik `.apk` i przy ostrzeżeniu wybierz instalację mimo to.

Gdy zgoda wygaśnie, aktualizacje też przestaną się instalować (poza adb). Zgoda dotyczy wszystkich takich aplikacji, nie tylko tej, dlatego instaluj wyłącznie pliki z zaufanych źródeł. Szczegóły opisuje [FAQ Google](https://developer.android.com/developer-verification/guides/faq).

<a id="4-wersja-na-ios"></a>
<a id="instalacja-na-iphonie"></a>

### iOS

> [!WARNING]
> Wersja na iOS jest eksperymentalna. Była uruchamiana wyłącznie na symulatorze, nie na fizycznym urządzeniu.

Aplikacja nie jest dostępna w App Store. Plik `.ipa` z wydania jest niepodpisany i przed instalacją trzeba go podpisać własnym Apple ID (wystarczy konto darmowe), na przykład programem [Sideloadly](https://sideloadly.io) na Windows lub macOS:

1. Pobierz na komputer plik `gorka-market-<wersja>-unsigned.ipa`.
2. Podłącz iPhone'a kablem i potwierdź na nim zaufanie do komputera.
3. Przeciągnij plik do Sideloadly, podaj Apple ID i wybierz **Start**.
4. Na iPhonie otwórz **Ustawienia → Ogólne → VPN i zarządzanie urządzeniem** i zaufaj swojemu Apple ID.
5. Włącz **Ustawienia → Prywatność i ochrona → Tryb dewelopera** i uruchom telefon ponownie. Opcja pojawia się dopiero po instalacji.

Podobnie działają [AltStore](https://altstore.io) i [SideStore](https://sidestore.io), które potrafią samodzielnie odnawiać podpis. Apple ID podaje się programowi firmy trzeciej, niezwiązanej z tym projektem, dlatego warto rozważyć użycie osobnego konta.

Ograniczenia względem wersji na Androida:

| | Android | iOS |
| --- | --- | --- |
| Powiadomienia o wiadomościach | tak | nie |
| Ważność instalacji | bez limitu | 7 dni przy darmowym Apple ID, potem wymagane ponowne podpisanie |
| Liczba aplikacji instalowanych w ten sposób | bez limitu | najwyżej 3 jednocześnie przy darmowym Apple ID |
| Logowanie przez Google | tak | może nie działać, ponieważ podpisanie zmienia identyfikator aplikacji |
| Kolorystyka | Material You, zależna od tapety | stałe kolory systemowe |

Wygaśnięcie podpisu nie powoduje utraty danych: ogłoszenia i wiadomości są przechowywane na serwerze.

## Uruchomienie środowiska deweloperskiego

### Wymagania

- Node.js 22.13 lub nowszy (wersja LTS) i npm.
- Android: Android Studio z Android SDK oraz emulator albo urządzenie z włączonym debugowaniem USB.
- iOS: macOS z Xcode i CocoaPods.
- Działający backend [listing-app-backend](https://github.com/daniel-kub/listing-app-backend).
- Plik `google-services.json` z konsoli Firebase dla pakietu `eu.gorka.gorkamarket` (Android).

### Konfiguracja

```bash
npm install
cp .env.example .env
```

W pliku `.env` ustaw:

| Zmienna | Wymagana | Opis |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | tak | Adres backendu, lokalnie `http://localhost:8000`. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | do logowania przez Google | Identyfikator klienta OAuth typu „Web”. |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | do logowania przez Google na iOS | Identyfikator klienta OAuth typu „iOS”. Zmiana wymaga ponownego wygenerowania katalogu `ios/`. |

Umieść `google-services.json` w katalogu głównym repozytorium. Plik nie jest wersjonowany, a bez niego generowanie projektu Android kończy się błędem, ponieważ wskazuje na niego `app.json`.

### Uruchomienie

Projekt korzysta z `expo-dev-client` i nie działa w aplikacji Expo Go. Pierwsze uruchomienie wymaga zbudowania aplikacji:

```bash
npm run android   # kompilacja i instalacja na emulatorze lub urządzeniu
npm run ios       # kompilacja i uruchomienie na symulatorze (macOS)
npm start         # serwer Metro przy kolejnych uruchomieniach
```

`npm start` i `npm run android` przekierowują port 8000 na podłączone urządzenia z Androidem, dzięki czemu lokalny backend jest dostępny pod `localhost:8000`.

Katalogi `android/` i `ios/` są generowane (Continuous Native Generation) i nie należy ich edytować. Budowanie pliku `.ipa` oraz pozostałe szczegóły konfiguracji opisuje [DOCS.md](DOCS.md#2-konfiguracja-i-budowanie).

### Kontrola jakości

```bash
npm run lint
npm run typecheck
npm test
```

Te same kontrole uruchamia GitHub Actions przy każdym pull requeście i po każdym pushu na `main`.

## Struktura repozytorium

```
├── src/
│   ├── app/            ekrany i nawigacja (Expo Router)
│   ├── api/            klient HTTP, sesja, wspólny stan, WebSocket czatu
│   ├── auth/           Google Sign-In, GorkaAPI, PKCE
│   ├── components/     komponenty współdzielone, czatu, ogłoszeń i SwiftUI
│   ├── hooks/          logika ekranów
│   ├── i18n/           tłumaczenia i wybór języka
│   ├── utils/          funkcje pomocnicze
│   ├── test/           narzędzia testowe
│   ├── __tests__/      testy
│   ├── theme.ts        motyw na Androida
│   └── theme.ios.ts    motyw na iOS
├── assets/             ikony i grafiki
├── languages/          systemowe opisy uprawnień na iOS
├── scripts/            skrypty pomocnicze
├── app.json            konfiguracja Expo
└── app.config.js       konfiguracja zależna od zmiennych środowiskowych
```

Opis każdego ekranu, komponentu, hooka i modułu znajduje się w [DOCS.md](DOCS.md).

## Bezpieczeństwo

- Access Token (ważny 15 minut) jest przechowywany wyłącznie w pamięci, a Refresh Token (ważny 30 dni) w szyfrowanym magazynie systemowym.
- Refresh Tokeny są rotowane. Ponowne użycie starego tokenu backend traktuje jako próbę kradzieży i unieważnia sesję.
- Brak połączenia przy starcie nie wylogowuje. Sesję kończy dopiero odpowiedź serwera, że token jest nieważny.
- Logowanie i weryfikacja przez GorkaAPI odbywają się w przeglądarce systemowej z użyciem PKCE.
- Zdjęcia z rozmów wymagają autoryzacji, a ich kopie w pamięci podręcznej są usuwane przy wylogowaniu.
- Rejestrację i wysyłanie kodów może chronić Cloudflare Turnstile (włączany na backendzie).
- Dostęp do ekranów zależy od stanu sesji i konta.

## Plany rozwoju

- Automatyczna moderacja ogłoszeń z wykorzystaniem AI.
- Powiadomienia push na iOS.
- Logowanie kontem Apple.
- Potwierdzanie autentyczności aplikacji (Play Integrity).

Szczegółowe notatki zawiera plik [IDEAS.md](IDEAS.md).

## Współpraca

Błędy i propozycje zmian należy zgłaszać w [GitHub Issues](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep/issues). Pytania można zadać także na [serwerze Discord](https://discord.gg/Je7fwYZKgt).

Aby zaproponować zmianę w kodzie:

1. Utwórz gałąź od `main`, na przykład `feature/nazwa-funkcji`.
2. Wprowadź zmiany zgodnie z [zasadami opisanymi w dokumentacji](DOCS.md#14-zasady-rozwoju-kodu). Teksty interfejsu dodaj we wszystkich czterech językach.
3. Upewnij się, że lint, kontrola typów i testy przechodzą bez błędów.
4. Otwórz Pull Request z opisem zmian.

## Licencja

Projekt jest udostępniany na licencji MIT. Pełna treść znajduje się w pliku [LICENSE](LICENSE).
