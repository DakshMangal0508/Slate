# Slate

A calm, offline-first, liquid-glass cross-platform daily planner (**Windows, macOS, Linux**) built with **Tauri v2**, **React**, **TypeScript**, **Tailwind CSS**, **Paper Shaders**, **Motion**, **Recharts**, and **Supabase**.

## Highlights
- **Optical Liquid Glass & 6 Themes:** Real beveled frosted glass surfaces (`Crystal` / `Liquid` / `Frosted` / `Solid` opacity slider) across **Midnight & Electric Mint**, **Off-White & Cobalt**, **Charcoal & Warm Amber**, **Alabaster & Forest**, **Obsidian & Violet**, and **Sand & Terracotta**.
- **7 Live Animated Shaders (`@paper-design/shaders-react`):** Theme-synced **Mesh Flow**, **Grain Gradient**, **Liquid Swirl**, **Silk Warp**, **Smoke Ring**, **God Rays**, and **Static Mesh** with live animation speed control.
- **Today Bento OS:** Living horizon hero banner with **blooming flowers** tied to daily habits, **OrbUI Daily Pulse**, **Top 3 Priorities**, task list (drag onto timeline, overdue rollover), **animated liquid water vessel** (`ml` / `oz`), **EvilCharts** 7-day sleep & focus/hydration curves, **Active Read** stepper linked to your Bookshelf, **Mood & Energy** glide pills, **One Line A Day**, and compact Quick Notes.
- **Week View & Sunday Reset:** Multi-day drag-and-drop time-blocking calendar with **Week in Numbers** strip and a guided 3-step **Sunday Reset / Weekly Review** ritual.
- **2027 Focus Map:** Interactive orbital **Constellation** and **Ring Cards** toggle with per-node SVG progress rings, custom colors, and auto-calculating sub-milestones.
- **Deep Work Focus Timer (Orb Mode):** Full-screen or minimizable corner pill timer launched from any time block, complete with synthesized **Brown Noise** & **Soft Rain** ambient Web Audio.
- **Bookshelf, Habits & Streaks, Journal, Notes & Flows:** Gradient book library linked to **Today**, 5 multi-dimensional streaks (with grace freezes & 12-week heatmap), **"How are you, really?"** mood calendar journal, searchable notes with **Liquid Hearts**, reusable **Day Templates**, and **Recurring Rules**.
- **10 Tactile Micro-Interactions:** Squash toggle, hold-to-confirm, magnetic buttons, tap pill glide, skeleton handoff, button-to-progress morph, origin-aware menu, search expand, velocity tilt cards, and liquid heart reactions (plus optional synthesized UI sounds).
- **Local-First + Supabase Ready:** Complete security-hardened Postgres migration with RLS policies at `supabase/migrations/20261220000000_initial_schema.sql`.

## Getting Started

### 1. Frontend dev server
```bash
npm install
npm run dev
```
Open `http://localhost:1420`. Slate runs fully offline out of the box in **Local Mode**.

### 2. Run as a Tauri v2 Desktop App
Requires Rust (`rustc`/`cargo`) and OS WebView prerequisites (WebView2 on Windows, Xcode CLT on macOS, WebKitGTK on Linux):
```bash
npm run tauri dev
```
Build installers for your OS:
```bash
npm run tauri build
```

### 3. Connect Supabase Cloud Sync
1. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Apply `supabase/migrations/20261220000000_initial_schema.sql` to your Supabase project.
3. Restart the dev server — **Settings → Supabase Cloud Sync** will switch to **Connected**.
