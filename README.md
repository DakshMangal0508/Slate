<div align="center">

<img src=".github/assets/banner.svg" alt="Slate — Offline-first daily planner" width="100%" />

<br />

<p>
  <a href="#features">Features</a> &nbsp;&bull;&nbsp;
  <a href="#themes--typography">Themes</a> &nbsp;&bull;&nbsp;
  <a href="#calendar-sync">Calendar Sync</a> &nbsp;&bull;&nbsp;
  <a href="#keyboard-shortcuts">Shortcuts</a> &nbsp;&bull;&nbsp;
  <a href="#getting-started">Getting Started</a> &nbsp;&bull;&nbsp;
  <a href="#roadmap">Roadmap</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-0F172A?style=flat-square" alt="Cross-platform" />
</p>

</div>

---

Slate is an offline-first daily planner that brings **time blocking**, **Top 3 priorities**, **habits and streaks**, **hydration tracking**, **journal**, **notes**, **reading shelf**, and **two-way calendar sync** into one layered liquid-glass workspace. It runs locally out of the box and syncs across devices with Supabase when you sign in.

## Themes & Typography

<img src=".github/assets/themes-strip.svg" alt="Slate's six live themes" width="100%" />

Every theme pairs optical glass surfaces (`Crystal` / `Liquid` / `Frosted` / `Solid` opacity presets, diagonal catchlights, and subtle paper grain) with **7 animated Paper Shaders** (`Mesh Flow`, `Grain Gradient`, `Liquid Swirl`, `Silk Warp`, `Smoke Ring`, `God Rays`, and `Static Mesh`) and **4 live-selectable font pairings**:

| Pairing | Display | Body | Feel |
| :--- | :--- | :--- | :--- |
| **Jakarta & DM** *(default)* | Plus Jakarta Sans | DM Sans | Crisp geometric |
| **Space Grotesk** | Space Grotesk | DM Sans | Architectural tech |
| **Bricolage** | Bricolage Grotesque | Plus Jakarta Sans | Bold expressive |
| **Fraunces** | Fraunces | Manrope | Warm editorial |

Font preferences sync to your profile in Supabase across devices.

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Today Workspace</h3>
      <ul>
        <li>Hero banner with blooming habit flowers and daily greeting</li>
        <li><strong>Daily Pulse</strong> weighted completion ring and streak readout</li>
        <li><strong>Top 3 Priorities</strong> and task list with expandable <strong>subtasks</strong>, <strong>#tags</strong>, drag-to-reorder, and <code>All / Open / Done</code> filters</li>
        <li>Drag any task straight onto the hourly <strong>Time Blocking</strong> timeline with resize handles and focus timer launch</li>
        <li>Liquid hydration vessel (<code>ml</code> / <code>oz</code>), 7-day sleep chart, active book stepper, mood/energy pills, auto-rotating offline <strong>Daily Quote</strong> (46 curated quotes), <strong>One Line A Day</strong>, and Quick Notes</li>
        <li>Undo toasts on deleted tasks, blocks, and notes</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Planning &amp; Reflection</h3>
      <ul>
        <li><strong>Week View:</strong> Multi-day drag-and-drop scheduling, synced calendar events, and a guided <strong>Sunday Reset</strong> review</li>
        <li><strong>2027 Map:</strong> Orbital constellation and ring-card views with custom node colors and auto-calculating sub-milestones</li>
        <li><strong>Streaks &amp; Habits:</strong> 5 multi-dimensional streaks, grace freezes, 12-week heatmap, and momentum chart</li>
        <li><strong>Focus Timer (Orb Mode):</strong> Full-screen or minimized corner pill with synthesized Web Audio Brown Noise and Soft Rain</li>
        <li><strong>Journal, Shelf, Notes &amp; Flows:</strong> Mood ring calendar, gradient reading library synced to Today, searchable notes, day templates, and recurring rules</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Identity &amp; Motion</h3>
      <ul>
        <li>Custom <strong>Stepped Terraces</strong> SVG brand mark, favicon, and full Tauri desktop icon suite (<code>.ico</code>, <code>32–512px</code>, monochrome tray)</li>
        <li>Original <strong>blueprint drafting</strong> startup loading screen</li>
        <li>Full-viewport split login/register screen with continuous <strong>liquid SVG wave morphing</strong></li>
        <li>4-step onboarding wizard with live theme, shader, and glass preview</li>
        <li>10 micro-interactions including squash toggles, hold-to-confirm, magnetic buttons, pill glide, velocity tilt, and optional synthesized UI sounds</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Account &amp; Performance</h3>
      <ul>
        <li>Supabase email/password auth with <strong>Forgot password</strong> recovery, password change, email update, and server-verified account deletion (<code>delete-account</code> Edge Function)</li>
        <li>Grouped Settings (<strong>Account / Look / Rhythm / Calendars</strong>)</li>
        <li>Optimistic calendar toggles and 60fps local-draft sliders</li>
        <li>Code-split routes via <code>React.lazy</code> and manual vendor chunks (zero Vite chunk-size warnings)</li>
        <li>Full JSON &amp; Markdown data export</li>
      </ul>
    </td>
  </tr>
</table>

---

## Calendar Sync

All OAuth tokens and CalDAV credentials stay strictly server-side in `public.calendar_tokens` and `public.oauth_states` (RLS enabled, all privileges revoked from `public`, `anon`, and `authenticated`).

