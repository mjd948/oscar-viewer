## 4.6.9 (2027-01-01)

### Adversarial Hardening & 24/7 Renderer Memory Boundness
- Bounds `DashboardAlarmReadState` to 100 keys/lane with paired `t:`/`o:` pruning and adjudication-time `removeReadKeys` cleanup (`EventTable.tsx`, `useEventTableBulkActions.ts`), throttles server-synced `localStorage` fallback writes to 60 s (with immediate offline/hide/unmount flush), and removes `eventLogSlice` from `redux-persist` `whitelist` (`Store.tsx`) to eliminate 1 Hz `persist:root` serialization churn.
- Fixes `useGlobalAlarmStreamMonitor` alarm latch release on non-empty non-alarm states, keys `MapComponent` fixed-lane alarm states per stream ID with deterministic `Alarm > Fault > Scan > Background` precedence (`combineFixedLaneAlarmStates`), adds `timestamp` to `NotificationService` notifications with Firefox/Safari event-time fallback, and synchronizes package metadata (`4.6.9`), `WhatsNewCatalog`, and all 11 localized `help.json` Operator Quick Guide & What's New packs (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`) with **OSCAR 4.6.9 (Empanada)**.

## 4.6.8 (2027-01-01)

### 24/7 Browser Memory Stability & Multi-Day Endurance Hardening
- Eliminates the multi-day V8 JS heap closure-chain leak in `useEventTableBulkActions` / `EventTable` (`argsRef` mount-stable callbacks breaking alternating `rows` vs. `isRowUnread` render context chaining) and bounds `lastKnownCountByFilterRef` (64 LRU entries) and `useVehicleOcrMap` caches (2,000 entries).
- Eliminates unbounded Chromium native memory and Mojo IPC growth on 24/7 wallboards by reusing a persistent `BroadcastChannel` in `useAdjudicationSync`, preventing 1 Hz Gamma/Neutron icon thrashing and redundant `L.icon` reallocations in `MapComponent`, skipping idle mobile sweep ticks on fixed-lane deployments, throttling redundant live-alarm Redux dispatches in `useGlobalAlarmStreamMonitor`, omitting ephemeral live-alarm keys from `localStorage` persistence in `Store`, and capping active Service Worker alarm notifications at 25 (with single permission-denial warnings) in `NotificationService`.
- Synchronizes OSCAR Viewer package metadata (`4.6.8`), `WhatsNewCatalog`, and all 11 localized `help.json` Operator Quick Guide & What's New packs (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`) with **OSCAR 4.6.8 (Empanada)**.

## 4.6.7 (2026-12-30)

### Field Install, Day-2 Maintenance CLI, `tty1` Console, OSCAR Imager & Documentation Parity
- Synchronizes OSCAR Viewer package metadata (`4.6.7`), `WhatsNewCatalog`, and all 11 localized `help.json` Operator Quick Guide & What's New packs (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`) with **OSCAR 4.6.7 (Empanada)**:
  - Highlights `80×24` `tty1` Headless Appliance Console fit, root-free/non-TTY `oscar.sh --help` and `verify-bundle.sh --help`, `oscar-ctl` `flag.ErrHelp` & strict GNU `SHA256SUMS` validation, clean non-root `os-patch` errors, 11-language/RTL OSCAR Imager & BIOS modal polish, and synchronized field-setup guides and automated release-version guards.

## 4.6.6 (2026-12-30)

### Operational UX, Report Quality, Dark Mode, Accessibility & i18n/RTL Excellence
- Remediated all 5 real production P0 defects and 27 de-duplicated high-impact P1 findings surfaced by our 5-agent strictly blind Real-Operator operational UX evaluation across 50 lanes, 10 years of archive data, 14 routes, `1920×1080` and `1366×768` viewports, Dark Mode, keyboard accessibility, and 11 locales:
  - **P0-1 (`EventDetails` / `DataRow` / `AdjudicationDetail` / `EventPreview`):** Live `Adjudicated` and `Secondary Inspection` header sync on submit and UUID reopen (showing `—` while adjudications load instead of falsely showing `None`), paired with lossless `double` precision for `Max Gamma`/`Max Neutron` on the backend.
  - **P0-2 (`11 locales`):** Added `(cps)` / `(имп/с)` units to `Neutron Background Count Rate` across all 11 locale packs (paired with backend Rapiscan `NB` cps fix).
  - **P0-3 (`AdjudicationLog`):** Enabled `getRowHeight={() => "auto"}` and widened the `Feedback` column so operator notes wrap cleanly and `Read more` is always visible and clickable.
  - **P0-4 (`SavedEventQueries` / `EventTable`):** Persisted `sortByTimeOnly` across `/event-log/?restore=1` and selectively invalidated cached rows only when the active filter references `adjudicatedIds` or `adjudicationCode` (strictly preserving 0-request read-only restores).
  - **P0-5 (`LaneWebRelayDialog` / `AdminLanesPanel` / `/lane-view/`):** Fixed the native `<dialog>` self-close regression using callback refs and `suppressNextNativeCloseRef` while preserving docked non-modal Training Coach coexistence.
  - **Frontline, Reports, Air-Gapped Map & Custom Dashboards:** Fixed `1366×768` DataGrid column crush & header wrapping; added explicit 2-segment `Priority | Newest first` sort control (preserving Priority default on Dashboard/Event Log while enabling & defaulting `/lane-view/` to newest-first); unlocked complementary Gamma/Neutron chart visibility + empty-state notice; mirrored exception badges into expanded 50-lane `Lane Status` + scroll cue + opt-in WebRelay indicator; added icon-only 1-click top-bar Alarm Audio mute/status toggle (preserving single `<AlarmAudio>` mount); added `.mp4` playback transport bar, 1-click `"Open Details"` row action, compact empty WebID, `"Jump to Adjudicate"`, and `1366×768` Cargo X-Ray height cap + multi-scan switcher; fixed Report `RESET` & `Event Report` default; added air-gapped Map offline banner + zero-asset canvas graticule, wider fit padding, and dynamic `/map` height; and polished Custom Dashboards (`singleLaneStatus`, local-only notices, `viz*` titles, deduplicated duration ticks, no duplicate side-by-side maps).
  - **Admin, Health, NMT, USB, Dark Mode, A11y & RTL:** Moved `Add Lane` validation errors inside `<AdminDialog>`; enhanced zero-dep pure-JSX `SafeMarkdownBlocks` (tables, bold/italic, blockquotes, lists, interactive relative `README*.md` locale switching) + wrapped `?` Help backticks; conditioned `Edit Lane` Danger Zone on `autoDelete`; wired lazy `useTrainingPack` in `SopTrainingFlowEditor`; fixed `/users/` `1366×768` wrapping & revoked token cleanup; added collapsed nav `<Tooltip>`/`aria-label`/single tab stops & crisp `:focus-visible` outlines; kept offline Linux OS Patching accordion visible with CLI fallback; added viewport-bounded integer QR scaling (`AlarmQrRaster`); surfaced `Export Support Bundle` on `/health/` + labeled `Archive Disk`, `/boot Partition`, and `Media Storage Volume` + separated `Fleet & Mobile` counts; disabled `/usb-backups/` buttons cleanly when watcher inactive or recovery key absent; added in-app `Appearance (System / Light / Dark)` in Settings synchronized across all 9 CSS sheets, all 7 Chart.js views, and server-rendered `/login`; fixed Arabic RTL `"Administrator"` truncation via compact `<bdi>`; localized all 14 `OcrExtensionPanel` strings across all 11 locales; and passed `82/82` Cypress component specs (`687/687` tests, `maxSingleChunkGzipKb = 139.3 / 165.0 KB`).

## 4.6.5 (2026-12-29)

