# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.
Use polish language to comunicate with user

@AGENTS.md

AGENTS.md (imported above) holds the Expo rules: fetch versioned docs before touching Expo APIs, use `npx expo install`, and run lint plus typecheck before you finish. This file covers what is specific to this project.

## Project

Gorkasklep is a classifieds app ("ogłoszenia"). This repo is the **Android-first** React Native/Expo client. It targets Expo SDK 58, React 19.3, RN 0.88, with React Compiler and typed routes turned on in `app.json`. The backend is a separate FastAPI repo (`daniel-kub/listing-app-backend`). There is no iOS-specific UI yet. All user-facing strings are in **Polish**; keep new UI text in Polish.

## Commands

The project uses npm (`package-lock.json`).

```bash
npm start                # expo start (dev client; expo-dev-client is installed, so Expo Go won't work)
npm run android          # expo run:android: local native build
npx expo lint
npx tsc --noEmit
```

There is no test framework set up. The `reset-project` script in package.json points to `scripts/reset-project.js`, which doesn't exist.

Required env vars (`.env`, read via `process.env.EXPO_PUBLIC_*`):
- `EXPO_PUBLIC_API_URL`: base URL of the FastAPI backend
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: `src/hooks/GoogleLogin.ts` throws at import time if this is missing

## Architecture

### UI: Expo UI Jetpack Compose, not plain RN components
Screens are built with `@expo/ui/jetpack-compose` (`Host`, `Column`, `Button`, `OutlinedTextField`, `NavigationBar`, …) and Compose modifiers from `@expo/ui/jetpack-compose/modifiers`, with the goal of native Material Design 3. The pattern:
- RN `View`/`ScrollView` handle outer layout, safe area and keyboard avoidance. Compose content goes inside a `<Host colorScheme={scheme}>`.
- Embed RN views inside Compose with `RNHostView`.
- Compose `Text` takes its own style type. `typography` in `src/theme.ts` is for Compose `Text`, and `layout` is an RN `StyleSheet` for the containers.
- `useAppTheme()` (`src/theme.ts`) returns `{ scheme, colors }` from `useMaterialColors`, which uses Material You dynamic colors. Pass `scheme` to every `Host` and use `colors.*` instead of hardcoded colors.
- Text fields use either `useNativeState` with `.get()` or `react-hook-form` `Controller` (login screen).
- Check the Expo UI SDK 58 docs before using any Compose component. The API changes often.

### Routing and the auth gate
- `src/app/_layout.tsx` is a single `Stack`; it also registers `setOnSessionExpired` (toast + back to `/`). `src/app/index.tsx` is the auth gate: it subscribes to the auth status in `src/api/client.ts` (`useSyncExternalStore`), runs `Startup()` from `src/hooks/start.ts` once on cold start, and renders `src/ui/HomeUnlock.tsx` (signed in) or `src/ui/HomeLock.tsx` (signed out). Because it reacts to the status, login/logout never navigate by hand.
- **Route access is enforced by `Stack.Protected` in `_layout.tsx`**: `login/*` and `register/*` only exist while `signedOut`, and `search` and `settings/*` only while `signedIn` (with `unknown`, only `index` exists). When the status changes, the router drops guarded screens and goes back to `index`, so a signed-in user can't go back to the login form and create a duplicate session. New routes must go in the right group.
- Screens rendered from `index` live in `src/ui/` and are not routes. `NavigatorBar` (`src/ui/NavigatorBar.tsx`) is driven by a `tabs` array and switches tabs with `router.replace` (no stack growth). It isn't a real tab navigator: each tab screen (`HomeUnlock`, `settings/index`, `settings/devices`) renders `<NavigatorBar />` itself, inside its own `Host`, at the bottom.
- Every route needs a `Stack.Screen` entry in `_layout.tsx`, which also sets its Polish header title.
- `_layout.tsx` mounts `<Toast />` from `react-native-toast-message`. Call `Toast.show(...)` anywhere (for example in `start.ts` and `settings/devices.tsx`).
- Icons: Material Symbols XML (`@expo/material-symbols/*.xml`) for Compose `Icon`, and `@expo/vector-icons` (Ionicons, FontAwesome5) for RN views.

### Auth, sessions and HTTP
- **All HTTP goes through `api` from `src/api/client.ts`** with paths starting `/api/...`. `API_URL` is `EXPO_PUBLIC_API_URL` with trailing slashes stripped. Use `getErrorMessage(err, fallback)` for user-facing errors (FastAPI `{ detail }`) and `EMAIL_PATTERN` for email validation.
- **Access token** lives only in memory (`setAccessToken`), which also sets the `Authorization` header on `api`. **Refresh token** is in `expo-secure-store` via `src/api/refreshToken.ts`.
- `storeSession(data)` saves a token pair and sets status `signedIn`; `clearSession()` wipes both and sets `signedOut`. `signOut()` in `src/api/session.ts` also calls `DELETE /api/auth/logout` and `GoogleSignin.signOut()`.
- `refreshSession()` calls `POST /api/auth/session_token` (refresh token in a `refresh-token` header) and is single-flight: the backend rotates refresh tokens and treats reuse of an old one outside a 30 s window as theft, revoking the session. Never call that endpoint directly.
- `api` has a 401 interceptor: it refreshes once and retries (skipping `/api/auth/*` except logout). If the refresh token is rejected it clears the session and fires the expired handler.
- Access tokens last 15 minutes and refresh tokens 30 days (backend). **Each login creates a new row in `sessions`**, so anything that makes the app forget its session (a broken refresh, a double submit) shows up as duplicate entries in „Twoje urządzenia”. Logins must send `deviceInfo()` from `src/api/session.ts`.
- Login and registration use `email` as the identifier. Registering an existing unverified email returns **409** (not 401); the app then calls `POST /api/auth/register/new-otp` with `{ email }` and goes to the OTP screen.
- Endpoints: `/api/auth/{login,google,register,register/new-otp,verify-email,reset-password,reset-password/verify,session_token,logout,logout/device}`, `/api/user/me`, `/api/user/devices`. Request bodies are JSON (not query params). The backend lives in `daniel-kub/listing-app-backend`; check its `auth/router.py` when changing a call.

### Imports
Both relative imports and the `@/` alias (`@/*` → `./src/*`, set in `tsconfig.json`) are in use. Metro reads the alias from `tsconfig.json`, so removing `paths` breaks the Android bundle, not just typecheck.

### Native folders
`ios/` and `android/` exist locally but are gitignored (CNG). Configure native behavior through `app.json` and config plugins only. Bundle ID / package: `eu.gorka.gorkamarket` (the slug is still `gorka-sklep`).
