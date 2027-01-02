# Pomysły do przeanalizowania

## Ochrona przed botami i duplikatami sesji

### Backend (`listing-app-backend`)
- **Limit aktywnych sesji na użytkownika** w `auth/session.py` → `create_session` (np. 10; przy nowej sesji unieważnić najstarsze ponad limit). Najprostsze i najskuteczniejsze.
- **Limit logowań na konto**, nie tylko na IP (`auth/login.py` ma dziś 30/min na IP w pamięci procesu + 5 nieudanych/15 min).
- Stały identyfikator instalacji z aplikacji, żeby ponowne logowanie na tym samym telefonie zastępowało starą sesję.
- Osobny kod błędu dla „konto istnieje, ale niezweryfikowane” przy rejestracji (dziś 409 jak dla zweryfikowanego; aplikacja rozpoznaje to po słowie „weryfikacji” w `detail`).

### Captcha / atestacja
- **Cloudflare Turnstile**: zrobione (`src/api/captcha.ts`, w backendzie `auth/captcha.py`). Słabość: weryfikuje przeglądarkę, nie aplikację.
- **Play Integrity** (`@expo/app-integrity`, wersja 58.x): natywnie, bez WebView, potwierdza prawdziwą aplikację z Google Play i prawdziwe urządzenie. Wymaga Play Console + Google Cloud; emulator i dev build nie przejdą → furtka w backendzie dla dev.
- **reCAPTCHA Enterprise** (natywne SDK, ocena ryzyka, płatne konto Google Cloud) / **proof-of-work** (ALTCHA) jako tani dodatek.