### Quest-Grade Training Coach, Spatial Spotlight Portal, Non-Modal Docked Dialogs & Operational UX Polish
- Fixed all 6 P0 defects and 5 systemic ergonomics findings from the 4-track, 23-lab, 284-screenshot blind Day-1 Trainee UX audit across both `1920×1080` and `1366×768` viewports:
  - Replaced blocked `document.write()` certificate printing with a `Blob` URL localized HTML certificate tab honoring `totalVisibleLabs` and canonical lab IDs (P0 #1/#2).
  - Swapped Mystery Triage Code 4 (`NORM`) and Code 5 (`Declared Shipment`) labels, initialized neutral empty placeholders with a transit-settle countdown and direct `/event-log` & `/lane-view` links, and removed raw internal enum strings from feedback (P0 #3).
  - Added shared `UpsStatusContext` syncing Navbar and `/health?tab=infrastructure` in 0 ms, suppressed duplicate UPS banners, distinguished `UPS Low Battery` / `Shutting Down` posture chips, and fixed `/health?tab=` deep-links (P0 #6).
  - Compacted Training Coach header/track/banner chrome above the fold at `1366×768`, deduplicated the Welcome Primer, guarded reload persistence on `sopLoaded`, added a viewport-level `position: fixed` spatial spotlight portal with strict mutual exclusion and ordered selector priority (`nav-item-users`), switched docked `AdminDialog` and `LaneWebRelayDialog` to non-modal `.show()` with workspace-scoped backdrop so Coach Copy buttons stay clickable side-by-side, and enforced active-lab mastery-gated auto-verification across all 23 labs.
  - Polished operational charts and workflows: fixed `ChartTimeHighlight` arrival-order Gamma/Threshold legend inversion, fixed `/health` healthy-lane count excluding maintenance lanes + live `mobileUnitCount` + instant `seed_health_demo` refresh + `EXPORT SITE REFERENCE` toast, auto-selected sole node on `/report`, added Cargo UFF UUID lookup in `/event-log`, added count badges to `<OverflowTabs>` (`More (N) ▾`), moved `/dashboards` `PageToolbar` inline, added `**bold**` Markdown rendering, fixed `:8444` whitespace, made `Add Lane` `Unique ID` optional, prevented token clipping in `MobilePhonePairingDialog`, improved `NodeList` contrast, added `<video preload="metadata" poster>`, and updated all 11 locales + Cypress specs (`80/80` specs, `667/667` tests, `maxSingleChunkGzipKb = 137.6 KB / 165 KB`) to **OSCAR 4.6.5 (Empanada)**.

## 4.6.4 (2026-12-28)

### Academy Cold-Start & Density Excellence, 11-Language Typst PDF Parity & Interactive Training Drills
- Lazy-loaded `en/training.json` on demand when the Hands-On Training Sandbox Coach opens (recovering ~24.7 KB gzip from all 19 initial routes and keeping `maxSingleChunkGzipKb` comfortably below the 165 KB ceiling).
- Added live Academy seat visibility (`Seats in use: X / Y`, waiting count), a 5-minute pre-expiry warning banner, and an active maintenance-drain countdown banner powered by read-only `/_academy/api/status` polling.
- Expanded the 23-lab Hands-On Training Coach with Track 1 Blind Mystery Alarm Triage scoring (`op-2`), live sandbox UPS power-loss drills (`spec-ups-offline`), deterministic 24-hour Supervisor Health diagnostic seeding (`sup-health`), multi-video switcher chips linking Video Guides `#38`–`#44`, session-keyed progress persistence with 1-click JSON export/import, localized RTL/HarfBuzz Print HTML certificates, and tamper-evident SHA-256 verification digests on Completion Record PDFs.
- Promoted all 11 supported languages (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`) to `full` tier with matching Typst PDF manuals (`ORNL/oscar-viewer#212`, `ORNL/oscar#346`), expanded `autoHideDisabledFeatures` across `cargoUff`, `webRelay`, `mobileDetector`, and `ups`, and updated all 11 localized Operator Quick Guide `dialogTitle` strings, What's New entries, and Cypress component specs to **OSCAR 4.6.4 (Empanada)**.

## 4.6.3 (2026-12-24)

### Cyber Hardening, Supply-Chain Isolation & Zero Open CodeQL Alerts
- Hardened CI/CD supply-chain builds across `ORNL/oscar-viewer` and all companion OSCAR repositories with 40-character commit-SHA GitHub Actions pinning, `npm ci --ignore-scripts`, and monthly grouped Dependabot with a 7-day release cooldown (`ORNL/oscar-viewer#210`).
- Coordinated with backend parser ReDoS/XXE/ZipSlip hardening, isolated `sign-and-publish` release signing, multi-arch OCI digest pinning for tunnel and Federation Hub images, and `0` open CodeQL alerts across all active `ORNL/*` repositories.
- Synchronized OSCAR Viewer metadata (`package.json`, `WhatsNewCatalog` with `CURRENT_WHATS_NEW_RELEASE_ID = '4.6.3'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, and Cypress component specs to **OSCAR 4.6.3 (Empanada)**.

## 4.6.2 (2026-12-24)

### Scoped View-Switch Alarm Race Fix (`ORNL/oscar#338`), Typst PDF Manuals (`ORNL/oscar#339`) & Release Sync
- Fixed `ORNL/oscar#338` in `EventTable.tsx` with a bounded, abortable, one-shot zero-count post-hydration Page-0 hot-PG delta probe (`1_500 ms` after initial hydration or scoped view switch settles) paired with `ORNL/osh-addons#58`'s coalesced 25 ms urgent alarm batch-commit wakeup, closing the ~1 s MQTT-publish vs. PostGIS batch-commit window on quiet views without issuing `/observations/count` calls or disrupting Next-page prefetches.
- Added 3 Cypress component tests in `AdjudicationLiveSync.cy.tsx` covering missed-alarm recovery, Page-1+ priority-sort double-count protection, and immediate cancellation on page change.
- Synchronized OSCAR Viewer metadata (`package.json`, `WhatsNewCatalog` with `CURRENT_WHATS_NEW_RELEASE_ID = '4.6.2'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, and Cypress component specs to **OSCAR 4.6.2 (Empanada)**.

## 4.6.1 (2026-12-23)

### Native Installer & Imager 3-OS Hardware Hardening, 2-Step Safe-Default GRUB & `lanes.csv` First-Boot Fix
- Synchronized OSCAR Viewer metadata (`package.json`, `WhatsNewCatalog` with `CURRENT_WHATS_NEW_RELEASE_ID = '4.6.1'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, and Cypress component specs to **OSCAR 4.6.1 (Empanada)**.
- Highlights the 3-OS real-hardware hardening in `ORNL/oscar` for **OSCAR Installer & Imager** and **`oscar-ctl`**: 2-step UEFI Secure Boot Safe-Default GRUB boot confirmation (preventing accidental disk wipes if an autoinstall USB remains plugged in), cross-OS `OSCAR_*` backup/vault drive protection, retail 8 GB / 16 GB USB support, incremental MB/s progress with Linux physical-flash SHA-256 read-back verification, standalone `lanes.csv` first-boot auto-import fix, default GUI auto-generated OSCAR web admin password for Zero-Touch USB builds, macOS Finder `$PATH` Lima VM detection, `0o077` elevation confidentiality, and local-host upgrade state carry-over.

## 4.6.0 (2026-12-22)

### Live Lane & Mobile Detector Connection Diagnostics, Settings Audit Clarity & `oscar-ctl` Tier 2 Release Sync
- Surfaced live RPM, camera, and RS-350 connection failure, degraded, and reconnecting states directly in `/admin/` Lanes and Mobile Detectors instead of showing a misleading green `STARTED` chip when a remote device endpoint is unreachable (`ORNL/oscar#319`, `#205`).
- Added bounded 15-second transitional auto-refresh for starting/reconnecting lanes and cameras, prioritized `Stop` action confirmation toasts over transient disconnect warnings, suppressed stale error/degraded chips on intentionally stopped lanes and child modules, and added `warning` and `startup_failed` outcome chips in the Settings Audit Log.
- Synchronized OSCAR Viewer metadata (`package.json`, `WhatsNewCatalog` with `CURRENT_WHATS_NEW_RELEASE_ID = '4.6.0'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, and Cypress component specs to **OSCAR 4.6.0 (Empanada)**.

## 4.5.24 (2026-12-21)

### Native OSCAR Installer & Imager, Embedded `oscar-ctl` & Ed25519 Manifest Tracking
- Synchronized OSCAR Viewer metadata (`package.json`, `WhatsNewCatalog` with `CURRENT_WHATS_NEW_RELEASE_ID = '4.5.24'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, Video Guide `#31` metadata (`58.5s`, `2020.6 KiB`) & 11-language summaries, Training Coach cold-iron recovery guidance, and Cypress specs to **OSCAR 4.5.24 (Gelato)**.
- Highlights the native cross-platform **OSCAR Installer & Imager** desktop app (Wails v3, Least-Privilege Mode, 11 languages + RTL, Local Host Install/Upgrade + UEFI Secure Boot Autoinstall USB Imager + 2-page duplex Handover PDF, retiring 10,466 LOC of legacy USB/browser/WinForms installer scripts), the embedded static Go **`oscar-ctl`** binary with default-on native dispatch (`create-autoinstall-usb`/`image`, `refresh-tls` with SPKI continuity, `verify-bundle`, `verify-signature`, `tls-ensure`, `tls-inspect`, `locales`), and Ed25519-signed `imager-manifest.json` live release and Ubuntu LTS tracking.

## 4.5.23 (2026-12-21)

### Modular Viewer Architecture, Scoped Page-0 Live Arrival & `/lane-view` CLS Polish, and Bundle-Size CI Budget
- Decomposed four large Viewer components into focused, cleanly organized modules (`SubsystemDiagnosticsConsole`, `AdjudicationDetail`, `TrainingCoachDock`, and `Navbar`, reducing the four shell files by 81.6%) and converted conditional modal/QR/Admin/Coach dialogs to lazy `next/dynamic` chunks while preserving direct `<AlarmAudio/>` mounting and all 11-language layouts.
- Fixed the transient scoped Dashboard Page-0 live arrival race under heavy multi-station concurrent adjudication load by scope-filtering `useAdjudicationSync` to the active view's lanes and preserving in-flight / commit-lag live MQTT alarms across Page-0 fetches and count refreshes with dual-key (`occupancyObsId` + tuple) deduplication.
- Eliminated `/lane-view` Long-Term Health `<Collapse>` layout shift (CLS) by replacing `height: "auto"` SVGs with fixed heights and reserving fixed-height skeleton slots across `LanePeerEnvelopeChart`, `DiurnalClockHeatmap` (including `whiteSpace: "nowrap"` Local/UTC toggles), `SeasonalYoyAnalysisCard`, and `EventBurstBarcode`.
- Added a zero-dependency initial-route JS bundle-size CI gate (`scripts/check-bundle-budget.mjs`) wired into `npm run postbuild` covering all 19 exported routes and single-chunk gzip ceilings.
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.23'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, and Cypress specs to OSCAR `4.5.23`.

## 4.5.22 (2026-12-21)

### Streamlined Mobile Detectors, Dependency Modernization & TypeScript 7 Migration
- Retired live Kromek D5 mobile detector UI branches, stream matchers (`isD5RadiometricStatusDataStream`, `isD5SpectrumDataStream`, `radStatusRT`), and `d5RealtimeSpectrum` labels so `/admin/` Mobile Detectors cleanly presents **RS-350 Backpack** and **OSCAR-MIKE Phone** (while preserving historical diagnostics labels `diagEquipMobileKromekD5`, WebID DRF `Kromek-GR1-CZT`, OSCAR-MIKE Bluetooth D3S support, and Secondary Inspection `.n42` uploads for standalone handheld RIIDs).
- Upgraded `TypeScript` `5.9.3 -> 7.1.2` (removing deprecated `tsconfig.json` `baseUrl` and `.github/dependabot.yml` ignore rule), `redux-persist` `5.10.0 -> 6.0.0` (verified with RTK `2.16.0` via new `ReduxPersistHydration.cy.ts`), `cypress` `16.6.0`, `hls.js` `1.7.5`, `stylis` `4.4.0`, and `@fontsource/roboto` `5.3.1` with zero open Dependabot PRs.
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.22'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes, Video #33 & Training Coach mobile detector strings, and Cypress specs to OSCAR `4.5.22`.

## 4.5.21 (2026-12-20)

- Fixed `MobilePhonePairingDialog` row flex overflow (`flex: '1 1 180px'` + `flexShrink: 0`) so `"Generate QR & Token"` never clips inside `AdminDialog` across all 11 languages.
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.21'`), all 11 localized Operator Quick Guide `dialogTitle` strings, What's New release notes for EML runtime trust-boundary hardening & refreshed visual media, and Cypress tests to OSCAR `4.5.21`.

## 4.5.20 (2026-12-19)
- Added one-click **Pair Phone** QR & token minting (`oscar_mob_*`) in `/admin/` -> Mobile Detectors (auto-prompted upon adding an `OSCAR_MIKE_PHONE` lane with an **"Unpaired — uploads blocked"** status chip for unpaired lanes) and a unified **OSCAR-MIKE Mobile Upload Tokens (`oscar_mob_*`)** lifecycle section in `/users`.
- Updated `/extensions` -> **EML** to display the active archive's SHA-256 fingerprint (with copy button) and live supply-chain verification badge (`Verified (Ed25519)`, `Verified (Allowlist)`, `Verified (Signed JAR)`, or `Unpinned (Admin Trust)`).
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.20'`), all 11 localized in-app Operator Quick Guide dialog titles (`dialogTitle`), What's New entries, mobile-detector hints, and Cypress tests to OSCAR `4.5.20`.

## 4.5.19 (2026-12-19)
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.19'`), all 11 localized in-app Operator Quick Guide dialog titles (`dialogTitle`) and What's New entries, and Cypress Help tests to OSCAR `4.5.19` highlighting optional WPA2/WPA3-Personal Wi-Fi setup in the 11-Language Guided USB Creator and first-boot / Appliance Console TUI plus refreshed 4-platform 10-year hardware sizing projections.

## 4.5.18 (2026-12-18)
- Migrated Custom Dashboards (`PageHost.tsx`) from `react-grid-layout` v1 `WidthProvider` HOC to native `react-grid-layout` v2 (`~2.4.0`: `ResponsiveGridLayout`, `useContainerWidth`, `dragConfig`, `resizeConfig`, `verticalCompactor`), removed deprecated `@types/react-grid-layout` (superseding Dependabot `#182`), and integrated `@reduxjs/toolkit` `2.16.0` (`#181`), `@types/react-redux` `7.1.35` (`#183`), and `fflate` `0.8.4` (`#184`).
- Added Cypress component coverage for `PageHost` rendering and edit-mode drag/resize handle behavior under `react-grid-layout` v2 (`CustomDashboards.cy.tsx`).
- Updated `package.json`, `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.18'`), all 11 localized in-app Operator Quick Guide dialog titles (`dialogTitle`) and What's New entries, and Cypress tests to OSCAR `4.5.18`.

## 4.5.17 (2026-12-18)
- Added Ubuntu Linux `/boot` free-space telemetry, Ubuntu OS & Docker security update status (`hostOsPendingSecurityUpdates`, `hostOsPendingDockerUpdates`, `hostOsRebootRequired`, `hostOsAptCacheAgeDays`, `hostOsLtsEolDate`, `hostOsTpm2LuksActive`), and a dedicated Linux Maintenance Guidance card on `/health?tab=infrastructure` (`HostHardwareHealthCard.tsx`).
- Added Linux-only **Ubuntu OS & Docker Security Patching** controls inside the Zero-SSH Host Administration Console (`HostAdminSystemLogsCard.tsx` / `HostAdminConsole.tsx`) supporting `os-patch-check`, `os-patch-apply` (with wait-for-idle lock queueing, controlled reboot, typed `PATCH` confirmation, and TPM2/LUKS2 recovery-key acknowledgment guard), and `os-patch-export-manifest` for air-gapped sites across all 11 supported languages (`+39` keys x 11 locales = `4,833` validated strings).
- Updated `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.17'`), all 11 localized in-app Operator Quick Guide dialog titles (`dialogTitle`), and Cypress component tests (`HostAdminConsole.cy.tsx`, `ScadaHealthAndN42Guards.cy.tsx`, `TrainingSandboxCoach.cy.tsx`) to OSCAR `4.5.17`.

## 4.5.16 (2026-12-18)
- Updated `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.16'`), all 11 localized in-app Operator Quick Guide dialog titles (`dialogTitle`), and Video Guide `#31` summaries to OSCAR `4.5.16` highlighting the 11-Language One-Download Guided Installer (`~250 KiB` `oscar-4.5.16-autoinstall-usb-creator.zip` across Windows 11, macOS, and Ubuntu), live `tty1` Headless Appliance Console (QR code + `[L]` language/keyboard switching), offline 11-language Interactive Handover Guide HTML, self-healing USB failure diagnostics, and enterprise security-software hardening.

## 4.5.15 (2026-12-17)
- Synchronized OSCAR Viewer package metadata and all 11 localized in-app Operator Quick Guide dialog titles to OSCAR `4.5.15` alongside the backend `ArchiveCatalog` epoch-cached mutated-IDs optimization, `DAILY_EVENTS` + 24-hour `MONTHLY_EVENTS` overlay defragmentation, automatic post-crash `ANALYZE`, cross-release single-backup post-commit cleanup, Windows WSL 2 VHDX telemetry resilience, and zero-downtime post-upgrade housekeeping.

## 4.5.14 (2026-12-17)
- Added accessible contextual **Common Troubleshooting** `<details>` panels inside the 11-language in-app Operator Quick Guide (`HelpDialog.tsx` / `src/locales/*/help.json`) across Dashboard/Live Video (H.265/HEVC → H.264 camera codec fix & Local Root CA trust), Events, Status of Health (GUI `tls-refresh`, Windows 11 WSL 2 VHDX GUI Compaction, macOS online `fstrim`, and Storage Maintenance Health triage), USB Backups (mains-powered USB 3.2 hub & `oscar-backup-key.txt`), and Admin Console (detector reachability & safe bare-metal BIOS/UEFI VMD→AHCI guardrails).
- Synchronized OSCAR Viewer package metadata, 11-language Help dialog titles, and Cypress Help/Troubleshooting tests to OSCAR `4.5.14`.

## 4.5.13 (2026-12-17)
- Synchronized OSCAR Viewer release metadata and all 11 localized in-app Operator Quick Guide titles to OSCAR `4.5.13` alongside host/appliance post-upgrade pruning (`<= 1` prior image + bounded BuildKit cache), automated zero-downtime macOS VM online `fstrim` maintenance, native macOS `diskutil image attach`, and cross-OS Autoinstall USB KVM certification.

## 4.5.12 (2026-12-16)
- Added accessible exclusive `Video | Pictures` event media toggle in `RetainedEventMedia` defaulting to Video when both clip and retained snapshots exist (deferring JPEG fetches until Pictures is opened) and hiding the toggle / auto-showing Pictures once the clip ages out.
- Added `StorageMaintenanceHealthCard` and top-level degraded alert banner on `/health` surfacing backend Parquet compaction, retained-media scanner, and storage-pressure cleanup consecutive failures across all 11 supported languages.
- Updated `vite` devDependency to `^8.4.4` (`0` npm audit advisories) and synced 11-locale help/What's New metadata to OSCAR `4.5.12`.

## 4.5.11 — 2026-12-16
### Multi-Operator Live Wallboard Sync & Media Hold Resilience
- Added `useAdjudicationSync` polling the zero-database `/sensorhub/oscar/diagnostics/adjudication-events?since=` revision log while tabs are visible, paired with same-origin `BroadcastChannel` notifications from `EventPreview`, `AdjudicationDetail`, and `useEventTableBulkActions`, so dashboards, wallboards, and the Global Active Alarm Banner immediately remove alarms adjudicated by other workstations, other tabs, or automated EML / extended-occupancy rules without reloading.
- Updated `EventTable` real-time identity resolution to immediately remove EML-resolved rows from `alarmtable` and dismiss matching Global Active Alarm Banner pills instead of leaving stale rows queued on never-reloaded wallboards.
- Updated `EventDataSlice.dismissAlarmBannerEvent` to match entries by `id`, `eventId`, or `eventData.occupancyObsId`, and wired `GlobalActiveAlarmBanner` to auto-dismiss pills when remote adjudications arrive on non-dashboard routes.
- Normalized legacy retained-media manifests with `hold.active === true` and `hold.placedAt == null` to `createdAt` in `RetainedMedia.ts`, matching the backend resilience fix.
- Updated all 11 localized in-app Operator Quick Guide titles (`dialogTitle`), `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.11'`), and Video Guide `#31` artifact references to OSCAR `4.5.11`.

## 4.5.10 2026-12-16
### Documentation & Release Metadata
- Updated all 11 localized in-app Operator Quick Guide titles (`dialogTitle`), `WhatsNewCatalog` (`CURRENT_WHATS_NEW_RELEASE_ID = '4.5.10'`), and Video Guide `#31` summaries to OSCAR `4.5.10` covering both `server` (headless) and `desktop` (standalone workstation) Ubuntu Autoinstall USB profiles and linking refreshed Video Guide `#09` for the post-occupancy multi-pill Global Alarm Banner.

# OSCAR Viewer Change Log
All notable changes to this project will be documented in this file. 

## 4.5.9 — 2026-12-16
- **Material UI v9 & MUI X v9 Frontend Platform Modernization (`ORNL/oscar-viewer#171`, superseding `#150`, `#152`, `#153`):**
  - Upgraded `@mui/material`, `@mui/icons-material`, `@mui/system`, `@mui/lab`, `@mui/x-data-grid`, and `@mui/x-date-pickers` from MUI `v5` / MUI X `v7` to MUI `v9.6.0` and MUI X `v9.0.1` alongside `@mui/x-internals` `v9.0.1`, eliminating legacy `v5`/`v7` peer workarounds and reducing the webpack client chunk graph from `223` to `198` chunks.
  - Migrated all `DataGrid` selection models to MUI X v9's `{ type: 'include' | 'exclude', ids: Set<GridRowId> }` API with `disableRowSelectionExcludeModel` and a defensive `resolveVisibleSelectionKeys()` helper preserving the exact Neutron bulk-adjudication safety contract (`bulk-neutron-confirm-checkbox` confirmation required before bulk submission, server-side auto-adjudication never touching Neutron).
  - Updated `CustomToolbar` to MUI X v9's WAI-ARIA roving-tabindex `<Toolbar>` / `<ToolbarButton>` / `<ColumnsPanelTrigger>` / `<FilterPanelTrigger>` / `<ExportCsv>` / `<ExportPrint>` primitives with explicit `showToolbar` on every toolbar-enabled `DataGrid`, enforced by `scripts/validate-ui-invariants.js`.
  - Migrated `DateTimePicker` / `DatePicker` to MUI X v9's accessible DOM input (`enableAccessibleFieldDOMStructure` default), `slotProps` / `slots` (`Grid2` -> unified `Grid`, `ListItem button` -> `ListItemButton`, `Timeline` -> `<Stack>` in `ChartTimeHighlight`), hoisted static `sx` constants on 50-lane tables, direct subpath icon imports across all 31 barrel files, DRY `AdminDialogSelect` / `SchemaDrivenConfigForm` `slotProps` merging for native `<dialog>` top-layer popovers, global `MuiStack` `useFlexGap: true`, and lazy-loaded MUI X v9 DataGrid + DatePicker locales for 10 of 11 OSCAR languages (`en` eager + `es/fr/el/zh/hi/ar/bn/pt/ru` dynamic chunks, with `ur` gracefully falling back to `enUS`).
  - Added explicit `data-testid="next-camera-btn"` and `aria-label` attributes on camera-cycling buttons and expanded Cypress component coverage (`MuiV9MigrationGuardrails.cy.tsx`, `74/74` specs, `629/629` tests).

## 4.5.8 — 2026-12-15
- **Release Metadata Synchronization (`ORNL/oscar` v4.5.8):**
  - Synchronized OSCAR Viewer release metadata (`4.5.8`) with OSCAR 4.5.8 (Gelato), which hardens `RestApiServlet`, `FileHandler`, and `BucketServlet` request logging (`org.vast.ows.trustProxyHeaders` gating, control-character stripping, and query-parameter redaction), caps UCUM expression length in `UnitParserUCUM`, invokes `EmlRuntimeRegistry` listeners outside `installLock`, redacts unexpected HTTP 500 details in `TrainingSandboxServlet`, adds malformed/non-finite numeric guards in `SetupNeutronConfig`/`SetupNeutronOutput`, adds per-user sliding-window rate limiting to `SupportBundleHandler`, rejects Unicode BiDi characters in `HostAdminBridge` hold reasons, clears stale `AspectStateManager` parsed lines on malformed frames, and enables weekly Gradle Dependabot coverage.

## 4.5.7 — 2026-12-15
- **Post-Occupancy Multi-Pill Global Alarm Banner & Settings Toggle:**
  - Redesigned `GlobalActiveAlarmBanner` and `useGlobalAlarmStreamMonitor` so the top banner and fixed-lane alarm sound trigger only after a completed occupancy event arrives with a Gamma or Neutron alarm and no EML (`Code 9999`) or extended-occupancy (`Code 9998`) downgrade, while preserving live Dashboard lane highlights and OSCAR-MIKE live phone audio.
  - Replaced the single-lane mid-transit `Watch Live` jump with a temporary multi-pill simultaneous alarm bar (`Lane · Type`), sorted Neutron-first, with a 30-second TTL paused on hover or keyboard focus, direct `/event-details` routing per pill (removing only the opened pill), per-pill dismiss (`×`), a 5-pill cap with `+N more in Event Log` overflow, and **Dismiss all**.
  - Added a persisted **Alarm banner** switch (default ON) in the Navbar Settings menu right alongside Desktop Notifications and Alarm Volume, with full 11-language translation parity across `ui.json` and refreshed Operator Quick Guide & What's New entries across all 11 `help.json` packs.

## 4.5.6 — 2026-12-15
- **Admin Audit Log & Server-Locked Nested Fields:**
  - Aligned `AdminAuditLogPanel` category filter values with canonical backend categories (`user`, `token`, `security`, `extension`, `sop`, `update`, etc.) so every category returns matching audit records.
  - Propagated `parentDisabled` recursively through `object` and `array` containers in `SchemaDrivenConfigForm` with `(Server-locked)` fieldset legends and disabled Add/Remove buttons whenever a parent infrastructure container is locked.
- **Retired-Lane Scoping & Historical Report Completeness:**
  - Filtered retired lanes (`isRetired: true`) out of live custom-dashboard controls (`useResolvedLane`, `LaneSourceField`, `PageToolbar`, and live `LaneSelectionField`) while keeping retired lanes selectable in historical widgets (`EventTableConfigForm`, `AlarmStatsConfigForm`).
  - Added an `includeRetired` option with separate promise caching to `Node.fetchOperationalViewCatalog`, enabled it in the Report Generator (`/report`) and Vehicle Search scoped-view fallback, and fixed `VehicleSearch` to read `laneUids` from `catalog.views.get(activeViewKey)`.
- **OSCAR-MIKE Phone Lane View:**
  - Added `isPhoneDetectorLane`, phone telemetry subscriptions (`gammaCounts`, `neutronCounts`, `status`) in `MobileDetectorSummaryCard`, and a dedicated `PhoneDetectorLaneView` on `/lane-view` rendering live counts, GPS/telemetry summary, and occupancy history without fixed-portal camera placeholders, fault tables, or portal long-term health panels.

## 4.5.5 — 2026-12-14
- **Admin Caution Notices, Danger Zone, Settings Audit Log & Retired-Lane Map Hiding:**
  - Added GitHub-style `<AdminCautionBanner>` and `<AdminDangerZone>` guardrails across `/admin`, `/users` (typed-username confirmation for deleting Administrator accounts), and Host Admin, plus client-side lock badges for server-locked infrastructure fields in `SchemaDrivenConfigForm`.
  - Added the read-only **Audit Log** 7th tab (`/admin?tab=auditLog`, `AdminAuditLogPanel.tsx`) with zero polling, category/search filters, expandable redacted field diffs, disk-budget badge, and CSV/JSON export.
  - Added `LaneMapEntry.isRetired` hydrated from `/sensorhub/oscar/diagnostics/active-lanes` (graceful fallback on pre-4.5.5 peers) and immediate discovery refresh from `/admin` so retired lanes vanish from `/map`, Dashboard, and Status of Health while preserving 100% of historical Event Log, Event Details, N42, Vehicle Search, and Reports data.
  - Completed 11-language translation parity across all `adminConsole.*`, `help.json`, `training.json`, and `ui.json` packs (`4,726` validated strings), updated `WhatsNewCatalog.ts` to `4.5.5`, and expanded `VideoGuidesCatalog.ts` to `44` guides.

## 4.5.4 — 2026-12-14
- **OSCAR-MIKE Phone Detector Integration & Hardening (`ORNL/oscar-viewer#161`):**
  - Added live OSCAR-MIKE phone walker tracking, live alarm transitions, stale-fix `"Position as of …"` indicator, escaped live count/dose/battery map popups, the **OSCAR-MIKE Phone** detector option in `/admin` Mobile Detectors, and the **OSCAR-MIKE Phone Upload** (`mobile-ingest`) account role in `/users` with full 11-locale parity.
  - Preserved `liveCounts` on GPS-only phone lanes without static GeoJSON coordinates, guarded closed/unchanged map popups against 1–2 Hz DOM churn, hardened `toEpochMs` against zero/boolean/whitespace inputs, used RTL-safe logical CSS and BiDi isolation on popup readings and upload paths, and ensured `mobile-ingest` password resets never force password change or expose web QR invites.

## 4.5.3 — 2026-12-14
- **Release Metadata Synchronization (`ORNL/oscar` v4.5.3):**
  - Synchronized OSCAR Viewer release metadata (`4.5.3`) with OSCAR 4.5.3 (Gelato), which completes local-cache pre-staging outside DuckDB permits and bounded metadata caches in `ParquetArchiveReader`, improves coalescer/JDBC timestamp concurrency safety in `osh-addons`, caps Aspect occupancy sample batches and hardens HLS lease teardown in `osh-oakridge-modules`, improves Academy concurrent startup RAM reservation and Federation Hub restore cleanliness, and adds the unified Ubuntu Server Browser-Managed vs. CLI-Only Maintenance Matrix.

## 4.5.2 — 2026-12-13
- **Release Metadata Synchronization (`ORNL/oscar` v4.5.2):**
  - Synchronized OSCAR Viewer release metadata (`4.5.2`) with OSCAR 4.5.2 (Gelato), which enforces hardware neutron alarm non-suppression invariants, hardens `/admin` configuration schema/codec/CSRF/host-bound secret handling, tightens bucket and relay role boundaries, strengthens support-bundle and site-reference redaction, bounds spectroscopy uploads and N42 channel expansion, hardens archive validation and host maintenance scripts, and enables signed update verification by default for web-triggered updates.

## 4.5.1 — 2026-12-13
- **Release Metadata Synchronization (`ORNL/oscar` v4.5.1):**
  - Synchronized OSCAR Viewer release metadata (`4.5.1`) with OSCAR 4.5.1 (Gelato), which adds defensive driver/parser input bounds, state-transition locking improvements, consistent adjudication API error handling, primary-key-scoped event-locator cleanup, and removal of unused legacy modules and runtime dependencies.

## 4.5.0 — 2026-12-12
- **Unified Next.js `/admin` Console (`ORNL/oscar#276`):**
  - Built the complete, 11-language, WCAG 2.1 AA Next.js `/admin` console (`AdminWorkspace.tsx`, `AdminApi.ts`, `SchemaDrivenConfigForm.tsx`, `ModuleReadmeDrawer.tsx`, `AdminDialog.tsx`, and 6 panels: Lanes & CSV Sync, OSCAR Service, Mobile Detectors, Site Diagram, All Modules, and Site Reference), eliminating every dependency on legacy Vaadin 8 `/sensorhub/admin`.
  - Enforced `hasSecret: true` masked credential preservation, explicit `__clearSecrets` opt-in, `BasicSecurityRealmConfig` protection linking directly to `/users/`, native `<dialog>` confirmations with dirty-form guards, `<OverflowTabs>` navigation, RTL (`ar`/`ur`) logical layout, and `@media (forced-colors: active)` support.
- **Built-In 4-Level Zero-Secret Site Architecture & Network Reference UI:**
  - Added interactive 4-level `SiteReferencePanel.tsx` with inline SVG Site Topology Diagram, scannable Operational Views & Lanes tables, complete RPM/Camera/WebRelay/Mobile/Cargo UFF/Generic Sensor inventory tables, Infrastructure/Port Boundary/Accounts-by-Role tables, and one-click Print/Save PDF, Download HTML, and Download JSON controls across `/admin`, `/health`, and Help (`?`).
- **Native React Training Sandbox Split-Pane:**
  - Replaced legacy `<iframe src="/sensorhub/admin">` inside `Navbar.tsx` with native `<AdminWorkspace embeddedInSandbox />` and updated all 11 locale packs (`4,632` validated strings) and Training Coach links to `/admin/`.

## 4.4.9 — 2026-12-12
- **Dark & Light Mode WCAG AA Exception Pill Contrast (`ORNL/oscar-viewer#157`):**
  - Updated filled exception pills in `CollapsedLaneExceptionStrip.tsx` (`exception-pill-maintenance`, `exception-pill-cameras`, `exception-pill-rpms`, `exception-pill-tampers`, `exception-pill-active-alarm-*`) to use WCAG 2.1 AA+ (`>= 4.5:1`) surfaces (`#c62828` / `#ffffff` at `5.62:1` for critical/error pills; `#ffa726` / `#121212` dark and `#9a3412` / `#ffffff` light for warning pills) across LTR and RTL (`ar`/`ur`), with full contrast matrix assertions in `DarkModeContrast.cy.tsx`.
- **11-Language Built-In Default Organization SOP Localization (`ORNL/oscar#285`):**
  - Added complete `sopDefaultPack` translations and localized `Code {code}` chips across all 11 registered `admin.json` locale packs (`4,477` validated strings, `en`/`es`/`fr`/`el`/`zh`/`hi`/`ar`/`bn`/`pt`/`ru`/`ur`) plus `localizeSopPack.ts` display localization preserving custom site-authored SOP prose 100% verbatim and keeping semantic disposition group chip colors intact (`SopPlaybookI18n.cy.tsx`).
- **Imported Single-Point Alarm Chart Legibility & Bounds (`AlarmTransferCharts.tsx`):**
  - Added filled point markers with enlarged single-point radius (`4 px`) and Chart.js `chartArea` backing-pixel dataset attributes (`data-plot-top`/`bottom`/`left`/`right`) so single-sample imported alarms render clearly and expose exact plot bounds (`AlarmTransferImport.cy.tsx`).
- **Safe Dependency Updates:**
  - Integrated `next` `16.4.6 -> 16.5.1` (`#149`), `@types/react` `19.3.0 -> 19.3.3` (`#151`), and `actions/setup-node` `6 -> 7` (`#148`).

## 4.4.8 — 2026-12-11
- **Release Metadata Synchronization (`ORNL/oscar` v4.4.8):**
  - Synchronized OSCAR Viewer release metadata (`4.4.8`) with OSCAR 4.4.8 (Gelato), which adds first-class Apple Silicon and Intel macOS deployment (`oscar-macos-vm.sh` headless Apple `Virtualization.framework` `vz` / Lima native `ext4` appliance, `oscar.sh` Darwin delegation, native `pmset` battery/USB-HID UPS bridging, and `LaunchDaemon` headless support).

## 4.4.7 — 2026-12-11
- **Release Metadata Synchronization (`ORNL/oscar` v4.4.7):**
  - Synchronized OSCAR Viewer release metadata (`4.4.7`) with OSCAR 4.4.7 (Gelato), which adds native multi-architecture (`linux/amd64` + `linux/arm64`) PostgreSQL 19 + PostGIS 3.7 builds, public GitHub Container Registry images (`ghcr.io/ornl/postgis:19-3.7` and `ghcr.io/ornl/oscar-postgis`), and ARM64 FFmpeg JNI support (`libva-drm2`).

## 4.4.6 — 2026-12-11
- **Release Metadata & Media Synchronization (`ORNL/oscar#275`):**
  - Synchronized OSCAR Viewer release metadata (`4.4.6`) with the refreshed OSCAR 4.4.6 (Gelato) Windows 11 `wsl-native` Operator Manual screenshots (`64`, `68`, `69`, `70`), refreshed NVENC workflow video guides (`#23`, `#40`, 11-language captions), and `oscar-storage` backup-cleanup fast-path release.

## 4.4.5 — 2026-12-11
- **Windows Host Maintenance Guidance & `OSCAR-Linux` Guest Telemetry (`ORNL/oscar#274`):**
  - Extended `HostHealthSnapshot` (`SubsystemDiagnosticsApi.ts`) with optional Windows-only `wslGuestRebootRequired`, `wslGuestPendingSecurityUpdates`, and `wslGuestLastPatchedAt`.
  - Added the `OSCAR-Linux` guest metric box (`host-health-metric-wsl-guest-maintenance`) and non-technical, RTL-safe **Windows Host Maintenance Guidance** panel (`windows-host-maintenance-guidance-card`) to `HostHardwareHealthCard.tsx` on `/health?tab=infrastructure` strictly when `containerRuntime === 'windows-wsl-native'` and guest reboot, pending security updates, `>= 90 d` patch age, or VHDX compaction slack are due (hidden on Linux).
- **Queued Wait-for-Backup Upgrade Timer & Cancel Wait (`ORNL/oscar#274`):**
  - Extended `SystemUpdateApi.ts` with `WAITING_FOR_BACKUP`, `CANCELLED`, `cancellable`, `waitElapsedSeconds`, `waitBudgetSeconds`, `waitReason`, `waitForBackupSeconds`, and `cancelSystemUpdateWait()`.
  - Updated `SystemUpdateCard.tsx` with a live `WAITING_FOR_BACKUP` info banner (`mm:ss / mm:ss` elapsed/budget timer), inline **Cancel Wait** button (`data-testid="system-update-cancel-wait-btn"`, hidden once `RUNNING` starts), and `CANCELLED` banner (`data-testid="system-update-cancelled-alert"`).
  - Updated all 11 locale packs (`4,334` strings validated, RTL-verified for `ar`/`ur`) with new Cypress component coverage in `ScadaHealthAndN42Guards.cy.tsx`, `SystemUpdateCard.cy.tsx`, and `RtlLayout.cy.tsx`.

## 4.4.4 — 2026-12-10
- **Fix `/lane-view` SWR Chart Blanking on Live 1 Hz Lanes (`ORNL/oscar-viewer#145`):**
  - Stripped rolling per-second ConSys temporal metadata (`phenomenonTime`, `resultTime`, `runTimes`, `issueTime`, `executionTime`) inside `DiscoveryMetadataCache.computeDiscoverySnapshotFingerprint()` so background `3 s` SWR revalidation only triggers `resetDatasources()` when lane/datastream/controlstream topology actually changes.
  - Added a reactive `laneMapRevision` counter to `DataSourceContext` and guarded `/lane-view` (`page.tsx`) with a per-entry identity ref (`boundLaneEntryRef`) plus `VideoMedia.tsx` camera-stream signature guard (`boundVideoSignatureRef`), eliminating chart/HLS churn on unrelated lane updates while immediately re-binding fresh Gamma/Neutron/Threshold datasources when SWR genuinely replaces a `LaneMapEntry`.
  - Added Cypress component regression tests in `WanCellularOptimizations.cy.tsx` covering volatile temporal field stability and genuine SWR datasource replacement re-binding.

## 4.4.3 — 2026-12-10
- **Windows WSL 2 VHDX Storage Reality & Guided Cancelable Compaction (`ORNL/oscar#271`):**
  - Surfaced `wslVhdxExt4UsedBytes` (Active `ext4`) and `wslVhdxSlackBytes` (Reclaimable slack) under the Windows VHDX allocation metric in `HostHardwareHealthCard` on `/health?tab=infrastructure` while keeping Linux views uncluttered.
  - Added the admin-only Windows **WSL 2 Virtual Disk Compaction** panel in `HostAdminConsole` (`wsl-vhdx-compact`) with storage reality chips, a wait-for-idle timeout selector (`0 / 10 / 30 / 60 min`), typed `COMPACT` confirmation modal, live `WAITING_FOR_IDLE` / `CANCELLED` status chips, an inline **Cancel Wait** button (`POST /sensorhub/oscar/host-admin/cancel`), and extended polling resilient across brief `502`/`503` stack restarts.
  - Added all 22 new diagnostic and host-admin localization keys across all 11 registered languages (`4,310` localized strings, RTL-verified for `ar`/`ur`) with new Cypress component tests in `ScadaHealthAndN42Guards.cy.tsx` and `HostAdminConsole.cy.tsx`.
- **React `#185` Render-Loop Hardening:** Eliminated per-render `[]` prop allocations on MUI `DataGrid` (`sortModel`, `pageSizeOptions`, `slots`, `localeText`) and unchanged-selection re-dispatches in `EventTable.tsx`, stabilized `!laneMapReady` return references and zero-occupancy clock ticks in `useLaneHealth.ts`, and memoized `healthTabItems` plus gated 1 s clock ticks to active occupied lanes on `health/page.tsx`.

## 4.4.2 (2026-12-09)
- Remove false-alarm warning tone and alert border on healthy non-sparse Windows WSL 2 VHDX hosts in `HostHardwareHealthCard`; alert only when VHDX allocation combines with host disk pressure (`>= 200 GiB` & `>= 75%` disk, or `>= 500 GiB` absolute).
- Pin Cypress `16.5.1`, configure Vite `optimizeDeps.entries` for cold-install stability, and synchronize `DashboardAlarmReadState.cy.tsx` on `@resilientWatermarkCount` (`ORNL/oscar-viewer#141`).

## 4.4.1 — 2026-12-09

### Release Alignment
- Aligned OSCAR Viewer release version metadata with **OSCAR 4.4.1** (Windows headless `OSCAR-Linux` runtime parity patch and fast preflight volume estimation). Includes `ORNL/oscar-viewer#139` (`ScadaHealthAndN42Guards.cy.tsx` domain filename hygiene).

## 4.4.0 (Gelato) — 2026-12-09

### Added & Fixed
- **SCADA Host Telemetry on `/health` (`ORNL/oscar-viewer#136`, `ORNL/oscar#257`, `#260`):** Extended `HostHardwareHealthCard` and the `/health` posture strip with optional additive SCADA fields (`inodeUsedPct`/counts, `maxFlatDirEntries`, closed-loop `backupVerifyPassed`/`backupLastVerifiedAt`, `hostWatchdogActive`, `containerRuntime`, and Windows-only `wslVhdxBytes`/`wslVhdxSparse`/`vmmemWslBytes`/`dockerBackendRssBytes` omitted cleanly on Linux) across all 11 locales (`4,288` strings, including Arabic and Urdu RTL).
- **HTTP `503` Teardown `baseUrl` Guard (`ORNL/oscar-viewer#136`, `ORNL/oscar#261`):** Installed `OshJsGuards` to guard detached `osh-js` `fetchAsJson` callbacks and fail-closed SensorML lookups during Academy `End Session` and maintenance `503` teardown windows.
- **Retired & Stopped Historical Lane N42 Display (`ORNL/oscar-viewer#136`, `ORNL/oscar#261`):** Added `N42HistoricalLoader` fallback so uploaded `.n42`/`.n42.xml` spectral reports remain viewable on stopped or retired lanes absent from active live lane maps.

## 4.3.9 — 2026-12-08

### Added & Fixed
- **Pluggable Organization SOP & Customizable Site Training Flow (`ORNL/oscar-viewer#134`, `#135`):** Added the 9th Runtime Extension domain (**Organization SOP**, `/extensions?tab=sop`) with `SopPackExtensionPanel`, `SopPlaybookPanel` (surfaced in **Help (`?`) -> Triage Playbook & Org SOP** and inline in Training Coach Labs `1.4`, `1.5`, and `S.9`), and the point-and-click **Customize Site Training Flow** editor (`SopTrainingFlowEditor` + `flowResolver.ts`) allowing organizations to hide non-applicable labs (such as Cargo X-Ray WCO UFF `op-5`), promote site-mandatory specialty modules into core tracks, toggle auto-hiding for disabled site features, and attach plain-text per-lab **Site Procedure Notes** with live `TrainingCoachDock` and Completion Record PDF enforcement.
- **Consumer-Grade Core + Specialty Academy Redesign & UX Fixes (`ORNL/oscar-viewer#134`):** Reorganized all 23 labs into a 30-second Welcome Primer + 4 tracks (**Operator Core** `5`, **Supervisor Core** `4`, **Admin Core** `5`, **Optional Specialty** `9` including **S.9 UPS Power-Loss & Offline Drill**) across all 11 languages (`4,265` localized strings), enforced true interactive `0`-preverified boot state, fixed Lab `1.3` `/lane-view` `DemoLane01` auto-selection, `sup-health` distinct spotlight labels, route/cross-track completion persistence, Completion Record PDF trainee prefill & backtick stripping, 1440px/Split-Pane Admin layout fit, and Academy-mode copy hygiene.

## 4.3.8 — 2026-12-08

### Fixed
- **Dark/Light WCAG AAA Contrast on `LaneItem` Status Banners (`ORNL/oscar-viewer#131`):** Removed hardcoded `#000` (`Scan`/`Background`, previously `1.52:1` in dark mode) and `#FFFFFF` (`Alarm`/`Tamper`, previously `1.60:1` in light mode) text overrides in `LaneItem.tsx`, switching to `color="text.primary"` (`10.52:1`–`18.73:1` WCAG AAA across all statuses in both modes) and logical RTL spacing (`gap={2}`).
- **Leaflet Popup Close Button, Controls & RTL Placement (`ORNL/oscar-viewer#131`):** Styled `.leaflet-popup-close-button` with opaque theme-aware `--map-popup-bg`/`--map-popup-fg` tokens (`17.85:1` light / `13.35:1` dark vs. `3.17:1`–`3.39:1` previously), logical RTL `inset-inline-end` positioning, `24x24px` touch target sizing, and themed `.leaflet-control-attribution`, `.leaflet-bar a`, and `@media (forced-colors: active)` fallbacks.
- **Sibling Dark/Light Contrast Fixes (`ORNL/oscar-viewer#131`):** Replaced low-contrast hardcoded colors in `EventPreview` snackbars, `UsbBackupManager` `.usb-copy-status`, and `CargoUffViewerDialog` organic-band chips with WCAG AA/AAA theme-aware tokens.

## 4.3.7 — 2026-12-08

### Added & Fixed
- **Mid-Startup HLS ABR Switch Resume (`ORNL/oscar-viewer#129`):** Re-invokes `startPlayback()` on `hls.js` `LEVEL_SWITCHED` and `<video>` `canplay` before first frame when `!hasPlayed && !awaitingUserPlayback && video.paused`, preventing cold-start pauses if a high-resolution camera (e.g., 5 MP) steps down mid-startup.
- **Active-Lane Priority & Background Stream Deferral on `/lane-view` (`ORNL/oscar-viewer#129`):** Connects the selected `/lane-view` lane immediately while deferring non-selected background lane realtime/schema subscriptions (`2,000 ms` + `requestIdleCallback`), and scopes `EventTable` `lanelog` subscriptions strictly to `currentLane` so cellular links dedicate initial bandwidth to live video startup.
- **Short-TTL `sessionStorage` SWR Discovery Cache (`ORNL/oscar-viewer#129`):** Caches raw ConSys `/systems`, `/datastreams`, and `/controlstreams` JSON arrays (keyed by origin, node endpoint, view, auth fingerprint, and `appVersion`, `5 min` TTL, bounded size, fail-open) for instant hydration across hard reloads and new tabs with silent `3 s` background stale-while-revalidate refresh and automatic invalidation on node edits, manual refresh, `401`/`403`, or logout.
- **Idle-Prefetch of `hls.js` Chunk (`ORNL/oscar-viewer#129`):** Warms the lazy `hls.js` chunk on idle from Dashboard and Map when `saveData` is off and network is not `2g`/`slow-2g`, accelerating first-click `/lane-view` video startup.

## 4.3.6 — 2026-12-08

### Fixed
- **Dark-Mode Leaflet Popup Button WCAG AAA Contrast (`ORNL/oscar-viewer#127`):** Raised selector specificity in `src/app/style/map.css` (`.leaflet-container a.popup-button, .popup-button`) so Leaflet's default `.leaflet-container a { color: #0078A8; }` rule no longer overrides `--map-btn-fg-dark` (`#90caf9`) on `#0f172a` (`3.5:1 -> 10.8:1` contrast), verified by a new Cypress dark-mode computed-contrast test in `MapPopupNavigation.cy.tsx`.
- **Eliminated Duplicate `/lane-view` Trends Fetch Over WAN (`ORNL/oscar-viewer#127`):** Tracked the loaded lane target and resolved server URN/label in `LaneLongTermHealthSection.tsx` so direct URL / new-tab `/lane-view/?name=<lane>` loads do not re-fetch ~362 KB of 30-day diagnostic trends when Redux hydrates the canonical lane URN during live video startup, verified by a new Cypress test in `SubsystemDiagnostics.cy.tsx`.

## 4.3.5 — 2026-12-07

### Fixed
- **Zero-Probe Instant Fast-Link HLS Startup (`ORNL/oscar-viewer#124`):** Disabled `hls.js`'s default `testBandwidth: true` startup probe (`testBandwidth: false`) and raised the no-`navigator.connection` fallback estimate (`DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS`) from `3.5 Mbps` to `8.0 Mbps` so `startLevel: -1` honors `computeInitialAbrBandwidthEstimate()` directly: fast LAN, Wi-Fi, and 5G clients open the already-hot GOP-seeded `live.m3u8` immediately (`< 1 s`, zero cold substream spin-up, including 5 MP cameras), while constrained cellular links continue starting directly on `low.m3u8`.
- **Eliminated Stale System-Update `FAILED` Banner Flash (`ORNL/oscar-viewer#124`):** Tracked the active `requestId` in `SystemUpdateCard.tsx` so polling `GET /status` ignores prior-run `status.json` snapshots until the detached host update agent claims the newly queued request (preventing false error banners during Windows' 1-minute Task Scheduler polling window).
- **Dark-Mode Surface & Contrast Parity Across Training Coach, Dialogs, Map Popups & Lane Status:** Added `<meta name="color-scheme" content="light dark">` (`viewport.colorScheme`) and `:root { color-scheme: light dark; }`, replaced hardcoded light surfaces in `TrainingCoachDock.css` / `TrainingCoachDock.tsx` with light/dark semantic tokens synchronized to MUI `theme.palette.mode` (restoring full contrast for track descriptions, unselected lab chips, cards, accordions, role guides, and code badges in dark mode), made `theme.palette.successHighlight` dark-mode translucent (`#2E7D324D`), and themed `LaneWebRelayDialog.css`, `SystemUpdateDialog.css`, Leaflet map popups (`map.css`), Cargo UFF radiograph viewport, and inline adjudication links across both light and dark color schemes with Forced Colors fallbacks.

## 4.3.4 — 2026-12-07

### Fixed & Improved
- **Instant GOP-Seeded HLS Startup & Smart ABR Initial Bandwidth Estimation:** Restored `liveSyncDurationCount: 1` in `HLSVideoComponent.tsx` so `hls.js` immediately renders the single GOP-seeded `live0.ts` segment (< 1 s startup) while preserving `liveMaxLatencyDurationCount: 10`, cellular buffer/nudge resilience, and explicit `10 s` `manifestLoadingTimeOut` / `levelLoadingTimeOut` ceilings for slow-GOP `low.m3u8` long-polls. Added `computeInitialAbrBandwidthEstimate` (fresh `sessionStorage` `FRAG_LOADED` throughput persisted at most every 2 s, `navigator.connection` `saveData`/`effectiveType`/`downlink`, and a `3.5 Mbps` fallback), `200 ms` initial startup retry polling (`INITIAL_NETWORK_RETRY_DELAY_MS`) prior to first playback, and parallel `preloadHlsModule()` chunk warming on `VideoMedia` mount.

## 4.3.3 — 2026-12-07

### Added & Improved
- **Dual-Stream HLS Adaptive Bitrate (ABR) Quality Selector & Non-Blocking Cellular Buffering UX:** Added an accessible corner **Quality** selector (`Auto / High / Low`, RTL logical positioning, 32 px / 44 px coarse pointer, `:focus-visible`, shown only when `master.m3u8` exposes multiple tiers) and separated post-playback `"buffering"` from initial `"preparing"` so transient cellular dips display a non-blocking translucent **Buffering live video…** badge over the last frame without arming the 45 s startup preparation timeout. Raised `hls.js` cellular resilience (`liveMaxLatencyDurationCount: 10`, `maxBufferLength: 18`, `maxBufferHole: 1.5`, `nudgeMaxRetry: 8`, `abrBandWidthFactor: 0.85`, `abrBandWidthUpFactor: 0.7`, `startLevel: -1`), paired with backend `master.m3u8` / `low.m3u8` camera substream support (`ORNL/osh-oakridge-modules#137`).
- **11-Language Operator Help, Glossary & What's New (`4.3.3`):** Updated `src/locales/<lang>/help.json` across all 11 locales (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`), `WhatsNewCatalog.ts`, and `VideoGuidesCatalog.ts` to document adaptive live video quality, non-blocking cellular buffering, resilient map popups, and the compact mobile top-bar language selector.

## 4.3.2 — 2026-12-07

### Fixed
- **Map Popup Navigation Under Live Multi-Lane Updates (`ORNL/oscar-viewer#120`):** Replaced fragile Leaflet `popupopen` `btn.onclick` wiring in `MapComponent.tsx` with a single capture-phase delegated click handler (`attachMapPopupNavigation` in `MapUtils.ts`) and semantic accessible `<a href>` popup links for both lane (`View Lane`) and mobile alarm (`View Event`) popups, added `markerRenderCacheRef` to eliminate redundant 50-lane marker DOM thrashing on unchanged status ticks, aligned `LaneStatus.tsx` to pass `?name=<lane>`, and upgraded `.popup-button` touch targets (`min-block-size: 32px` / `44px` coarse pointer) and `:focus-visible` styling in `map.css`.
- **Live HLS Playback Resilience Over Remote WAN / Zero-Trust Hub Connections (`ORNL/oscar-viewer#120`):** Raised `HLSVideoComponent.tsx` live jitter tolerance (`liveSyncDurationCount: 3`, `liveMaxLatencyDurationCount: 6`, `maxBufferLength: 12`, `maxBufferHole: 0.5`, `nudgeMaxRetry: 5`), debounced post-playback `waiting` overlays by `1.5 s` so brief micro-stalls never flash `"waiting for a keyframe"`, and cleared stall/timeout timers on advancing `timeupdate` in addition to `playing`, paired with backend `hls_list_size=6`, `hls_delete_threshold=4`, and `.ts` `Cache-Control: no-store` (`ORNL/osh-oakridge-modules#135`).

## 4.3.1 — 2026-12-07

### Fixed
- **Predictive Diagnostics i18n REST Metric Contract (`ORNL/oscar#224`):** Replaced all 14 stripped backend `INTERNAL_ADVISOR_ONLY_METRIC_KEYS` lookups in `src/lib/data/oscar/diagnosticsI18n.ts` (Layer 1 observed telemetry & Layer 2 advisor guidance) with canonical serialized REST keys (`nicIssue`, `uffIssue`, `nvmeIssue`, `diskPressure`, `tlsExpiring`, `brownoutBurst`, `outageBurst`), eliminating false `SMART health warning: NVMe wear 0.0%` banners on unrelated stale-backup alerts and misattributed NIC/UFF/UPS copy. Added NIC drop/carrier/downgrade sub-reason formatting, canonical `seasonalAmplitudePct` / `priorSeasonalAmplitudePct` lookups, USB backup SSD wear reporting, dual-trigger neutron drift reporting, power-loss lane label formatting, and peer-normalized gamma drift copy across all 11 locale packs (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`), backed by a mechanical stripped-key invariant check in `scripts/validate-ui-invariants.js` and `DiagnosticsI18nContract.cy.ts`.
- **Handheld Android / Narrow Mobile Viewport Language Selector (`ORNL/oscar#223`):** Exposed a touch-friendly (`>= 44x44 px`) compact `<LanguageSelector />` trigger directly in the narrow-viewport `AppBar` (`320–899 px`, LTR & RTL, zero horizontal overflow) alongside full language selectors in the mobile navigation drawer and Settings menu, verified by `MobileNavbarLanguageSelector.cy.tsx`.

## 4.3.0 - 2026-12-06

### Added & Improved

- **Multi-Tenant OSCAR Academy & Shared `:8444` Sandbox Presence Awareness (`ORNL/oscar-viewer#108`, `ORNL/oscar#187`):** Added live shared sandbox participant presence heartbeats and badges in `Navbar.tsx` and `TrainingCoachDock.tsx`, plus Personal Academy reset and end-session controls with confirmation guardrails.
- **Accessible Desktop Tab Overflow Menu (`OverflowTabs`) Across All 8 Tabbed Views:** Extracted a shared `OverflowTabs` component (`src/app/_components/common/OverflowTabs.tsx`, `OverflowTabs.css`) implementing Strategy 2 Overflow Menu (`IntersectionObserver` + `ResizeObserver`, `visibility: hidden` clipped tabs, closest-first `display: none` displacement to keep the selected tab visible, external icon-only `⋯` trigger with `commandfor`/`command="toggle-popover"` + `popovertarget` fallback, `popover="auto"` + nested `focusgroup="menu nomemory"` + non-focusgroup fallback, CSS Anchor Positioning with JS viewport-clamped fallback, and `@starting-style` + `allow-discrete` motion), replacing horizontal tab scrolling across `/extensions`, `/users`, `/health`, `SubsystemDiagnosticsConsole`, `MaintenanceHandoffDialog`, `SeasonalYoyAnalysisCard`, `HelpDialog`, and `/national-view`.
- **Complete 4-Language Predictive Maintenance Rule, Parameter & Unit Localization (`DiagnosticsRuleTranslations.ts`, `DiagnosticsVisualRuleEditor.tsx`):** Translated all 20 built-in `oscar.builtin.*` rule titles, descriptions, 67 parameter descriptions, and unit suffixes (`lanes`, `min`, `reboots`, `hours`, `errors`, `drops`, `ratio`, `kph`, etc.) across `es`, `fr`, and `el` with graceful backend fallback for custom SPI rules, multilingual search matching (localized + canonical DTC/ID), and wrapped multi-line parameter labels without mid-word ellipsis truncation next to `Default:` chips.

### Fixed

- **Server-Wide O(1) Neutron Alarm Count Under `Select all filtered alarms` (`EventTable.tsx`, `BulkAdjudicationGuardrails.cy.tsx`):** Fixed `selectedNeutronCount` under `allFilteredSelected` so `BulkAdjudicationDialog` queries the exact O(1) ConSys `/observations/count` for `neutronAlarm=true AND adjudicatedIdsCount=0` across all filtered pages (subtracting individually excluded Neutron rows and protecting excluded keys in `cacheEventBounded`) instead of counting only Page 0 rows.
- **UpSet Filter vs. Bulk Selection & Batch Adjudication Isolation (`EventTable.tsx`, `VehiclePassComparisonDialog.tsx`):** Scoped `EventTable` checkboxes, `Select all filtered`, `enumerateAllFiltered`, and `BulkAdjudicationDialog` truncation notices strictly to `upSetMatchedRows` when an UpSet filter is active (clearing selection when changing or closing the UpSet filter), and scoped `VehiclePassComparisonDialog` `openAlarmPasses`, `selectedPasses`, `Select all open alarms`, and `Batch Adjudicate` strictly to `displayedPassEntries` while pruning hidden pass keys on UpSet filter changes.
- **Dashboard Unread Reconciliation, Server-Paginated Sort/Filter Alignment & Vehicle Summary Accuracy (`EventTable.tsx`, `StatusTable.tsx`, `CustomToolbar.tsx`):** Included `canUseZeroQueryPage0VisibleCount` in the unread reconciliation `useEffect` (clearing stale `scopedUnreadReady` when widening from `<= 15`-row Page-0 windows without adding pagination `/count` calls), disabled misleading 15-row client-side column sorting/filtering on server-paginated grids (`StatusTable.tsx` and server-paged `EventTable.tsx` while preserving the server-backed `Newest first` / Priority toggle), and derived `distinctLanes` / `distinctNodes` in the Vehicle Search summary chip directly from `vehicleFilteredRows`.

### Changed

- **OSCAR 4.3.0 Release Metadata & What's New Synchronization:** Bumped `package.json` / `package-lock.json` version to `4.3.0`, bumped `CURRENT_WHATS_NEW_RELEASE_ID` to `'4.3.0'` with 4-language What's New highlights (`WhatsNewCatalog.ts`, `src/locales/{en,es,fr,el}.json`), and updated fallback version metadata in `SupportDiagnostics.ts`, `HelpDialog.tsx`, `UsersAccessManager.tsx`, `SystemUpdateCard.tsx`, and `README.md`.

## 4.2.0 (Ramen) - 2026-12-05

### Added & Improved

- **Operator Assessment & Multi-Port Oversight (`ORNL/oscar-viewer#101`, `ORNL/oscar#178`):** Added the Admin **Operator Oversight** panel (`OperatorOversightPanel.tsx`, `OperatorAssessmentApi.ts`) across `/national-view?tab=oversight` and `/users?tab=oversight` backed by compact monthly operator rollups, plus the streaming **`OPERATOR_ASSESSMENT`** report (`PDF`/`CSV`/`JSON`/`XLSX`), adjudication provenance badges (`AdjudicationMetadata.ts`), and bulk-adjudication guardrails enforcing mandatory written justification at `>= 5` alarms and explicit Neutron alarm confirmation (`BulkAdjudicationDialog.tsx`, `BulkAdjudicationGuardrails.cy.tsx`, `OperatorOversightPanel.cy.tsx`).
- **Instant Multi-Year Operational Analytics, Automated Post-Maintenance Verification & Cross-Site Fleet Benchmarking (`ORNL/oscar-viewer#102`, `ORNL/oscar#159`, `#160`, `#161`):**
  - Added sub-50 ms 1-year, 5-year, and 10-year **Operational Analytics** (`OperationalAnalyticsPanel.tsx`, `/national-view?tab=analytics`, `OperationalAnalyticsWidget.tsx` for `/dashboards`, and streaming **`OPERATIONAL_ANALYTICS`** reports across `PDF`/`CSV`/`JSON`/`XLSX`) covering traffic volume, alarm rates, 24×7 shift-staffing heatmaps, `99.x%` RPM/camera uptime SLAs, and `> 8 kph` transit speed compliance directly from persisted hourly rollups with zero DuckDB opens or SQL index growth.
  - Added **Automated Post-Maintenance Before/After Verification** (`PostMaintenanceVerificationBadge.tsx`, `PostMaintenanceVerification.cy.tsx`) computing 7-day pre-service vs. post-service telemetry deltas and verified outcome chips (`Improved`, `Unchanged — Escalate`, `Worsened — Escalate`, `Pending 7d Window`) across `/health?tab=issues`, `/lane-view` service annotations, and `SUBSYSTEM_HEALTH` maintenance reports.
  - Added **Cross-Site Equipment & Firmware Reliability Benchmarking** (`FleetBenchmarkPanel.tsx`, `FleetBenchmarkPanel.cy.tsx`) with a mandatory privacy redaction gate for strictly offline `oscar-fleet-health-export-*.json` aggregation alongside normalized federated live reliability roll-ups across `/national-view?tab=benchmark` and `/health?tab=fleet`.
- **Visual 20-Rule Predictive Maintenance Threshold Editor & Zero-SSH Host Administration Console (`ORNL/oscar-viewer#103`, `ORNL/oscar#177`):**
  - Added `DiagnosticsVisualRuleEditor.tsx` (`DiagnosticsVisualRuleEditor.cy.tsx`) in `/extensions?tab=diagnostics` rendering per-rule toggle switches and `[min, max]`-bounded numeric controls from `activeRuleCatalog` for all 20 built-in and custom diagnostic rules, saving upgrade-safe delta-only packs without hand-editing JSON.
  - Added the detached, zero-`docker.sock` **Zero-SSH Host Administration Console** (`HostAdminConsole.tsx`, `HostAdminApi.ts`, `HostAdminConsole.cy.tsx`) in `/health?tab=infrastructure` providing browser GUI parity for UPS policy & non-destructive dry-run, TLS Root CA `.crt` download & SAN refresh, cold-tier archive verify & Legal Retention Holds, Host Readiness (`host-check`), Host Health telemetry, redacted last-200-line container logs, read-only Sensor-LAN discovery, Zero-Trust Federation Hub enrollment, and CAS RPM Proxy status.

### Changed

- **OSCAR 4.2.0 (Ramen) Metadata, What's New & 4-Language Help/Glossary Synchronization:** Bumped `CURRENT_WHATS_NEW_RELEASE_ID` to `'4.2.0'` and prepended the 4-language (`en`, `es`, `fr`, `el`) `4.2.0 (Ramen)` release entry covering all 6 Milestone #12 capabilities (`WhatsNewCatalog.ts` + 20 `whatsNew420*` keys in `src/locales/{en,es,fr,el}.json`); updated `HelpDialog.tsx` (`OSCAR 4.2.0`) across all 4 locales with updated console page cards, `OPERATIONAL_ANALYTICS` & `OPERATOR_ASSESSMENT` report cards, and 6 new glossary entries; synchronized `4.2.0` fallback metadata (`SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `README.md`) and Cypress assertions (`TrainingSandboxCoach.cy.tsx`).
- **OSCAR 4.2.0 (Ramen) 40-Guide Video Catalog Integration (`VideoGuidesCatalog.ts`, `HelpDialog.tsx`, `WhatsNewCatalog.ts`):** Refreshed Video Guide `#37` (`71s`, Post-Maintenance Verification, NMT Handoff, Fleet Matrix, 20 Assessment Rules & 10-year Seasonal/YoY Stability) and added new Video Guides `#38` (Operator Assessment & Bulk Oversight, `44s`), `#39` (Multi-Year Operational Analytics & Cross-Site Fleet Benchmarking, `51.5s`), and `#40` (Visual 20-Rule Diagnostic Editor & Zero-SSH Host Administration, `57s`) across all 4 locales (`en`, `es`, `fr`, `el`) — bringing the bundled inline catalog to `40` captioned guides with contextual route/card/report/glossary wiring and What's New inline video triggers.

## 4.1.3 (Beignet) - 2026-12-05

### Added & Improved

- **Seasonal & Year-over-Year Analysis UI (`SeasonalYoyAnalysisCard`) & 4-Language `DIAG-GAMMA-SEASONAL` Localization (`ORNL/oscar-viewer#99`):** Added the `SeasonalYoyAnalysisCard` component inside `/lane-view` (`LaneLongTermHealthSection.tsx`, `SubsystemDiagnosticsApi.ts`, `SeasonalYoyHealth.cy.tsx`) backed by `GET /diagnostics/lanes/{uid}/seasonal-trend` with 4 KPI cards (`Annual Seasonal Swing`, `Same-Month YoY Drift`, `Afternoon vs. Pre-Dawn Shift`, `YoY Peak Within-Hour Fano` with a stationary within-hour 1 Hz Fano explainer), two chart/table views (`Baseline & Thermal` monthly quiet pre-dawn vs. peak afternoon gamma baseline with optional site peer median, and `YoY Fano & Table` within-hour 1 Hz Fano curves with 1.0 ideal Poisson / 1.6 advisory floor lines + matched same-month Year-over-Year comparison table), and graceful progress notices while clean monthly rollups accumulate. Added complete 4-language (`en`, `es`, `fr`, `el`) localization in `diagnosticsI18n.ts` and `src/locales/{en,es,fr,el}.json` for built-in Rule #20 (`DIAG-GAMMA-SEASONAL`) across all 4 trigger paths, tags, and Rapiscan/generic advisors.
- **Two-Phase Global Active Alarm Banner (`Watch Live` → Automatic `Inspect Alarm` → `/event-details`, `ORNL/oscar-viewer#98`):** Upgraded `GlobalActiveAlarmBanner.tsx`, `useGlobalAlarmStreamMonitor.tsx`, and `EventDataSlice.tsx` so active radiation alarms present **Watch Live: `<lane>`** (`/lane-view`) while an alarm is in progress and automatically transition to **Inspect Alarm: `<lane>`** (`/event-details`) as soon as the occupancy alarm event becomes available—pre-seeding Redux event state for instant inspection even before the persisted ConSys observation ID finishes resolving—with full 4-language (`en`, `es`, `fr`, `el`) localization (`globalAlarmOpenEvent`).

### Changed

- **OSCAR 4.1.3 (Beignet) Metadata, What's New & Help Synchronization:** Synchronized `4.1.3` version labels, What's New release highlights (`WhatsNewCatalog.ts` + 4-language `whatsNew413*` locale keys in `src/locales/{en,es,fr,el}.json`), Operator Help dialog titles (`HelpDialog.tsx`), fallback metadata (`SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `README.md`), and Cypress component assertions (`TrainingSandboxCoach.cy.tsx`).

## 4.1.2 (Beignet) 2026-12-04

### Added & Improved

- **Runtime Extension Domain #8 — Predictive Maintenance Rules & Advisors (`RuntimeExtensionsApi.ts`, `RuntimeExtensionsManager.tsx`, `RuntimeExtensionsManager.css`, `AssessmentRulesPanel.tsx`, `RuntimeExtensionsManager.cy.tsx`):** Added Tab #8 (`Predictive Maintenance` / `Mantenimiento predictivo` / `Maintenance prédictive` / `Προβλεπτική Συντήρηση`) on `/extensions` with full 4-language (`en`, `es`, `fr`, `el`) copy parity and `?tab=<domain>` query-parameter deep-linking (`/extensions?tab=diagnostics`). Displays `SHIPPED DEFAULT ACTIVE` vs. `CUSTOM OVERRIDE (UPGRADE-SAFE)` status badges, package kind chips (`json-pack` / `spi-jar` / `hybrid-zip`), SHA-256 fingerprint, a 4-card KPI grid (Active Assessment Rules built-in + custom, Active Equipment Advisors built-in + custom, Threshold Overrides, Disabled Rules), custom rule/advisor/override/disabled ID chip lists, drag-and-drop upload for `.json` / `.jar` / `.zip` packages persisted upgrade-safe under `/var/lib/oscar/extensions/diagnostics/`, starter pack download (`/templates/diagnostics-pack.json`), active config export (`/diagnostics/export`), direct link to `/health?tab=issues`, and native-dialog confirmed Reset to Shipped Default (`/diagnostics/action`). Added a localized **Manage Rule Packs & Plugins in Extensions** shortcut link inside the `Assessment Rules & Advisors` accordion (`AssessmentRulesPanel.tsx`) routing straight to `/extensions?tab=diagnostics`.
- **ISA-101 High-Performance HMI Refinements (`/lane-view`, `LaneLongTermHealthSection.tsx`, `DiurnalClockHeatmap.tsx`, `GlobalActiveAlarmBanner.tsx`):** Moved `<LaneLongTermHealthSection>` below the Events / Faults table on `/lane-view` with Check Engine Light progressive disclosure (zero clutter above Events when nominal, compact single-row `lane-check-engine-banner` with `View Trends` and `Status of Health` links when active `MAINTENANCE`/`CRITICAL` issues exist, and 1-line collapsed `Long-Term Subsystem Health: Nominal (30d)` bar when nominal that auto-expands on degraded lanes); replaced the default UTC Diurnal Heatmap with a local-time 24-hour Average Day Profile SVG chart featuring a `Local (<TZ>) | UTC` toggle, plain-language conclusion pill, `±10%` Normal Band, Day-to-Day Spread ribbon, and collapsed-by-default `Advanced: Day-by-Day Matrix` `<details>`; and clarified the global active-alarm banner with `Watch Live: <lane>` plus a companion scoped `Alarm Queue` (`/`) button across all 4 locales (`en`, `es`, `fr`, `el`).
- **In-UI Help, What's New & Training Academy Sync (`HelpDialog.tsx`, `WhatsNewCatalog.ts`, `supervisorLabs.ts`, `administratorLabs.ts`):** Added the `4.1.2 (Beignet)` What's New entry for Domain #8 Predictive Maintenance Extensions across all 4 locales, updated `HelpDialog.tsx` (`/extensions` page card and Runtime Extensions / Assessment Rules & Advisors glossary entries across `en`/`es`/`fr`/`el`), and enriched Supervisor Lab `2.6` (`sup-health`) and Administrator Lab `3.5` (`adm-4`) with Predictive Maintenance rule-pack & SPI plugin workflows while maintaining the 23-lab curriculum structure (`8` Operator / `6` Supervisor / `9` Administrator).

### Changed

- **OSCAR 4.1.2 (Beignet) Metadata Synchronization:** Synchronized `4.1.2` version labels and fallback metadata across `changelog.md`, `README.md`, `HelpDialog.tsx`, `WhatsNewCatalog.ts`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `src/locales/{en,es,fr,el}.json`, and Cypress component specs.

## 4.1.1 (Beignet) 2026-12-04

### Added & Improved

- **NMT Maintenance Handoff — Ed25519 Signed QR/JSON/CSV Export & Closed-Loop Service Receipt Import (`MaintenanceHandoff.ts`, `MaintenanceHandoffDialog.tsx`, `SubsystemDiagnosticsConsole.tsx`, `MaintenanceHandoff.cy.tsx`):** Added offline Maintenance Handoff (NMT) workflow on **Status of Health (`/health?tab=issues`)** via a calm **Maintenance Handoff (NMT)** toolbar button and **Export Selected Handoff** inside the sticky Bulk Triage bar across all 4 locales (`en`, `es`, `fr`, `el`). Supports scope selection (`Active + Deferred`, `Active Only`, `Selected Issues Only`), module-aligned multi-frame QR rendering (`OSCAR-MH:1:`) with Play/Pause, Prev/Next Frame, Frame `1 / N` chip, and `1.0s`/`1.5s`/`2.5s` cycling speed controls, Ed25519 signature fingerprint and Training Sandbox watermark badges, 1-click `.json`, `.csv`, `.pem` downloads and QR frame copy, plus closed-loop NMT Service Receipt import (`OSCAR-SR:1:` multi-frame webcam QR reassembly via `QrFrameCollector`, `.json`/`.txt` upload, or pasted text) with mandatory `dryRun: true` preview table, duplicate-import protection, and automatic `/health` refresh on confirmation.
- **Predictive Subsystem Health & Bulk Maintenance Triage Training Academy Lab (`supervisorLabs.ts`, `operatorLabs.ts`, `TrainingCurriculum.ts`, `VideoGuidesCatalog.ts`):** Added dedicated Supervisor Lab `2.6` (`sup-health`, linked to `62-predictive-subsystem-health-issues.png` and Video Guide `#37`) across all 4 locales (`en`, `es`, `fr`, `el`) covering the 4-card `/health` posture strip (`Live Lanes`, `Maintenance Issues`, `Fleet & Mobile`, `Host & Power`), issue grouping (`Flat`, `By Issue Type`, `By Lane`), plain-language localized diagnostics with subtle technical code footer chips, sticky **Bulk Triage** controls (`Defer to Maintenance`, `Snooze`, `Dismiss at Baseline`, `Resolve`, `Reopen`, shared note, and grouped per-target service annotations), 14-day **Fleet Health Matrix** + `/lane-view` Trend Drawer, and **Host, Power & Rules** + privacy-checked **Fleet Reliability Export** (bringing the Training Academy curriculum to `23` labs across `3` tracks). Added a 4-locale Maintenance Issues quick-guidance step to Operator Lab `1.2` (`op-1`).
- **In-UI Help & What's New Bulk-Triage & 4-Language Diagnostics Sync (`HelpDialog.tsx`, `WhatsNewCatalog.ts`):** Updated `Status of Health (/health)` and the `Maintenance Indicators (19 Built-In) & Smart Re-Arming` glossary across all 4 locales to document **Bulk Multi-Select Maintenance Triage** and **Universal 4-Language Maintenance Diagnostics**, updated the video guide summary to all `37` captioned recordings (refreshed manual/video visual sync), and added the `4.1.1 (Beignet)` highlight entry to `WhatsNewCatalog.ts`.
- **Repository Security Workflow Integration (`#79`):** Integrated GitHub Actions **CodeQL Advanced** (`javascript-typescript` & `actions`), **Dependency Review**, and Dependabot security automation into the repository CI pipeline.

### Fixed

- **Multi-Condition Maintenance Telemetry Trigger-Flag Gating (`diagnosticsI18n.ts`):** Gated localized observed telemetry, possible causes, and recommended checks across multi-condition built-in indicators (`DIAG-HOST-STORAGE-THERMAL`, `DIAG-CAM-OPTICS-OCR`, `DIAG-NET-CORRELATED-DROP`, `DIAG-MOBILE-STAB-BATT`, `DIAG-OCC-SPEED-ANOMALY`, `DIAG-CONFIG-OR-REBOOT`, `DIAG-UPS-POWER-QUALITY`, and `DIAG-GAMMA-HV-SHORT`) strictly on explicit backend boolean trigger flags (`triggerActive`), preventing healthy contextual metrics (such as `54.1%` disk usage, `0.2 h` backup age, `803 d` TLS expiry, or `0` camera drops) from rendering as false secondary fault clauses.

### Changed

- **OSCAR 4.1.1 (Beignet) Metadata Synchronization:** Synchronized `4.1.1` version labels and fallback metadata across `HelpDialog.tsx`, `WhatsNewCatalog.ts`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `README.md`, `changelog.md`, and `TrainingSandboxCoach.cy.tsx`.

## 4.1.0

### Added & Improved

- **Predictive Subsystem Health ("Long-Term Status of Health") (`/health`, `/dashboards`, `/national-view`):** Added an evidence-first diagnostic console (`SubsystemDiagnosticsConsole.tsx`, `SubsystemDiagnosticsApi.ts`) surfacing 19 built-in maintenance indicators across radiation detectors, lane motion, camera optics/OCR, mobile detectors, host health, and operational stability. Indicator cards separate observed telemetry, possible causes, recommended checks, and reachback notes, with domain filtering (`All`, `Detectors & Lanes`, `Network & Integrations`, `Host & Storage`), rainfall washout context notices, correlated multi-lane outage grouping (`CorrelatedOutageCard.tsx`), Snooze (`24h`/`7d`/`30d`), Dismiss at Current Baseline with Smart Re-Arming, Resolve/Reopen actions, an opt-in `Subsystem Maintenance` custom dashboard widget (`SubsystemMaintenanceWidget.tsx`), and **Active Maintenance** / **Offline Subsystems** rollups on `/national-view` (`NationalStatsTable.tsx`).
- **Collapsed Dashboard Exception Strip (`/`):** Defaulted `DEFAULT_DASHBOARD_WIDGET_VISIBILITY.laneStatus` to collapsed (`false`) so the Active Alarm Table sits immediately above the fold on 50-lane portals, replaced by `CollapsedLaneExceptionStrip.tsx` showing only non-zero issue pills (`Cameras down`, `RPMs offline`, `Tampers active`, `Maintenance`) with quick-jump popovers or an `All subsystems nominal` badge and 1-click expand (preserving existing user `localStorage` overrides).
- **50-Lane Fleet Health Matrix & Lane Trend Drawer (`/health`, `/lane-view`):** Added an interactive 14-day / 30-day color- and symbol-coded Fleet Health Matrix (`FleetHealthMatrixHeatmap.tsx`) with direct `/lane-view?name=...` drilldowns, plus a collapsible **Long-Term Baseline & Diagnostics** drawer (`LaneLongTermHealthSection.tsx`) offering `7d`/`30d`/`90d` Hourly Baseline vs. Site Peer Envelope charts (`p25–p75` ribbon, `p50` median, per-channel `g1–g4` / `n1–n4` toggles), UTC Diurnal Clock Heatmap (`DiurnalClockHeatmap.tsx`), Event Burst Barcode (`EventBurstBarcode.tsx`), and **Log Maintenance Action** service markers.
- **Assessment Rules & Advisors Panel & Historical Rollup Backfill Banner (`/health`):** Added the collapsible read-only **Assessment Rules & Advisors** SPI introspection panel (`AssessmentRulesPanel.tsx`) showing all registered built-in and plugin Layer 1 `SubsystemAssessmentRule` rules (version, source, status, priority, target DTC, effective thresholds) plus Layer 2 `EquipmentDiagnosticAdvisor` packs and rule provenance tags on indicator cards. Added `HistoricalBackfillBanner.tsx` to display newest-first background archive indexing progress (populating recent 90-day diagnostics first without impacting live lane monitoring) alongside administrator Pause, Resume, Retry, and Rebuild Historical Rollups controls.
- **Mobile & Host Hardware Health Panels (`/health`):** Added `MobileHealthStrip.tsx` for roving spectroscopic units (runtime & battery decay, cold-start stabilization, `K-40` peak drift, FWHM resolution, RTC skew, GPS loss — omitting bogus lane links and unknown firmware labels) and read-only `HostHardwareHealthCard.tsx` (NVMe SMART wear/spare, CPU thermal throttling, disk forecast, verified backup age, NIC link speed, NTP offset, and TLS days remaining).
- **Streaming `SUBSYSTEM_HEALTH` Report (`/report`) & Air-Gap-Safe Fleet Reliability Export (`/health`):** Added the **Subsystem Health & Maintenance History** (`SUBSYSTEM_HEALTH`) report type across `PDF`, `CSV`, `JSON`, and `Excel (.xlsx)` (`ReportTypeSelector.tsx`, `Report.tsx`), plus administrator-only **Fleet Reliability Export** (`FleetReliabilityExportDialog.tsx`) with an explicit allowlist/denylist privacy checklist and mandatory read-only JSON preview before download.

### Changed

- **OSCAR 4.1.0 Help, What's New, Localized UI Strings & Version Metadata:** Bumped `CURRENT_WHATS_NEW_RELEASE_ID` to `'4.1.0'` and added localized (`en`, `es`, `fr`, `el`) `4.1.0` highlights to `WhatsNewCatalog.ts`; expanded `HelpDialog.tsx` (`OSCAR 4.1.0`) with `SUBSYSTEM_HEALTH` reporting and 6 plain-language glossary entries for Predictive Subsystem Health, Collapsed Dashboard Exception Strip, 19 Built-In Maintenance Indicators & Smart Re-Arming, Assessment Rules & Advisors, Historical Rollup Backfill, and Fleet Reliability Export; synchronized `4.1.0` fallback labels in `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `README.md`, `src/locales/{en,es,fr,el}.json`, `supervisorLabs.ts`, `administratorLabs.ts`, and `TrainingSandboxCoach.cy.tsx`.

## 4.0.4 (Beignet)

### Added & Improved

- **Year-10 Cap-Transparency Banners & Streaming Report Support:** Added localized (`en`, `es`, `fr`, `el`) cap/truncation notice banners across **Reports (`/report`)** (surfacing global `10,000`-row PDF detail cap with full untruncated CSV/JSON/XLSX guidance), **Runtime Extensions -> Cargo UFF (`/extensions`)** (surfacing sharded index `truncated` warnings and `X-OSCAR-Object-Size` safety limits), **Cargo UFF SMB Picker**, **Event Log**, **Bulk Adjudication**, **Daily File Table**, and **Alarm Stats Widget** (`TruncationAndScopedViewsUi.cy.tsx`, `CargoUffIntegration.cy.tsx`, `RuntimeExtensionsManager.cy.tsx`).

### Fixed

- **National View Empty-Cache Fallback & Error Toast Stability (`src/app/national-view/page.tsx`):** Guarded empty `siteStatistics` observation caches so `/national-view` automatically falls back to live `executeStatisticsCommand` instead of throwing `TypeError`, and removed nested `<Snackbar>` wrappers that prematurely dismissed error banners (`NationalViewAsync.cy.tsx`).
- **Service Worker Registration Null-Guard (`src/app/_components/Navbar.tsx`):** Null-guarded `registration` returned by `navigator.serviceWorker.register('/sw.js')` so strict browser policies blocking service workers emit zero console errors.
- Synchronized **OSCAR 4.0.4 (Beignet)** fallback version labels in `HelpDialog.tsx`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `WhatsNewCatalog.ts`, and `TrainingSandboxCoach.cy.tsx`.

## 4.0.3 (Beignet)

- Bumped locked transitive dev dependency `cross-spawn` `7.0.6 -> 7.1.0` (`GHSA-ghv9-86vm-4v8m`, `0` npm audit vulnerabilities, `ORNL/oscar-viewer#65`).
- Synchronized **OSCAR 4.0.3 (Beignet)** fallback version labels in `HelpDialog.tsx`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `WhatsNewCatalog.ts`, and `TrainingSandboxCoach.cy.tsx`.

## 4.0.2 (Beignet)

### Security & Hardening

- Hardened password-change CSRF and SSO isolation, hiding local password-change controls for OIDC/Zero-Trust tunnel users (`H-1`).
- Eliminated DOM `innerHTML` sinks and escaped Leaflet offline map labels/attributions (`H-7`).
- Bounded client-side Cargo UFF decompression (`L-3`), enforced `Secure` cookie flags, added `M-1` client diagnostic redaction, and tightened URL/CSV/storage hygiene.
- Added [`resolveFetchCredentials`](src/lib/data/osh/FetchCredentials.ts) and pinned `ORNL/osh-js` (`3a1521b6`) so cross-origin Mode 2 `Authorization: Bearer`/`Basic` requests use `credentials: 'same-origin'` for full compatibility with hardened wildcard CORS (`H-8`).

### Changed

- Synchronized **OSCAR 4.0.2 (Beignet)** fallback version labels in `HelpDialog.tsx`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, `WhatsNewCatalog.ts`, and `TrainingSandboxCoach.cy.tsx`.

## 4.0.1 (Beignet)

### Added

- Added 1-click **Federation Hub Control Center** deep-links from **Users & Access -> Users & Roles** (`#users`) and **System Update** (`#updates`, `#sites`, `#users`) across all 4 locales (`en`, `es`, `fr`, `el`) when an external Hub URL is configured (`ORNL/oscar-viewer#62`), keeping shortcuts completely hidden on offline air-gapped deployments.
- Registered **Video Guide #35** (*Deploy, Connect & Manage the Zero-Trust Federation Hub*) across all 4 locales in `VideoGuidesCatalog.ts` and `WhatsNewCatalog.ts` (`ORNL/oscar-viewer#61`).
- Added Android 11–17 Passkey CA certificate import UX, Training Sandbox Extend `+2h`, and **What's New** release highlights modal (`ORNL/oscar-viewer#59`).

### Changed

- Migrated Zero-Trust Tunnel SSO self-heal and UI copy from Octelium to the self-hosted **Headscale + Tailscale WireGuard + Caddy + Authentik** stack (`X-Authentik-Username`, `X-Authentik-Groups`) (`ORNL/oscar-viewer#60`).
- Synchronized **OSCAR 4.0.1 (Beignet)** fallback version labels in `HelpDialog.tsx`, `SupportDiagnostics.ts`, `SystemUpdateCard.tsx`, `UsersAccessManager.tsx`, and `WhatsNewCatalog.ts`.

## 4.0.0 (Beignet)

### Added

- Added 1-click **Download HTTPS Certificate (`.crt`)** card (`TlsCertificateTrustCard.tsx`, `GatewayTlsApi.ts`, `TlsCertificateTrustCard.cy.tsx`) with SHA-256 fingerprint, full-chain link, mobile CA guidance, and expandable 5-OS import instructions (**Android, iOS/iPadOS, Windows, macOS, Linux**) inside both **Users & Access -> My Account & Passkeys** (`UsersAccessManager.tsx`) and **Help (`?`) -> Manual & Video Guides** (`HelpDialog.tsx`) across all 4 locales (`en`, `es`, `fr`, `el`).
- Added explicit opt-in **Release Channel** selector (**Production (Stable — Latest)** default vs. **Development (Pre-release — Opt-in)**) in [`SystemUpdateCard.tsx`](src/app/_components/update/SystemUpdateCard.tsx) across all 4 locales (`en`, `es`, `fr`, `el`), complete with amber **Dev Pre-release** badges, channel warning notices, confirmation pre-release warnings, `POST /sensorhub/oscar/system-update/channel` API wiring (`SystemUpdateApi.ts`), and Cypress component test coverage (`SystemUpdateCard.cy.tsx`).
- Added silent live-journal fallback in `DailyFileMessage.tsx` (`/buckets/dailyfiles/dailyfile-slice`) for live-only `dailyFile` mode (`0` PostgreSQL/Parquet rows while preserving live MQTT and live-today journal history).

### Changed

- Synchronized **OSCAR 4.0.0 (Beignet)** clean-start baseline across operator quick-guide titles (`HelpDialog.tsx`), support-bundle fallback metadata (`SupportDiagnostics.ts`), System Update fallback version & Ubuntu 24.04/26.04 Dual-LTS guidance (`SystemUpdateCard.tsx`), Video Guide catalog entries (`VideoGuidesCatalog.ts`), hardware-replacement recovery checklist (`UsersAccessManager.tsx`), and Cypress component tests (`TrainingSandboxCoach.cy.tsx`, `SystemUpdateCard.cy.tsx`).
- Removed 23 unused direct npm dependencies (`278` locked packages including Cesium, OpenLayers, Ant Design, styled-components, FontAwesome, and Babel; Leaflet + Protomaps PMTiles sole map stack), unlocked Next.js 16 Rust SWC compilation (`5.3×` faster builds), collapsed the 50-lane startup HTTP waterfall (`53–103 -> 2` requests), raised `useLaneHealth` batching (`10 -> 50`) with `visibilityState` polling guards, and enabled strict TypeScript builds (`ignoreBuildErrors: false`).
- Updated in-UI Parquet Cold Tier & System Update guidance to reflect OSCAR `4.0.0 (Beignet)` (single-pass streaming archive activation, WGS-84 spatial catalog envelopes, native PostgreSQL 19 versioned `PGDATA` with side-by-side major upgrades, and continual in-place `4.0.0 -> 4.x -> 5.x` upgrades).

## 3.12.2

### Added

- Surfaced conditional gateway TLS certificate expiration warning banner on **Status of Health (`/health`)** across all 4 locales (`en`, `es`, `fr`, `el`) powered by `GET /sensorhub/oscar/diagnostics/tls-status` (`ORNL/oscar-viewer#56`).

### Changed

- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.12.2`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.12.2**.

## 3.12.1

### Changed

- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.12.1`), Video Guide `#31` summary asset names (noting the printable local Technician Handover One-Sheet PDF), and hardware-replacement recovery checklist references with **OSCAR 3.12.1**.

## 3.12.0

### Added

- Integrated **Mobile Radiation Detectors (`RS-350` Backpack & `Kromek D5` Walker)** (`ORNL/oscar-viewer#50`, co-authored with `@mjd948`): live roving markers, bounded `<= 24 h` GPS patrol breadcrumb trails and spectroscopic alarm popups on **Map (`/map`)**, mobile detector summary card, live GPS/gamma/neutron waveforms, `1,024`-channel spectra, and RS-350 operational status indicators in **Lane View (`/lane-view`)**.
- Integrated opt-in **Custom Widget Dashboards (`/dashboards`)** (`ORNL/oscar-viewer#49`, co-authored with `@mjd948`) powered by `react-grid-layout` with starter templates (`Multi-Lane Wallboard`, `Alarm & Map Overview`), persistent global `<AlarmAudio />` across route transitions, per-page browser stability guardrails (`<= 4` live video widgets and `<= 6` live chart widgets), Operational View scoping, and validated JSON layout import/export (`<= 512 KiB`).
- Added Training Sandbox labs and `VideoGuidesCatalog` entries (`en`, `es`, `fr`, `el`) for Video Guides `#32` (`32-custom-widget-dashboards`) and `#33` (`33-mobile-radiation-detectors`), and wired federated peer nodes into multi-pass Vehicle Search with `90 s` cold-archive timeout and bounded single retry on transient `HTTP 5xx`.

### Changed

- Hardened Dashboard and Event Log pagination (`EventTableRequests.ts`, `EventTable.tsx`): coalesced identical `/observations/count` queries and reused settled counts across sort toggles, preserved `limit = 15` on Page 0 while seeding Page 1 from non-exhausted Page-0 heads, deferred disjoint priority bucket-count prewarm until `page >= 2`, restored SQL-backed priority bucket prewarm for $O(1)$ backward pagination, and increased the rapid-click debounce window to `200 ms` (`0` extra count calls on Dashboard Next Page).
- Updated `HelpDialog.tsx` Parquet Cold Tier glossary across `en`, `es`, `fr`, and `el` for OSCAR 3.12.0 Option A split-at-export (`RAW_TELEMETRY` + event-only `MONTHLY_EVENTS` compaction), and synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.12.0`), Video Guide `#31` asset names, and hardware-replacement checklist references with **OSCAR 3.12.0**.
- Updated `AGENTS.md` to document bounded mobile patrol-track replay, custom-dashboard widget concurrency caps, and `StatusTable` summary counter lockstep.

### Fixed

- Preserved trailing slashes on internal routes for zero-reload static RSC navigation, stabilized `AdjudicationDetail` vehicle-search dependencies, preserved dirty WebRelay draft inputs during background refreshes, keyed mobile-detector alarm refresh on scalar stream signatures rather than raw `laneMap` object references, honored positionally coerced ISO 6346 check digits for single-frame OCR auto-fill, and resolved strict `tsc --noEmit` callback types (`ORNL/oscar-viewer#44`, `#46`).

## 3.11.15

### Changed

- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.15`), Video Guide `#31` summary asset names, `AGENTS.md` baseline references, and hardware-replacement recovery checklist references with **OSCAR 3.11.15**.

## 3.11.14

### Fixed

- Updated `UsersAccessManager.tsx` so issuing a second temporary-password enrollment invite while the onboarding banner is already open updates the rendered one-time QR code and link to the newest invite immediately.
- Added `30 s` detector-silence liveness verification in `useLaneHealth.ts` (`deriveDeviceLiveness`) across portal (`gammaCounts` / `neutronCounts`) and mobile (`LiveDriverLocationOutput` / Kromek D5 radiometric status) heartbeat streams while preserving `"unknown"` (`Waiting`) on zero-observation streams and compensating for workstation/server NTP clock drift (`> 2 s`) via HTTP `Date` response headers.
- Switched `WebIdAnalysis.tsx` to `resultTime`-bounded CQL `occupancyObsId` lookups (with post-occupancy secondary-inspection fallback and `exactFilterSucceeded` short-circuiting so `0`-WebID occupancies never fall through to 2,500-row stream scans).
- Disabled `hls.js` Web Worker transmuxing (`enableWorker: false`) in `HLSVideoComponent.tsx` for deterministic static-export CSP playback and added `[5 s, 15 s, 30 s, 60 s]` automatic retry backoff after terminal HLS playback errors.

### Changed

- Added `AGENTS.md`, `CLAUDE.md`, and `.github/PULL_REQUEST_TEMPLATE.md` documenting canonical operator routes, safety-critical global `AlarmAudio` invariants, bounded ConSys/DuckDB concurrency rules, and `v3.12.0` blueprints (`MobileDetectorSystem` UI and opt-in `/dashboards`).
- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.14`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.11.14**.

## 3.11.13

### Fixed

- Gated `prewarmBucketCounts` on `countSettledRef.current` in `EventTableRequests.ts` (and incremented `prefetchEpoch` when `refreshCounts()` settles) so applying a selective Event Log filter never fans out premature per-bucket `/observations/count` queries using the prior unfiltered `rowCount` (`1.8M` rows) before the active filter's total count has resolved, eliminating background DuckDB `cold-cql-count` contention when operators immediately toggle `Priority` ↔ `Newest first`.

### Changed

- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.13`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.11.13**.

## 3.11.12

### Fixed

- Extended `buildEventBoundedPhenomenonTime` (`[start - 2s, end + 5s]`) across all unhydrated live observation ID lookup callers (`EventLookup.ts`, `SharedOccupancy.ts`, `BulkAdjudication.ts`, `EventPreview.tsx`, `AdjudicationDetail.tsx`) so live MQTT alarm lookups evaluate strictly against hot PostgreSQL storage (`0` Cold Parquet DuckDB sessions).

### Changed

- Simplified `EventTableRequests.ts` (`-122` net lines) by removing the redundant client-side `visitedPagesCacheRef` / `navigationDirectionRef` cache layer once `FederatedObsStore` offset pushdown and `OscarTieredObsStore` shallow-offset non-cold completeness (`offset = 15..270`) were resolved on the backend, relying cleanly on `disjointPriorityPlans` + `120 ms` settled rapid-click debounce + `AbortController` while retaining live MQTT `invalidatePrefetch()` suppression (`EventTable.tsx`).
- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.12`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.11.12**.

## 3.11.11

### Fixed

- Fixed Event Log (`/event-log`) and Event Table pagination failures under multi-lane live MQTT traffic where repeatedly pressing `Previous (<)` stalled and returned `HTTP 503` (`DuckDB session capacity is busy for operation cold-query`):
  - Attached bounded `phenomenonTime` (`[start - 2s, end + 5s]`) to exact `startTime` / `endTime` observation lookups (`EventLookup.ts`, `SharedOccupancy.ts`, `BulkAdjudication.ts`, `EventPreview.tsx`, `AdjudicationDetail.tsx`) so `OscarTieredObsStore` prunes Cold Parquet and evaluates only PostgreSQL hot storage.
  - Suppressed background `resolveIdentityAndNotify` polling on historical pages (`page >= 1`) when browser notifications are inactive (`EventTable.tsx`).
  - Added a bounded 64-page visited-page LRU cache (`0 ms` render with zero server queries on visited `Previous` / `Next` clicks), directional `page - 1` backward prefetch, abort-aware `HTTP 502/503/504` backoff retries, `250 ms` rapid-click debounce coalescing, and non-destructive row preservation on fetch failure (`EventTableRequests.ts`).

### Changed

- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.11`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.11.11**.

## 3.11.10

### Fixed

- Fixed Scoped View dropdown (`DataSourceContext.tsx`, `Node.ts`, `Navbar.tsx`, `TrainingCoachDock.tsx`) retaining the cached initial `north-gate`-only Operational View catalog when switching from **Operator Track** to **Supervisor Track** (or adding/removing lanes in **Administrator Track**) inside the Hands-On Training Sandbox—`south-gate` now appears immediately without refreshing the browser.

### Changed

- Standardized password input `minLength` (`14`) and localized labels/descriptions (`14+` characters across `en`, `es`, `fr`, `el`) on `/users` (`UsersAccessManager.tsx`) to match `OscarIdentityStore.validateNewPassword` and `oscar init`.
- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.10`), Video Guide `#31` summary asset names, and hardware-replacement recovery checklist references with **OSCAR 3.11.10**.

## 3.11.9

### Changed

- Added Video Guides **#30** (`30-zero-login-github-system-update`, contextual on `/users`) and **#31** (`31-bare-metal-autoinstall-usb-creator`) with 4-language (`en`, `es`, `fr`, `el`) WebVTT closed-caption tracks (`31` bundled guides / `248` subtitle files total).
- Synchronized operator quick-guide titles, support-bundle fallback metadata, System Update fallback version (`3.11.9`), and hardware-replacement recovery checklist references with **OSCAR 3.11.9** (`oscar-3.11.9.zip` and standalone `oscar-3.11.9-autoinstall-usb-creator.zip`).

## 3.11.8

### Added

- Added **Zero-Login GitHub & Offline Bundle System Update Console** (`SystemUpdateApi.ts`, `SystemUpdateCard.tsx`, `SystemUpdateDialog.css`, `UsersAccessManager.tsx` `/users?tab=update`, `HelpDialog.tsx` across `en`, `es`, `fr`, `el`): allows Administrators to check public `ORNL/oscar` GitHub Releases anonymously without any GitHub account or token, inspect release notes and expected SHA-256 digests, upload offline/air-gapped `oscar-<version>.zip` bundles, confirm upgrades inside a native `<dialog>` modal (`showModal()`, safe `Cancel` focus), monitor live host-agent stages via a native `<progress>` bar and polite `role="status"` live region across container cutover (`502`/`503` reconnect handling), and reload onto the verified release (or inspect automatic rollback diagnostics).
- Added **Destination-Aware Training Sandbox Action Navigation, Live Occupancy Transit Feedback & Loopback `WebRelay-Quad` Lab (`3.5`)** (`TrainingCoachDock.tsx`, `TrainingCurriculum.ts`, `TrainingSandboxApi.ts`, `EventTable.tsx`, `HealthPage.tsx` across `en`, `es`, `fr`, `el`):
  - Selecting any Lab chip, Track tab, or the new **`Next Lab (<badge>) ->`** button inside `:8444` automatically opens `lab.route` so trainees are always on the matching page before clicking an action.
  - Clicking **Inject NORM (`Code 9999`)**, **Inject Extended Occupancy (`Code 9998`)**, or **Inject Clean Pass** automatically navigates to **Events (`/event-log`)**, displays live occupancy transit progress while `busyOccupancy` is active, resets pagination to `page 0`, enables the **`Adjudication Code`** column by default on `/event-log`, renders **`Code 9998`** alongside **`Code 9999`** badges, and explains why automated non-threat dispositions appear in `/event-log` while remaining suppressed from the active Dashboard (`/`) threat queue.
  - Clicking **Fault: Gamma High**, **Fault: Tamper**, **Clear Faults**, or Lab `3.5`'s new **Stage `DemoLane01` + Loopback WebRelay (`127.0.0.1:10180`)** automatically navigates to **Status of Health (`/health`)** and reconciles `WebRelay (AUTO) · Online` chips immediately; off-page **Highlight Control** actions also navigate to `lab.route` before applying the spotlight ring.
- Re-synchronized `VideoGuidesCatalog.ts` with all **29 human-paced `1080p` `30 fps` CFR workflow video guides** and their 232 4-language (`en`, `es`, `fr`, `el`) `.vtt` / `.srt` caption files (smooth cursor glide, pre-click hover preview ring, human typing cadence, `<= 115 WPM` narration pacing, and `>= 4.5 s` post-action steady screen holds).

### Fixed

- Eliminated unused cross-route `<link rel="preload" as="style">` console warnings in Chromium/Chrome by disabling automatic RSC route prefetching (`prefetch={false}`) across the 11 left-navigation `<Link>` items and account button in `Navbar.tsx`.
- Updated operator help titles, glossary entries (adding `Side-by-Side CAS RPM Edge Proxy`), support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.8` (`oscar-3.11.8.zip`).

## 3.11.7

### Added

- Added **Adjacent Next-Page (`page + 1`) Background Prefetch & In-Flight Promise Reuse** (`useAbortableEventQueries` in `EventTableRequests.ts`, `EventTable.tsx`): as soon as the active page finishes rendering and additional rows exist (`rowCount > (page + 1) * pageSize`), prefetches `page + 1` in the background using the exact query key (filters, node scope, operational view, sort mode, temporal window, and cutoff timestamp) with zero `/observations/count` calls, reuses resolved or in-flight prefetch promises on **Next page** clicks to keep 50-lane Dashboard pagination well within the `1,500 ms` SLO, and invalidates stale prefetches immediately on filter/sort/view/node changes, adjudications, manual retries, or live matching alarm arrivals.
- Added **4-Language (`en`, `es`, `fr`, `el`) WebVTT Closed-Caption `<track>` Synchronization** across all 29 bundled how-to video guides (`VideoGuidesCatalog.ts`, `HelpDialog.tsx`, `TrainingCoachDock.tsx`), rendering `English`, `Español`, `Français`, and `Ελληνικά` caption tracks with live `HTMLMediaElement.textTracks` mode synchronization whenever the UI language changes.
- Added **Platform-Wide Visual Symbol Introductions & 1-Click Icon Spotlights** (`PlatformIcons.tsx`, `Navbar.tsx`, `LanguageSelector.tsx`, `TrainingCurriculum.ts`, `TrainingCoachDock.tsx`, `HelpDialog.tsx`, and console page headers): pairs every left-drawer route and top-bar tool with deterministic `data-testid` spotlight targets, inline `{{icon:...}}` MUI symbol badges plus plain-language symbol descriptions across all 13 Training Coach labs and all 11 localized `Help (?)` Console Page cards (`en`, `es`, `fr`, `el`), and contextual **Highlight Icon** buttons (including **Highlight Status of Health Icon** on Lab `1.1`).

### Changed

- Upgraded GitHub Actions workflow steps (`.github/workflows/gradle_build.yml`) to Node 24-ready `actions/checkout@v5` and `actions/setup-node@v5`, and updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.7` (`oscar-3.11.7.zip`).

## 3.11.6

### Added

- Added **Zero-Refresh Live Training Sandbox Reactivity** across both host lifecycle actions (`TrainingSandboxLauncherCard.tsx`, `TrainingCoachDock.tsx` live `2.5 s` polling with `cache: "no-store"` across `start`, `stop`, and `reset`) and all in-sandbox training controls (`TrainingSandboxApi.ts`, `useLaneHealth.ts`, `EventTable.tsx`, `DataSourceContext.tsx`, `Navbar.tsx`): clicking `Clear Faults`, `Fault: Gamma High`, `Fault: Tamper`, occupancy/alarm scenario injections, track staging/reset, or closing Split-Pane `/sensorhub/admin` now reconciles `/health`, the Priority Alarm Queue (`/`), `/event-log`, scoped operational views, and auto-verified lab badges immediately without refreshing the browser.

### Changed

- Aligned the Guided Academy curriculum (`TrainingCurriculum.ts`) with the moving tractor-trailer sandbox camera feed and full `2048×600` 16-bit Beer-Lambert WCO `UFF 3.0.0` truck NII package (`SCFU8572724` / `SWT03`, UUID `dfb985c4-eb26-41ab-938b-ad2a1f5966d4`), synchronized `VideoGuidesCatalog.ts` with all 29 re-recorded `30 fps` CFR workflow guides, and updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.6` (`oscar-3.11.6.zip`).

## 3.11.5

### Added

- Added context-aware **Remote Zero-Trust Subdomain Practice Sandbox Launching** (`resolveSandboxLaunchTarget` in `TrainingSandboxApi.ts`, `TrainingSandboxLauncherCard.tsx`, `TrainingCoachDock.tsx`, `TrainingCurriculum.ts` across `en`, `es`, `fr`, `el`): automatically opens `https://<site>-sandbox.<hub>` over standard HTTPS `:443` (with Let's Encrypt TLS and shared parent-domain Passkey `rpId`) whenever a user accesses OSCAR through a Federation Hub tunnel (`<site>.<hub>`), while preserving direct `https://<host>:8444` launching on local LAN, VPN, and Tailscale connections.

### Changed

- Updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.5` (`oscar-3.11.5.zip`).

## 3.11.4

### Added

- Added per-lane **ControlByWeb WebRelay-Quad (`X-WR-4R3-E` / `X-410`) Physical RPM Lights & Sound Control** (`WebRelayApi.ts`, `LaneWebRelayDialog.tsx`, `LaneWebRelayDialog.css`, `health/page.tsx`, `lane-view/page.tsx`, `useLaneHealth.ts`, `HelpDialog.tsx`, `VideoGuidesCatalog.ts` across `807` locale keys in `en`, `es`, `fr`, `el`): remains 100% invisible on unconfigured operator views (`0` extra chips when `enabled === false`), displays live `WebRelay` / `WebRelay Aux` online/offline telemetry chips on enabled lanes in **Status of Health (`/health`)** and **Lane View (`/lane-view`)**, and provides an Administrator modal dialog (native `<dialog>` with `showModal()`) to switch lanes, inspect live `R1–R4` coil states and EML (`Code 9999`) / Extended Occupancy (`Code 9998`) suppression counters, trigger hardware-timed pulses or latched walk-around overrides on **Gamma Light + Sound** and **Neutron Blue Light**, silence/arm or release to `0,0,0,0` hardware pass-through, test HTTP/XML connectivity (`stateFull.xml` / `state.xml`), and persist per-lane `AUTO` / `PASS_THROUGH` / `MUTED` settings, alongside bundled how-to video guide `#29` (`29-lane-webrelay-lights-and-sound`).
- Added an anytime **Guided Walkthrough** button in the live operational console (`Navbar.tsx`, `TrainingCoachDock.tsx`, `TrainingSandboxLauncherCard.tsx`, `TrainingCurriculum.ts`, `TrainingSandboxApi.ts` across `en`, `es`, `fr`, `el`): opens `TrainingCoachDock` on demand in **Read-Only Refresher Mode** (`0` background polling when closed, `0` simulated alarm injections or `/stage-track` mutations on `:443`) across **13 role-based labs** (including Lab `3.5` for per-lane WebRelay-Quad lights & sound), clearly explains live-console read-only boundaries, `120-minute` automatic shutdown & volume wipe timing, one-way credential/Passkey seeding, and `TRAINING SANDBOX — NON-OPERATIONAL` watermarking, and provides 1-click idempotent `:8444` Practice Sandbox launch/open for any signed-in user (while keeping early `Stop` / `Reset` Administrator-only).

### Changed

- Updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.4` (`oscar-3.11.4.zip`).

## 3.11.3

### Added

- Added the **Hands-On Training Sandbox & Guided Academy (`oscar-sandbox`)** console experience (`TrainingSandboxApi.ts`, `TrainingCurriculum.ts`, `TrainingCoachDock.tsx`, `TrainingCoachDock.css`, `TrainingSandboxLauncherCard.tsx`, `Navbar.tsx`, `HelpDialog.tsx`, `AlarmQrTransfer.ts`, `VideoGuidesCatalog.ts` across `en`, `es`, `fr`, `el`): remains 100% inert on operational deployments (`0` extra banners, `0` background polling, and `0` screen clutter when `sandboxMode === false`), exposes cross-platform CLI commands and an optional Administrator 1-click host launcher inside **Help (`?`)**, renders a single-row high-contrast **`TRAINING SANDBOX`** top indicator and collapsible multi-modal **Training Coach** inside the isolated `:8444` sandbox (`Watch · Read · Do · Auto-Verify` across 12 Operator, Supervisor, and Split-Pane SensorHub Admin labs with offline 1080p `.mp4`/`.vtt` videos, `1920×1080` manual screenshots, 1-click practice fault/alarm/NORM/Extended Occupancy injection, downloadable `.csv`/`.n42`/`.uff`/`.pmtiles`/`.json` practice files, `[data-testid]` spotlight highlighting, live API outcome auto-verification, `TRAINING SANDBOX — NON-OPERATIONAL` QR/report watermarks, and 1-page vector PDF Completion Records), and bundles how-to video guide `#28` (`28-hands-on-training-sandbox`).

### Changed

- Updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.3` (`oscar-3.11.3.zip`).

## 3.11.2

### Added

- Added optional **Cargo Non-Intrusive Inspection (WCO `UFF 2.0` & `UFF 3.0.0`)** integration (`CargoUffApi.ts`, `Tiff16Decoder.ts`, `UffClientArchive.ts`, `CargoUffViewerDialog.tsx`, `CargoUffSmbPickerDialog.tsx`, `RuntimeExtensionsManager.tsx`, `AdjudicationDetail.tsx`, `AdjudicationLog.tsx`, `EventTable.tsx`, `VehiclePassComparisonDialog.tsx`, `HelpDialog.tsx`, `VideoGuidesCatalog.ts` across `745` locale keys in `en`, `es`, `fr`, `el`): ships disabled by default (`0` extra UI controls, `0` background threads, and `0` network requests when disabled), supports direct browser `.uff` file uploads (`up to 200 MB`) with automatic embedded `.n42` WebID extraction, provides a read-only SMBv2/SMBv3 share connector tab in **Runtime Extensions (`/extensions`)**, enables scanner/time-window browsing, 1-character fuzzy OCR container/plate correlation (`OCR ±1`), Tier-1 UFF UUID / `.uff` filename / UNC share-path lookup in **Events (`/event-log`)**, zero-dependency 16-bit `uint16` grayscale TIFF (`WebGL2` `R16UI` + `Uint32Array[65536]` LUT fallback) and palettized **HEMD** atomic-number (`Z_eff`) inspection aligned with the RPM gamma/neutron count profile, zero-download NAS adjudication linking (`.uffref.json`), and bundled how-to video guide `#27` (`27-cargo-uff-smb-and-xray-inspection`).

### Changed

- Updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.2` (`oscar-3.11.2.zip`).

## 3.11.1

### Changed

- Updated operator help titles, support-bundle fallback metadata, and hardware-replacement recovery checklist references to `OSCAR 3.11.1` (`oscar-3.11.1.zip`) in alignment with the `3.11.1 (Amber)` security and bare-metal provisioning release.

## 3.11.0

### Added

- Event Details now queries the authenticated event-scoped retained-media API by occupancy UUID and displays exactly five labeled JPEG evidence frames per camera with source ordinals and video timestamps.
- Added keyboard-accessible per-camera galleries, isolated missing/corrupt-frame handling, localized loading and error feedback, and focused API/fallback/rendering regression tests.
- Added strict catalog-transfer, per-frame, and event-wide byte, dimension, and decoded-pixel budgets. Response bodies are stopped at their streaming limits even when `Content-Length` is absent or incorrect.
- Added **EML Non-Threat** automated adjudication support across the Viewer (`en`, `es`, `fr`, `el`): non-threat EML occupancies (`eml-non-threat` / disposition code `9999`) are suppressed from Dashboard alarm notifications, queryable in the Event Log (`Adjudicated = EML Non-Threat`), and rendered in Event Details with an **EML Automated Analysis** summary card (verdict, release/investigate probabilities, model, collimation, lane width, fallback state, and per-source scores) plus formatted `EML_METADATA` feedback in the Adjudication Log.
- Added site-shared per-lane Dashboard alarm read/unread state (`/sensorhub/buckets/adjudication/dashboard-read-state`), watermark-scoped unread alarm banner counts (`100+` cap), synchronized **Unread only** toggle, quick temporal window presets (`15m`, `1h`, `24h`, `15d`), and optional latching alarm audio (`en`, `es`, `fr`, `el`).
- Added a bounded browser diagnostic flight recorder (`SupportDiagnostics.ts`), contextual route-aware click-to-play inline workflow video playback (`VideoGuidesCatalog.ts`, `/video-guides/videos/*.mp4` with synchronized `.vtt` closed captions and zero idle preload overhead), and 1-click **Export Support Bundle** action in **Help (`?`)** (`HelpDialog.tsx`, `en`, `es`, `fr`, `el`, bundling all 26 captioned 1080p how-to video guides locally for offline/air-gapped workstations) that merges redacted client diagnostics with `/sensorhub/buckets/reports/support-bundle` into `oscar-support-<UTC>.zip` (or downloads `oscar-client-support-<UTC>.zip` with CLI fallback guidance when the backend is unreachable).
- Added optional per-lane **Container & License Plate OCR** auto-fill and suggestion chips (`VehicleIdOcr.tsx`, `VehicleOcr.ts`, `Iso6346.ts`, `useVehicleOcrMap.ts`, `en`, `es`, `fr`, `el`): on lanes with `ocrConfig.enabled = true`, **Vehicle ID** in Dashboard Quick Adjudication (`EventPreview.tsx`) and Event Details (`AdjudicationDetail.tsx`) automatically fills ISO 6346 checksum-valid container codes or high-confidence (`>= 85%`) license plates unless edited by the operator, renders clickable suggestion chips with authenticated JPEG evidence crop previews (`/sensorhub/buckets/ocr/crops/<YYYY-MM-DD>/`, retained alongside `frame-03.jpg` with `ocrCropRetentionDays = 365` and held/adjudicated protection while `vehicleOcr` observations tier to `PARQUET_PRIMARY`), and exposes an optional hidden-by-default **Vehicle ID** column in `EventTable.tsx` (`0` extra network queries or MQTT leases when disabled/hidden).
- Added normalized **Vehicle ID Search, Multi-Occupancy Pass Comparison, Linked/Batch Adjudication, and Consolidated Vehicle Incident Reporting (`VEHICLE_INCIDENT`)** across single-node and federated multi-node deployments (`VehicleSearch.ts`, `VehiclePassComparisonDialog.tsx`, `EventTable.tsx`, `AdjudicationDetail.tsx`, `Report.tsx`, `en`, `es`, `fr`, `el` across `737` locale keys): exposes a semantic `<search>` bar and nested `vehicleId` filter on **Events** (`/event-log`), automatically surfaces a **Related Vehicle Passes** correlation banner in **Event Details** when multiple confirmation re-scans or gross-counting -> RS350 spectroscopic secondary transits match the normalized Vehicle ID, aligns chronological passes with visual continuity keyframes/OCR crops and fast `profileOnlyObsIds` on-demand overlaid gamma/neutron radiation profile charts, supports cross-node **Linked Adjudication** (with 1-click spectroscopic isotope carry-over), and generates **Vehicle Incident Reports** (`PDF`, `CSV`, `JSON`, `Excel (.xlsx)`), including browser-relayed remote pass bundles when federated nodes are configured.
- Added multi-format secondary-inspection gamma spectroscopy upload (`.n42`, Ortec ASCII `.spe`, Ortec/Canberra binary `.spc`, and `.xml`), offline photopeak isotope identification fallback and polynomial keV energy calibration resolution (`AdjudicationDetail.tsx`, `WebIdAnalysis.tsx`, `DetectorResponseFunction.tsx`, `IsotopeMapping.ts`, `N42Detail.tsx`), logarithmic-by-default gamma energy spectrograms (`Counts (Log)`) with an accessible 1-click `Log` / `Linear` segmented toggle and clickable Y-axis label (`SpectrumScaleControl.tsx`, `N42Chart.tsx`, `N42ChartPlayback.tsx`, `Rs350ChartPlayback.tsx`), and interactive **UpSet Co-Occurrence** intersection plots (`UpSetPlot.tsx` on `/event-log` and JSON report previews in `/report`).
- Added **Saved Queries** bookmarks (`SavedEventQueries.ts`, `SavedQueriesPopover.tsx`), instant zero-API **Back to Filtered Events** session restoration between `/event-log` and `/event-details`, collapsible on-demand Event Log **UpSet Co-Occurrence** loading (`EventTable.tsx`), secondary-inspection upload pre-toggling (`SecondaryInspectionSelect.tsx`, `AdjudicationDetail.tsx`), and multi-isotope lookup/filtering (`IsotopeMapping.ts`, `EventTableRequests.ts`) across all four locales.
- Added the localized **Users & Access (`/users`)** console (`UsersAccessManager.tsx`, `OnboardingInviteDialogs.tsx`, `AuthSessionApi.ts`, `TunnelSessionSelfHeal.ts`, `Node.ts`, `NodeForm.tsx`, `DataSourceContext.tsx`, `Navbar.tsx` across `735` locale keys in `en`, `es`, `fr`, `el`): self-service offline WebAuthn / FIDO2 Passkey enrollment/renaming/removal (with WebAuthn Signal API synchronization) and local PBKDF2 password updates, non-IT Administrator management of `Administrator`, `Operator`, and read-only `Viewer` accounts, **Bulk Enroll (CSV / Paste)** roster import (`parseBulkUserRoster`) generating ready-to-send startup text messages, printable onboarding cards, and crisp client-rendered 1-tap Passkey/Password setup QR codes (`/login/enroll?token=oscar_inv_...`) plus readable fallback codes for phone-free workstations, Operational View user scoping (`allowedViews`), persistent "Stay Signed In Until Logout" vs. Shift Kiosk session policy controls, optional Corporate OIDC + PKCE and Trusted Zero Trust Tunnel SSO configuration with 24/7 automatic tunnel session self-healing (`TunnelSessionSelfHeal.ts`), URL-normalizing server host entry (`NodeForm.tsx`), human-readable multi-node `nodeName` attribution in Consolidated Vehicle Incident Report previews (`Report.tsx`), downloadable hardware-replacement recovery checklists, and scoped **Federation Service Tokens** (`oscar_fed_<shortId>_<secret>` authenticating both HTTP `Bearer` and HiveMQ WebSocket MQTT `svc-fed-<shortId>` in **Nodes**).

- Added the localized **USB Backups (`/usb-backups`)** zero-shell administrator workspace (`UsbBackupManager.tsx`, `UsbBackupApi.ts`) for initializing external USB 3.x NVMe SSDs (`NTFS`/`ext4`, hardware-excluding OS/active OSCAR disks), switching between `continual`, `occasional`, and `disabled` modes, triggering immediate `0.0 s`-downtime delta syncs, safely ejecting drives (`SAFE_TO_UNPLUG`) for field laptop offloads, and downloading `oscar-backup-key.txt` for off-site escrow.
- Added the localized **Pluggable Runtime Extensions & Regional Packs (`/extensions`)** workspace (`RuntimeExtensionsManager.tsx`, `RuntimeExtensionsApi.ts`, `PmTilesLayerFactory.ts`, `MapComponent.tsx` across `737` locale keys in `en`, `es`, `fr`, `el`): manages upgrade-safe custom **Vehicle OCR** packs (`plate-rules.json`, `.onnx` weights, or `OcrEngine` `.jar` SPI), **Offline Regional Basemaps** (`.pmtiles` v3 vector `MVT` via local-canvas `protomaps-leaflet` and raster `PNG`/`JPEG`/`WEBP` via `pmtiles` over authenticated `HTTP 206` byte-range requests with zero external CDN requests), **Secondary Spectroscopy** (`isotope-library.json` or `SpectroscopyIdentificationAlgorithm` `.jar`), **Trusted Enterprise CAs** (`.pem`/`.crt`), **Agency Adjudication Policy Packs** (`policy-pack.json`), and **EML Alarm Assessment**, with 1-click **Reset to Shipped Default** across every subsystem.

### Changed

- Retained-media manifest validation now accepts Java `Instant.MAX` (`+1000000000-12-31T23:59:59.999999999Z`) provisional `rollbackDeleteAfter` timestamps emitted before the 24-hour MP4 rollback grace clock begins, while continuing to reject malformed signed-year timestamps.
- Event Details adjudication logs now discover all adjudication datastreams associated with a lane, merge historical observations matched either by the occupancy's `adjudicatedIds` array or by `occupancyObsId` with live MQTT entries, refresh deterministically after adjudication submission, and deduplicate entries by observation ID and timestamp.
- National Statistics refresh now follows its durable command status through `PENDING` to terminal
  completion, keeps the controls busy for the complete operation, and fetches the exact observation
  ID returned by that command instead of accepting a stale latest row. Terminal failures remain
  visible, node or operational-view changes cancel stale UI work, and scoped range scans run
  sequentially to avoid multiplying database load.
- Events without a retained-media manifest continue to use their legacy MP4 paths after the API returns `404`. Unexpected API or schema failures are visible to the operator and still offer the MP4 when available.
- During the retained-media rollback grace period, the original hot MP4 remains playable beneath the five-frame evidence gallery. Only each camera's selected JPEG is fetched initially, at most three frame requests run concurrently, loaded frames are reused in memory, and object URLs are revoked on navigation.
- The reviewed MQTT MessagePort source is pinned directly to the immutable upstream `ORNL/osh-js` commit and lockfile integrity hash, removing the personal packaging-fork dependency from clean builds.
- Status of Health and Dashboard snapshots now request at most 10 streams per batch, retain two global workers and a 10-second deadline, and recover independently when one batch stalls. This keeps browser and server work bounded against large accumulated observation histories.
- Live HLS playback in Lane Details now attaches per-viewer session headers (`X-OSCAR-HLS-Viewer` and `X-OSCAR-HLS-Viewer-State`) with periodic heartbeat and immediate unload/navigation release so multiple operators can view the same lane concurrently without interrupting each other, while stripping redundant `videos/` bucket prefixes from returned `streamPath` values.
- Localized occupancy alarm status values in `EventTable` and `AlarmTransferImport`, custom disposition code prefixes in `AdjudicationSelect` and `AdjudicationLog`, and Status of Health timestamps across English, Spanish, French, and Greek; refined domain terminology (`διέλευση`, `αξιολόγηση`, singular `Ανιχνευτής`, `Adjugé`, `fallos`) and sized table headers and navigation drawers so labels fit cleanly without clipping.

## 3.10.0

### Added

- Added configurable custom disposition codes in Event Details and bulk adjudication workflows.
- Added alarm priority sorting (`Gamma-Neutron` > `Neutron` > `Gamma`), shareable occupancy observation-ID links, live and historical Daily File RPM message displays, and individual detector charting in Lane View.

## 3.9.1

### Upgrade notes

- This release adds operator-facing navigation and URL-scoped operational views. Validate workstation URLs and train operators before production rollout.

### Added

- Added exact Event UUID lookup, fresh-session Event Details deep links, copyable node-qualified URLs, and visible UUID metadata in printed/PDF and alarm-transfer workflows.
- Added a localized Status of Health page for lane RPM and camera connectivity, radiation and tamper faults, and configurable extended-occupancy alerts.
- Added URL-scoped operational views that consistently limit lane discovery, dashboards, maps, reports, notifications, and health monitoring to assigned lanes.
- Added compact alarm QR export from the dashboard and Event Details, including adaptively downsampled gamma, neutron, and threshold series.
- Added an offline Alarm Transfer page that scans a camera or saved QR image, imports portable alarm files, verifies transfer integrity, redraws charts, and downloads or shares the alarm package.
- Added complete English, Spanish, French, and Greek interface translations for the transfer workflow.

### Changed

- Dashboard lane cards now show compact, independently labeled RPM and camera connection indicators plus gamma-high, gamma-low, neutron-high, tamper, and extended-occupancy fault indicators. They share the bounded Status of Health snapshot instead of adding per-lane health subscriptions.
- Viewer installs no longer pull the unused HTML tag injector, legacy browser-polyfill stack, or deprecated patch and test tooling.
- Alarm Transfer camera scanning now keeps a visible framed preview, reports camera and validation state, supports selecting among available cameras, preserves native scan pixels for dense alarm codes, and closes the camera immediately after stopping or importing.
- Alarm QR images now use integer module-aligned raster and display sizes so saved images and on-screen codes do not acquire decoder-breaking fractional pixel boundaries.
- Status of Health now refreshes latest observations in globally limited batches of at most 50 streams on entry and every 30 seconds instead of using per-stream real-time MQTT feeds, with a 10-second request deadline so stalled nodes cannot block later work, preventing oversized requests and bounding CPU and server load at large sites.
- Event filtering, counts, pagination, and bulk selection now query the complete matching server-side result set rather than only the currently loaded page.
- Lane Details now shows localized live-video preparation and terminal error states, retries transient playlist and media failures within fixed bounds, and offers a Retry action that safely starts one fresh server stream.
- Live-video URLs now honor each node's configured bucket endpoint, normalize platform-specific path separators, and remain same-origin for the default node.

### Security

- Alarm QR payloads are compressed Base45 documents with a SHA-256 corruption check and strict import limits. They are not encrypted or digitally signed, so the interface warns operators to confirm the source independently.
- Migrated the static Viewer to Next.js 16 and React 19, and migrated component tests to Cypress 16 with Vite 8. Removed the obsolete standalone Webpack toolchain, browser polyfills, and vulnerable patch tooling; the MQTT MessagePort fix is now pinned to its reviewed `osh-js` source commit.
- Clean installs now contain no known npm audit advisories or deprecated locked packages, and CI rejects future advisories at every severity.

## 3.8.4

### Added

- Added nested AND/OR filtering across all event columns on the dashboard and Events page.
- Added cross-page alarm selection, selection of all filtered alarms, and bulk adjudication with progress and per-event failure isolation.

### Changed

- Event counts, pages, live updates, and bulk selection now use the same filter definition.
- Occupancy ID, Max Gamma, and Max Neutron filters now default to inclusive minimum/maximum comparisons.
- Server requests and adjudication commands use bounded concurrency to protect multi-lane deployments.


## 3.0.0 - 2025-11-11
### Added
- Added MQTT to DataSources to allow client to receive messages through a single persistent websocket instead of opening multiple websockets per lane.
- 


## [2.0.0] - 2025-10-14
### Removed
- Inserting DataStreams and Systems from client
### Changed
- Updated charts to handle Aspect Occupancy events
- 
- National View Page styling and handling of data from client to backend
- Video Playback changed to use html elements rather than osh-js
- Updated osh-js to 3.1.0
- 
### Added
- Implemented Report Generation Page
- Button to export as PDF to Event Details Page
- Added SiteMap diagram to Map components
