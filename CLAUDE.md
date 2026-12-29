# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.
Use polish language to comunicate with user

## Git workflow

- **Before starting any work**, run `git fetch --all --prune` and compare the local branch with `origin/main` (`git status -sb`, `git log --oneline HEAD..origin/main`). The user commits from more than one machine and sometimes forgets to pull, so there may be commits on `origin/main` that aren't local yet. If so, tell the user and fast-forward (`git pull --rebase origin main`) before you edit anything. Also check for commits left on other branches that never reached `main`.
- Work, commit and push **directly on `main`**. Do not create feature branches, worktrees or pull requests unless the user explicitly asks for them in that request. This overrides the default "branch first when on the default branch" behavior.
- Commit and push only when the user asks for it.
- Before pushing, run `git pull --rebase origin main` so local `main` stays in sync with `origin/main`.

@AGENTS.md

AGENTS.md (imported above) holds the Expo rules: fetch versioned docs before touching Expo APIs, use `npx expo install`, and run lint plus typecheck before you finish. This file covers what is specific to this project.

## Project

Gorkasklep is a classifieds app ("ogłoszenia"). This repo is the **Android-first** React Native/Expo client. It targets Expo SDK 58, React 19.3, RN 0.88, with React Compiler and typed routes turned on in `app.json`. The backend is a separate FastAPI repo (`daniel-kub/listing-app-backend`). iOS has its own SwiftUI / Liquid Glass UI in `.ios.tsx` files (see „iOS” below). The UI is in **Polish, English, German and Ukrainian**: never hardcode user-facing text, see „Languages” below.

## Commands

The project uses npm (`package-lock.json`).

```bash
npm start                # expo start (dev client; expo-dev-client is installed, so Expo Go won't work)
npm run android          # expo run:android: local native build
npx expo lint
npx tsc --noEmit
npm test                 # Jest; one file: npm test -- chat
```

Tests use Jest (`jest-expo`) and live in `src/__tests__/*.test.ts(x)`, never in `src/app`. `src/test/server.ts` fakes the network under axios, so the interceptors in `client.ts` run for real and unknown requests fail; `src/test/setup.ts` sets a fake API URL, so tests never reach the real backend. The preset resolves files as iOS (`theme.ios.ts`). Run `npm test` with lint and typecheck before finishing.

Required env vars (`.env`, read via `process.env.EXPO_PUBLIC_*`):
- `EXPO_PUBLIC_API_URL`: base URL of the FastAPI backend
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: Google sign-in and linking show an error on first use if this is missing (`src/auth/google.ts`)
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (optional, iOS only): iOS OAuth client. `app.config.js` derives the return URL scheme from it, so changing it needs a prebuild and a rebuild.

## Architecture

### UI: Expo UI Jetpack Compose, not plain RN components
Screens are built with `@expo/ui/jetpack-compose` (`Host`, `Column`, `Button`, `OutlinedTextField`, `NavigationBar`, …) and Compose modifiers from `@expo/ui/jetpack-compose/modifiers`, with the goal of native Material Design 3. The pattern:
- RN `View`/`ScrollView` handle outer layout, safe area and keyboard avoidance. Compose content goes inside a `<Host colorScheme={scheme}>`.
- Embed RN views inside Compose with `RNHostView`.
- Compose `Text` takes its own style type. `typography` in `src/theme.ts` is for Compose `Text`, and `layout` is an RN `StyleSheet` for the containers.
- `useAppTheme()` (`src/theme.ts`) returns `{ scheme, colors }`. Colors are the project's own (`src/palette.ts`, the same on both platforms, no Material You). In Android files import `Host` from `@/components/ComposeHost`, which gives Compose components those colors, pass it `scheme`, and use `colors.*` instead of hardcoded colors.
- **Look („Gorka Market v5”)**: white, grey and ink surfaces; color comes only from the `Bloom` background and category colors (`categoryLook()`). Buttons, form fields and bars stay native. In RN views use `Text` from `@/components/Text`, never from `react-native`: it picks the Plus Jakarta Sans file from `fontWeight`. On a `Bloom` use `Pill` for buttons.
- Text fields use either `useNativeState` with `.get()` or `react-hook-form` `Controller` (login screen).
- Check the Expo UI SDK 58 docs before using any Compose component. The API changes often.

