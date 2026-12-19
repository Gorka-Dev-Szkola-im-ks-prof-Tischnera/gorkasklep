# Pomysły do przeanalizowania

## Ochrona przed botami i duplikatami sesji

### Backend (`listing-app-backend`)
- **Limit aktywnych sesji na użytkownika** w `auth/session.py` → `create_session` (np. 10; przy nowej sesji unieważnić najstarsze ponad limit). Najprostsze i najskuteczniejsze.
- **Limit logowań na konto**, nie tylko na IP (`auth/login.py` ma dziś 30/min na IP w pamięci procesu + 5 nieudanych/15 min).
- Stały identyfikator instalacji z aplikacji, żeby ponowne logowanie na tym samym telefonie zastępowało starą sesję.
- Osobny kod błędu dla „konto istnieje, ale niezweryfikowane” przy rejestracji (dziś 409 jak dla zweryfikowanego; aplikacja rozpoznaje to po słowie „weryfikacji” w `detail`).

### Captcha / atestacja
- **Cloudflare Turnstile** (WebView, `react-native-webview`): działa tak samo na emulatorze i na fizycznym telefonie.
  - Strona z widgetem musi być pod HTTPS na domenie dodanej w panelu Turnstile (`file://` nie działa); najprościej serwować ją z backendu.
  - Token: 5 min, jednorazowy, weryfikacja `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` (sprawdzać `hostname` i `action`).
  - Dev: klucze testowe działają na każdej domenie, sitekey `1x00000000000000000000AA` / secret `1x0000000000000000000000000000000AA`, `3x00000000000000000000FF` wymusza checkbox.
  - Słabość: weryfikuje przeglądarkę, nie aplikację.
  - Otwarte pytanie: jaka domena HTTPS?
- **Play Integrity** (`@expo/app-integrity`, wersja 58.x): natywnie, bez WebView, potwierdza prawdziwą aplikację z Google Play i prawdziwe urządzenie. Wymaga Play Console + Google Cloud; emulator i dev build nie przejdą → furtka w backendzie dla dev.
- **reCAPTCHA Enterprise** (natywne SDK, ocena ryzyka, płatne konto Google Cloud) / **proof-of-work** (ALTCHA) jako tani dodatek.

## Frontend
- Start bez internetu: pokazuje się ekran logowania, a stary refresh token zostaje; ponowne zalogowanie tworzy drugą sesję.