| Provider | Method | Capabilities |
| :--- | :--- | :--- |
| **Google Calendar** | OAuth 2.0 (`google-calendar-oauth`) | Multi-calendar picker, read sync, **two-way time block push/update/delete** |
| **Microsoft Outlook** | OAuth 2.0 (`outlook-calendar-oauth`) | Multi-calendar picker, Microsoft Graph read & **two-way write-back** |
| **Apple Calendar** | iCloud CalDAV (`apple-calendar-sync`) | App-specific password sync (read-only) |
| **iCal / `.ics`** | Feed URL or local file (`sync-calendar`) | `https://`, `webcal://`, and offline `.ics` import |

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + Tauri v2 Client<br/>(Offline-first local state)"]
    Core["Shared Domain Layer<br/>types / date / streaks / quotes / sync"]
    Auth["Supabase Auth<br/>JWT + Recovery"]
    DB["Postgres + Realtime<br/>RLS-protected user tables"]
    Edge["Supabase Edge Functions<br/>google / outlook / apple / ics / delete-account"]
    Ext["Google Calendar &amp; Microsoft Graph<br/>&amp; iCloud CalDAV"]

    UI --> Core
    Core --> Auth
    Core --> DB
    Core --> Edge
    Edge --> DB
    Edge --> Ext
```

> `src/types/`, `src/lib/date.ts`, `src/lib/streaks.ts`, `src/lib/quotes.ts`, and `src/lib/sync.ts` avoid DOM-only APIs so the core logic can be shared directly with a future mobile app.

---

## Keyboard Shortcuts

Press `?` anywhere inside Slate to open the live shortcuts overlay. Single-key shortcuts pause automatically while typing in inputs.

| Shortcut | Action | Shortcut | Action |
| :--- | :--- | :--- | :--- |
| `Ctrl / ⌘ + K` | Quick Capture | `1` – `8` | Today, Week, Map, Streaks, Journal, Shelf, Notes, Flows |
| `F` | Start Focus Timer | `9` | Settings |
| `C` | Close Day ritual | `T` | Jump to logical today |
| `?` | Toggle shortcuts overlay | `Esc` | Close active modal |

---

## Getting Started

### 1. Run locally (web)

```bash
npm install
npm run dev
```

Open `http://localhost:1420`. Slate works completely offline in **Guest / Local Mode** without any backend keys.

### 2. Run as a Tauri v2 desktop app

Requires Rust (`rustc` / `cargo`) and your OS WebView runtime (WebView2 on Windows, Xcode CLT on macOS, WebKitGTK on Linux):

```bash
npm run tauri dev
npm run tauri build
```

Regenerate all desktop and web icons from the Stepped Terraces mark:

```bash
node scripts/generate-icons.mjs
```

### 3. Self-host your own Supabase backend (optional)

> End users never configure Supabase — your hosted build already includes your project's public URL and publishable key. Only follow these steps if you are running your own separate backend from a fork.

1. Copy `.env.example` to `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```
2. Apply the SQL migrations in order from `supabase/migrations/`:
   - `20261220000000_initial_schema.sql`
   - `20261220000001_slate_extensions.sql`
   - `20261222000000_sync_polish.sql`
   - `20261222000001_calendar_providers.sql`
   - `20261222000002_server_calendar_tables.sql`
   - `20261222000003_calendar_two_way.sql`
   - `20261222000004_profile_font_pairing.sql`
3. Deploy the Edge Functions in `supabase/functions/`:
   - `sync-calendar` (`verify_jwt: true`)
   - `apple-calendar-sync` (`verify_jwt: true`)
   - `delete-account` (`verify_jwt: true`)
   - `google-calendar-oauth` (`verify_jwt: false`) — requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
   - `outlook-calendar-oauth` (`verify_jwt: false`) — requires `MICROSOFT_CLIENT_ID` and `MICROSOFT_CLIENT_SECRET` *(optional: `MICROSOFT_TENANT_ID`, default `common`)*

---

## Project Structure

```text
├── .github/assets/       # SVG hero banner & theme strip for GitHub
├── public/               # Favicon, apple-touch-icon, 512px web icon
├── scripts/              # Zero-dependency SDF Tauri/web icon generator
├── src/
│   ├── components/       # Views, modals, SlateLogo, LoadingScreen, AuthScreen
│   ├── lib/              # Pure core (date, streaks, quotes, sync, themes, fonts, ics, sounds)
│   ├── platform/         # Web / Tauri runtime bridge
│   └── types/            # Shared TypeScript models
├── src-tauri/            # Tauri v2 desktop shell, config & generated icons
└── supabase/
    ├── migrations/       # Postgres schema, RLS policies & Realtime setup
    └── functions/        # Calendar OAuth/CalDAV sync & account deletion
```

---

## Roadmap

- [x] Core planner views: Today, Week, 2027 Map, Habits, Streaks, Journal, Shelf, Notes, Flows
- [x] Liquid glass themes, live Paper Shaders, and 4 font pairings
- [x] Supabase cloud sync, Realtime, auth, recovery, and account deletion
- [x] Multi-calendar Google OAuth 2.0 + two-way write-back, Apple CalDAV, `.ics` import
- [x] Microsoft Outlook OAuth 2.0 Edge Function & UI
- [x] Stepped Terraces brand mark, blueprint loading screen, liquid-wave login
- [ ] Windows `.exe` / `.msi` release build, system tray mini-widget, global capture hotkey
- [ ] Offline SQLite adapter (`tauri-plugin-sql`) & native reminder notifications
- [ ] Shared core package for mobile app (Expo / React Native or Tauri v2 Mobile)
- [ ] Public landing page, privacy policy, and Google OAuth production verification
- [ ] Subscription billing integration

---

<div align="center">
  Built by <a href="https://github.com/DakshMangal0508">Daksh Mangal</a>
</div>
