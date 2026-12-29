# AI Agent & Contributor Guide — `ORNL/oscar-viewer`

`ORNL/oscar-viewer` is the Next.js / React / TypeScript operator console packaged into the [`ORNL/oscar`](https://github.com/ORNL/oscar) radiation portal monitoring (RPM), mobile radiation detection, and cargo non-intrusive inspection (NII) platform.

Both human contributors and AI coding agents (`Codex`, `Claude Code`, `Gemini` / `Antigravity`, `Cursor`, `Copilot`) **must** follow the architectural invariants below before modifying routes, hooks, components, or Redux slices. Read [`ORNL/oscar/AGENTS.md`](https://github.com/ORNL/oscar/blob/main/AGENTS.md) and [`ORNL/oscar/docs/ARCHITECTURAL_ROADMAP.md`](https://github.com/ORNL/oscar/blob/main/docs/ARCHITECTURAL_ROADMAP.md) for cross-repository roadmap and release governance.

---

## 1. Non-Negotiable UI, Safety & 50-Lane Scale Invariants

1. **Canonical Operator Routes & Regression Selector Contracts:**
   - The 8 canonical operator routes (`/`, `/map/`, `/event-log/`, `/lane-view/`, `/report/`, `/health/`, `/servers/`, `/users/`) and their `data-testid` / `aria-label` contracts are continuously verified by [`ORNL/oscar-regression`](https://github.com/ORNL/oscar-regression) (`27` E2E scenarios) and [`ORNL/oscar-video-guides`](https://github.com/ORNL/oscar-video-guides) (`36` localized MP4 workflow guides + `57` operator manual screenshots).
   - **Never** remove, replace, or redirect away from canonical routes by default. New navigation views (such as `v3.12.0` Custom Dashboards at `/dashboards/`) **must** be **opt-in and additive**.
2. **Safety-Critical Global `AlarmAudio` Singleton (`src/app/Providers.tsx`):**
   - [`AlarmAudio`](src/app/_components/AlarmAudio.tsx) **must** remain mounted once inside [`Providers.tsx`](src/app/Providers.tsx) so audible Gamma (`gamma.mp3`) and Neutron (`neutron.mp3`) radiation alarms sound on **every** route in the application and never instantiate duplicate overlapping audio players inside individual widgets.
3. **Bounded ConSys API & DuckDB Concurrency at 50-Lane Scale:**
   - SensorHub's `PARQUET_PRIMARY` storage engine caps concurrent DuckDB Parquet scan sessions at `2` per JVM. Never mount background `setInterval` loops or per-lane `searchObservations` fan-out across 50 lanes for Parquet-backed high-rate streams (`gammaGrossCount`, `neutronGrossCount`, `LiveDriverLocationOutput`, spectra).
   - Always bound observation queries by time window:
     - `Observations` collection API (`/sensorhub/api/observations`): bound with `phenomenonTime` or `resultTime="latest"` in small batches (`HEALTH_QUERY_BATCH_SIZE = 10`, `HEALTH_QUERY_CONCURRENCY = 2`; see [`useLaneHealth.ts`](src/lib/data/oscar/useLaneHealth.ts)).
     - `osh-js` `DataStream.searchObservations(filter, pageSize)`: note that `osh-js` `DataStream.js` excludes `phenomenonTime` from its query string (`toQueryString([], ['phenomenonTime'])`), so always pass `resultTime: "<startIso>/<endIso>"` alongside any CQL `filter` (see [`WebIdAnalysis.tsx`](src/app/_components/adjudication/WebIdAnalysis.tsx)).
   - Keep `DEFAULT_PAGE_CHANGE_DEBOUNCE_MS = 200` (with the `2x` rapid-follow-up window) in [`EventTableRequests.ts`](src/lib/data/oscar/EventTableRequests.ts) so single clicks execute with `0 ms` delay while rapid `130–180 ms` pagination bursts coalesce even when fast `Newest first` queries settle in `< 80 ms`.
   - Bound historical mobile patrol-track / GPS breadcrumb replay queries (`location` / `LiveDriverLocationOutput`, archived into write-once `RAW_TELEMETRY`) to `<= 24 h` time windows with an explicit `limit` (never run unbounded multi-month GPS track queries against `RAW_TELEMETRY`), and keep Custom Dashboards capped at `MAX_VIDEO_WIDGETS_PER_PAGE = 4` and `MAX_CHART_WIDGETS_PER_PAGE = 6` (`PageConfigTypes.ts` / `ConfigValidation.ts`).
   - Do not alter the exact CQL literals in [`StatusTable.tsx`](src/app/_components/lane-view/StatusTable.tsx) (`STATUS_FAULT_FILTER`) without keeping `ORNL/osh-addons` `JsonCqlEvaluator.tamperOrFaultSummarySpec` and `TestArchiveLifecycleInvariants` in lockstep so `24h`/`7d`/`15d` fault counts stay zero-DuckDB in PostgreSQL.
4. **Realtime WebSocket Lease Discipline (`SharedConnectionPool`):**
   - Acquire realtime `osh-js` stream connections exclusively via [`acquireSharedConnection`](src/lib/data/oscar/SharedConnectionPool.ts) and release both the callback (`removeRealtimeEventSubscription`) and lease (`lease.release()`) in `useEffect` cleanup. Never call `source.connect()` / `source.disconnect()` directly on shared lane datasources.
5. **Scoped Multi-View & Zero-Reload Static RSC Navigation (`scopedHref` & `ensureTrailingSlashRoute`):**
   - Preserve `?view=<scope>` query parameters and canonical trailing slashes (`trailingSlash: true` in [`next.config.js`](next.config.js)) across internal navigation using `scopedHref(...)` / `ensureTrailingSlashRoute(...)` in [`DataSourceContext.tsx`](src/app/contexts/DataSourceContext.tsx) and [`Navbar.tsx`](src/app/_components/Navbar.tsx) so Next.js fetches `<route>/index.txt` without falling back to MPA document reloads that drop in-memory Federation Service Tokens.
6. **Pluggable Locale Registry, Lazy Per-Locale JSON Packs & Built-In RTL Foundation:**
   - [`src/locales/registry.json`](src/locales/registry.json) (consumed via [`src/lib/i18n/localeRegistry.ts`](src/lib/i18n/localeRegistry.ts)) is the single declarative source of truth for supported languages (`code`, `nativeName`, `englishName`, `dir`, `tier`, `dayjsLocale`, `hasManual`, `hasPdfManual`, `hasVideoCaptions`).
   - All user-visible strings live in 6 lazy-loaded per-locale JSON packs under `src/locales/<lang>/`: `ui.json`, `diagnostics.json`, `rules.json`, `help.json`, `training.json`, and `admin.json`. Only English (`en`) is statically imported for instant zero-flash fallback; non-English packs load on demand via [`src/lib/i18n/localeLoader.ts`](src/lib/i18n/localeLoader.ts) so initial JS bundle size stays flat regardless of language count.
   - **Never** add new inline multi-language dictionaries inside `.ts`/`.tsx` files; add English keys to `src/locales/en/*.json` and translate per-locale JSON packs instead.
   - Two-tier validation via `npm run validate:locales` ([`scripts/validate-locales.js`](scripts/validate-locales.js)): `"tier": "full"` locales (all 11 registered languages: `en`, `es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`) enforce strict **100% key and `{placeholder}` parity** across all 6 packs; `"tier": "ui"` remains supported for newly scaffolded partner languages (`>= 95%` coverage, valid JSON, zero unknown keys, exact `{placeholder}` parity, and graceful English fallback for omitted keys).
   - Scaffold new languages (LTR or RTL) in one command via `npm run locale:add -- --code <code> --native "<Native>" --english "<English>" --dir <ltr|rtl> --tier <ui|full>` ([`scripts/add-locale.js`](scripts/add-locale.js)).
   - **RTL & CSS Logical Properties Rule:** [`LanguageContext.tsx`](src/app/contexts/LanguageContext.tsx) syncs `<html dir="ltr|rtl">`, [`providers.tsx`](src/app/providers.tsx) wires `direction` into MUI `getTheme(...)` and mounts Emotion's [`RtlCacheBoundary`](src/app/style/RtlProvider.tsx) (`stylis-plugin-rtl`) **only when `dir === 'rtl'`** (zero LTR runtime cost). All plain `.css` files (which bypass Emotion) **must** use CSS logical properties (`margin-inline-start`, `margin-inline-end`, `padding-inline`, `inset-inline-start`, `inset-inline-end`, `text-align: start`) rather than physical `left`/`right` properties, and long localized labels must wrap cleanly rather than truncating mid-word.
7. **Pagination-Scope & Aggregate-Truth Invariant ([`EventTable.tsx`](src/app/_components/event-table/EventTable.tsx), [`StatusTable.tsx`](src/app/_components/lane-view/StatusTable.tsx), [`VehiclePassComparisonDialog.tsx`](src/app/_components/vehicle/VehiclePassComparisonDialog.tsx)):**
   - **Never** compute multi-page selection totals, bulk-action target sets, Neutron confirmation counts, badge counts, or summary chips from only the currently rendered page (`activePageSourceRows` / Page 0 slice) when `Select all filtered` or a client-side filter (such as an UpSet mask or Vehicle Search) is active.
   - Always scope counts and enumerations strictly to the exact active filter/mask set (via O(1) ConSys `/observations/count` or the full filtered in-memory set, pruning/clearing hidden selections whenever an UpSet or scope filter narrows visible rows).
   - **Never** enable client-side sorting or filtering on a server-paginated `<DataGrid paginationMode="server">` (always set `sortingMode="server"`, `filterMode="server"`, `sortable: false` on server-paged columns, and omit MUI's client `<GridToolbarFilterButton />` via `hideClientFilterButton`, preserving explicit server-backed controls such as the `Newest first` / Priority toggle).
8. **Overflow Navigation (`<OverflowTabs>`) Invariant ([`OverflowTabs.tsx`](src/app/_components/common/OverflowTabs.tsx), [`OverflowTabs.css`](src/app/_components/common/OverflowTabs.css)):**
   - **Never** ship horizontal-scrolling tab bars with hidden scrollbars (`scrollbar-width: none`) or clipped tab buttons.
   - Use the shared [`<OverflowTabs>`](src/app/_components/common/OverflowTabs.tsx) component (`IntersectionObserver`-driven `⋯` popover overflow menu placed outside `role="tablist"`, `visibility: hidden` clipped tabs with closest-first `display: none` displacement to keep the active tab visible, `commandfor`/`command="toggle-popover"` + `popovertarget` fallback, CSS Anchor Positioning with JS viewport-clamped fallback, and `hidden="until-found"` panels) for every multi-tab strip.
9. **Component Maintainability & Modular Extraction:**
   - Extract new domain panels, workflow dialogs, and non-trivial state machines into focused hooks or subcomponents rather than expanding large composite files such as [`EventTable.tsx`](src/app/_components/event-table/EventTable.tsx) or [`RuntimeExtensionsManager.tsx`](src/app/_components/extensions/RuntimeExtensionsManager.tsx).
10. **Native UPS Monitoring & Global Power-Loss Alert UI (`UpsStatusApi.ts`, `UpsStatusPanel.tsx`, `Navbar.tsx`, `/health`):**
   - **Zero UI Clutter When Unconfigured:** When UPS monitoring is unconfigured (`configured: false` / `UNCONFIGURED`) or `/sensorhub/oscar/diagnostics/ups-status` returns `404`/error, [`UpsStatusPanel`](src/app/_components/health/UpsStatusPanel.tsx) on `/health` and [`UpsGlobalAlertBanner`](src/app/_components/health/UpsStatusPanel.tsx) in [`Navbar.tsx`](src/app/_components/Navbar.tsx) **must** render `null`.
   - **Visibility-Aware Low-Priority Polling:** Poll read-only `/sensorhub/oscar/diagnostics/ups-status` exclusively via [`fetchUpsStatusSafe`](src/lib/data/oscar/UpsStatusApi.ts) (`priority: 'low'`, `cache: 'no-store'`, `AbortController`) while authenticated and tab-visible (`15 s` steady-state, `5 s` while `isUpsAlertState` is true).
   - **Accessible Non-Assertive Healthy State vs. Compact Active Alerts:** Never set `role="alert"` or `aria-live="assertive"` on normal `ONLINE` status, and keep secondary telemetry collapsed inside native `<details>/<summary>` with zero heading elements inside `<summary>`. Raise the compact single-row `role="alert"` / `aria-live="assertive"` global banner exclusively on active alert states (`warning` for `ON_BATTERY`, `COMMS_LOST`, `STALE`, `replaceBattery`; `error` for `LOW_BATTERY`, `SHUTTING_DOWN`, `overload`).
11. **Year-10 Scale `EventTable`, `Report`, and Cargo UFF UI Guardrails:**
   - **Conjunctive `phenomenonTime` Pushdown ([`EventFilter.ts`](src/lib/data/oscar/EventFilter.ts), [`EventTable.tsx`](src/app/_components/event-table/EventTable.tsx)):** Always derive `phenomenonTime` bounds from conjunctive (`AND`) `startTime`/`endTime` rules via `extractFilterPhenomenonTimeBounds` (`±2 min` `FILTER_PHENOMENON_TIME_PAD_MS` pad, formatted via `formatPhenomenonTimeRange`, intersected with active alarm windows on `/` and skipping multi-branch `OR` disjunctions) so `/event-log` and `/lane-view` prune 10-year Parquet generations server-side without dropping boundary rows.
   - **Bounded Inline Report Previews ([`Report.tsx`](src/app/_components/reportgen/Report.tsx)):** Never buffer unbounded CSV/JSON reports into browser memory with bare `resp.text()`; always read previews through `readBoundedPreviewText` (`MAX_INLINE_PREVIEW_BYTES = 10 MiB`), cancelling oversized streams via `Content-Length` or incremental chunk reads and rendering the localized download-instead notice (`reportPreviewTooLargeNotice`).
   - **Non-Blocking Async Cargo UFF Indexing ([`RuntimeExtensionsManager.tsx`](src/app/_components/extensions/RuntimeExtensionsManager.tsx)):** Poll `/extensions/status` every `2 s` while `status.uff.indexing` is true (pausing while tab-hidden), invalidate cached UFF active state on completion, and surface truncation notices (`uffIndexTruncatedNotice`) when discovered archives exceed the index cap.
12. **Repository Hygiene:**
   - Never commit `.DS_Store`, scratch files, credentials, private RFC1918 lab IPs, or internal `.local` hostnames.

---

## 2. Repository Folder Map (Milestone #14 Modular Architecture)

| Path | Responsibility |
| --- | --- |
| [`src/locales/registry.json`](src/locales/registry.json) & `src/locales/<lang>/` | Declarative locale registry (`en`, `es`, `fr`, `el`, plus any future LTR/RTL packs) and 6 lazy JSON packs per language (`ui`, `diagnostics`, `rules`, `help`, `training`, `admin`). |
| [`src/lib/i18n/`](src/lib/i18n/localeRegistry.ts) | `localeRegistry.ts` (metadata, fallback resolution, template interpolation), `localeLoader.ts` (cached dynamic pack loader + `useLocaleBundle` hook), and `localePackTypes.ts`. |
| [`src/app/style/`](src/app/style/theme.ts) | `theme.ts` (`getTheme(mode, direction)`), `RtlProvider.tsx` (lazy Emotion `stylis-plugin-rtl` cache activated only for `dir === 'rtl'`), and `global.css`. |
| [`src/app/_components/extensions/panels/`](src/app/_components/extensions/panels/) | Decomposed Runtime Extensions domain panels (`Ocr`, `Maps`, `Spectroscopy`, `Ca`, `PolicyPack`, `Eml`, `CargoNii`, `Diagnostics`) orchestrated by `RuntimeExtensionsManager.tsx`. |
| [`src/app/_components/users/panels/`](src/app/_components/users/panels/) | Decomposed Users & Access panels (`MyAccountPasskeys`, `UsersRoles`, `FederationTokens`, `SignInSsoPolicy`, `BackupRecovery`, `SystemUpdateHub`) orchestrated by `UsersAccessManager.tsx`. |
| [`src/app/_components/health/host-admin/`](src/app/_components/health/host-admin/) | Decomposed Zero-SSH Host Admin cards (`StatusHeader`, `Tls`, `Ups`, `RemoteAccess`, `Archive`, `Discovery`, `SystemLogs`, `RecentTasksStrip`) orchestrated by `HostAdminConsole.tsx`. |
| [`src/app/_components/event-table/`](src/app/_components/event-table/) | Decomposed Event Table helpers (`eventTableHelpers.ts`, `eventTableColumns.tsx`), domain hooks (`useEventTableBulkActions`, `useEventTableUnreadReconciliation`, `useEventTableUpSet`, `useEventTableVehicleSearch`, `useVehicleOcrMap`), and presentation dialogs/panels. |
| [`scripts/`](scripts/) | Governance & i18n tooling: `validate-locales.js` (two-tier validator), `add-locale.js` (`npm run locale:add` scaffolder), `validate-ui-invariants.js`, `verify-dependencies.js`, `audit-dependencies.js`, and bundle/manifest verifiers. |

---

## 3. Planned `v3.12.0` Feature Blueprints

### A. Mobile Detector System UI (`ORNL/oscar-viewer#49`)
Collaborate on shared branch `feat/v3.12.0-mobile-detector-system` rebased onto `main` (`v3.11.15`+):
- Keep the hardened `main` implementations of [`HLSVideoComponent.tsx`](src/app/_components/video/HLSVideoComponent.tsx) (`enableWorker: false` + `[5s, 15s, 30s, 60s]` backoff) and [`WebIdAnalysis.tsx`](src/app/_components/adjudication/WebIdAnalysis.tsx) (`resultTime`-bounded CQL `occupancyObsId` lookup).
- Reuse [`SharedConnectionPool`](src/lib/data/oscar/SharedConnectionPool.ts) for mobile GPS / spectrum streams, bound historical breadcrumb queries by explicit `phenomenonTime` / `resultTime` window + `limit`, and add `en`/`es`/`fr`/`el` locale keys + Cypress component specs.

### B. Opt-In Custom Widget Dashboards (`ORNL/oscar-viewer#50`)
Collaborate on shared branch `feat/v3.12.0-custom-dashboards` rebased onto `main` (`v3.11.15`+):
- **Additive Opt-In Route (`/dashboards`):** Preserve all 8 canonical routes (`/`, `/map`, `/event-log`, `/lane-view`, `/report-view`, `/health`, `/servers`, `/users`) untouched as the default operator experience, and expose Custom Dashboards as an additive opt-in workspace (`/dashboards`) in [`Navbar.tsx`](src/app/_components/Navbar.tsx) (wrapping links in `scopedHref`).
- **Keep `AlarmAudio` Global Only:** Do not mount `<AlarmAudio />` inside widget components; if a visual alarm-banner widget is offered, render visual state only while global audio stays in [`Providers.tsx`](src/app/Providers.tsx).
- **Widget Guardrails:** Enforce maximum simultaneous live-video (`<= 4`) and live-chart (`<= 6`) widgets per custom dashboard so operators cannot accidentally exhaust browser WebSockets or DuckDB sessions, and namespace `redux-persist` storage keys cleanly.

---

## 4. Branch Workflow & Required Local Verification

Review-group developers have **Write (branch-maintainer)** access to push and collaborate directly on shared feature/fix branches in `ORNL/oscar-viewer` (`feat/*`, `fix/*`), running `.github/workflows/ci.yml` automatically. Merging to `main` and pushing `v*` tags are restricted to the Repository Admin.

Run before opening or updating a PR:

```bash
npm run audit:dependencies
npm run validate:dependencies
npm run validate:locales
npm run validate:invariants
npm run lint
npm run build
npm run test:component
```
