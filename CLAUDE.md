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
- Embed RN views inside Compose with `RNHostView` (for example the SVG Google logo in `src/ui/HomeLock.tsx`).
- Compose `Text` takes its own style type. `typography` in `src/theme.ts` is for Compose `Text`, and `layout` is an RN `StyleSheet` for the containers.
- `useAppTheme()` (`src/theme.ts`) returns `{ scheme, colors }` from `useMaterialColors`, which uses Material You dynamic colors. Pass `scheme` to every `Host` and use `colors.*` instead of hardcoded colors.
- Text fields use either `useNativeState` with `.get()` or `react-hook-form` `Controller` (login screen).
- Check the Expo UI SDK 58 docs before using any Compose component. The API changes often.

### Routing and the auth gate
- `src/app/_layout.tsx` is a single `Stack`. `src/app/index.tsx` is the auth gate: it holds the splash screen, awaits `Startup()` from `src/hooks/start.ts`, then renders `src/ui/HomeUnlock.tsx` (signed in, with the bottom `NavigatorBar`) or `src/ui/HomeLock.tsx` (signed out: login/register/Google).
- Screens rendered from `index` live in `src/ui/` and are not routes. `NavigatorBar` navigates with `router.push` to `/`, `/search` and `/settings`.

### Auth and session tokens
- **Access token**: kept only in memory, in `src/api/client.ts` (`setAccessToken`/`getAccessToken`). Setting it also sets the `Authorization` header on the shared axios instance `api`.
- **Refresh token**: stored in `expo-secure-store` through `src/api/refreshToken.ts` under the key `refresh_token`, migrating the legacy key `refreshToken`. Always go through these helpers.
- On cold start the access token is gone, so `Startup()` falls back to `POST /api/auth/session_token`, which sends the refresh token in a `refresh-token` header and rotates both tokens. A 401 clears the stored refresh token. Concurrent calls share one in-flight promise.
- Backend endpoints used: `/api/auth/login` (sends `device_name`/`device_type` from `expo-device` for session management), `/api/auth/register`, `/api/auth/register/new-otp`, `/api/auth/verify-email`, `/api/auth/reset-password`, `/api/auth/reset-password/verify`, `/api/auth/google` (Google ID token → app tokens), `/api/me`.
- Backend errors come as FastAPI `{ detail }` and are shown to the user when they are a string.
- HTTP calls are inconsistent: some use the shared `api` instance, some use raw `axios` with `${EXPO_PUBLIC_API_URL}`, and Google login uses `fetch`. Prefer `api` in new code.

### Imports
Most code uses relative imports. `src/hooks/GoogleLogin.ts` imports from `@/api/client`, which needs the `@/*` → `./src/*` path alias in `tsconfig.json`.

### Native folders
`ios/` and `android/` exist locally but are gitignored (CNG). Configure native behavior through `app.json` and config plugins only. Bundle ID / package: `eu.gorka.gorkasklep`.
