# vc

A Discord-like desktop chat client for **XMPP**, built with
[Tauri 2](https://v2.tauri.app) + React + TypeScript, styled with
[Tailwind CSS](https://tailwindcss.com) v4. Accounts and
conversations come from [vc-api](https://github.com/Vc-Chat/vc-api); messages
travel over XMPP (ejabberd) on a WebSocket (RFC 7395).

The layout follows the "Messages" view of the
[Discord Redesign](https://www.figma.com/design/PwWk4KQNnk1sdJD833rNSS/Discord-Redesign--Community-)
community file in Figma: server rail, direct messages, iMessage-style
bubbles and a light/dark theme (☀/☾ button at the bottom of the rail).
Accent color `#F5789A`; background `#2B2D31` (dark) and `#FFFFFF` (light).
The type leans anime/Japanese: M PLUS Rounded 1c, a rounded Japanese sans,
for the interface, and Mochiy Pop One, chunky like the logo's letters, for
the login title, which carries its Japanese greeting as furigana. Both are
bundled (woff2, in `src/app/fonts.css`), so they work offline. The project
logo (`src-tauri/icons/vc.png`) heads the login screen.

## Running

Install [Tauri's prerequisites](https://v2.tauri.app/start/prerequisites/)
(Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`), then:

```sh
cp .env.example .env.local    # vc-api and ejabberd addresses
npm install
npm run tauri dev             # dev server on http://localhost:5173
```

It needs vc-api (`docker compose up -d` in `~/vc-api`, on
`http://localhost:8082`) and its ejabberd (WebSocket on
`ws://localhost:5280/ws`); see `.env.example`. The dev server runs on port
5173 because that is the origin vc-api allows (CORS) and shares its refresh
cookie with.

Create an account from the login screen ("Register"), then log in with your
email. To talk to someone, find them by username in the sidebar search (🔍 or
+) and press Enter. The account menu (your avatar, bottom of the rail) logs
out.

### Desktop

```sh
npm run tauri build    # installer for the current OS
```

It lands in `src-tauri/target/release/bundle/`: `.app` and `.dmg` on macOS,
`.msi` and `.exe` on Windows, `.deb`, `.rpm` and `.AppImage` on Linux. Tauri
doesn't cross-compile, so each OS builds its own. The build bakes in the
addresses from `.env.local`. The packaged app calls vc-api from Rust, with
the webview's origin (`tauri://localhost` on macOS/Linux,
`http://tauri.localhost` on Windows and Android), so vc-api's
`APP_CORS_ALLOWED_ORIGINS` has to list it. Otherwise login answers
`403 Forbidden`.

### Android

The same app builds for Android (Tauri 2 mobile; the Gradle project is in
`src-tauri/gen/android`). It needs a JDK 17 or 21 (Gradle doesn't take newer
ones), the Android SDK with an NDK, and Rust's Android targets:

```sh
export JAVA_HOME=~/.local/share/jdk-21 ANDROID_HOME=~/Android/Sdk
export NDK_HOME=$ANDROID_HOME/ndk/29.0.14206865
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android

npm run tauri android dev                          # emulator or phone, with hot reload
npm run tauri android build -- --debug --apk       # installable APK
```

The APK lands in `src-tauri/gen/android/app/build/outputs/apk/`. Android
builds read `.env.android`, which points at `10.0.2.2`, the computer running
the emulator; for a phone, put your computer's address in
`.env.android.local`. Debug builds may use `http`/`ws` (handy against a local
vc-api and ejabberd); release builds need `https`/`wss`, and so does the
refresh cookie (`Secure`), so a release build only keeps you signed in against
a server with TLS. In the app, calls to vc-api go through Rust
(`tauri-plugin-http`), so its CORS, which only allows the dev origin, doesn't
apply; the URLs it may reach are listed in `src-tauri/capabilities/default.json`.

### How it talks to vc-api

- **Login** (`POST /auth/login`) returns an access token, kept in memory only,
  and a refresh token in an HttpOnly cookie. The access token is also the XMPP
  password of the JID in its `jid` claim, so the app logs in to ejabberd with
  it right away.
- **Identity**: every login and refresh brings an OIDC ID token, checked
  with WebCrypto before anything else: RS256 signature by a key from
  `GET /.well-known/jwks.json`, audience `vc-chat`, not expired, and the same
  issuer, subject and session as the access token. One that fails ends the
  session. The account menu's email comes from `GET /userinfo`.
- **Startup** tries `POST /auth/refresh` once: a live cookie logs straight in.
  A 401 on any call refreshes once and retries. Refreshes never overlap,
  because vc-api rotates refresh tokens and revokes the session when one is
  reused.
- **Conversations** (`GET /conversations`) are XMPP rooms: the app joins each
  one under the username and gets its recent history. Names come from
  `GET /users/{id}`.
- **New conversation**: `GET /users?username=` finds the person,
  `POST /conversations` creates the room, and an XMPP invitation through the
  room tells their app at once.

- **Conversation details** (the panel button at the right of the chat
  header): owners rename it and describe it (`PUT /conversations/{id}/metadata`),
  turn history and member editing on or off (`PUT …/settings`), add people by
  username, make them owners or members (`PUT …/participants/{userId}`) and
  remove them (`DELETE …/participants/{userId}`); anyone can leave. Members
  edit the title and description when the owner allows it. vc-api's refusals
  (only owner leaving, …) show as they come.
- **Keeping everyone in sync**: ejabberd doesn't know a conversation changed
  in vc-api, so whoever changes it sends `<changed xmlns="urn:vc:conversation"/>`
  through the room (no body, nothing shows in the chat) and the others fetch
  it again. Someone removed learns it from ejabberd itself, which takes them
  out of the room.

All the calls live in `src/shared/api` (`http.ts`: tokens, refresh, errors;
`vc/`: one typed function per route).

```sh
npm test               # unit tests (Node's test runner)
npm run tauri build    # installable bundle
```

## Architecture

Event-driven, organized with [Feature-Sliced Design](https://feature-sliced.design).
A layer only imports from the layers below it; each slice exposes its public
API in `index.ts`.

```
src/
├── app/        App shell: login ↔ chat, global styles and theme palette
├── pages/      login, chat
├── widgets/    rail, sidebar, chat-panel
├── features/   auth, send-message, start-conversation, toggle-theme
├── entities/   session, conversation (state + their UI)
└── shared/
    ├── api/xmpp/   real-time transport: the only module that speaks XMPP
    ├── lib/        event bus, store, JIDs
    ├── ui/         icons, buttons, avatar, window controls
    └── assets/     icons from the Figma file
src-tauri/      Tauri shell (window, permissions)
```

Styles are Tailwind utilities in the components. `src/app/styles.css` holds
the theme tokens (`bg-base`, `text-fg/60`, `bg-accent`…), which follow
`<html data-theme>`, plus the motion tokens and the reduced-motion rule.

The transport (`shared/api/xmpp`) owns the WebSocket and turns stanzas into
typed events (`connected`, `message`, `undelivered`, `closed`). Entities
subscribe to them and update their stores; features send through the
transport. Nothing else sees XML or the socket. WebRTC (calls) would be a
second transport next to it.

The window has no title bar (`decorations: false`): the tab bar, the chat
header and the login page move it (`data-tauri-drag-region`) and carry the
window controls, which only show in the desktop app.

On phones (under 720px) the panes take turns: the rail and the conversation
list fill the screen, and an open conversation slides in over them. Its
header arrow, Android's back gesture and the browser's back button return to
the list.

## Not yet

Icons without a feature stay in place, so the layout matches the design, and
their tooltips say so: calls, video, notification settings, pins, message
search, profile panel, servers (group chat, XEP-0045), friends (roster),
attachments. Communities (vc-api has them) have no screen yet. Presence,
and paging through older history (XEP-0313) are not implemented either; deliberate shortcuts are marked `ponytail:` in the
code.
