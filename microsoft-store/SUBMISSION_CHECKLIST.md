# Microsoft Store Submission Checklist — Slate v0.1.0

You have two official ways to publish **Slate** on the Microsoft Store via [Microsoft Partner Center](https://partner.microsoft.com/dashboard).

---

## Option 1 — Fastest: Win32 Installer (EXE / MSI)

Upload the GitHub Release installer (`Slate_0.1.0_x64-setup.exe` or `Slate_0.1.0_x64_en-US.msi`) and point Partner Center straight to it.

- **Installer URL:** `https://github.com/DakshMangal0508/Slate/releases/download/v0.1.0/Slate_0.1.0_x64-setup.exe`
- **Silent install switch:** `/S`
- **Architecture:** `x64`
- **Package type:** Win32 desktop (`EXE` — NSIS)

---

## Option 2 — Recommended: Store-Signed MSIX

Microsoft signs your MSIX **for free** after submission (eliminates SmartScreen warnings and enables automatic Store updates).

1. Open Partner Center → **Apps and games** → **New product** → **MSIX or PWA app** → reserve the name **Slate**.
2. Copy the three values from **Product management → Product identity**:
   - `Package/Identity/Name`
   - `Package/Identity/Publisher`
   - `Package/Properties/PublisherDisplayName`
3. Copy `microsoft-store\AppxManifest.template.xml` to `microsoft-store\AppxManifest.xml` and paste those three values.
4. Build the package:
   ```powershell
   .\microsoft-store\build-msix.ps1
   ```
   Output: `microsoft-store\Slate_0.1.0_x64.msix`
5. Upload `Slate_0.1.0_x64.msix` under **Packages** in Partner Center.
   - Note: Because Tauri desktop apps use `runFullTrust`, Partner Center asks for a one-line justification on submission: *"Slate is a desktop daily planner built with Tauri v2 and WebView2 that stores local data and supports system tray, global quick-capture shortcut, and native notifications."*

---

## Ready-to-Paste Listing Metadata

- **Product name:** Slate
- **Category:** Productivity
- **Short description:** Calm, offline-first daily planner with time blocking, habits, streaks, hydration tracking, notes, and optional calendar sync.
- **Website:** `https://slate-rho-teal.vercel.app/`
- **Privacy Policy URL:** `https://slate-rho-teal.vercel.app/privacy`
- **Support contact:** `en23cs301285@medicaps.ac.in`
- **Store icon / tiles:** Ready in `microsoft-store/assets/` (`StoreLogo.png`, `Square44x44Logo.png`, `Square150x150Logo.png`, `Wide310x150Logo.png`, `Square310x310Logo.png`)
- **Screenshots:** Take 3–5 PNG captures (`1366×768` or `1920×1080`) of Today, Week, Focus Map, Habits & Streaks, and Settings/Themes.