### iOS: SwiftUI and Liquid Glass
- The iOS app builds and starts on the simulator; it has not been tested on a physical iPhone yet.
- A file with Compose UI has an `.ios.tsx` sibling built with `@expo/ui/swift-ui`. Metro picks it on iOS, TypeScript always resolves the base file, so both must export the same names and props. A route needs the base file to exist. When you change one, change the other.
- **Never import `@expo/ui/jetpack-compose` or `@expo/material-symbols` at runtime from a file without an `.ios` sibling** (type-only imports are fine).
- Logic shared by both versions lives in hooks: `useReportForm`, `useChangePasswordForm`, `useAvatarEditor`, `useCompleteProfile` (`src/hooks/`), `useAddListing`, `useEditListing`, `usePhotoPicker` (`src/components/listing/`). The `(auth)` screens and `not-verified` still duplicate their logic, so fix bugs there in both files.
- iOS form screens use the kit in `src/components/swiftui` (`FormScreen`, `FormTextField`, `FormButton`, `FormActions`, `NavigationRow`, `Note`). Import it only from `.ios.tsx` files.
- In plain RN screens use `ActionButton` for buttons (it has its own `Host`) and `GlassSurface` for small surfaces floating over content (glass on iOS 26+, a `View` elsewhere).
- `src/theme.ios.ts` has the same exports as `theme.ts`. Headers are transparent on iOS, so RN lists and scroll views need `contentInsetAdjustmentBehavior="automatic"`. Don't set a background on bars: the system draws the glass.
- **iPhone Duo and other wide screens**: iOS draws the clock, back button and tabs in a vertical rail at the side and reports it as a `left` or `right` inset. SwiftUI forms avoid it on their own; RN lists do not, so take `left`/`right`, `readable`, `gridColumns` and `isSplit` from `useScreenLayout()` (`src/hooks/`) and pad the content container, not the screen. Use `<CenteredMessage fullScreen>` outside lists. Never hardcode the column count or a layout per device. The window resizes while the app runs (folding, Split View), so keep state such as an open photo above the part of the layout that changes.
- Glass button styles need iOS 26; the kit falls back to bordered styles through `isLiquidGlassAvailable()`.

### Languages
- Texts live in `src/i18n/messages/{pl,en,de,uk}.ts` under flat keys (`listing.add`). `pl.ts` is the source: its keys and `{params}` type the other files, so add every new text to all four. Address the user informally in Polish and German, with „ви” in Ukrainian.
- **In render use `const t = useT()`; in handlers, effects and code outside components use `translate()`.** React Compiler caches `translate()` called in render, so the text would stay in the old language. For the same reason helpers called in render take `t` as an argument (`formatPrice(price, t)`, `displayName(name, t)`), and module constants hold keys (`labelKey: PlainMessageKey`), never translated text.
- The language is the phone's (pl, de, uk, anything else = English) unless the user picks one in `settings/language`; the choice is stored in `expo-secure-store`.
- The backend always answers in Polish. `getErrorMessage()` and the other error helpers translate its messages through `serverMessage()`, which matches the exact text in `pl.ts`. When the backend adds or changes a message, update the `server.*` group. Category and filter names come from the backend and are not translated.
- iOS permission texts are in `languages/*.json` (`locales` in `app.json`); changing them needs a prebuild.

### Routing and the auth gate
- `src/app/_layout.tsx` is the root `Stack`. It uses `useAuthBootstrap()` (`src/hooks/useAuthBootstrap.tsx`), which runs `Startup()` once on cold start, keeps the splash until the status is known, and subscribes to the auth status in `src/api/client.ts`. While the status is `unknown` the layout renders only `<Toast />` (splash).
- **Route access is enforced by `Stack.Protected`**: the `(auth)` group (welcome screen `(auth)/index`, `login/*`, `register/*`) exists only while `signedOut`, and `(tabs)` only while `signedIn`. Both groups have an `index` at `/`. When the status changes, the router drops guarded screens, so login and logout never navigate by hand, and a signed-in user can't go back to the login form and create a duplicate session.
- `(tabs)/_layout.tsx` uses **`NativeTabs` from `expo-router/native-tabs`**: the native Material 3 bottom bar (icons via `md="..."`, colors from `useAppTheme()`, `activityEnabled` keeps tab state). It handles the bottom system inset itself. Don't render a bottom bar in screens. Each tab is a folder with its own `_layout.tsx` `Stack` for headers and pushed screens (`(home)`, `search` → `filters`, `chat` (conversation list, unread badge), `settings` → `devices`, `favorites`, …; the user sees this tab as „Konto”). Use `useStackScreenOptions()` from `src/theme.ts` for every Stack. Android allows at most 5 tabs (all 5 are used), and tabs can't be added or removed at runtime.
- **Don't use `console.error`.** Show each error to the user once: inline when the screen has a place for it, otherwise with `Toast.show({ type: 'error' })`.
- `_layout.tsx` always mounts `<Toast />` from `react-native-toast-message` (also behind the splash, so startup errors show) and registers `setOnSessionExpired` (shows the toast).
- Icons: Material Symbols names for tabs (`md`), `@expo/material-symbols/*.xml` for Compose `Icon`, and `@expo/vector-icons` (Ionicons, FontAwesome5) for RN views.
- Prefer the `@/` alias for imports from `src/app`, because route folders are nested several levels deep.

