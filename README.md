# Gorkasklep (nazwa tymczasowa)

## Spis treści
1. [Założenia projektu](#1-założenia-projektu)
2. [Backend](#2-backend)
3. [Wersja na Android](#3-wersja-na-android)
4. [Wersja na iOS](#4-wersja-na-ios)
5. [Możliwości wsparcia projektu](#5-możliwości-wsparcia-projektu)

---

## 1. Założenia projektu

Gorkasklep to projekt aplikacji mobilnej, której celem jest stworzenie platformy umożliwiającej użytkownikom publikowanie, przeglądanie oraz wyszukiwanie ogłoszeń. Projekt zakłada wykorzystanie nowoczesnych technologii oraz zapewnienie bezpieczeństwa i wygody użytkowania.

Do najważniejszych funkcjonalności aplikacji należą:

- **System uwierzytelniania użytkowników** – własny system logowania i rejestracji, bez wykorzystania gotowych rozwiązań takich jak Supabase Auth czy Firebase Authentication. Uwierzytelnianie będzie realizowane z wykorzystaniem OAuth 2.0, z obsługą kont Google oraz Apple.
- **Zarządzanie sesjami użytkowników** – obsługa kluczy Access Token oraz Refresh Token, identyfikacja urządzeń (Device Info), a także możliwość wylogowania użytkownika i zarządzania aktywnymi sesjami.
- **Publikowanie ogłoszeń** – możliwość dodawania i zarządzania własnymi ogłoszeniami.
- **Weryfikacja ogłoszeń z wykorzystaniem AI** – automatyczna analiza publikowanych treści w celu ograniczenia niepożądanych lub niezgodnych z regulaminem materiałów.
- **Zaawansowane wyszukiwanie** – system filtrów pozwalający na szybkie odnalezienie konkretnych ogłoszeń według wybranych kryteriów.
- **Komunikacja w czasie rzeczywistym** – bezpośrednia komunikacja pomiędzy użytkownikami za pośrednictwem technologii WebSocket.

Projekt pozostaje otwarty na dalszy rozwój. Jesteśmy również otwarci na propozycje nowych funkcjonalności i usprawnień, które mogłyby zwiększyć jego możliwości.

## 2. Backend

Backend projektu jest rozwijany jako osobne repozytorium i opiera się na technologii FastAPI.

Repozytorium GitHub:

[listing-app-backend](https://github.com/daniel-kub/listing-app-backend)

## 3. Wersja na Android

Aplikacja na system Android jest tworzona z wykorzystaniem **React Native oraz Expo**, z zastosowaniem biblioteki Expo Jetpack Compose.

Głównym założeniem jest uzyskanie interfejsu możliwie najbardziej zbliżonego do natywnego wyglądu czystego systemu Android, zgodnego z wytycznymi **Material Design 3**.

### Aktualny stan prac

Na obecnym etapie zaimplementowano:

- Ekran logowania.
- Ekran rejestracji.
- Ekran odzyskiwania hasła.
- Logowanie za pośrednictwem konta Google.
- Dolny pasek nawigacyjny (Bottom Navigation Bar).
- Podstawowy ekran główny (obecnie pełniący funkcję demonstracyjną – „Hello World”).
- Ekran ustawień zawierający opcję wylogowania.

Aktualna implementacja wylogowania polega na usunięciu zapisanych kluczy uwierzytelniających oraz przekierowaniu użytkownika do ekranu początkowego.

Projekt znajduje się na wczesnym etapie rozwoju, a kolejne funkcjonalności będą sukcesywnie dodawane.

## 4. Wersja na iOS

Repozytorium projektu:

[gorkasklep-ios](https://youtu.be/dQw4w9WgXcQ)

Tak poważnie rozwój wersji na system iOS jest obecnie ograniczony ze względów sprzętowych. Główny twórca projektu nie posiada urządzenia iPhone, a posiadany MacBook nie zapewnia wystarczającej wydajności do komfortowego korzystania z symulatora iOS.

### Poszukiwany sprzęt

W związku z powyższym poszukujemy używanego urządzenia iPhone w jednym z następujących wariantów:

- iPhone 11, 12 lub 13.
- iPhone SE 2. lub 3. generacji.

Urządzenie nie musi być w idealnym stanie wizualnym. Dopuszczalne są między innymi uszkodzenia tylnej obudowy, drobne uszkodzenia ekranu czy niesprawny moduł Face ID.

Najważniejsze wymagania to:

- Pełna sprawność techniczna podstawowych podzespołów.
- Brak blokady aktywacyjnej iCloud.
- Możliwość normalnego uruchomienia i korzystania z systemu.
- Możliwie niska cena zakupu.

Osoby posiadające takie urządzenie na sprzedaż lub mogące pomóc w jego pozyskaniu prosimy o kontakt przez Discord:

**Discord:** `danielkub`

### Apple Developer Program

Dodatkowym elementem potrzebnym do rozwoju i dystrybucji aplikacji jest członkostwo w programie **Apple Developer Program**.

Roczny koszt członkostwa wynosi 99 USD (około 429 zł, zależnie od kursu walut i sposobu rozliczenia).

Program umożliwia między innymi dystrybucję wersji testowych aplikacji za pośrednictwem platformy TestFlight, co pozwoliłoby udostępniać aplikację testerom również poza lokalnym środowiskiem programistycznym.

W związku z tym zachęcamy do wsparcia projektu zarówno poprzez przekazanie sprawnego urządzenia iPhone, jak i pomoc w sfinansowaniu członkostwa Apple Developer Program.

## 5. Możliwości wsparcia projektu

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

### Wsparcie finansowe i sprzętowe

Możliwe jest również wsparcie projektu poprzez:

- Przekazanie lub odsprzedaż urządzenia iPhone na potrzeby rozwoju wersji iOS.
- Dofinansowanie zakupu sprzętu.
- Wsparcie w opłaceniu członkostwa Apple Developer Program.
- Inne formy wsparcia finansowego.

W przypadku chęci udzielenia wsparcia finansowego lub sprzętowego prosimy o bezpośredni kontakt z twórcami projektu.

---

**Każda forma pomocy jest dla nas cenna.** Niezależnie od tego, czy zdecydujesz się pomóc w programowaniu, testowaniu, zgłaszaniu błędów, czy wesprzeć nas sprzętowo lub finansowo – dziękujemy za zainteresowanie i zaangażowanie w rozwój Gork