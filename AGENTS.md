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
6. **4-Locale Translation Parity (`en`, `es`, `fr`, `el`):**
   - Every user-visible string added to `src/locales/en.json` **must** have matching keys and placeholders in `es.json`, `fr.json`, and `el.json`, verified by `npm run validate:locales` (`node scripts/validate-locales.js`). Inline 4-locale catalogs in [`HelpDialog.tsx`](src/app/_components/HelpDialog.tsx) and [`VideoGuidesCatalog.ts`](src/lib/data/oscar/VideoGuidesCatalog.ts) must stay synchronized across all 4 locales.
7. **Native UPS Monitoring & Global Power-Loss Alert UI (`UpsStatusApi.ts`, `UpsStatusPanel.tsx`, `Navbar.tsx`, `/health`):**
   - **Zero UI Clutter When Unconfigured:** When UPS monitoring is unconfigured (`configured: false` / `UNCONFIGURED`) or `/sensorhub/oscar/diagnostics/ups-status` returns `404`/error, [`UpsStatusPanel`](src/app/_components/health/UpsStatusPanel.tsx) on `/health` and [`UpsGlobalAlertBanner`](src/app/_components/health/UpsStatusPanel.tsx) in [`Navbar.tsx`](src/app/_components/Navbar.tsx) **must** render `null`.
   - **Visibility-Aware Low-Priority Polling:** Poll read-only `/sensorhub/oscar/diagnostics/ups-status` exclusively via [`fetchUpsStatusSafe`](src/lib/data/oscar/UpsStatusApi.ts) (`priority: 'low'`, `cache: 'no-store'`, `AbortController`) while authenticated and tab-visible (`15 s` steady-state, `5 s` while `isUpsAlertState` is true).
   - **Accessible Non-Assertive Healthy State vs. Compact Active Alerts:** Never set `role="alert"` or `aria-live="assertive"` on normal `ONLINE` status, and keep secondary telemetry collapsed inside native `<details>/<summary>` with zero heading elements inside `<summary>`. Raise the compact single-row `role="alert"` / `aria-live="assertive"` global banner exclusively on active alert states (`warning` for `ON_BATTERY`, `COMMS_LOST`, `STALE`, `replaceBattery`; `error` for `LOW_BATTERY`, `SHUTTING_DOWN`, `overload`).
8. **Year-10 Scale `EventTable`, `Report`, and Cargo UFF UI Guardrails:**
   - **Conjunctive `phenomenonTime` Pushdown ([`EventFilter.ts`](src/lib/data/oscar/EventFilter.ts), [`EventTable.tsx`](src/app/_components/event-table/EventTable.tsx)):** Always derive `phenomenonTime` bounds from conjunctive (`AND`) `startTime`/`endTime` rules via `extractFilterPhenomenonTimeBounds` (`±2 min` `FILTER_PHENOMENON_TIME_PAD_MS` pad, formatted via `formatPhenomenonTimeRange`, intersected with active alarm windows on `/` and skipping multi-branch `OR` disjunctions) so `/event-log` and `/lane-view` prune 10-year Parquet generations server-side without dropping boundary rows.
   - **Bounded Inline Report Previews ([`Report.tsx`](src/app/_components/reportgen/Report.tsx)):** Never buffer unbounded CSV/JSON reports into browser memory with bare `resp.text()`; always read previews through `readBoundedPreviewText` (`MAX_INLINE_PREVIEW_BYTES = 10 MiB`), cancelling oversized streams via `Content-Length` or incremental chunk reads and rendering the localized download-instead notice (`reportPreviewTooLargeNotice`).
   - **Non-Blocking Async Cargo UFF Indexing ([`RuntimeExtensionsManager.tsx`](src/app/_components/extensions/RuntimeExtensionsManager.tsx)):** Poll `/extensions/status` every `2 s` while `status.uff.indexing` is true (pausing while tab-hidden), invalidate cached UFF active state on completion, and surface truncation notices (`uffIndexTruncatedNotice`) when discovered archives exceed the index cap.
9. **Repository Hygiene:**
   - Never commit `.DS_Store`, scratch files, credentials, private RFC1918 lab IPs, or internal `.local` hostnames.

---

## 2. Planned `v3.12.0` Feature Blueprints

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

## 3. Branch Workflow & Required Local Verification

Review-group developers have **Write (branch-maintainer)** access to push and collaborate directly on shared feature/fix branches in `ORNL/oscar-viewer` (`feat/*`, `fix/*`), running `.github/workflows/ci.yml` automatically. Merging to `main` and pushing `v*` tags are restricted to the Repository Admin.

Run before opening or updating a PR:

```bash
npm run validate:locales
npm run lint
npm run build
npx cypress run --component --browser chrome
```