### Auth, sessions and HTTP
- **All HTTP goes through `api` from `src/api/client.ts`** with paths starting `/api/...`. `API_URL` is `EXPO_PUBLIC_API_URL` with trailing slashes stripped. Use `getErrorMessage(err, fallback)` for user-facing errors (FastAPI `{ detail }`) and `EMAIL_PATTERN` for email validation.
- **Access token** lives only in memory (`setAccessToken`), which also sets the `Authorization` header on `api`. **Refresh token** is in `expo-secure-store` via `src/api/refreshToken.ts`.
- `storeSession(data)` saves a token pair and sets status `signedIn`; `clearSession()` wipes both and sets `signedOut`. `signOut()` in `src/api/session.ts` also calls `DELETE /api/auth/logout` and `GoogleSignin.signOut()`.
- `refreshSession()` calls `POST /api/auth/session_token` (refresh token in a `refresh-token` header) and is single-flight: the backend rotates refresh tokens and treats reuse of an old one outside a 30 s window as theft, revoking the session. Never call that endpoint directly.
- `api` has a 401 interceptor: it refreshes once and retries (skipping `/api/auth/*` except logout). If the refresh token is rejected it clears the session and fires the expired handler.
- **Account blocks (403 `{ detail: { code, message } }`)**: a second interceptor in `client.ts` checks every non-`/api/auth/*` 403 against `BLOCKING_CODES` in `src/api/accountBlock.ts` and stores the block. The root layout's `Stack.Protected` then swaps `(tabs)` for that code's screen (`ACCOUNT_NOT_CREATED` → `(account)/complete-profile`, `ACCOUNT_NOT_VERIFIED` → `(account)/not-verified`). Tabs without their own API call `useAccountCheckOnFocus()` (`src/hooks/useAccountCheck.ts`, which pings `/api/user/me`, single-flight, throttled to 3 s, returns `ok` / `blocked` / `error` / `skipped`), and the root layout runs `checkAccount({ force: true })` after every switch to `signedIn`. A 200 from `/me` clears the block. To add a code, add it to `BLOCKING_CODES` and add a screen plus a guard in `_layout.tsx`.
- Access tokens last 15 minutes and refresh tokens 30 days (backend). **Each login creates a new row in `sessions`**, so anything that makes the app forget its session (a broken refresh, a double submit) shows up as duplicate entries in „Twoje urządzenia”. Logins must send `deviceInfo()` from `src/api/session.ts`.
- **Current user** (email, avatar, profile fields) is a shared store in `src/api/user.ts`, read with `useCurrentUser()`. `checkAccount()` fills it from `/api/user/me`; `uploadAvatar()` (`PUT /api/user/profile/avatar`, multipart field `image`) and `deleteAvatar()` update it. Render avatars with `Avatar` (`src/components/`, inside a `Host`) and `mediaUrl()`; pick photos with `pickAvatar()` (square JPEG).
- **Password change** (`settings/change-password`, opened from `settings/profile`, `src/api/password.ts`) keeps the current session and revokes the others. Never log its errors: an `AxiosError` contains the passwords. The reset screens in `(auth)/login` are re-exported under `settings/reset-password` for signed-in accounts without a password (`PASSWORD_NOT_SET`).
- Login and registration use `email` as the identifier. Registering an existing unverified email returns **409** (not 401); the app then calls `POST /api/auth/register/new-otp` with `{ email }` and goes to the OTP screen.
- **Linked accounts** (`settings/linked-accounts`, opened from `settings/profile`, `src/api/linkedAccounts.ts`): links Google and GorkaAPI, unlinks Google only (GorkaAPI can't be unlinked on purpose). `is_linked` decides, never `email` (it can be null). Get Google ID tokens only through `getGoogleIdToken()` in `src/auth/google.ts`; linking passes `chooseAccount: true` so the account picker always opens. GorkaAPI linking reuses `useGorkaVerify()`. Never log errors of auth calls: a raw `AxiosError` contains `id_token`, `code` and `code_verifier`.
- **GorkaAPI (school OIDC)**: `loginWithGorka()` in `src/auth/gorkaapi.ts` (PKCE verifier per attempt, `WebBrowser.openAuthSessionAsync` on `/api/auth/gorkaapi/login`, then `POST /api/auth/gorkaapi/token`), `useGorkaAuth()` in `src/hooks/GorkaLogin.ts`, and `GorkaButton` (`src/components/`, a plain Compose `OutlinedButton` with the logo; render it inside a `Host`) on the welcome screen. The backend does the whole exchange with gorkaapi.pl: never put the GorkaAPI client id or secret in the app, and never call gorkaapi.pl directly. The return deep link `listingapp://auth` must be on the backend's `GORKA_APP_REDIRECTS` list. `src/app/+native-intent.tsx` keeps the router from opening it as a route. Account verification for a signed-in user: `verifyWithGorka()` (`POST /api/auth/gorkaapi/verify` → browser → `POST /api/auth/gorkaapi/verify/complete`, both with Bearer, no new tokens) via `useGorkaVerify()` (`src/hooks/GorkaVerify.ts`) on the `not-verified` screen. PKCE for both flows is in `src/auth/pkce.ts`. The 401 refresh interceptor skips `/api/auth/*` except `AUTHENTICATED_AUTH_PATHS` in `client.ts` (logout, gorkaapi/verify, change-password, linked-accounts, google/link): add new Bearer-protected auth endpoints there. Locally the backend must be reachable at `localhost:8000` (`npm start` and `npm run android` keep `adb reverse tcp:8000 tcp:8000` active through `scripts/with-adb-reverse.js`; plain `npx expo …` does not).
- Endpoints: `/api/auth/{login,google,register,register/new-otp,verify-email,reset-password,reset-password/verify,session_token,logout,logout/device,change-password}`, `/api/user/me`, `/api/user/devices`, `/api/user/class` (school classes `{ id, name }[]`), `POST /api/user/profile` (`{ username, first_name, last_name, class_id }`, sent from `(account)/complete-profile`). Listings: `GET /api/listing/categories` (tree, cached per session in `src/api/listings.ts`) and `POST /api/listing` (**multipart**, like the avatar upload; every other body is JSON; sent from `useAddListing()` via `createListing()`, errors mapped to fields by `parseListingError()`). Photos go through `toUploadJpeg()` (`src/utils/uploadImage.ts`): the backend rejects HEIC. Own listings: `GET /api/listing?mine=true&limit&offset` (`next_offset` null on the last page; `main_image` is a path, prefix it with `mediaUrl()`), `GET`/`PATCH` (JSON, changed fields only)/`DELETE /api/listing/{id}`, shown in `settings/listings` (list) and `settings/listings/[id]` (edit). Add and edit share `useListingForm` + `ListingFields` in `src/components/listing/`. Request bodies are JSON (not query params). The backend lives in `daniel-kub/listing-app-backend`; check its `auth/router.py` when changing a call.

### Search and favorites
- `usePagedListings(params)` (`src/hooks/`) is the paged `GET /api/listing` list: it aborts the previous request when criteria change, loads more via `next_offset`, removes duplicates by id. `ListingList` + `ListingCard` (`src/components/listing/`) render it; with the `grid` prop it is a grid of `ListingTile`, two columns or more on wide screens (home tab, newest first). The search tab and „Polubione” (`settings/favorites`) use them too.
- Search criteria from the filter panel (`search/filters`) live in the store in `src/hooks/useSearchCriteria.ts`; the query text stays in `search/index`. Build filters from `/categories`, never hardcode them. Map search errors with `getSearchErrorMessage()` (handles both 422 shapes).
- **Favorites** are a shared store in `src/api/favorites.ts`. Change them only with `setFavorite()` (optimistic, one request at a time per listing, rolls back on error) and read them with `useIsFavorite()` / `useFavorites()`, not from `is_favorite` directly. `fetchListings()` and `fetchListing()` sync the store.
- **Author profile** `user/[userId]` (root Stack): `usePublicProfile()` (`GET /api/user/{id}`, 404 = missing or banned) as the header of `ListingList` with `usePagedListings({ userId })`. Opened from `AuthorRow` in the listing details, which passes `username` and `avatar` as params so they show before the profile loads. For own listings `AuthorRow` uses `router.dismissTo('/settings/listings')`; a `push` from the root Stack into a tab is not safe. Use `UserAvatar` in RN views and `Avatar` inside a `Host`; show nicks with `displayName()` (they can be null).
- `listing/[id]` in the root Stack is the public details screen; `settings/listings/[id]` is the edit screen. `PATCH` returns 409 `LISTING_BEING_VERIFIED` for `pending`/`processing`, so editing is disabled then (`isBeingVerified()`); deleting always works.

### Categories
- `useListingCategories()` caches the `/categories` tree for 60 s. When the backend rejects a value because the tree changed, `parseListingError()` returns `reloadCategories`: the form reloads the tree and `syncCategories()` drops only the values that no longer fit. Use `selectable` to know if a category can be chosen; skip filters of an unknown type.

### Chat
- `src/api/chat.ts` has the REST calls, `src/api/chatStore.ts` the shared store, `src/api/chatSocket.ts` the WebSocket and `src/hooks/useChat.ts` the hooks. Screens: `(tabs)/chat` (list) and `conversation/[id]` in the root Stack (`id` is `new` plus `listingId` before the first message).
- Every message, from REST or the socket, enters the store through `ingest()`, which removes duplicates by id. Only REST advances the `syncedTo` cursor, so after a reconnect `?after=` fetches everything that was missed. Never advance it from a socket event.
- A retry must reuse the same `client_id`: the backend uses it to avoid saving the message twice.
- The socket sends the access token in its first frame, never in the URL or a header. On close code 4401 it refreshes through `refreshSessionOrExpire()` (single-flight). `useChatConnection()` in the root layout opens it only when signed in and in the foreground.
- **Photos**: one message has at most one photo (`Message.image`), so several picked photos become several messages and the caption goes with the first. They are sent as multipart (`postImage()` / `postFirstImage()`) from `toUploadPhoto()`. `image.url` is an API path that needs the Bearer token, not a public `/media` file: render it only with `ChatPhoto`, never with `mediaUrl()`. The image cache is cleared on sign-out.

### Push notifications
- Android only, straight from the backend through FCM (no Expo Push Service, no EAS project). `src/api/push.ts` + `usePushNotifications()` in the root layout: asks for permission and sends the FCM token (`PUT /api/user/push-token`) after sign-in, opens `conversation/[id]` on tap, and unregisters the token on sign-out.
- In the background the system shows the notification itself; `setNotificationHandler` only runs in the foreground and hides it when that conversation is open. The channel id `messages` must match `push/fcm.py` and `defaultChannel` in `app.json`.
- Needs `google-services.json` from Firebase (`expo.android.googleServicesFile`) and a rebuild. Without it the app works, but no token is registered.

### Blocking and reporting
- `src/api/moderation.ts`. Change blocks with `confirmBlock()` / `changeBlock()` (`src/utils/confirmBlock.ts`): they refresh the conversations with that person and notify `subscribeBlocks()` listeners.
- When `can_send` is false and `blocked_by_me` is false, show only „Nie możesz teraz pisać do tej osoby”. Never suggest that the other person blocked the user.
- `report` (root Stack) takes exactly one of `user_id`, `listing_id`, `conversation_id`. Menus use `MoreMenu`.

### Imports
Both relative imports and the `@/` alias (`@/*` → `./src/*`, set in `tsconfig.json`) are in use. Metro reads the alias from `tsconfig.json`, so removing `paths` breaks the Android bundle, not just typecheck.

### Native folders
`ios/` and `android/` exist locally but are gitignored (CNG). Configure native behavior through `app.json`, `app.config.js` (extends `app.json` with the Google URL scheme for iOS) and config plugins only. Bundle ID / package: `eu.gorka.gorkamarket` (the slug is still `gorka-sklep`).
