# OSCAR Viewer

> [!IMPORTANT]
> **Active Development Notice:** This repository is part of [ORNL/oscar](https://github.com/ORNL/oscar), an open-source research and development project from Oak Ridge National Laboratory (ORNL) that is **still under active development**. Features, APIs, workflows, and configuration defaults may evolve between releases; please evaluate releases in a non-operational test environment before field use and report issues via [ORNL/oscar Issues](https://github.com/ORNL/oscar/issues).

OSCAR Viewer (`4.3.0`) is the 11-language (`en`, `es`, `fr`, `el`, `zh`, `hi`, `ar` [RTL], `bn`, `pt`, `ru`, `ur` [RTL]) web operator and administration interface for [ORNL/oscar](https://github.com/ORNL/oscar), supporting real-time radiation portal and mobile detector monitoring, alarm adjudication with bulk guardrails, fail-closed Operational Views, multi-format streaming reports, Cargo NII (WCO UFF) radiograph inspection, and UPS power visibility.

It also provides Predictive Subsystem Health ("Long-Term Status of Health") with Automated Post-Maintenance Before/After Verification, Seasonal & Year-over-Year Analysis, Cross-Site Equipment & Firmware Reliability Benchmarking, a Visual 20-Rule Threshold Editor (`/extensions?tab=diagnostics`), instant sub-50 ms Multi-Year Operational Analytics (`/national-view` & `/dashboards`), Admin Operator Assessment & Multi-Port Oversight (`/national-view` & `/users`), and a detached Zero-SSH Host Administration Console (`/health?tab=infrastructure`).

## Architecture & Toolchain

- **Framework & Compiler:** Next.js 16 (`16.4.2`), React 19 (`19.3.1`), and strict TypeScript 5.9 (`ignoreBuildErrors: false`) compiled with Next.js 16's Rust SWC toolchain. Static export (`output: 'export'` to `web/`) runs via `next build --webpack` because the pinned `osh-js` source package loads web workers through `worker-loader`.
- **Mapping:** Leaflet (`1.9.4`) + Protomaps PMTiles (`pmtiles` / `protomaps-leaflet`) is the sole map stack for both online tiles and air-gapped regional `.pmtiles` v3 vector/raster basemaps.
- **Pinned `osh-js` Dependency:** Locked to immutable commit [ORNL/osh-js@3a1521b6](https://github.com/ORNL/osh-js/commit/3a1521b66d55ffebc1898c456cda9c411f9fc72b) and lockfile integrity hash. OSCAR imports only `osh-js/source/core/...` (including reviewed MQTT MessagePort and CORS-safe credential handling), so the full upstream archive affects install size rather than the static production bundle.
- **Production Deployment:** OSCAR Viewer is bundled into [ORNL/oscar](https://github.com/ORNL/oscar) release archives. **Ubuntu Server Bare-Metal Autoinstall USB** is the recommended production deployment, with manual Ubuntu Server and Windows 11 + WSL 2 supported as alternatives.

## Development

Use Node.js 22.12 or newer on an even-numbered release line (22, 24, or 26+). Odd-numbered Node.js releases are not supported.

```sh
npm ci
npm run audit:dependencies
npm run validate:locales
npm run lint
npm run test:component
npm run build
```

Cypress component tests run on Vite and headless Chromium (defaulting to `chrome`) with GPU isolation (`--disable-gpu`) and desktop anti-throttling flags (`CalculateNativeWinOcclusion`, `UseEcoQoSForBackgroundProcess`, `IntensiveWakeUpThrottling`, `HighEfficiencyModeAvailable`, and `BackForwardCache` disabled) so local runs do not stall when you browse in another window. To use a separate browser binary (such as Microsoft Edge on Windows), set `CYPRESS_BROWSER=edge` (PowerShell: `$env:CYPRESS_BROWSER="edge"`).

## Predictive Subsystem Health & Collapsed Exception Strip

- **Collapsed Dashboard Exception Strip (`/`):** Lane Status defaults to collapsed on `/` to place the Active Alarm Table above the fold on 50-lane portals, displaying only non-zero issue pills (`Cameras down`, `RPMs offline`, `Tampers active`, `Maintenance`) with quick-jump popovers or an `All subsystems nominal` badge and 1-click expand.
- **Long-Term Status of Health (`/health` & `/lane-view`):** Surfaces 19 built-in evidence-first maintenance indicators with universal 4-language (`en`, `es`, `fr`, `el`) plain-language titles, telemetry, causes, checks, advisors, and subtle technical code chips, grouping (`Flat`, `By Issue Type`, `By Lane`), atomic **Bulk Multi-Select Maintenance Triage** (`Defer to Maintenance`, `Snooze`, `Dismiss at Baseline`, `Resolve`, `Reopen`, shared note, and optional per-target service annotations for up to 100 indicators) with Smart Re-Arming, a 14/30-day 50-Lane Fleet Health Matrix, correlated multi-lane outages, Mobile Spectroscopic Units and read-only Host Hardware cards, the collapsible **Assessment Rules & Advisors** SPI table, the newest-first **Historical Rollup Backfill** banner, and per-lane 7/30/90-day baseline envelopes, UTC diurnal heatmaps, fault burst timelines, and technician service annotations.
- **Fleet Reliability Export & `SUBSYSTEM_HEALTH` Reports:** Generates streaming **Subsystem Health & Maintenance History** (`SUBSYSTEM_HEALTH`) reports in `PDF`, `CSV`, `JSON`, and `Excel (.xlsx)` from `/report`, and lets administrators preview and download air-gap-safe, de-identified Fleet Reliability JSON packages from `/health`.

## Reports, Cap Transparency & Localization

- **Streaming Multi-Year Reports:** `CSV`, `JSON`, and `Excel (.xlsx)` stream complete multi-year results untruncated. `PDF` detail tables cap at `10,000` rows with an explicit warning banner, and multi-year Event PDFs automatically roll up daily series into monthly summaries. Inline browser previews enforce a `10 MiB` hard ceiling via `X-OSCAR-Object-Size` / `Content-Length` and a streaming byte guard, directing operators to download larger files directly.
- **Cap & Indexing Transparency:** Localized (`en`, `es`, `fr`, `el`) banners surface server limits, background indexing, stale shares, and capped result subsets across Reports (`/report`), Cargo UFF (`/extensions`, SMB Picker, Adjudication, Event Log), Bulk Adjudication, Daily File Table, and Alarm Stats widgets.
- **Locale Catalogs:** All four UI catalogs live in `src/locales/{en,es,fr,el}.json` and must pass `npm run validate:locales` for exact key and `{placeholder}` parity.

## Retained Alarm Media

Event Details uses the occupancy observation UUID as the public media identity. Before requesting a legacy MP4, the Viewer makes an authenticated request to:

```text
{sensorhub bucket endpoint}/videos/media/{event UUID}
```

A `200` response must use retained-media schema version 1 and contain exactly five independently decodable JPEGs per camera: first, 25%, middle, 75%, and last. The Viewer validates the event identity, schema, frame positions, distinct source-frame ordinals, sizes, dimensions, content types, and event-scoped asset paths before displaying anything. It accepts at most a 1 MiB catalog, eight camera sets, 12 MiB and 20 megapixels per frame, and 64 MiB and 120 megapixels of declared media per event; either frame dimension is limited to 6,000 pixels. Catalog and image response bodies are read through hard streaming byte limits, so a missing or dishonest `Content-Length` cannot make the browser buffer an unbounded response before validation.

Camera UIDs, source-frame ordinals, and source video timestamps remain visible in the gallery. The Viewer initially downloads only the selected frame for each camera, schedules at most three frame requests across the event, and downloads another frame when the operator selects it. Successfully loaded frame object URLs are reused until the event or page changes. Individual missing or undecodable images fail independently, so the other evidence stays usable.

A `404` means that the event predates retained media, so the existing `videoPaths` MP4 player is used. Authentication, server, timeout, and malformed-response failures display a warning before offering that same fallback; they are not silently treated as legacy data. Catalog and image requests have a 10-second deadline. During the backend rollback-grace period, the retained gallery is shown first and the still-available source MP4 remains available beneath it. The catalog request bypasses browser caching, while private JPEG responses may use the backend's short cache lifetime. Authenticated JPEGs are held only in memory and their object URLs are revoked when the event or page changes.

Run the focused contract and rendering tests with:

```sh
npm run test:retained-media
```

## Sharing Occupancies

Use **Share occupancy** in an occupancy preview or on Event Details to copy a link. Links use `/event-details/?id=<observation_id>&node=<encoded_api_endpoint>` and load the stored observation directly, including when opened in a new browser or refreshed. Both alarm and non-alarm occupancies can be shared. For live occupancies, Share resolves the stored observation ID; if storage is still pending, retry shortly.

Recipients must sign in and have access to the source node, and remote nodes must be configured on their Servers page (all connections enforce HTTPS). Links contain no credentials and do not grant additional access. The `node` parameter identifies the configured API endpoint independently of user-chosen node names; an ID-only link is also accepted when it unambiguously identifies an occupancy among configured nodes. Links stop working if the observation is removed by retention or deletion.

The query-string route supports the Viewer's static export without new server rewrite rules, while existing navigation without parameters remains supported.
