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

- **Communities** (`/communities`, `/invites`): the rail lists yours below
  the divider, and its "+" creates one or joins one with an invite code.
  A community shows its categories and channels in the sidebar (people with
  MANAGE_CHANNELS add and delete them there), its members beside the
  channel (roles, kick, ban with a reason, by permission), and its settings:
  name and what everyone can do, roles (name, position, permissions),
  invites (list, revoke) and bans (lift), plus leaving or, for the owner,
  deleting it. vc-api decides who may do what; the screen only hides what
  can't work and shows its refusals. Channels are structure only in vc-api
  for now, and the screen says so. Nothing pushes community changes, so a
  community is fetched again whenever it is opened.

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
search, profile panel, friends (roster), attachments. Community channels
have no messages yet: vc-api has no rooms for them. Presence,
paging through older history (XEP-0313) and editing conversations (title,
participants: the calls exist in `src/shared/api/vc`) are not implemented
either; deliberate shortcuts are marked `ponytail:` in the
code.
