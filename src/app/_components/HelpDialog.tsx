"use client";

import * as React from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    LinearProgress,
    Paper,
    Stack,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tabs,
    Typography,
} from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import GpsFixedRoundedIcon from '@mui/icons-material/GpsFixedRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';
import NewReleasesRoundedIcon from '@mui/icons-material/NewReleasesRounded';
import Link from 'next/link';
import { Locale, useLanguage } from '@/app/contexts/LanguageContext';
import {
    CONSOLE_PAGE_CARD_ICON_KEYS,
    PLATFORM_ICONS,
    PlatformIconBadge,
    PlatformIconKey,
    renderTextWithIconsAndCode,
    TOP_BAR_TOOL_ICON_KEYS,
    triggerPlatformSpotlight,
} from '@/app/_components/common/PlatformIcons';
import {
    exportSupportBundle,
    SupportBundleExportResult,
    SupportBundleNode,
    SupportClientStateSummary,
} from '@/lib/data/oscar/SupportDiagnostics';
import {
    CONSOLE_PAGE_CARD_GUIDE_SLUGS,
    getContextualVideoGuidesForPath,
    getVideoGuideBySlug,
    getVideoGuideCaptionTracks,
    GLOSSARY_INDEX_GUIDE_SLUGS,
    REPORT_CARD_GUIDE_SLUGS,
    resolveVideoGuidesBySlugs,
    syncVideoElementCaptionLocale,
    VIDEO_GUIDE_UI_STRINGS,
    VIDEO_GUIDES_CATALOG,
    VideoGuideEntry,
    VideoGuideTrackId,
} from '@/lib/data/oscar/VideoGuidesCatalog';
import TrainingSandboxLauncherCard from '@/app/_components/sandbox/TrainingSandboxLauncherCard';
import { TlsCertificateTrustCard } from '@/app/_components/users/TlsCertificateTrustCard';
import {
    CURRENT_WHATS_NEW_RELEASE_ID,
    markWhatsNewSeen,
    WHATS_NEW_RELEASES,
    WHATS_NEW_UI_STRINGS,
} from '@/lib/data/oscar/WhatsNewCatalog';

const SYSTEM_UPDATE_SHORTCUT_COPY: Record<Locale, { title: string; desc: string; button: string }> = {
    en: {
        title: 'Zero-Login GitHub, Release Channels & Offline System Update (Administrators)',
        desc: 'Check ORNL/oscar GitHub Releases without a GitHub account or token (default Production Stable — Latest, or opt-in Development Pre-release), verify SHA-256 checksums, and upgrade OSCAR 4.0.0+ in place with automatic rollback — or upload an offline release .zip.',
        button: 'Open System Update',
    },
    es: {
        title: 'Actualización del sistema sin cuenta, canales de versión y .zip (Administradores)',
        desc: 'Consulte ORNL/oscar en GitHub Releases sin cuenta ni tokens (canal Producción Estable predeterminado o Desarrollo Prelanzamiento opcional), verifique sumas SHA-256 y actualice OSCAR 4.0.0+ directamente con reversión automática — o cargue un .zip sin conexión.',
        button: 'Abrir actualización del sistema',
    },
    fr: {
        title: 'Mise à jour système sans compte, canaux de version et .zip (Administrateurs)',
        desc: 'Vérifiez ORNL/oscar sur GitHub Releases sans compte ni jeton (canal Production Stable par défaut ou Développement Préversion optionnel), contrôlez les sommes SHA-256 et mettez à niveau OSCAR 4.0.0+ en place avec retour arrière automatique — ou importez un .zip hors ligne.',
        button: 'Ouvrir la mise à jour système',
    },
    el: {
        title: 'Ενημέρωση συστήματος χωρίς σύνδεση, κανάλια εκδόσεων & .zip (Διαχειριστές)',
        desc: 'Ελέγξτε το ORNL/oscar στο GitHub Releases χωρίς λογαριασμό ή διακριτικό (προεπιλογή Παραγωγή Σταθερή ή προαιρετική Ανάπτυξη Προέκδοση), επαληθεύστε αθροίσματα SHA-256 και αναβαθμίστε το OSCAR 4.0.0+ επιτόπου με αυτόματη επαναφορά — ή μεταφορτώστε ένα .zip εκτός σύνδεσης.',
        button: 'Άνοιγμα ενημέρωσης συστήματος',
    },
};

const TOP_BAR_TOOLS_CARD_TITLE: Record<Locale, string> = {
    en: 'Top-Bar Console Controls & Visual Symbols',
    es: 'Controles y símbolos visuales de la barra superior',
    fr: 'Commandes et symboles visuels de la barre supérieure',
    el: 'Στοιχεία ελέγχου & οπτικά σύμβολα επάνω γραμμής',
};

interface HelpSectionItem {
    title: string;
    summary: string;
}

interface GlossaryEntry {
    term: string;
    meaning: string;
}

interface LocalizedHelpContent {
    dialogTitle: string;
    dialogSubtitle: string;
    tabs: {
        pages: string;
        reports: string;
        glossary: string;
        links: string;
    };
    pagesIntro: string;
    pages: HelpSectionItem[];
    reportsIntro: string;
    reports: HelpSectionItem[];
    formatsTitle: string;
    formats: HelpSectionItem[];
    glossaryIntro: string;
    glossaryTermHeader: string;
    glossaryMeaningHeader: string;
    glossary: GlossaryEntry[];
    linksIntro: string;
    adminLinkLabel: string;
    adminLinkDesc: string;
    videoGuidesLinkLabel: string;
    videoGuidesLinkDesc: string;
    supportBundleTitle: string;
    supportBundleDesc: string;
    supportBundlePrivacyNote: string;
    supportBundleButtonLabel: string;
    supportBundleCombinedSuccess: (fileName: string) => string;
    supportBundleClientFallback: (fileName: string) => string;
    supportBundleUnexpectedError: string;
    closeLabel: string;
}

const HELP_CONTENT: Record<Locale, LocalizedHelpContent> = {
    en: {
        dialogTitle: 'OSCAR 4.2.0 Operator Quick Guide & Glossary',
        dialogSubtitle: 'Plain-language reference for console workflows, multi-format reports, and radiation portal terminology.',
        tabs: {
            pages: 'Console Pages',
            reports: 'Reports & Exports',
            glossary: 'Key Terms Explained',
            links: 'Manual & Video Guides',
        },
        pagesIntro: 'Use the left navigation drawer to switch between OSCAR operator views:',
        pages: [
            {
                title: 'Dashboard (`/`)',
                summary: 'Real-time site map, Unadjudicated Alarms feed with Event Preview (`Gamma (CPS)` / `Neutron (CPS)` charts and grouped NORM-first isotope selector), Global Active-Alarm Banner across every route with pulsing lane highlight, layout customization, and quick adjudication drawer. Lane Status starts collapsed as the Dashboard Exception Strip so the Unadjudicated Alarms table sits above the fold on 50-lane portals, showing only active alarms/issues or an All Subsystems Nominal badge with 1-click expand. Unread alarms appear in bold with a dot and sync per lane across workstations; filter with Unread only or quick time windows (`15m`, `1h`, `24h`, `15d`) and acknowledge rows individually, in bulk, or across your active Operational View.',
            },
            {
                title: 'Events (`/event-log`)',
                summary: 'Searchable historical log of all occupancies, alarms, and faults across local and federated nodes. Search by Vehicle or ISO 6346 Container ID (or paste a WCO UFF UUID / `.uff` filename when Cargo NII is enabled) to launch Multi-Pass Comparison or 16-bit Cargo X-Ray inspection, filter by Event UUID, lane, time window, Adjudication Code (`Code 9998`, `Code 9999`, `1–11`, or custom), or nested AND/OR rules, and bulk-adjudicate selected alarms.',
            },
            {
                title: 'Status of Health (`/health`)',
                summary: 'Summary-first 4-tab console (`Live Lanes`, `Maintenance Issues`, `Fleet Matrix & Mobile`, and `Host, Power & Rules`) backed by a compact top posture strip. Filter live lanes with clickable status ovals, search by lane/node, and jump straight from a lane’s Maintenance badge to compact grouped diagnostics (`Flat`, `By Issue Type`, `By Lane`). Every card renders plain-language localized titles, observed telemetry, possible causes, recommended checks, and advisor text across all 4 languages (`en`, `es`, `fr`, `el`) with a subtle technical code footer chip; use row or group-header checkboxes to open the sticky Bulk Triage toolbar (`Defer to Maintenance`, `Snooze`, `Dismiss at Baseline`, `Resolve`, `Reopen`, or `Export Selected Handoff`) with a shared note and optional grouped per-target service annotations, plus automated 7-day Post-Maintenance Before/After Verification outcome chips (`Improved`, `Unchanged — Escalate`, `Worsened — Escalate`, `Pending 7d Window`). Use `Maintenance Handoff (NMT)` to export offline Ed25519-signed QR/JSON/CSV maintenance packages and site public key (`.pem`), and import closed-loop NMT Service Receipts (`OSCAR-SR:1:` webcam QR, file, or text) with dry-run preview. Inspect the 14/30-day 50-Lane Fleet Health Matrix, mobile units, and Cross-Site Fleet Benchmark launcher, or open `/health?tab=infrastructure` for Host Hardware, UPS battery status, TLS certificate health, Historical Rollup Backfill, Assessment Rules & Advisors, Fleet Reliability Export, and the detached Zero-SSH Host Administration Console.',
            },
            {
                title: 'Map (`/map`)',
                summary: 'Full-screen georeferenced site diagram or tile map (including air-gapped regional `.pmtiles` vector/raster basemaps under `Offline: <Layer Name>`) with live color-coded lane markers and roving mobile-detector tracks.',
            },
            {
                title: 'National (`/national-view`)',
                summary: 'Multi-node executive hub combining Site Statistics (occupancies, gamma/neutron alarms, faults, Active Maintenance, and Offline Subsystems across local and federated nodes), sub-50 ms 1y/5y/10y Multi-Year Operational Analytics (`/national-view?tab=analytics`), Admin Operator Oversight (`/national-view?tab=oversight`), and privacy-gated Cross-Site Equipment & Firmware Reliability Benchmarking (`/national-view?tab=benchmark`).',
            },
            {
                title: 'Report Generator (`/report`)',
                summary: 'On-demand reporting across Entire Node, Operational View, or Specific Lanes in PDF, CSV, JSON, and Excel (`.xlsx`) formats.',
            },
            {
                title: 'Alarm Transfer (`/alarm-transfer`)',
                summary: 'Air-gapped QR code and `.oscar-alarm.json` export/import for sharing verified compact alarm summaries and count curves offline.',
            },
            {
                title: 'Users & Access (`/users`)',
                summary: 'Self-service registration for offline FIDO2 / WebAuthn Passkeys (Face ID, Touch ID, Windows Hello, YubiKey) and local password changes (independent from Headscale + Caddy + Authentik Zero-Trust remote credentials). Administrators manage Users & Roles (`Administrator`, `Operator`, `Viewer`), Bulk CSV/Paste enrollment with 1-tap setup QR codes (`/login/enroll?token=oscar_inv_...`), Operational View user scoping, phone-free temporary passwords, Federation Service Tokens (`oscar_fed_...`), corporate or self-hosted (`ORNL/oscar-federation-hub`) OIDC / Trusted Tunnel SSO (`X-Authentik-Groups`, private-CA PEM), the Admin Operator Oversight panel (`/users?tab=oversight`), and the Backup & Hardware Replacement checklist.',
            },
            {
                title: 'Servers (`/servers`)',
                summary: 'Connect federated remote OSCAR sites over HTTPS (port 443) for National View (`/national-view`) and Multi-Pass Vehicle Search (`/event-log`): click "Use Federation Token (oscar_fed_...)" (or choose Federation Service Token) and paste the token minted on the remote site under Users & Access -> Federation Tokens.',
            },
            {
                title: 'USB Backups (`/usb-backups`)',
                summary: 'Administrator manager for zero-downtime (`0.0 s` outage) incremental backups to an external USB 3.x NVMe SSD (`NTFS` default), supporting Continual Background Sync (with automatic reconnect catch-up), Occasional Visit Sync, 1-click Safely Eject, SHA-256 verification, and off-site `oscar-backup-key.txt` download.',
            },
            {
                title: 'Runtime Extensions (`/extensions`)',
                summary: 'Upgrade-safe administrator hub for hot-swapping regional OCR model and Unicode plate-rule packs, air-gapped `.pmtiles` v3 basemaps, spectroscopy isotope libraries, trusted enterprise X.509 CA certificates, disposition policy packs, Enhanced Machine Learning (EML) plugins, optional read-only SMBv2/SMBv3 Cargo NII (WCO UFF 2.0 / 3.0) shares, and Predictive Maintenance rules — including the Visual 20-Rule Threshold Editor, `diagnostics-rules.json` packs, and Java SPI `.jar`/`.zip` diagnostic advisors (`/extensions?tab=diagnostics`) — while keeping OSCAR’s built-in defaults intact.',
            },
        ],
        reportsIntro: 'Every request generates a fresh report and overwrites earlier files with the same parameters. CSV, JSON, and Excel stream complete multi-year results without truncation; PDF detail tables cap at 10,000 rows with a warning notice, and multi-year Event PDFs roll up automatically to monthly summaries:',
        reports: [
            {
                title: 'RDS Site Report (`RDS_SITE`)',
                summary: 'Executive site KPI summary, alarm and automated disposition rates (`Code 9998: Extended Occupancy Gamma Alarm`, `Code 9999: EML Non-Threat`, and `Operator Review Required`), fault totals, storage capacity, and per-lane summary table.',
            },
            {
                title: 'Lane Report (`LANE`)',
                summary: 'Per-lane operational KPIs, alarm and automated disposition (`9998`/`9999`) rates, fault breakdown, and daily time-series activity for the selected scope.',
            },
            {
                title: 'Event Report (`EVENT`)',
                summary: 'Time-series charts and tables for Alarms & Occupancies, Alarms Only, or State of Health (`Gamma High`, `Gamma Low`, `Neutron High`, `Extended Occupancy`, `Tamper`). Multi-year Event PDFs automatically roll up daily series into monthly summaries while CSV, JSON, and Excel retain full daily rows.',
            },
            {
                title: 'Adjudication Report (`ADJUDICATION`)',
                summary: 'Starts with the All Selected Lanes (`ALL_LANES`) UpSet Alarm & Source-Category Co-Occurrence chart (populated categories first, with rare SNM intersections rolled into a crimson `Other SNM` bar summing to the exact SNM total) plus summed Disposition and Isotope Results tables, followed by per-lane breakdowns.',
            },
            {
                title: 'Adjudication Details Extract (`ADJUDICATION_DETAILS`)',
                summary: 'Line-by-line audit table of every submitted adjudication (Submission Time, Lane, Username, Occupancy Count, Code, Feedback, Secondary Inspection, Isotopes, Vehicle ID, File Paths, Occupancy ID). CSV, JSON, and Excel stream every matching row untruncated; PDF detail tables cap at 10,000 rows with a warning banner.',
            },
            {
                title: 'Vehicle Incident Report (`VEHICLE_INCIDENT`)',
                summary: 'Consolidated multi-pass incident package correlating confirmation re-scans and spectroscopic (RS350 / WebID) secondary passes for a Vehicle or ISO 6346 Container ID across local and federated nodes, including Enhanced Machine Learning (EML) classifications, radiation profile charts, OCR evidence, and disposition audit trail.',
            },
            {
                title: 'Subsystem Health & Maintenance History Report (`SUBSYSTEM_HEALTH`)',
                summary: 'Streaming maintenance work-order package bundling active and resolved diagnostic indicators, advisor recommended checks, per-lane uptime, flapping, and diurnal summaries, mobile unit and host/UPS health snapshots, technician service annotations, and automated 7-day Post-Maintenance Before/After Verification metric deltas in PDF, CSV, JSON, or Excel (`.xlsx`).',
            },
            {
                title: 'Operational Analytics & Uptime SLA Report (`OPERATIONAL_ANALYTICS`)',
                summary: 'Instant multi-year streaming analytics report built from persisted hourly rollups (zero DuckDB opens or SQL index growth), delivering 1-year, 5-year, and 10-year traffic volume, alarm rates, 24×7 shift-staffing heatmaps, `99.x%` RPM/camera uptime SLAs, and `> 8 kph` transit speed compliance in PDF, CSV, JSON, or Excel (`.xlsx`).',
            },
            {
                title: 'Operator Assessment & Oversight Report (`OPERATOR_ASSESSMENT`)',
                summary: 'Administrator-only streaming oversight package compiled from compact monthly operator rollups detailing per-operator triage latency, bulk-adjudication share and justification audit trails, Neutron bulk confirmations, multi-reviewer revisions, and active fault/rainfall context in PDF, CSV, JSON, or Excel (`.xlsx`).',
            },
        ],
        formatsTitle: 'Supported Export Formats',
        formats: [
            {
                title: 'PDF (`.pdf`)',
                summary: 'Formatted executive document with KPI cards, charts, and styled tables previewed directly in the browser. Detail tables cap at 10,000 rows with a truncation warning notice, and multi-year Event PDFs automatically roll up into monthly summaries.',
            },
            {
                title: 'CSV (`.csv`)',
                summary: 'Streams full, untruncated multi-year results as universal comma-separated text with metadata headers; previews inline (up to the browser preview limit) and opens in any spreadsheet or script.',
            },
            {
                title: 'JSON (`.json`)',
                summary: 'Streams full, untruncated multi-year machine-readable payloads containing report metadata, sections, headers, and typed rows.',
            },
            {
                title: 'Excel (`.xlsx`)',
                summary: 'Streams full, untruncated multi-year OpenXML workbooks with a Metadata sheet and dedicated formatted worksheets for each report section.',
            },
        ],
        glossaryIntro: 'Plain-language definitions of technical terms used across OSCAR:',
        glossaryTermHeader: 'Term / Acronym',
        glossaryMeaningHeader: 'Plain-Language Meaning',
        glossary: [
            {
                term: 'Occupancy',
                meaning: 'One complete passage of a vehicle, container, or pedestrian through a detection lane between entry (`GS`) and exit (`GX`).',
            },
            {
                term: 'CPS (Counts Per Second)',
                meaning: 'Raw radiation detector count rate measured each sampling interval during background or occupancy.',
            },
            {
                term: 'NSIGMA (N-Sigma)',
                meaning: 'Number of standard deviations (σ) that the gamma count rate rises above recent background; used to trigger gamma alarms consistently.',
            },
            {
                term: 'NORM',
                meaning: 'Naturally Occurring Radioactive Material — benign cargo containing natural isotopes (such as potassium-40 in fertilizer, kitty litter, or ceramics, or thorium/uranium in granite).',
            },
            {
                term: 'EML & Code 9999',
                meaning: 'Enhanced Machine Learning — Rapiscan algorithm comparing gamma energy windows to distinguish benign NORM cargo from threat sources. Non-threat NORM alarms are auto-adjudicated as `Code 9999: EML Non-Threat`.',
            },
            {
                term: 'Extended Occupancy (`Fault - Extended Occupancy`) & Code 9998',
                meaning: 'When a vehicle stays in a lane at least as long as the configured threshold (default 1 min), OSCAR raises `Fault - Extended Occupancy`. If it finishes with a gamma-only alarm (no neutron alarm), OSCAR suppresses it from the live Dashboard queue and auto-adjudicates it as `Code 9998: Extended Occupancy Gamma Alarm`. Neutron alarms are never auto-adjudicated.',
            },
            {
                term: 'WebID & DRF',
                meaning: 'WebID is the Sandia Full Spectrum isotope identification service for uploaded spectra (`N42`/SPC). The DRF (Detector Response Function) specifies the detector model and geometry.',
            },
            {
                term: 'Daily File Codes (`GB`, `GS`, `GA`, `NS`, `GX`, `SG1`–`SG3`, `SN1`–`SN2`)',
                meaning: 'Raw RPM daily CSV record codes: `GB`/`NB` = gamma/neutron background, `GS` = occupancy start, `GC`/`NC` = count profile, `GA`/`NA`/`NS` = gamma/neutron alarm, `GX` = occupancy end, `TT`/`TC` = tamper fault/clear, `SG1`–`SG3`/`SN1`–`SN2` = daily gamma/neutron setup parameters.',
            },
            {
                term: 'Event UUID',
                meaning: 'Globally unique identifier assigned to each occupancy event for exact searching, QR transfer, and cross-referencing.',
            },
            {
                term: 'Operational View (`?view=<key>`)',
                meaning: 'Named workstation filter (such as `north-gate`) selectable from the top-bar Scoped View menu (or `?view=<key>` URLs) that limits Dashboard, Events, Status of Health, Map, and Reports to assigned lanes based on account permissions.',
            },
            {
                term: 'Retained 5-Frame Media',
                meaning: 'Five evenly spaced JPEG snapshots (`frame-01.jpg`–`frame-05.jpg`) extracted from each alarm clip. After 30 days, secondary frames are pruned while the midpoint keyframe (`frame-03.jpg`) is kept.',
            },
            {
                term: 'Parquet Cold Tier (`PARQUET_PRIMARY`)',
                meaning: 'Standard storage mode where completed 30-minute PostgreSQL staging windows across all 25 persisted streams (including vehicle OCR and mobile detectors; raw `dailyFile` remains live-only) export directly into ZSTD-compressed Apache Parquet V2 archives: write-once high-rate telemetry (`RAW_TELEMETRY`) and Bloom-indexed searchable events (`RAW_EVENTS`, compacted daily and monthly) for fast multi-year queries.',
            },
            {
                term: 'Container & License Plate OCR (`ocrConfig`)',
                meaning: 'Optional per-lane background OCR (off by default). When enabled, OSCAR samples occupancy frames within CPU/memory limits, archives candidates to `PARQUET_PRIMARY`, retains JPEG evidence crops for 365 days alongside `frame-03.jpg` (preserving held and adjudicated events), auto-fills verified ISO 6346 container codes or high-confidence plates into blank Vehicle ID fields, and displays clickable suggestion chips.',
            },
            {
                term: 'Passkeys (WebAuthn / FIDO2) & Persistent Sessions',
                meaning: 'Phishing-resistant public-key sign-in using Face ID, Touch ID, Windows Hello, or hardware security keys (such as YubiKey) verified locally with zero internet dependency. Sessions persist across browser restarts, server reboots, and `oscar upgrade` until explicit Log Out or administrator revocation; facilities prohibiting personal devices can use individual local passwords.',
            },
            {
                term: 'Federation Service Tokens (`oscar_fed_...`)',
                meaning: 'Scoped Bearer / MQTT credentials created in Users & Access (`/users`) for multi-site National View (`/national-view`) and Multi-Pass Vehicle Search (`/event-log`) without sharing human passwords (issued with read-only `Viewer` or `Operator` scope and pasted on `/servers`).',
            },
            {
                term: 'Pluggable Runtime Extensions & Regional Packs (`/extensions`)',
                meaning: 'Upgrade-safe administrator hub for hot-swapping regional OCR model/plate-rule packs, offline regional `.pmtiles` vector/raster basemaps, secondary-inspection spectroscopy isotope libraries, trusted enterprise X.509 CA certificates, disposition policy packs, EML plugins, optional Cargo NII (WCO UFF) shares, and Predictive Maintenance rule packs (`diagnostics-rules.json`) or Java SPI `.jar`/`.zip` diagnostic advisors (`/extensions?tab=diagnostics`) without overwriting built-in defaults.',
            },
            {
                term: 'Continual & Occasional USB NVMe Backups (`/usb-backups`)',
                meaning: 'Zero-downtime (`0.0 s` outage) incremental backup to an external USB 3.x NVMe SSD (`NTFS` default, readable on Windows, macOS, and Linux). Supports Continual Background Sync (with automatic catch-up on reconnect), Occasional Visit Sync, 1-click Safely Eject, laptop delta copy, and cold-iron recovery (`oscar usb-backup restore`).',
            },
            {
                term: 'WCO UFF 2.0 / 3.0 & HEMD Cargo Radiographs (`/extensions` -> Cargo NII)',
                meaning: 'World Customs Organization Unified File Format (`.uff`) cargo X-ray packages (off by default for zero screen clutter). Operators can always inspect local `.uff` files in Secondary Inspection, or browse an administrator-configured read-only SMBv2/SMBv3 share by scanner, time window, UFF UUID, or 1-character fuzzy container match — with 16-bit window/level and HEMD (`Z_eff`) material review aligned to RPM counts, sharded indexing with truncation notices, and zero-download adjudication linking.',
            },
            {
                term: 'Hands-On Training Sandbox & Guided Academy (`oscar-sandbox`)',
                meaning: 'Isolated ephemeral `:8444` practice environment (`sudo bash oscar.sh sandbox start` / `.\\oscar.bat sandbox start`) that never writes to production PostgreSQL, Parquet archives, or site configuration. Includes a built-in RPM, camera, OCR, Cargo UFF, WebRelay, and RS-350 simulator, a 4-language Training Coach with 1-click scenario injection, Split-Pane SensorHub Admin, an Extend `+2h` session timer, 1-page PDF Completion Record, and full cleanup (`< 2 s`) on exit.',
            },
            {
                term: 'RPM Lights & Sound (`webRelayConfig` — WebRelay-Quad)',
                meaning: 'Optional per-lane network relay control (off by default) for ControlByWeb WebRelay-Quad units driving RPM pillar beacons, audible sounders, and optional auxiliary dry-contact relays. Supports Automatic (`AUTO`) gating (suppressing `Code 9999` and optionally `Code 9998`, pulsing Gamma/Neutron alerts on actionable alarms, and failing safe to hardware pass-through when stopped), Pass-Through, Muted, and live Administrator manual controls in `/health`, `/lane-view`, and `/sensorhub/admin`.',
            },
            {
                term: 'Side-by-Side CAS RPM Edge Proxy (`oscar-rpm-proxy`)',
                meaning: 'Optional isolated Docker stack (`sudo bash oscar.sh rpm-proxy` / `.\\oscar.bat rpm-proxy`) for operating OSCAR alongside an existing Central Alarm Station (CAS). Fans out `1–50` single-client Rapiscan RPM TCP streams at `< 1 ms` latency via Port-Mapped or Transparent Virtual-IP mode, replays cached setup frames, keeps CAS connected across OSCAR restarts/upgrades, and propagates physical RPM disconnects in `<= 4.0 s`.',
            },
            {
                term: 'Custom Dashboards (/dashboards)',
                meaning: 'Opt-in operator workspace (`/dashboards`) for building, arranging, and sharing multi-widget wallboards from starter templates (`Multi-Lane Wallboard`, `Alarm & Map Overview`, `Statistics Overview`) or blank 12-column grids. Scopes layouts per operator and Operational View, enforces scale-safe per-page caps (`<= 4` live video streams, `<= 6` live charts, `<= 512 KiB` JSON import, `>= 60 s` or manual statistics refresh), and leaves the built-in `/` Dashboard unchanged.',
            },
            {
                term: 'Mobile Detector System',
                meaning: 'Dedicated system module for roving radiation walkers (`RS-350 Backpack` ANSI N42.42 and `Kromek D5`). Displays live GPS patrol breadcrumb trails and georeferenced alarm pins on `/map`, renders 1,024-channel gamma energy spectra and dose-rate telemetry (plus `Indoor / GPS unavailable` fallback) in `/lane-view`, and hides fixed-portal camera, OCR, WebRelay, and Extended Occupancy options.',
            },
            {
                term: 'UPS (Uninterruptible Power Supply) & Controlled Graceful Shutdown',
                meaning: 'Optional battery-backup monitor (`oscar.sh ups configure` on Linux via NUT, `apcupsd`, or USB HID `sysfs`; `oscar.bat ups configure` on Windows via `Win32_Battery`, NUT, or APC) that keeps OSCAR running during brief outages and protects stored records during extended power loss. When configured, `/health` displays live read-only battery charge, estimated runtime, load, and shutdown thresholds, while active power-loss or fault states raise a compact alert banner across every Viewer page (zero UI clutter when unconfigured). At the configured threshold, the host agent stops OSCAR gracefully, runs PostgreSQL `CHECKPOINT;`, stops the database, and syncs disks before optional host power-off.',
            },
            {
                term: 'Long-Term Status of Health (Predictive Subsystem Health)',
                meaning: 'Continuous maintenance workspace across `/health`, `/lane-view`, `/national-view`, and the `Subsystem Maintenance` dashboard widget. Displays a 14/30-day 50-Lane Fleet Health Matrix, correlated multi-lane outages, Mobile Spectroscopic Units and read-only Host Hardware cards, and a per-lane 7/30/90-day trend drawer (Site Peer Envelope, UTC Diurnal Clock Heatmap, Event Burst Barcode, and Log Maintenance Action markers).',
            },
            {
                term: 'Collapsed Dashboard Exception Strip (/)',
                meaning: 'Default-collapsed Lane Status bar on Dashboard (`/`) that puts the Active Alarm Table immediately above the fold on 50-lane portals. Shows only non-zero issue pills (`Cameras down`, `RPMs offline`, `Tampers active`, `Maintenance`) with quick-jump popovers — or a compact `All subsystems nominal` badge — and restores the full Lane Status grid in one click.',
            },
            {
                term: 'Maintenance Indicators (19 Built-In) & Smart Re-Arming',
                meaning: 'Nineteen built-in evidence-first rules across radiation detectors (including rainfall washout context that suppresses false drift alerts while preserving secondary inspection rules), lane motion, camera/OCR, mobile detectors, host health/UPS, and operational stability. Cards render plain-language localized titles, Observed Telemetry, Possible Causes, Recommended Checks, advisor guidance, and Reachback Notes across all 4 languages with a subtle technical code footer chip. Operators can act on one card or bulk-select up to 100 indicators via row or group-header checkboxes in the sticky Bulk Triage bar — applying Snooze (`24h`/`7d`/`30d`), Defer to Maintenance (hides from Dashboard indefinitely while staying open on `/health`), Mark Resolved (resets the watch clock to post-repair data), Reopen, or Dismiss at Current Baseline (Smart Re-Arming reopens automatically if rates worsen or severity escalates) with a shared note and optional per-target service annotations.',
            },
            {
                term: 'Assessment Rules & Advisors (/health)',
                meaning: 'Collapsible read-only inspection table on `/health` listing every active built-in and `ServiceLoader` plugin Layer 1 `SubsystemAssessmentRule` (rule version, source, priority, target code, and effective thresholds) alongside registered Layer 2 `EquipmentDiagnosticAdvisor` packs that tailor possible causes and recommended field checks by hardware family. Administrators can jump straight to `/extensions?tab=diagnostics` (`Manage Rule Packs & Plugins in Extensions`) to hot-swap no-code `diagnostics-rules.json` threshold/toggle packs or compiled Java SPI `.jar`/`.zip` plugins upgrade-safe under `/var/lib/oscar/extensions/diagnostics/`.',
            },
            {
                term: 'Historical Rollup Backfill (/health)',
                meaning: 'Bounded background worker that scans multi-year Parquet archives newest-first into compact monthly diagnostic shards so recent 90-day baselines appear first without affecting live lane monitoring. Progress appears in a banner on `/health` with administrator Pause, Resume, Retry, and Rebuild Historical Rollups controls.',
            },
            {
                term: 'Fleet Reliability Export (/health, Administrators)',
                meaning: 'Voluntary, air-gap-safe, allowlist-only JSON export of normalized subsystem reliability metrics (operating hours, indicator rates, drift distributions, SMART wear, and UPS trends) with ephemeral or longitudinal pseudonym modes. Administrators review an explicit privacy checklist and inspect the exact read-only JSON before downloading; site names, IPs, usernames, vehicle/container IDs, media, and operator free text are strictly excluded.',
            },
            {
                term: 'NMT Maintenance Handoff (Ed25519 Signed QR/JSON/CSV & Service Receipt)',
                meaning: 'Air-gap-safe closed-loop handoff on `/health?tab=issues` (`Maintenance Handoff (NMT)` or `Export Selected Handoff` from Bulk Triage). Exports Ed25519-signed multi-frame QR codes (`OSCAR-MH:1:`), signed `.json`, CSV worklists, and the site `.pem` public key for NMT field tooling, and imports NMT Service Receipts (`OSCAR-SR:1:` webcam QR scan, `.json`/`.txt` upload, or pasted text) through a mandatory dry-run preview with duplicate-import protection before updating indicators and creating service annotations.',
            },
            {
                term: 'Operator Assessment & Multi-Port Oversight (`/national-view`, `/users`, `OPERATOR_ASSESSMENT`)',
                meaning: 'Administrator oversight workspace on `/national-view?tab=oversight` and `/users?tab=oversight` backed by compact monthly operator rollups, plus the streaming `OPERATOR_ASSESSMENT` report (`PDF`/`CSV`/`JSON`/`XLSX`). Tracks alarm triage latency, bulk-adjudication patterns, multi-reviewer revisions, and active fault/rainfall context alongside bulk-adjudication guardrails (mandatory written justification at `>= 5` alarms and explicit Neutron confirmation).',
            },
            {
                term: 'Multi-Year Operational Analytics & Uptime SLAs (`/national-view`, `/dashboards`, `OPERATIONAL_ANALYTICS`)',
                meaning: 'Sub-50 ms 1-year, 5-year, and 10-year analytics on `/national-view?tab=analytics`, the opt-in `/dashboards` Operational Analytics widget, and streaming `OPERATIONAL_ANALYTICS` reports (`PDF`/`CSV`/`JSON`/`XLSX`). Computes traffic volume, alarm rates, 24×7 shift-staffing heatmaps, `99.x%` RPM/camera uptime SLAs, and `> 8 kph` transit speed compliance directly from persisted hourly rollups with zero DuckDB opens or SQL index growth.',
            },
            {
                term: 'Post-Maintenance Before/After Verification (`/health`, `/lane-view`, `SUBSYSTEM_HEALTH`)',
                meaning: 'Automated 7-day pre-service versus 7-day post-service telemetry delta verification attached to technician service annotations, indicator history, and `SUBSYSTEM_HEALTH` reports. Displays verified outcome chips (`Improved`, `Unchanged — Escalate`, `Worsened — Escalate`, or `Pending 7d Window`) so supervisors can confirm repairs or escalate unresolved faults.',
            },
            {
                term: 'Cross-Site Equipment & Firmware Reliability Benchmarking (`/national-view`, `/health`)',
                meaning: 'Privacy-gated offline aggregator for multi-site `oscar-fleet-health-export-*.json` files paired with normalized federated live reliability roll-ups across `/national-view?tab=benchmark` and `/health?tab=fleet`. Compares portal equipment models, mobile detector firmware, and climate bands while rejecting any payload containing restricted identifiers.',
            },
            {
                term: 'Visual 20-Rule Predictive Maintenance Threshold Editor (`/extensions?tab=diagnostics`)',
                meaning: 'Browser-based rule tuning interface in `/extensions?tab=diagnostics` rendered dynamically from `activeRuleCatalog`. Provides per-rule toggle switches and `[min, max]`-bounded numeric controls for all 20 built-in and custom rules, saving upgrade-safe delta-only packs without hand-editing JSON.',
            },
            {
                term: 'Zero-SSH Host Administration Console (`/health?tab=infrastructure`)',
                meaning: 'Detached, zero-`docker.sock` administrator console in `/health?tab=infrastructure` providing browser GUI parity for routine host maintenance: UPS policy and non-destructive dry-run, TLS Root CA `.crt` download and SAN refresh, cold-tier archive verify and Legal Retention Holds, Host Readiness (`host-check`), Host Health telemetry, redacted last-200-line container logs, read-only Sensor-LAN discovery, Zero-Trust Federation Hub enrollment, and CAS RPM Proxy status.',
            },
        ],
        linksIntro: 'Open the full administrator manual in SensorHub Admin or watch the bite-sized how-to video guides:',
        adminLinkLabel: 'Open SensorHub Admin & In-UI Operator Manual (`/sensorhub/admin`)',
        adminLinkDesc: 'Requires administrator sign-in. Select OSCAR Service or any sensor module and open its README tab for the localized manual.',
        videoGuidesLinkLabel: 'Open OSCAR How-To Video Guides (`ORNL/oscar-video-guides`)',
        videoGuidesLinkDesc: '40 bite-sized (< 2 min) narrated/captioned screen recordings covering Ubuntu Server Bare-Metal Autoinstall USB (recommended production deployment) plus manual Ubuntu Server and Windows 11 + WSL 2 field setup, Zero-Trust Federation Hub, native UPS monitoring & graceful controlled shutdown, Predictive Subsystem Health, Post-Maintenance Verification & Bulk Maintenance Triage (/health), Operator Assessment & Bulk Adjudication Oversight (/national-view, /users), Multi-Year Operational Analytics & Cross-Site Fleet Benchmarking (/national-view), Visual 20-Rule Predictive Maintenance Editor & Zero-SSH Host Administration (/extensions, /health), launching & using the Hands-On Training Sandbox, Custom Dashboards (/dashboards), Mobile Radiation Detectors (RS-350 & Kromek D5), per-lane WebRelay RPM Lights & Sound control, USB NVMe backups, pluggable extensions, offline .pmtiles maps, WCO Cargo UFF 16-bit X-ray inspection, lane setup, adjudication, EML, Vehicle OCR, Users & Passkeys, federation, support bundles, and multi-format reports.',
        supportBundleTitle: 'Troubleshooting & Support Bundle (`.zip`)',
        supportBundleDesc: 'Downloads a single diagnostic `.zip` combining recent browser console/network diagnostics with OSCAR server logs, module states, and JVM/storage health. If the server cannot be reached or fails to start, run `./oscar.sh support-bundle` (Linux) or `oscar.bat support-bundle` (Windows) on the host.',
        supportBundlePrivacyNote: 'Privacy & security: collected only to diagnose technical issues; passwords, tokens, session cookies, RTSP credentials, and private keys are automatically scrubbed.',
        supportBundleButtonLabel: 'Export Support Bundle',
        supportBundleCombinedSuccess: (fileName: string) => `Downloaded ${fileName} (client + server diagnostics, secrets redacted).`,
        supportBundleClientFallback: (fileName: string) => `Server bundle unreachable; downloaded client diagnostics (${fileName}). Run ./oscar.sh support-bundle or oscar.bat support-bundle on the server for host/container logs.`,
        supportBundleUnexpectedError: 'Unable to export the browser support bundle. Run ./oscar.sh support-bundle or oscar.bat support-bundle on the server.',
        closeLabel: 'Close',
    },
    es: {
        dialogTitle: 'Guía rápida y glosario del operador de OSCAR 4.2.0',
        dialogSubtitle: 'Referencia en lenguaje claro para flujos de consola, informes multiformato y terminología de pórticos de radiación.',
        tabs: {
            pages: 'Páginas de consola',
            reports: 'Informes y formatos',
            glossary: 'Términos explicados',
            links: 'Manual y videoguías',
        },
        pagesIntro: 'Use el menú lateral izquierdo para cambiar entre las vistas operativas de OSCAR:',
        pages: [
            {
                title: 'Panel (`/`)',
                summary: 'Mapa del sitio en vivo, tabla de Alarmas sin adjudicar con Vista previa del evento (gráficos `Gamma (CPS)` / `Neutrones (CPS)` y selector de isótopos agrupado con `NORM` primero), banner global de alarma activa en todas las rutas con resalte pulsante del carril, personalización de tarjetas y adjudicación rápida. El Estado del carril inicia contraído como la franja de excepciones para dejar la tabla de alarmas en primer plano en 50 carriles, mostrando solo incidencias activas o normalidad con expansión en 1 clic. Las alarmas no leídas aparecen en negrita y se sincronizan entre estaciones; filtre con Solo no leídas o ventanas rápidas (`15m`, `1h`, `24h`, `15d`) y reconozca filas de forma individual, en lote o en toda la Vista operativa.',
            },
            {
                title: 'Eventos (`/event-log`)',
                summary: 'Registro histórico de ocupaciones, alarmas y fallos en nodos locales y federados. Busque por ID de vehículo o contenedor ISO 6346 (o pegue un UUID / archivo `.uff` cuando Carga NII está activa) para abrir Comparación multipasada o radiografía de 16 bits, filtre por UUID, carril, ventana temporal, Código de adjudicación (`Código 9998`, `Código 9999`, `1–11` o personalizados) y reglas Y/O, o adjudique en lote.',
            },
            {
                title: 'Estado de salud (`/health`)',
                summary: 'Consola de 4 pestañas orientada a resumen (`Carriles en vivo`, `Avisos de mantenimiento`, `Matriz de flota y móviles` y `Servidor, energía y reglas`) con una franja superior compacta de estado. Filtre carriles en vivo con etiquetas clicables y búsqueda, y salte desde la insignia de mantenimiento de un carril a diagnósticos agrupados (`Lista`, `Por tipo de aviso`, `Por carril`). Cada tarjeta presenta títulos en lenguaje claro, telemetría observada, posibles causas, comprobaciones recomendadas y textos de asesores en los 4 idiomas (`en`, `es`, `fr`, `el`) con una etiqueta discreta de código técnico al pie; use las casillas por fila o de cabecera de grupo para abrir la barra fija de Triaje masivo (`Diferir a mantenimiento`, `Posponer`, `Descartar en la línea base`, `Resolver`, `Reabrir` o `Exportar entrega seleccionada`) con nota compartida y anotaciones de servicio agrupadas por objetivo, junto con etiquetas de Verificación posmantenimiento de 7 días (`Mejorado`, `Sin cambios — Escalar`, `Empeorado — Escalar`, `Ventana pendiente de 7 d`). Use `Entrega de mantenimiento (NMT)` para exportar paquetes QR/JSON/CSV firmados con Ed25519 y la clave pública `.pem`, e importar recibos de servicio NMT (`OSCAR-SR:1:` por cámara, archivo o texto) con vista previa previa. Revise la Matriz de salud de la flota 14/30 días, unidades móviles y acceso a Comparativa de flota, o abra `/health?tab=infrastructure` para el hardware del servidor, estado UPS, certificado TLS, indexación histórica, Reglas de evaluación y asesores, Exportación de fiabilidad de flota y la Consola de administración del host sin SSH.',
            },
            {
                title: 'Mapa (`/map`)',
                summary: 'Plano georreferenciado del sitio o mapa a pantalla completa (incluidos mapas base regionales `.pmtiles` sin conexión bajo `Offline: <Nombre>`) con marcadores de carril en vivo y rutas de detectores móviles.',
            },
            {
                title: 'Nacional (`/national-view`)',
                summary: 'Centro ejecutivo multinodo que reúne Estadísticas por sitio (ocupaciones, alarmas gamma/neutrones, fallos, Mantenimiento activo y Subsistemas sin conexión en nodos locales y federados), Analítica operativa multianual en menos de 50 ms (`/national-view?tab=analytics`), Supervisión de operadores para administradores (`/national-view?tab=oversight`) y Comparativa de fiabilidad de equipos y firmware entre sitios con control de privacidad (`/national-view?tab=benchmark`).',
            },
            {
                title: 'Generador de informes (`/report`)',
                summary: 'Generación de informes por Nodo completo, Vista operativa o Carriles específicos en formatos PDF, CSV, JSON y Excel (`.xlsx`).',
            },
            {
                title: 'Transferencia de alarmas (`/alarm-transfer`)',
                summary: 'Exportación e importación de códigos QR y archivos `.oscar-alarm.json` para compartir resúmenes de alarma verificados sin conexión.',
            },
            {
                title: 'Usuarios y acceso (`/users`)',
                summary: 'Gestión personal para registrar llaves de acceso FIDO2 / WebAuthn sin internet (Face ID, Touch ID, Windows Hello, YubiKey) y cambiar contraseñas locales (independientes del acceso remoto Zero-Trust Headscale + Caddy + Authentik). Los administradores gestionan Usuarios y roles (`Administrador`, `Operador`, `Visor`), inscripción masiva CSV/pegado con códigos QR (`/login/enroll?token=oscar_inv_...`), alcance por Vista operativa, tokens de federación (`oscar_fed_...`), SSO OIDC / túnel (`ORNL/oscar-federation-hub`, `X-Authentik-Groups`, CA PEM privada), el panel de Supervisión de operadores (`/users?tab=oversight`) y la lista de copia de seguridad y reemplazo de hardware.',
            },
            {
                title: 'Servidores (`/servers`)',
                summary: 'Conecte sitios OSCAR remotos por HTTPS (puerto 443) para Vista Nacional (`/national-view`) y Búsqueda multipasada (`/event-log`): pulse «Usar token de federación (oscar_fed_...)» (o elija Token de servicio de federación) y pegue el token creado en el sitio remoto en Usuarios y acceso -> Tokens de federación.',
            },
            {
                title: 'Copias USB (`/usb-backups`)',
                summary: 'Gestión administrativa de copias incrementales sin interrupción (`0,0 s`) en un SSD externo USB 3.x NVMe (`NTFS` predeterminado), con Sincronización Continua Automática, Sincronización Ocasional, Expulsión Segura en 1 clic, verificación SHA-256 y descarga de `oscar-backup-key.txt`.',
            },
            {
                title: 'Extensiones de ejecución (`/extensions`)',
                summary: 'Centro administrativo persistente ante actualizaciones para cambiar en caliente modelos y reglas regionales OCR, mapas regionales sin conexión `.pmtiles` v3, bibliotecas de espectroscopia secundaria, certificados CA X.509, paquetes de códigos de adjudicación, complementos de Aprendizaje Automático Mejorado (EML), recursos SMBv2/SMBv3 opcionales de solo lectura para Carga NII (WCO UFF 2.0 / 3.0) y reglas de Mantenimiento predictivo — incluido el Editor visual de umbrales de 20 reglas, paquetes `diagnostics-rules.json` y asesores Java SPI `.jar`/`.zip` (`/extensions?tab=diagnostics`) — conservando los valores predeterminados integrados.',
            },
        ],
        reportsIntro: 'Cada solicitud genera un archivo nuevo y sobrescribe cualquier archivo previo con los mismos parámetros. CSV, JSON y Excel transmiten resultados multianuales completos sin truncar; las tablas detalladas en PDF se limitan a 10.000 filas con aviso y los informes de eventos multianuales en PDF se agrupan automáticamente por mes:',
        reports: [
            {
                title: 'Informe del sitio RDS (`RDS_SITE`)',
                summary: 'Resumen ejecutivo del sitio, tasas de alarma y disposición automática (`Código 9998`, `Código 9999` frente a `Revisión de operador`), fallos, almacenamiento y tabla por carril.',
            },
            {
                title: 'Informe de carril (`LANE`)',
                summary: 'Indicadores operativos por carril, tasas de alarmas y disposición automática (`9998`/`9999`), desglose de fallos y actividad diaria.',
            },
            {
                title: 'Informe de eventos (`EVENT`)',
                summary: 'Gráficos y tablas temporales de Alarmas y ocupaciones, Solo alarmas o Estado de salud (`Gamma alto`, `Gamma bajo`, `Neutrones altos`, `Ocupación prolongada`, `Manipulación`). Los PDF multianuales se agrupan automáticamente en totales mensuales, mientras que CSV, JSON y Excel conservan todas las filas diarias.',
            },
            {
                title: 'Informe de adjudicación (`ADJUDICATION`)',
                summary: 'Comienza con el gráfico UpSet de coocurrencia de alarmas y categorías de fuente para Todos los carriles seleccionados (`ALL_LANES`) (con intersecciones SNM poco frecuentes agrupadas en `Otros SNM`) y las tablas sumadas de Disposición e Isótopos, seguidas del desglose por carril.',
            },
            {
                title: 'Extracto detallado de adjudicación (`ADJUDICATION_DETAILS`)',
                summary: 'Tabla de auditoría línea por línea de cada adjudicación enviada (hora, carril, usuario, conteo, código, notas, inspección secundaria, isótopos, vehículo, archivos e ID de ocupación). CSV, JSON y Excel incluyen todas las filas sin truncar; el PDF limita las tablas detalladas a 10.000 filas con un aviso.',
            },
            {
                title: 'Informe de incidente de vehículo (`VEHICLE_INCIDENT`)',
                summary: 'Paquete consolidado multipasada que correlaciona reescaneos de confirmación y pasadas secundarias espectroscópicas (RS350 / WebID) para un ID de vehículo o contenedor ISO 6346 en nodos locales y federados, con clasificaciones de Aprendizaje Automático Mejorado (EML), trazas de radiación, evidencia OCR e historial de adjudicación.',
            },
            {
                title: 'Informe de estado de subsistemas e historial de mantenimiento (`SUBSYSTEM_HEALTH`)',
                summary: 'Paquete de mantenimiento en flujo continuo con indicadores de diagnóstico activos y resueltos, comprobaciones recomendadas por asesores, resúmenes de disponibilidad, oscilación y deriva diurna por carril, estado de unidades móviles y servidor/UPS, anotaciones técnicas y variaciones verificadas de 7 días de Verificación posmantenimiento en PDF, CSV, JSON o Excel (`.xlsx`).',
            },
            {
                title: 'Informe de analítica operativa y disponibilidad SLA (`OPERATIONAL_ANALYTICS`)',
                summary: 'Informe multianual instantáneo en flujo continuo generado a partir de resúmenes horarios persistidos (sin aperturas de DuckDB ni crecimiento de índices SQL), con volumen de tráfico a 1, 5 y 10 años, tasas de alarma, mapas de calor de turnos 24×7, disponibilidad SLA de `99,x %` para RPM/cámaras y cumplimiento de velocidad `> 8 km/h` en PDF, CSV, JSON o Excel (`.xlsx`).',
            },
            {
                title: 'Informe de evaluación y supervisión de operadores (`OPERATOR_ASSESSMENT`)',
                summary: 'Informe en flujo continuo reservado a administradores, compilado desde resúmenes mensuales compactos, con latencia de triaje por operador, proporción y justificaciones de adjudicación masiva, confirmaciones de neutrones, revisiones multi-revisor y contexto activo de fallos o lluvia en PDF, CSV, JSON o Excel (`.xlsx`).',
            },
        ],
        formatsTitle: 'Formatos de exportación compatibles',
        formats: [
            {
                title: 'PDF (`.pdf`)',
                summary: 'Documento ejecutivo con tarjetas KPI, gráficos y tablas visualizado en el navegador. Las tablas detalladas tienen un límite de 10.000 filas con aviso de truncamiento, y los informes de eventos multianuales se agrupan automáticamente por mes.',
            },
            {
                title: 'CSV (`.csv`)',
                summary: 'Transmite resultados multianuales completos sin truncar en texto separado por comas con metadatos; ofrece vista previa integrada (hasta el límite del navegador) y se abre en cualquier hoja de cálculo o script.',
            },
            {
                title: 'JSON (`.json`)',
                summary: 'Transmite resultados multianuales completos sin truncar en formato estructurado legible por máquina con metadatos, secciones, encabezados y filas tipadas.',
            },
            {
                title: 'Excel (`.xlsx`)',
                summary: 'Transmite libros OpenXML multianuales completos sin truncar con una hoja de metadatos y hojas dedicadas para cada sección del informe.',
            },
        ],
        glossaryIntro: 'Definiciones en lenguaje claro de los términos técnicos utilizados en OSCAR:',
        glossaryTermHeader: 'Término / Sigla',
        glossaryMeaningHeader: 'Significado en lenguaje claro',
        glossary: [
            {
                term: 'Ocupación (Occupancy)',
                meaning: 'Un paso completo de un vehículo, contenedor o peatón por un carril entre el inicio (`GS`) y el fin (`GX`).',
            },
            {
                term: 'CPS (Conteos por segundo)',
                meaning: 'Tasa bruta de conteo del detector de radiación medida en cada intervalo de muestreo.',
            },
            {
                term: 'NSIGMA (N-Sigma)',
                meaning: 'Número de desviaciones estándar (σ) que el conteo gamma supera al promedio reciente de fondo.',
            },
            {
                term: 'NORM',
                meaning: 'Material radiactivo de origen natural: carga benigna con isótopos naturales (fertilizantes, arena para gatos, cerámica, granito).',
            },
            {
                term: 'EML y Código 9999',
                meaning: 'Aprendizaje automático mejorado (Enhanced Machine Learning): algoritmo Rapiscan que compara ventanas de energía gamma para distinguir carga NORM benigna de amenazas. Las alarmas NORM no amenazantes se auto-adjudican como `Código 9999: EML sin amenaza`.',
            },
            {
                term: 'Ocupación prolongada (`Fault - Extended Occupancy`) y Código 9998',
                meaning: 'Cuando un vehículo permanece en un carril al menos el umbral configurado (predeterminado 1 min), OSCAR publica `Fault - Extended Occupancy`. Si finaliza con alarma solo gamma (sin alarma de neutrones), se suprime del panel y se auto-adjudica como `Código 9998: Alarma gamma de ocupación prolongada`. Las alarmas de neutrones nunca se auto-adjudican.',
            },
            {
                term: 'WebID y DRF',
                meaning: 'Servicio Sandia Full Spectrum para identificar isótopos en espectros (`N42`/SPC). La DRF indica el modelo y la geometría del detector.',
            },
            {
                term: 'Códigos de archivo diario (`GB`, `GS`, `GA`, `NS`, `GX`, `SG1`–`SG3`, `SN1`–`SN2`)',
                meaning: '`GB`/`NB` = fondo gamma/neutrones, `GS` = inicio de ocupación, `GC`/`NC` = conteos, `GA`/`NA`/`NS` = alarma, `GX` = fin de ocupación, `TT`/`TC` = manipulación, `SG1`–`SG3`/`SN1`–`SN2` = parámetros diarios de configuración.',
            },
            {
                term: 'UUID de evento',
                meaning: 'Identificador único global asignado a cada evento de ocupación para búsqueda exacta y transferencia QR.',
            },
            {
                term: 'Vista operativa (`?view=<clave>`)',
                meaning: 'Filtro con nombre seleccionable desde el menú Vista operativa de la barra superior (o mediante `?view=<clave>`) que limita la consola a los carriles asignados según los permisos de la cuenta.',
            },
            {
                term: 'Medios retenidos de 5 fotogramas',
                meaning: 'Cinco instantáneas JPEG (`frame-01.jpg`–`frame-05.jpg`) por alarma. Tras 30 días se conserva el fotograma central (`frame-03.jpg`) y se depuran los secundarios.',
            },
            {
                term: 'Nivel frío Parquet (`PARQUET_PRIMARY`)',
                meaning: 'Modo de almacenamiento estándar en el que las ventanas de 30 minutos de PostgreSQL de las 25 salidas persistidas (incluidos el OCR de vehículos y los detectores móviles; `dailyFile` permanece solo en vivo) se exportan directamente a archivos Apache Parquet V2 con compresión ZSTD: telemetría de escritura única (`RAW_TELEMETRY`) y eventos buscables con filtros Bloom (`RAW_EVENTS`, compactados diaria y mensualmente) para consultas multianuales rápidas.',
            },
            {
                term: 'OCR de contenedores y matrículas (`ocrConfig`)',
                meaning: 'OCR en segundo plano opcional por carril (desactivado de forma predeterminada). Al activarse, muestrea fotogramas según CPU y memoria, archiva candidatos en `PARQUET_PRIMARY`, conserva recortes JPEG durante 365 días junto con `frame-03.jpg` (protegiendo eventos retenidos o adjudicados), completa automáticamente códigos ISO 6346 válidos o matrículas de alta confianza en campos vacíos y ofrece sugerencias clicables.',
            },
            {
                term: 'Llaves de acceso (WebAuthn / FIDO2) y sesiones persistentes',
                meaning: 'Inicio de sesión con clave pública resistente al phishing mediante Face ID, Touch ID, Windows Hello o llaves físicas de seguridad (como YubiKey), verificado localmente sin internet. Las sesiones persisten tras reinicios del navegador, del servidor y `oscar upgrade` hasta cerrar sesión o revocación administrativa; los recintos sin teléfonos pueden usar contraseñas locales individuales.',
            },
            {
                term: 'Tokens de servicio de federación (`oscar_fed_...`)',
                meaning: 'Credenciales Bearer / MQTT con alcance limitado emitidas en Usuarios y acceso (`/users`) para federación multisitio de Vista Nacional y búsqueda multipasada sin compartir contraseñas personales (rol `Visor` de solo lectura u `Operador`, configuradas en `/servers`).',
            },
            {
                term: 'Extensiones de ejecución y paquetes regionales (`/extensions`)',
                meaning: 'Centro administrativo persistente ante actualizaciones para cambiar en caliente modelos y reglas regionales OCR, mapas base regionales `.pmtiles` sin conexión, bibliotecas de isótopos de espectroscopia secundaria, certificados CA X.509 empresariales, paquetes de códigos de adjudicación, complementos EML, recursos opcionales Carga NII (WCO UFF) y paquetes de reglas (`diagnostics-rules.json`) o asesores Java SPI `.jar`/`.zip` de Mantenimiento predictivo (`/extensions?tab=diagnostics`) sin sobrescribir los valores predeterminados.',
            },
            {
                term: 'Copias de seguridad USB NVMe continuas y ocasionales (`/usb-backups`)',
                meaning: 'Copia incremental sin tiempo de inactividad (`0,0 s`) en un SSD externo USB 3.x NVMe (`NTFS` predeterminado, legible en Windows, macOS y Linux), con sincronización continua o bajo demanda, expulsión segura en 1 clic, copia diferencial en portátil y restauración completa (`oscar usb-backup restore`).',
            },
            {
                term: 'WCO UFF 2.0 / 3.0 y radiografías de carga HEMD (`/extensions` -> Carga NII)',
                meaning: 'Paquetes Unified File Format (`.uff`) de la Organización Mundial de Aduanas generados por escáneres de rayos X de carga (desactivado por defecto para mantener la pantalla limpia). Permite inspeccionar archivos `.uff` locales en Inspección secundaria o conectar un recurso SMBv2/SMBv3 de solo lectura por escáner, ventana temporal, UUID o coincidencia OCR difusa de 1 carácter — con revisión TIFF de 16 bits y bandas HEMD (`Z_eff`) alineadas al perfil RPM, índice fragmentado con avisos de límite y vinculación sin descarga completa.',
            },
            {
                term: 'Entorno práctico de formación y academia guiada (`oscar-sandbox`)',
                meaning: 'Entorno efímero aislado en `:8444` (`sudo bash oscar.sh sandbox start` / `.\\oscar.bat sandbox start`) que nunca escribe en PostgreSQL, Parquet ni la configuración real. Incluye simulador local de RPM, cámara, OCR, UFF de carga, WebRelay y detector móvil RS-350, Guía de Práctica en 4 idiomas con inyección en 1 clic, SensorHub Admin en pantalla dividida, extensión `+2h`, certificado PDF de 1 página y purga completa (`< 2 s`) al salir.',
            },
            {
                term: 'Luces y sonido del RPM (`webRelayConfig` — WebRelay-Quad)',
                meaning: 'Control opcional de relés en red por carril (desactivado por defecto) para unidades ControlByWeb WebRelay-Quad que gestionan balizas, sirenas y contactos secos auxiliares del pórtico RPM. Admite modo Automático (`AUTO`) (suprime `Código 9999` y opcionalmente `Código 9998`, activa alertas gamma/neutrones en alarmas reales y vuelve de forma segura a paso directo al detenerse), Paso directo, Silenciado y controles manuales de administrador en `/health`, `/lane-view` y `/sensorhub/admin`.',
            },
            {
                term: 'Proxy de borde RPM para operación paralela con CAS (`oscar-rpm-proxy`)',
                meaning: 'Pila Docker aislada opcional (`sudo bash oscar.sh rpm-proxy` / `.\\oscar.bat rpm-proxy`) para operar OSCAR junto a una estación central de alarmas (CAS) existente. Distribuye `1–50` flujos TCP Rapiscan RPM en `< 1 ms` mediante puertos mapeados o IP virtual transparente, reproduce tramas de configuración en caché, mantiene la CAS conectada durante reinicios/actualizaciones de OSCAR y propaga desconexiones reales del RPM en `<= 4,0 s`.',
            },
            {
                term: 'Paneles personalizados (Custom Dashboards `/dashboards`)',
                meaning: 'Espacio de trabajo opcional (`/dashboards`) para crear, reorganizar y compartir murales de widgets a partir de plantillas (`Multi-Lane Wallboard`, `Alarm & Map Overview`, `Statistics Overview`) o cuadrículas en blanco de 12 columnas. Aísla los diseños por operador y Vista operativa, aplica límites seguros por página (`<= 4` vídeos en vivo, `<= 6` gráficos en vivo, importación JSON `<= 512 KiB` y refresco estadístico `>= 60 s` o manual) y deja intacto el panel principal `/`.',
            },
            {
                term: 'Sistema de detector móvil (Mobile Detector System)',
                meaning: 'Módulo dedicado para patrullas móviles de radiación (`RS-350 Backpack` ANSI N42.42 y `Kromek D5`). Muestra trazas GPS en vivo y marcadores de alarma georreferenciados en `/map`, espectros gamma de 1.024 canales y tasa de dosis (con estado `Interior / GPS no disponible`) en `/lane-view`, y oculta las opciones exclusivas de pórtico fijo.',
            },
            {
                term: 'UPS (Sistema de Alimentación Ininterrumpida / SAI) y apagado controlado',
                meaning: 'Monitor opcional de batería de respaldo (`oscar.sh ups configure` en Linux mediante NUT, `apcupsd` o USB HID `sysfs`; `oscar.bat ups configure` en Windows mediante `Win32_Battery`, NUT o APC) que mantiene OSCAR activo en cortes breves y protege los datos almacenados ante cortes prolongados. Cuando está configurado, `/health` muestra en vivo (solo lectura) carga de batería, autonomía estimada, consumo y umbrales de apagado, y cualquier corte o fallo activo muestra un aviso compacto en todas las páginas del visor (oculto cuando no está configurado). Al alcanzar el umbral, el agente detiene OSCAR ordenadamente, ejecuta `CHECKPOINT;` en PostgreSQL, detiene la base de datos y sincroniza discos antes del apagado opcional del equipo.',
            },
            {
                term: 'Estado de salud a largo plazo (Salud predictiva de subsistemas)',
                meaning: 'Espacio continuo de mantenimiento en `/health`, `/lane-view`, `/national-view` y el widget `Mantenimiento de subsistemas`. Incluye la Matriz de salud de la flota de 14/30 días en 50 carriles, cortes correlacionados entre carriles, tarjetas de Unidades espectroscópicas móviles y Hardware del servidor en solo lectura, y el panel de tendencias por carril de 7/30/90 días (envolvente de pares del sitio, mapa de calor diurno UTC, ráfagas de fallos y marcadores de mantenimiento).',
            },
            {
                term: 'Franja contraída de excepciones en el Panel (/)',
                meaning: 'Barra contraída de forma predeterminada en el Panel (`/`) que coloca la tabla de alarmas activas arriba del todo en portales de 50 carriles. Muestra solo etiquetas con incidencias activas (cámaras caídas, RPM sin conexión, manipulaciones, mantenimiento) con acceso rápido — o una insignia `Todos los subsistemas normales` — y expande la cuadrícula completa en un clic.',
            },
            {
                term: 'Indicadores de mantenimiento (19 integrados) y reactivación inteligente',
                meaning: 'Diecinueve reglas integradas basadas en evidencia para detectores de radiación (incluido el contexto de lluvia que evita falsas alertas de deriva sin relajar la inspección secundaria), movimiento de carriles, cámaras/OCR, detectores móviles, salud del servidor/UPS y estabilidad operativa. Cada tarjeta muestra títulos en lenguaje claro, telemetría observada, posibles causas, comprobaciones recomendadas, orientación de asesores y notas de soporte en los 4 idiomas con una etiqueta discreta de código técnico al pie. Puede actuar sobre una tarjeta o seleccionar hasta 100 avisos con casillas por fila o cabecera de grupo en la barra fija de Triaje masivo — aplicando Posponer (`24h`/`7d`/`30d`), Diferir a mantenimiento (oculta del Panel indefinidamente y permanece abierto en `/health`), Marcar como resuelto (reinicia el reloj para datos nuevos tras la reparación), Reabrir o Descartar en la línea base actual (la reactivación inteligente reabre automáticamente si empeora la tasa o gravedad) con nota compartida y anotaciones de servicio opcionales por objetivo.',
            },
            {
                term: 'Reglas de evaluación y asesores (/health)',
                meaning: 'Tabla plegable de solo lectura en `/health` que muestra cada regla activa integrada o de complemento `ServiceLoader` de Capa 1 (`SubsystemAssessmentRule`: versión, origen, prioridad, código objetivo y umbrales efectivos) junto con los paquetes de asesores de Capa 2 (`EquipmentDiagnosticAdvisor`) que adaptan causas posibles y comprobaciones por familia de equipo. Los administradores pueden abrir directamente `/extensions?tab=diagnostics` (`Gestionar paquetes de reglas y complementos en Extensiones`) para cargar paquetes sin código `diagnostics-rules.json` o complementos Java SPI `.jar`/`.zip` persistentes en `/var/lib/oscar/extensions/diagnostics/`.',
            },
            {
                term: 'Indexación histórica de resúmenes (/health)',
                meaning: 'Proceso acotado en segundo plano que recorre los archivos Parquet multianuales del mes más reciente al más antiguo para generar fragmentos mensuales compactos, mostrando primero los últimos 90 días sin afectar el monitoreo en vivo. El progreso aparece en `/health` con controles de administrador para Pausar, Reanudar, Reintentar y Reconstruir resúmenes históricos.',
            },
            {
                term: 'Exportación de fiabilidad de flota (/health, Administradores)',
                meaning: 'Exportación JSON voluntaria, apta para entornos aislados y basada exclusivamente en lista permitida, con métricas normalizadas de fiabilidad de equipos (horas operativas, tasas de indicadores, derivas, desgaste SMART y eventos UPS) y seudónimos efímeros o longitudinales. El administrador revisa la lista de privacidad e inspecciona el JSON exacto en solo lectura antes de descargar; excluye nombres de sitio, IP, usuarios, IDs de vehículos/contenedores, medios y texto libre.',
            },
            {
                term: 'Entrega de mantenimiento NMT (QR/JSON/CSV firmado Ed25519 y recibo de servicio)',
                meaning: 'Intercambio de circuito cerrado apto para entornos sin conexión en `/health?tab=issues` (`Entrega de mantenimiento (NMT)` o `Exportar entrega seleccionada` desde Triaje masivo). Exporta códigos QR multiparte firmados con Ed25519 (`OSCAR-MH:1:`), `.json` firmado, listas CSV y la clave pública `.pem`, e importa recibos de servicio NMT (`OSCAR-SR:1:` por cámara, archivo `.json`/`.txt` o texto pegado) mediante una vista previa de simulación obligatoria con protección contra duplicados antes de actualizar indicadores y registrar anotaciones técnicas.',
            },
            {
                term: 'Evaluación y supervisión multipuerto de operadores (`/national-view`, `/users`, `OPERATOR_ASSESSMENT`)',
                meaning: 'Espacio administrativo de supervisión en `/national-view?tab=oversight` y `/users?tab=oversight` respaldado por resúmenes mensuales compactos, junto con el informe en flujo `OPERATOR_ASSESSMENT` (`PDF`/`CSV`/`JSON`/`XLSX`). Supervisa latencia de triaje, adjudicación masiva, revisiones multi-revisor y contexto de fallos/lluvia, aplicando salvaguardas de adjudicación masiva (justificación obligatoria en `>= 5` alarmas y confirmación explícita de neutrones).',
            },
            {
                term: 'Analítica operativa multianual y SLA de disponibilidad (`/national-view`, `/dashboards`, `OPERATIONAL_ANALYTICS`)',
                meaning: 'Analítica en menos de 50 ms a 1, 5 y 10 años en `/national-view?tab=analytics`, el widget opcional de `/dashboards` y los informes en flujo `OPERATIONAL_ANALYTICS` (`PDF`/`CSV`/`JSON`/`XLSX`). Calcula volumen de tráfico, tasas de alarma, mapas de calor de turnos 24×7, disponibilidad SLA de `99,x %` para RPM/cámaras y cumplimiento de velocidad `> 8 km/h` desde resúmenes horarios sin aperturas de DuckDB ni crecimiento de índices SQL.',
            },
            {
                term: 'Verificación posmantenimiento Antes/Después (`/health`, `/lane-view`, `SUBSYSTEM_HEALTH`)',
                meaning: 'Verificación automática de variaciones de telemetría de 7 días previos frente a 7 días posteriores en anotaciones de servicio, historial de indicadores e informes `SUBSYSTEM_HEALTH`. Muestra etiquetas de resultado verificado (`Mejorado`, `Sin cambios — Escalar`, `Empeorado — Escalar` o `Ventana pendiente de 7 d`) para confirmar reparaciones o escalar fallos persistentes.',
            },
            {
                term: 'Comparativa de fiabilidad de equipos y firmware entre sitios (`/national-view`, `/health`)',
                meaning: 'Agregador sin conexión con control obligatorio de privacidad para archivos multisitio `oscar-fleet-health-export-*.json` junto con resúmenes federados normalizados en `/national-view?tab=benchmark` y `/health?tab=fleet`. Compara modelos de pórtico, firmware de detectores móviles y zonas climáticas rechazando cualquier paquete con identificadores restringidos.',
            },
            {
                term: 'Editor visual de umbrales de 20 reglas de mantenimiento predictivo (`/extensions?tab=diagnostics`)',
                meaning: 'Interfaz visual en `/extensions?tab=diagnostics` generada dinámicamente desde `activeRuleCatalog`. Ofrece interruptores por regla y controles numéricos acotados `[mín, máx]` para las 20 reglas integradas y personalizadas, guardando paquetes diferenciales seguros ante actualizaciones sin editar JSON manualmente.',
            },
            {
                term: 'Consola de administración del host sin SSH (`/health?tab=infrastructure`)',
                meaning: 'Consola administrativa separada sin `docker.sock` en `/health?tab=infrastructure` con paridad web para mantenimiento rutinario del host: política UPS y simulación no destructiva, descarga del certificado raíz TLS `.crt` y actualización SAN, verificación del nivel frío y Retenciones legales, preparación del host (`host-check`), telemetría de hardware, últimas 200 líneas censuradas de registros de contenedores, descubrimiento de solo lectura en LAN de sensores, inscripción en el Centro de Federación Zero-Trust y estado del proxy CAS RPM.',
            },
        ],
        linksIntro: 'Abra el manual completo de administración o consulte las videoguías prácticas:',
        adminLinkLabel: 'Abrir administración de SensorHub y manual integrado (`/sensorhub/admin`)',
        adminLinkDesc: 'Requiere cuenta de administrador. Seleccione el Servicio OSCAR o cualquier módulo y abra la pestaña README.',
        videoGuidesLinkLabel: 'Abrir videoguías prácticas de OSCAR (`ORNL/oscar-video-guides`)',
        videoGuidesLinkDesc: '40 vídeos cortos (< 2 min) con subtítulos sobre instalación mediante USB de autoinstalación en servidor físico Ubuntu Server (despliegue recomendado para producción), así como instalación manual en Ubuntu Server y Windows 11 + WSL 2, Hub Zero-Trust de Federación, monitoreo UPS nativo y apagado controlado, salud predictiva de subsistemas, verificación posmantenimiento y triaje masivo (/health), evaluación y supervisión de operadores (/national-view, /users), analítica operativa multianual y comparativa de flota entre sitios (/national-view), editor visual de 20 reglas y administración del host sin SSH (/extensions, /health), entorno práctico de formación, paneles personalizados (/dashboards), detectores móviles (RS-350 y Kromek D5), luces y sonido RPM por carril (WebRelay-Quad), copias USB NVMe, extensiones, mapas .pmtiles sin conexión, radiografías WCO UFF de carga de 16 bits, carriles, adjudicación, EML, OCR de vehículos, usuarios y Passkeys, federación, soporte e informes.',
        supportBundleTitle: 'Diagnóstico y paquete de soporte (`.zip`)',
        supportBundleDesc: 'Descarga un archivo `.zip` de diagnóstico que combina eventos recientes del navegador con registros del servidor OSCAR, estado de módulos y salud de JVM/almacenamiento. Si el servidor no responde o no arranca, ejecute `./oscar.sh support-bundle` (Linux) u `oscar.bat support-bundle` (Windows) en el servidor.',
        supportBundlePrivacyNote: 'Privacidad y seguridad: se recopila únicamente para diagnosticar incidencias técnicas; contraseñas, tokens, cookies de sesión, credenciales RTSP y claves privadas se redactan automáticamente.',
        supportBundleButtonLabel: 'Exportar paquete de soporte',
        supportBundleCombinedSuccess: (fileName: string) => `Se descargó ${fileName} (diagnóstico de cliente y servidor con secretos redactados).`,
        supportBundleClientFallback: (fileName: string) => `Servidor no disponible; se descargó el diagnóstico del navegador (${fileName}). Ejecute ./oscar.sh support-bundle u oscar.bat support-bundle en el servidor.`,
        supportBundleUnexpectedError: 'No se pudo exportar el paquete de soporte del navegador. Ejecute ./oscar.sh support-bundle u oscar.bat support-bundle en el servidor.',
        closeLabel: 'Cerrar',
    },
    fr: {
        dialogTitle: 'Guide rapide opérateur et glossaire OSCAR 4.2.0',
        dialogSubtitle: 'Référence en langage clair pour les flux de console, les rapports multiformats et la terminologie des portiques.',
        tabs: {
            pages: 'Pages de la console',
            reports: 'Rapports et exports',
            glossary: 'Termes expliqués',
            links: 'Manuel et guides vidéo',
        },
        pagesIntro: 'Utilisez le tiroir de navigation gauche pour basculer entre les vues OSCAR :',
        pages: [
            {
                title: 'Tableau de bord (`/`)',
                summary: 'Carte du site en temps réel, tableau Alarmes non adjudiquées avec Aperçu de l’événement (courbes `Gamma (CPS)` / `Neutrons (CPS)` et sélecteur d’isotopes groupé avec `NORM` en tête), bannière globale d’alarme active sur toutes les vues avec mise en évidence pulsante de la voie, personnalisation des cartes et adjudication rapide. L’État des voies démarre réduit sous forme de bandeau d’exceptions afin d’afficher le tableau d’alarmes d’emblée sur 50 voies, avec uniquement les alertes actives ou un badge nominal et un dépliage en 1 clic. Les alarmes non lues s’affichent en gras et se synchronisent entre postes ; filtrez par Non lues uniquement ou fenêtres rapides (`15m`, `1h`, `24h`, `15j`) et acquittez ligne par ligne, par sélection ou sur toute la Vue opérationnelle.',
            },
            {
                title: 'Événements (`/event-log`)',
                summary: 'Journal historique des occupations, alarmes et défauts sur les nœuds locaux et fédérés. Recherchez par ID de véhicule ou conteneur ISO 6346 (ou collez un UUID / fichier `.uff` lorsque Fret NII est activé) pour ouvrir la comparaison multipassage ou la radiographie 16 bits, filtrez par UUID, voie, période, Code d’adjudication (`Code 9998`, `Code 9999`, `1–11` ou personnalisés) et règles ET/OU, ou adjugez en lot.',
            },
            {
                title: 'État de santé (`/health`)',
                summary: 'Console structurée en 4 onglets (`Voies en direct`, `Avis de maintenance`, `Matrice flotte et mobiles` et `Hôte, énergie et règles`) avec bandeau supérieur de synthèse compact. Filtrez les voies en direct à l’aide de pastilles cliquables et de la recherche, et accédez depuis le badge Maintenance d’une voie aux diagnostics groupés (`Liste`, `Par type d’avis`, `Par voie`). Chaque fiche affiche intitulés en langage clair, télémétrie observée, causes possibles, vérifications recommandées et textes conseillers dans les 4 langues (`en`, `es`, `fr`, `el`) avec une puce discrète de code technique en pied de carte ; cochez des lignes ou l’en-tête d’un groupe pour ouvrir la barre fixe de Tri groupé (`Différer en maintenance`, `Reporter`, `Ignorer au niveau actuel`, `Résoudre`, `Rouvrir` ou `Exporter le transfert sélectionné`) avec note partagée et marqueurs d’intervention groupés par cible, plus les pastilles automatiques de Vérification post-maintenance sur 7 jours (`Amélioré`, `Inchangé — Escalader`, `Dégradé — Escalader`, `Fenêtre 7 j en attente`). Utilisez `Transfert maintenance (NMT)` pour exporter hors ligne des paquets QR/JSON/CSV signés Ed25519 et la clé publique `.pem`, et importer les reçus d’intervention NMT (`OSCAR-SR:1:` par caméra, fichier ou texte) avec aperçu de simulation. Consultez la Matrice de santé de la flotte 14/30 jours, les unités mobiles et le raccourci Comparatif de flotte, ou ouvrez `/health?tab=infrastructure` pour le matériel hôte, l’état onduleur (UPS), le certificat TLS, l’indexation historique, les Règles d’évaluation et conseillers, l’Export fiabilité de flotte et la Console d’administration hôte sans SSH.',
            },
            {
                title: 'Carte (`/map`)',
                summary: 'Plan du site géoréférencé ou carte plein écran (y compris les fonds régionaux `.pmtiles` hors ligne sous `Offline: <Nom>`) avec marqueurs de voies en direct et traces des détecteurs mobiles.',
            },
            {
                title: 'National (`/national-view`)',
                summary: 'Centre de pilotage multi-nœuds combinant Statistiques des sites (occupations, alarmes gamma/neutrons, défauts, Maintenance active et Sous-systèmes hors ligne sur les nœuds locaux et fédérés), Analyse opérationnelle pluriannuelle en moins de 50 ms (`/national-view?tab=analytics`), Suivi des opérateurs pour administrateurs (`/national-view?tab=oversight`) et Comparatif inter-sites de fiabilité des équipements et firmwares avec contrôle de confidentialité (`/national-view?tab=benchmark`).',
            },
            {
                title: 'Générateur de rapports (`/report`)',
                summary: 'Génération de rapports à la demande (Nœud entier, Vue opérationnelle ou Voies spécifiques) en PDF, CSV, JSON et Excel (`.xlsx`).',
            },
            {
                title: 'Transfert d’alarme (`/alarm-transfer`)',
                summary: 'Exportation et importation hors ligne par code QR et fichier `.oscar-alarm.json` pour partager des synthèses d’alarme vérifiées sans réseau.',
            },
            {
                title: 'Utilisateurs et accès (`/users`)',
                summary: 'Gestion du compte personnel pour enregistrer des clés d’accès FIDO2 / WebAuthn hors ligne (Face ID, Touch ID, Windows Hello, YubiKey) et modifier le mot de passe local (indépendant de l’accès distant Zero-Trust Headscale + Caddy + Authentik). Les administrateurs gèrent Utilisateurs et rôles (`Administrateur`, `Opérateur`, `Lecteur`), l’inscription groupée CSV avec codes QR (`/login/enroll?token=oscar_inv_...`), le périmètre par Vue opérationnelle, les jetons de fédération (`oscar_fed_...`), la politique SSO OIDC / tunnel (`ORNL/oscar-federation-hub`, `X-Authentik-Groups`, CA PEM privée), le panneau Suivi des opérateurs (`/users?tab=oversight`) et la liste de sauvegarde et remplacement matériel.',
            },
            {
                title: 'Serveurs (`/servers`)',
                summary: 'Connectez des sites OSCAR distants en HTTPS (port 443) pour la Vue Nationale (`/national-view`) et la Recherche multipassage (`/event-log`) : cliquez sur « Utiliser un jeton de fédération (oscar_fed_...) » (ou choisissez Jeton de service de fédération) et collez le jeton créé sur le site distant dans Utilisateurs et accès -> Jetons de fédération.',
            },
            {
                title: 'Sauvegardes USB (`/usb-backups`)',
                summary: 'Gestion administrateur des sauvegardes incrémentielles sans interruption (`0,0 s`) sur SSD externe USB 3.x NVMe (`NTFS` par défaut), avec synchronisation continue ou occasionnelle, éjection sécurisée en 1 clic, vérification SHA-256 et téléchargement de `oscar-backup-key.txt`.',
            },
            {
                title: 'Extensions d’exécution (`/extensions`)',
                summary: 'Espace administrateur persistant lors des mises à niveau pour remplacer à chaud les modèles et règles OCR régionaux, les fonds de carte `.pmtiles` v3 hors ligne, les bibliothèques spectroscopiques, les certificats CA X.509, les packs de codes d’adjudication, les modules d’Apprentissage Automatique Amélioré (EML), les partages SMBv2/SMBv3 optionnels en lecture seule pour le Fret NII (OMD UFF 2.0 / 3.0) ainsi que les règles de Maintenance prédictive — dont l’Éditeur visuel des seuils des 20 règles, les packs `diagnostics-rules.json` et les greffons Java SPI `.jar`/`.zip` (`/extensions?tab=diagnostics`) — tout en conservant les valeurs par défaut intégrées.',
            },
        ],
        reportsIntro: 'Chaque demande génère un nouveau fichier et remplace tout rapport antérieur portant les mêmes paramètres. CSV, JSON et Excel diffusent des résultats pluriannuels complets sans troncature ; les tableaux détaillés PDF sont plafonnés à 10 000 lignes avec un avertissement, et les rapports d’événements PDF pluriannuels sont regroupés automatiquement par mois :',
        reports: [
            {
                title: 'Rapport de site RDS (`RDS_SITE`)',
                summary: 'Synthèse exécutive du site, taux d’alarme et de décision automatique (`Code 9998`, `Code 9999` vs `Examen opérateur`), défauts, stockage et tableau par voie.',
            },
            {
                title: 'Rapport de voie (`LANE`)',
                summary: 'Indicateurs opérationnels par voie, taux d’alarmes et de décision automatique (`9998`/`9999`), défauts et activité quotidienne.',
            },
            {
                title: 'Rapport d’événements (`EVENT`)',
                summary: 'Graphiques et tableaux chronologiques pour Alarmes et occupations, Alarmes seules ou État de santé (`Gamma haut`, `Gamma bas`, `Neutrons hauts`, `Occupation prolongée`, `Sabotage`). Les PDF pluriannuels regroupent automatiquement les séries quotidiennes par mois tandis que CSV, JSON et Excel conservent chaque ligne quotidienne.',
            },
            {
                title: 'Rapport d’adjudication (`ADJUDICATION`)',
                summary: 'Commence par le graphique UpSet de co-occurrence des alarmes et catégories de sources pour Toutes les voies sélectionnées (`ALL_LANES`) (avec regroupement des rares combinaisons SNM dans `Autres SNM`) et les tableaux cumulés Disposition et Isotopes, suivis du détail par voie.',
            },
            {
                title: 'Extraction détaillée des adjudications (`ADJUDICATION_DETAILS`)',
                summary: 'Tableau d’audit ligne par ligne de chaque décision soumise (heure, voie, utilisateur, compteur, code, notes, inspection secondaire, isotopes, véhicule, fichiers et ID d’occupation). CSV, JSON et Excel diffusent chaque ligne sans troncature ; le PDF plafonne les tableaux détaillés à 10 000 lignes avec un avertissement.',
            },
            {
                title: 'Rapport d’incident de véhicule (`VEHICLE_INCIDENT`)',
                summary: 'Dossier consolidé multipassage corrélant les contrôles de confirmation et les passages secondaires spectroscopiques (RS350 / WebID) pour un ID de véhicule ou conteneur ISO 6346 sur les nœuds locaux et fédérés, avec classifications d’Apprentissage Automatique Amélioré (EML), traces radiologiques, preuves OCR et historique d’adjudication.',
            },
            {
                title: 'Rapport de santé des sous-systèmes et maintenance (`SUBSYSTEM_HEALTH`)',
                summary: 'Dossier de maintenance diffusé en continu regroupant indicateurs actifs et résolus, vérifications recommandées par les conseillers, disponibilité, battements et dérives diurnes par voie, bilans unités mobiles et hôte/UPS, annotations techniques et écarts vérifiés sur 7 jours de Vérification post-maintenance en PDF, CSV, JSON ou Excel (`.xlsx`).',
            },
            {
                title: 'Rapport d’analyse opérationnelle et SLA de disponibilité (`OPERATIONAL_ANALYTICS`)',
                summary: 'Rapport pluriannuel instantané diffusé en continu à partir des cumuls horaires persistés (sans ouverture DuckDB ni croissance d’index SQL), incluant trafic sur 1, 5 et 10 ans, taux d’alarme, cartes thermiques d’équipes 24×7, SLA de disponibilité à `99,x %` des RPM/caméras et conformité vitesse `> 8 km/h` en PDF, CSV, JSON ou Excel (`.xlsx`).',
            },
            {
                title: 'Rapport d’évaluation et suivi des opérateurs (`OPERATOR_ASSESSMENT`)',
                summary: 'Dossier de supervision diffusé en continu réservé aux administrateurs, compilé à partir des agrégats mensuels compacts, détaillant la latence de tri par opérateur, la part et les justifications d’adjudication groupée, les confirmations neutroniques, les révisions multi-relecteurs et le contexte actif de défauts/pluie en PDF, CSV, JSON ou Excel (`.xlsx`).',
            },
        ],
        formatsTitle: 'Formats d’exportation pris en charge',
        formats: [
            {
                title: 'PDF (`.pdf`)',
                summary: 'Document exécutif mis en forme avec cartes KPI, graphiques et tableaux affiché dans le navigateur. Les tableaux détaillés sont plafonnés à 10 000 lignes avec avertissement de troncature, et les rapports d’événements pluriannuels sont regroupés automatiquement par mois.',
            },
            {
                title: 'CSV (`.csv`)',
                summary: 'Diffuse les résultats pluriannuels complets sans troncature en texte séparé par des virgules avec métadonnées ; aperçu intégré (dans la limite du navigateur) et ouverture dans tout tableur ou script.',
            },
            {
                title: 'JSON (`.json`)',
                summary: 'Diffuse les données pluriannuelles complètes sans troncature dans une charge utile structurée lisible par machine (métadonnées, sections, en-têtes et lignes typées).',
            },
            {
                title: 'Excel (`.xlsx`)',
                summary: 'Diffuse des classeurs OpenXML pluriannuels complets sans troncature avec une feuille de métadonnées et des onglets dédiés pour chaque section.',
            },
        ],
        glossaryIntro: 'Définitions en langage clair des termes techniques utilisés dans OSCAR :',
        glossaryTermHeader: 'Terme / Acronyme',
        glossaryMeaningHeader: 'Signification en langage clair',
        glossary: [
            {
                term: 'Occupation (Occupancy)',
                meaning: 'Passage complet d’un véhicule, conteneur ou piéton dans une voie entre l’entrée (`GS`) et la sortie (`GX`).',
            },
            {
                term: 'CPS (Coups par seconde)',
                meaning: 'Taux de comptage brut du détecteur mesuré à chaque intervalle d’échantillonnage.',
            },
            {
                term: 'NSIGMA (N-Sigma)',
                meaning: 'Nombre d’écarts-types (σ) dont le taux gamma dépasse la moyenne récente du bruit de fond.',
            },
            {
                term: 'NORM',
                meaning: 'Matière radioactive d’origine naturelle : fret bénin contenant des isotopes naturels (engrais, litière, céramique, granit).',
            },
            {
                term: 'EML et Code 9999',
                meaning: 'Apprentissage automatique amélioré (Enhanced Machine Learning) — algorithme Rapiscan comparant les fenêtres d’énergie gamma pour distinguer le fret NORM bénin des menaces. Les alarmes non menaçantes sont auto-adjugées en `Code 9999 : EML sans menace`.',
            },
            {
                term: 'Occupation prolongée (`Fault - Extended Occupancy`) et Code 9998',
                meaning: 'Lorsqu’un véhicule reste dans une voie au moins pendant le seuil configuré (1 min par défaut), OSCAR publie `Fault - Extended Occupancy`. S’il se termine par une alarme gamma seule (sans alarme neutron), elle est masquée du tableau de bord et auto-adjugée en `Code 9998 : Alarme gamma d’occupation prolongée`. Les alarmes neutrons ne sont jamais auto-adjugées.',
            },
            {
                term: 'WebID et DRF',
                meaning: 'Service Sandia Full Spectrum d’identification isotopique pour spectres importés (`N42`/SPC). La DRF précise le modèle et la géométrie du détecteur.',
            },
            {
                term: 'Codes de fichier quotidien (`GB`, `GS`, `GA`, `NS`, `GX`, `SG1`–`SG3`, `SN1`–`SN2`)',
                meaning: '`GB`/`NB` = fond gamma/neutrons, `GS` = début d’occupation, `GC`/`NC` = comptages, `GA`/`NA`/`NS` = alarme, `GX` = fin d’occupation, `TT`/`TC` = sabotage, `SG1`–`SG3`/`SN1`–`SN2` = paramètres quotidiens de réglage.',
            },
            {
                term: 'UUID d’événement',
                meaning: 'Identifiant unique global attribué à chaque occupation pour la recherche exacte et le transfert QR.',
            },
            {
                term: 'Vue opérationnelle (`?view=<clé>`)',
                meaning: 'Filtre nommé sélectionnable depuis le menu Vue opérationnelle de la barre supérieure (ou via `?view=<clé>`) limitant la console aux voies affectées selon les autorisations du compte.',
            },
            {
                term: 'Médias conservés à 5 images',
                meaning: 'Cinq instantanés JPEG (`frame-01.jpg`–`frame-05.jpg`) extraits par alarme. Après 30 jours, seule l’image centrale (`frame-03.jpg`) est conservée.',
            },
            {
                term: 'Niveau froid Parquet (`PARQUET_PRIMARY`)',
                meaning: 'Mode de stockage standard où les fenêtres PostgreSQL de 30 minutes des 25 flux persistés (dont l’OCR véhicules et les détecteurs mobiles ; `dailyFile` reste uniquement en direct) sont exportées directement en archives Apache Parquet V2 compressées ZSTD : télémétrie en écriture unique (`RAW_TELEMETRY`) et événements consultables à filtres Bloom (`RAW_EVENTS`, compactés chaque jour et chaque mois) pour des requêtes pluriannuelles rapides.',
            },
            {
                term: 'OCR conteneurs et plaques (`ocrConfig`)',
                meaning: 'OCR en arrière-plan facultatif par voie (désactivé par défaut). Lorsqu’il est activé, OSCAR analyse les images dans les limites CPU/mémoire, archive les détections dans `PARQUET_PRIMARY`, conserve les vignettes JPEG pendant 365 jours avec `frame-03.jpg` (en protégeant les événements retenus ou adjugés), préremplit les conteneurs ISO 6346 valides ou plaques à haute confiance et affiche des suggestions cliquables.',
            },
            {
                term: 'Clés d’accès (WebAuthn / FIDO2) et sessions persistantes',
                meaning: 'Connexion par clé publique résistante à l’hameçonnage via Face ID, Touch ID, Windows Hello ou clés physiques de sécurité (comme YubiKey), vérifiée localement sans internet. Les sessions persistent après redémarrage du navigateur, du serveur et `oscar upgrade` jusqu’à déconnexion explicite ou révocation ; les sites sans téléphones peuvent utiliser des mots de passe locaux individuels.',
            },
            {
                term: 'Jetons de service de fédération (`oscar_fed_...`)',
                meaning: 'Identifiants Bearer / MQTT à périmètre restreint créés dans Utilisateurs et accès (`/users`) pour la fédération multi-sites de la Vue Nationale et de la recherche multipassage sans partager de mots de passe personnels (rôle `Lecteur` ou `Opérateur`, saisis dans `/servers`).',
            },
            {
                term: 'Extensions d’exécution et packs régionaux (`/extensions`)',
                meaning: 'Espace administrateur persistant lors des mises à niveau permettant de remplacer à chaud les modèles et règles OCR régionaux, les fonds de carte `.pmtiles` hors ligne, les bibliothèques spectroscopiques, les certificats CA X.509 d’entreprise, les packs de codes d’adjudication, les modules EML, les partages Fret NII (OMD UFF) et les packs de règles (`diagnostics-rules.json`) ou greffons Java SPI `.jar`/`.zip` de Maintenance prédictive (`/extensions?tab=diagnostics`) sans écraser les valeurs par défaut.',
            },
            {
                term: 'Sauvegardes USB NVMe continues et occasionnelles (`/usb-backups`)',
                meaning: 'Sauvegarde incrémentielle sans coupure (`0,0 s`) sur SSD externe USB 3.x NVMe (`NTFS` par défaut, lisible sous Windows, macOS et Linux), avec synchronisation continue ou à la demande, éjection sécurisée en 1 clic, copie différentielle sur portable et restauration complète (`oscar usb-backup restore`).',
            },
            {
                term: 'OMD UFF 2.0 / 3.0 et radiographies fret HEMD (`/extensions` -> Fret NII)',
                meaning: 'Archives Unified File Format (`.uff`) de l’Organisation mondiale des douanes produites par les scanners à rayons X de fret (désactivé par défaut pour ne pas encombrer l’écran). Permet d’inspecter un fichier `.uff` local en Inspection secondaire ou de connecter un partage SMBv2/SMBv3 en lecture seule par scanner, plage horaire, UUID ou correspondance OCR tolérante à 1 caractère — avec radiographies TIFF 16 bits et bandes HEMD (`Z_eff`) alignées au profil RPM, indexation partitionnée avec avis de limite et liaison sans téléchargement complet.',
            },
            {
                term: 'Bac à sable de formation pratique et académie guidée (`oscar-sandbox`)',
                meaning: 'Environnement éphémère isolé sur `:8444` (`sudo bash oscar.sh sandbox start` / `.\\oscar.bat sandbox start`) qui n’écrit jamais dans PostgreSQL, Parquet ni la configuration réelle. Inclut un simulateur local RPM, caméra, OCR, UFF fret, WebRelay et détecteur mobile RS-350, le Coach Formation en 4 langues avec injection en 1 clic, SensorHub Admin en vue partagée, prolongation `+2h`, certificat PDF d’une page et purge complète (`< 2 s`) à la fermeture.',
            },
            {
                term: 'Feux et sirène du RPM (`webRelayConfig` — WebRelay-Quad)',
                meaning: 'Commande réseau facultative par voie (désactivée par défaut) pour unités ControlByWeb WebRelay-Quad pilotant les feux, la sirène et les contacts secs auxiliaires du portique RPM. Prend en charge le mode Automatique (`AUTO`) (masquage `Code 9999` et en option `Code 9998`, impulsions gamma/neutrons sur alarmes réelles et retour en passage direct sécurisé à l’arrêt), Passage direct, Silencieux et les commandes manuelles administrateur dans `/health`, `/lane-view` et `/sensorhub/admin`.',
            },
            {
                term: 'Proxy de périphérie RPM en parallèle avec une CAS (`oscar-rpm-proxy`)',
                meaning: 'Pile Docker isolée facultative (`sudo bash oscar.sh rpm-proxy` / `.\\oscar.bat rpm-proxy`) pour exploiter OSCAR en parallèle d’une station centrale d’alarmes (CAS) existante. Diffuse `1–50` flux TCP Rapiscan RPM en `< 1 ms` par ports mappés ou IP virtuelle transparente, rejoue les trames de réglage en cache, maintient la CAS connectée lors des redémarrages/mises à niveau d’OSCAR et propage les déconnexions physiques du RPM en `<= 4,0 s`.',
            },
            {
                term: 'Tableaux de bord personnalisés (Custom Dashboards `/dashboards`)',
                meaning: 'Espace opérateur facultatif (`/dashboards`) permettant de créer, agencer et partager des murs de widgets à partir de modèles (`Multi-Lane Wallboard`, `Alarm & Map Overview`, `Statistics Overview`) ou d’une grille vierge à 12 colonnes. Isole les mises en page par opérateur et Vue opérationnelle, applique des limites sûres par page (`<= 4` vidéos en direct, `<= 6` graphiques en direct, import JSON `<= 512 KiB`, rafraîchissement statistique `>= 60 s` ou manuel) et laisse le tableau de bord `/` intact.',
            },
            {
                term: 'Système de détecteur mobile (Mobile Detector System)',
                meaning: 'Module dédié aux rondes mobiles de détection (`RS-350 Backpack` ANSI N42.42 et `Kromek D5`). Affiche les traces GPS en direct et les marqueurs d’alarme géolocalisés sur `/map`, les spectres gamma à 1 024 canaux et le débit de dose (avec état `Intérieur / GPS indisponible`) dans `/lane-view`, et masque les options réservées aux portiques fixes.',
            },
            {
                term: 'Onduleur (UPS) et arrêt contrôlé en douceur',
                meaning: 'Surveillance facultative de batterie de secours (`oscar.sh ups configure` sous Linux via NUT, `apcupsd` ou USB HID `sysfs` ; `oscar.bat ups configure` sous Windows via `Win32_Battery`, NUT ou APC) qui maintient OSCAR actif lors des microcoupures et protège les données enregistrées en cas de panne prolongée. Une fois configuré, `/health` affiche en lecture seule la charge batterie, l’autonomie estimée, la charge et les seuils d’arrêt, tandis qu’une coupure ou anomalie active affiche un bandeau d’alerte compact sur chaque page (zéro encombrement s’il n’est pas configuré). Au seuil défini, l’agent hôte arrête proprement OSCAR, exécute `CHECKPOINT;` sur PostgreSQL, arrête la base et synchronise les disques avant l’extinction facultative de l’hôte.',
            },
            {
                term: 'État de santé à long terme (Santé prédictive des sous-systèmes)',
                meaning: 'Espace de maintenance continue réparti sur `/health`, `/lane-view`, `/national-view` et le widget `Maintenance des sous-systèmes`. Propose la Matrice de santé de la flotte 14/30 jours sur 50 voies, le regroupement des pannes multi-voies, les cartes Unités spectroscopiques mobiles et Matériel hôte en lecture seule, ainsi que le tiroir de tendances 7/30/90 jours par voie (enveloppe des pairs du site, carte thermique diurne UTC, frise d’anomalies et marqueurs de maintenance).',
            },
            {
                term: 'Bandeau d’exceptions réduit sur le Tableau de bord (/)',
                meaning: 'Barre d’état des voies réduite par défaut sur le Tableau de bord (`/`) afin d’afficher immédiatement le tableau des alarmes actives sur 50 voies. N’affiche que les anomalies non nulles (caméras hors ligne, RPM déconnectés, sabotages, maintenance) avec accès rapide — ou un badge `Tous les sous-systèmes nominaux` — et déplie la grille complète en un clic.',
            },
            {
                term: 'Indicateurs de maintenance (19 intégrés) et réarmement intelligent',
                meaning: 'Dix-neuf règles intégrées fondées sur les preuves couvrant les détecteurs radiologiques (avec contexte de pluie évitant les fausses alertes de dérive sans lever l’inspection secondaire), le mouvement de voie, les caméras/OCR, les détecteurs mobiles, la santé hôte/UPS et la stabilité opérationnelle. Les fiches affichent intitulés en langage clair, télémétrie observée, causes possibles, vérifications recommandées, conseils d’équipement et notes d’escalade dans les 4 langues avec une puce discrète de code technique en pied de carte. Agissez sur une fiche ou sélectionnez jusqu’à 100 avis via cases par ligne ou en-tête de groupe dans la barre fixe de Tri groupé — pour Reporter (`24h`/`7j`/`30j`), Différer en maintenance (masque du Tableau de bord tout en restant ouvert dans `/health`), Marquer comme résolu (réinitialise la surveillance sur les nouvelles données après réparation), Rouvrir ou Ignorer au niveau actuel (le réarmement intelligent rouvre automatiquement si le taux augmente ou la gravité s’aggrave) avec note partagée et marqueurs d’intervention par cible.',
            },
            {
                term: 'Règles d’évaluation et conseillers (/health)',
                meaning: 'Tableau pliable en lecture seule sur `/health` recensant chaque règle active intégrée ou greffon `ServiceLoader` de couche 1 (`SubsystemAssessmentRule` : version, source, priorité, code cible et seuils effectifs) ainsi que les packs conseillers de couche 2 (`EquipmentDiagnosticAdvisor`) adaptant causes possibles et contrôles terrain par famille d’équipement. Les administrateurs peuvent accéder directement à `/extensions?tab=diagnostics` (`Gérer les packs de règles et greffons dans Extensions`) pour téléverser des packs sans code `diagnostics-rules.json` ou des greffons Java SPI `.jar`/`.zip` persistants sous `/var/lib/oscar/extensions/diagnostics/`.',
            },
            {
                term: 'Indexation historique des agrégations (/health)',
                meaning: 'Tâche bornée en arrière-plan qui parcourt les archives Parquet pluriannuelles du mois le plus récent au plus ancien vers des fragments mensuels compacts, rendant les tendances des 90 derniers jours disponibles en premier sans impact sur la surveillance en direct. Le bandeau `/health` affiche l’avancement avec commandes administrateur Pause, Reprendre, Réessayer et Reconstruire.',
            },
            {
                term: 'Export fiabilité de flotte (/health, Administrateurs)',
                meaning: 'Export JSON volontaire, compatible hors ligne et strictement basé sur liste blanche, contenant des métriques normalisées de fiabilité (heures de fonctionnement, taux d’indicateurs, dérives, usure SMART et tendances UPS) avec pseudonymisation éphémère ou longitudinale. L’administrateur vérifie la liste de confidentialité et inspecte le JSON exact en lecture seule avant téléchargement ; noms de site, adresses IP, utilisateurs, identifiants véhicule/conteneur, médias et texte libre sont strictement exclus.',
            },
            {
                term: 'Transfert maintenance NMT (QR/JSON/CSV signé Ed25519 et reçu d’intervention)',
                meaning: 'Échange hors ligne en boucle fermée depuis `/health?tab=issues` (`Transfert maintenance (NMT)` ou `Exporter le transfert sélectionné` depuis le Tri groupé). Exporte des QR multi-trames signés Ed25519 (`OSCAR-MH:1:`), JSON signé, listes CSV et la clé publique `.pem`, et importe les reçus d’intervention NMT (`OSCAR-SR:1:` par caméra, fichier `.json`/`.txt` ou texte collé) avec aperçu de simulation obligatoire et protection anti-doublon avant mise à jour des indicateurs et création d’annotations techniques.',
            },
            {
                term: 'Évaluation et suivi multi-ports des opérateurs (`/national-view`, `/users`, `OPERATOR_ASSESSMENT`)',
                meaning: 'Espace administrateur de supervision dans `/national-view?tab=oversight` et `/users?tab=oversight` alimenté par des agrégats mensuels compacts, accompagné du rapport en continu `OPERATOR_ASSESSMENT` (`PDF`/`CSV`/`JSON`/`XLSX`). Suit la latence de tri, les adjudications groupées, les révisions multi-relecteurs et le contexte défauts/pluie, avec garde-fous d’adjudication groupée (justification obligatoire dès `>= 5` alarmes et confirmation explicite des alarmes neutroniques).',
            },
            {
                term: 'Analyse opérationnelle pluriannuelle et SLA de disponibilité (`/national-view`, `/dashboards`, `OPERATIONAL_ANALYTICS`)',
                meaning: 'Analyse en moins de 50 ms sur 1, 5 et 10 ans dans `/national-view?tab=analytics`, le widget facultatif `/dashboards` et les rapports en continu `OPERATIONAL_ANALYTICS` (`PDF`/`CSV`/`JSON`/`XLSX`). Calcule trafic, taux d’alarme, cartes thermiques d’équipes 24×7, SLA de disponibilité à `99,x %` des RPM/caméras et conformité vitesse `> 8 km/h` depuis les cumuls horaires sans ouverture DuckDB ni croissance d’index SQL.',
            },
            {
                term: 'Vérification post-maintenance Avant / Après (`/health`, `/lane-view`, `SUBSYSTEM_HEALTH`)',
                meaning: 'Vérification automatique des écarts télémétriques sur 7 jours avant et 7 jours après intervention, attachée aux annotations techniques, à l’historique des indicateurs et aux rapports `SUBSYSTEM_HEALTH`. Affiche les pastilles de résultat vérifié (`Amélioré`, `Inchangé — Escalader`, `Dégradé — Escalader` ou `Fenêtre 7 j en attente`) pour confirmer les réparations ou escalader les défauts persistants.',
            },
            {
                term: 'Comparatif inter-sites de fiabilité des équipements et firmwares (`/national-view`, `/health`)',
                meaning: 'Agrégateur hors ligne à contrôle de confidentialité obligatoire pour les fichiers multi-sites `oscar-fleet-health-export-*.json`, complété par des synthèses fédérées normalisées dans `/national-view?tab=benchmark` et `/health?tab=fleet`. Compare modèles de portiques, firmwares mobiles et zones climatiques en rejetant tout fichier contenant des identifiants restreints.',
            },
            {
                term: 'Éditeur visuel des seuils des 20 règles de maintenance prédictive (`/extensions?tab=diagnostics`)',
                meaning: 'Interface de réglage dans `/extensions?tab=diagnostics` générée dynamiquement depuis `activeRuleCatalog`. Propose interrupteurs par règle et champs numériques bornés `[min, max]` pour les 20 règles intégrées et personnalisées, enregistrant des packs différentiels résistants aux mises à niveau sans éditer de JSON à la main.',
            },
            {
                term: 'Console d’administration hôte sans SSH (`/health?tab=infrastructure`)',
                meaning: 'Console administrateur détachée sans `docker.sock` dans `/health?tab=infrastructure` offrant une parité web pour la maintenance courante de l’hôte : politique UPS et simulation non destructive, téléchargement du certificat racine TLS `.crt` et actualisation SAN, vérification d’archive froide et Gels légaux de conservation, contrôle de préparation (`host-check`), télémétrie matérielle, 200 dernières lignes expurgées des journaux de conteneurs, découverte lecture seule du LAN capteurs, enrôlement au Hub de fédération Zero-Trust et état du proxy CAS RPM.',
            },
        ],
        linksIntro: 'Ouvrez le manuel complet d’administration ou consultez les guides vidéo pratiques :',
        adminLinkLabel: 'Ouvrir l’administration SensorHub et le manuel intégré (`/sensorhub/admin`)',
        adminLinkDesc: 'Connexion administrateur requise. Sélectionnez le Service OSCAR ou un module et ouvrez l’onglet README.',
        videoGuidesLinkLabel: 'Ouvrir les guides vidéo pratiques OSCAR (`ORNL/oscar-video-guides`)',
        videoGuidesLinkDesc: '40 courtes vidéos (< 2 min) sous-titrées couvrant la clé USB d’installation automatique Ubuntu Server sur serveur physique (déploiement recommandé en production) ainsi que l’installation manuelle Ubuntu Server et Windows 11 + WSL 2, le Hub Zero-Trust de fédération, la surveillance onduleur (UPS) et l’arrêt contrôlé, la santé prédictive des sous-systèmes, la vérification post-maintenance et le tri groupé (/health), l’évaluation et le suivi des opérateurs (/national-view, /users), l’analyse opérationnelle pluriannuelle et le comparatif inter-sites (/national-view), l’éditeur visuel des 20 règles et l’administration hôte sans SSH (/extensions, /health), le bac à sable de formation, les tableaux de bord personnalisés (/dashboards), les détecteurs mobiles (RS-350 et Kromek D5), les feux et sirène RPM par voie (WebRelay-Quad), les sauvegardes USB NVMe, les extensions, les cartes .pmtiles hors ligne, les radiographies OMD UFF 16 bits, les voies, l’adjudication, l’EML, l’OCR véhicules, les utilisateurs et Passkeys, la fédération, l’assistance et les rapports.',
        supportBundleTitle: 'Dépannage et archive d’assistance (`.zip`)',
        supportBundleDesc: 'Télécharge une archive `.zip` réunissant les diagnostics récents du navigateur et les journaux du serveur OSCAR, l’état des modules et la santé JVM/stockage. Si le serveur est injoignable ou ne démarre pas, exécutez `./oscar.sh support-bundle` (Linux) ou `oscar.bat support-bundle` (Windows) sur l’hôte.',
        supportBundlePrivacyNote: 'Confidentialité et sécurité : collecté uniquement pour le diagnostic technique ; mots de passe, jetons, cookies de session, identifiants RTSP et clés privées sont automatiquement masqués.',
        supportBundleButtonLabel: 'Exporter l’archive d’assistance',
        supportBundleCombinedSuccess: (fileName: string) => `${fileName} téléchargé (diagnostics client + serveur, secrets masqués).`,
        supportBundleClientFallback: (fileName: string) => `Serveur injoignable ; diagnostics navigateur téléchargés (${fileName}). Exécutez ./oscar.sh support-bundle ou oscar.bat support-bundle sur le serveur.`,
        supportBundleUnexpectedError: 'Impossible d’exporter l’archive d’assistance du navigateur. Exécutez ./oscar.sh support-bundle ou oscar.bat support-bundle sur le serveur.',
        closeLabel: 'Fermer',
    },
    el: {
        dialogTitle: 'Γρήγορος οδηγός χειριστή & γλωσσάριο OSCAR 4.2.0',
        dialogSubtitle: 'Αναφορά σε απλή γλώσσα για τις ροές εργασίας κονσόλας, τις αναφορές πολλαπλών μορφών και την ορολογία πυλών ακτινοβολίας.',
        tabs: {
            pages: 'Σελίδες κονσόλας',
            reports: 'Αναφορές & εξαγωγές',
            glossary: 'Επεξήγηση όρων',
            links: 'Εγχειρίδιο & βίντεο',
        },
        pagesIntro: 'Χρησιμοποιήστε το αριστερό μενού πλοήγησης για εναλλαγή μεταξύ των προβολών του OSCAR:',
        pages: [
            {
                title: 'Πίνακας ελέγχου (`/`)',
                summary: 'Ζωντανός χάρτης εγκατάστασης, πίνακας Μη αξιολογημένων συναγερμών με Προεπισκόπηση συμβάντος (γραφήματα `Γάμμα (CPS)` / `Νετρόνια (CPS)` και ομαδοποιημένος επιλογέας ισοτόπων με `NORM` στην κορυφή), καθολική γραμμή ενεργού συναγερμού σε όλες τις σελίδες με παλλόμενη επισήμανση λωρίδας, προσαρμογή καρτών και γρήγορη αξιολόγηση. Η Κατάσταση λωρίδων ξεκινά συνεπτυγμένη ως λωρίδα εξαιρέσεων ώστε ο πίνακας συναγερμών να εμφανίζεται σε πρώτο πλάνο σε 50 λωρίδες, δείχνοντας μόνο ενεργές εξαιρέσεις ή φυσιολογική λειτουργία με ανάπτυξη σε 1 κλικ. Οι μη αναγνωσμένοι συναγερμοί εμφανίζονται με έντονη γραφή και συγχρονίζονται μεταξύ σταθμών· φιλτράρετε με Μόνο μη αναγνωσμένοι ή γρήγορα χρονικά παράθυρα (`15λ`, `1ώ`, `24ώ`, `15η`) και επιβεβαιώστε μεμονωμένα, μαζικά ή σε όλη τη Λειτουργική προβολή.',
            },
            {
                title: 'Συμβάντα (`/event-log`)',
                summary: 'Ιστορικό διελεύσεων, συναγερμών και βλαβών σε τοπικούς και ομόσπονδους κόμβους. Αναζητήστε ανά ID οχήματος ή εμπορευματοκιβωτίου ISO 6346 (ή επικολλήστε UUID / αρχείο `.uff` όταν το Φορτίο NII είναι ενεργό) για Σύγκριση πολλαπλών διελεύσεων ή ακτινογραφία 16-bit, φιλτράρετε ανά UUID, λωρίδα, χρονικό παράθυρο, Κωδικό αξιολόγησης (`Κωδικός 9998`, `Κωδικός 9999`, `1–11` ή προσαρμοσμένους) και κανόνες ΚΑΙ/Ή, ή αξιολογήστε μαζικά.',
            },
            {
                title: 'Κατάσταση υγείας (`/health`)',
                summary: 'Κονσόλα 4 καρτελών προσανατολισμένη στη σύνοψη (`Ζωντανές λωρίδες`, `Ζητήματα συντήρησης`, `Πίνακας στόλου & κινητά` και `Διακομιστής, ισχύς & κανόνες`) με συμπαγή επάνω λωρίδα συνολικής εικόνας. Φιλτράρετε τις ζωντανές λωρίδες με διαδραστικά φίλτρα και αναζήτηση, και μεταβείτε από την ένδειξη Συντήρησης μιας λωρίδας σε ομαδοποιημένα διαγνωστικά (`Λίστα`, `Κατά τύπο ζητήματος`, `Κατά λωρίδα`). Κάθε κάρτα προβάλλει τίτλους σε απλή γλώσσα, παρατηρούμενη τηλεμετρία, πιθανές αιτίες, προτεινόμενους ελέγχους και οδηγίες συμβούλων και στις 4 γλώσσες (`en`, `es`, `fr`, `el`) με διακριτική ετικέτα τεχνικού κωδικού στο υποσέλιδο· επιλέξτε πλαίσια γραμμών ή επικεφαλίδας ομάδας για τη σταθερή γραμμή Μαζικής διαλογής (`Αναβολή για συντήρηση`, `Προσωρινή αναβολή`, `Απόρριψη στο τρέχον επίπεδο`, `Επίλυση`, `Επανάνοιγμα` ή `Εξαγωγή επιλεγμένης παράδοσης`) με κοινή σημείωση και προαιρετικές ομαδοποιημένες σημειώσεις συντήρησης ανά στόχο, μαζί με αυτοματοποιημένες ετικέτες 7ήμερης Επαλήθευσης μετά τη συντήρηση (`Βελτιώθηκε`, `Αμετάβλητο — Κλιμάκωση`, `Επιδείνωση — Κλιμάκωση`, `Εκκρεμές παράθυρο 7 ημ.`). Χρησιμοποιήστε `Παράδοση συντήρησης (NMT)` για εξαγωγή υπογεγραμμένων πακέτων QR/JSON/CSV Ed25519 και του δημόσιου κλειδιού `.pem`, και εισαγωγή αποδείξεων συντήρησης NMT (`OSCAR-SR:1:` μέσω κάμερας, αρχείου ή κειμένου) με δοκιμαστική προεπισκόπηση. Επιθεωρήστε τον Πίνακα υγείας στόλου 14/30 ημερών, τις κινητές μονάδες και τη συντόμευση Σύγκρισης στόλου, ή ανοίξτε το `/health?tab=infrastructure` για υλικό διακομιστή, κατάσταση UPS, πιστοποιητικό TLS, ιστορική ευρετηρίαση, Κανόνες αξιολόγησης & συμβούλους, Εξαγωγή αξιοπιστίας στόλου και την Κονσόλα διαχείρισης κεντρικού υπολογιστή χωρίς SSH.',
            },
            {
                title: 'Χάρτης (`/map`)',
                summary: 'Γεωαναφερθέν διάγραμμα εγκατάστασης ή χάρτης πλήρους οθόνης (συμπεριλαμβανομένων τοπικών χαρτών `.pmtiles` εκτός δικτύου υπό `Offline: <Όνομα>`) με ζωντανούς δείκτες λωρίδων και διαδρομές κινητών ανιχνευτών.',
            },
            {
                title: 'Εθνική προβολή (`/national-view`)',
                summary: 'Επιτελικό κέντρο πολλαπλών κόμβων που συνδυάζει Στατιστικά εγκαταστάσεων (διελεύσεις, συναγερμοί γάμμα/νετρονίων, βλάβες, Ενεργή συντήρηση και Υποσυστήματα εκτός σύνδεσης σε τοπικούς και ομόσπονδους κόμβους), πολυετή Λειτουργική ανάλυση σε < 50 ms (`/national-view?tab=analytics`), Εποπτεία χειριστών για διαχειριστές (`/national-view?tab=oversight`) και Διατοπική σύγκριση αξιοπιστίας εξοπλισμού και υλικολογισμικού με έλεγχο απορρήτου (`/national-view?tab=benchmark`).',
            },
            {
                title: 'Δημιουργία αναφορών (`/report`)',
                summary: 'Δημιουργία αναφορών ανά Ολόκληρο κόμβο, Λειτουργική προβολή ή Συγκεκριμένες λωρίδες σε μορφές PDF, CSV, JSON και Excel (`.xlsx`).',
            },
            {
                title: 'Μεταφορά συναγερμού (`/alarm-transfer`)',
                summary: 'Εξαγωγή και εισαγωγή κωδικών QR και αρχείων `.oscar-alarm.json` για κοινή χρήση επαληθευμένων συνόψεων συναγερμού εκτός δικτύου.',
            },
            {
                title: 'Χρήστες & πρόσβαση (`/users`)',
                summary: 'Αυτοδιαχείριση λογαριασμού για εγγραφή κλειδιών πρόσβασης FIDO2 / WebAuthn εκτός δικτύου (Face ID, Touch ID, Windows Hello, YubiKey) και αλλαγή τοπικού κωδικού (ανεξάρτητου από την απομακρυσμένη πρόσβαση Zero-Trust Headscale + Caddy + Authentik). Οι διαχειριστές διαχειρίζονται Χρήστες & ρόλους (`Διαχειριστής`, `Χειριστής`, `Θεατής`), μαζική εγγραφή CSV με κωδικούς QR (`/login/enroll?token=oscar_inv_...`), ανάθεση Λειτουργικών προβολών, διακριτικά ομοσπονδίας (`oscar_fed_...`), πολιτική SSO OIDC / σήραγγας (`ORNL/oscar-federation-hub`, `X-Authentik-Groups`, ιδιωτική CA PEM), την καρτέλα Εποπτείας χειριστών (`/users?tab=oversight`) και τη λίστα αντιγράφων ασφαλείας & αντικατάστασης υλικού.',
            },
            {
                title: 'Διακομιστές (`/servers`)',
                summary: 'Συνδέστε απομακρυσμένους ομόσπονδους κόμβους OSCAR μέσω HTTPS (θύρα 443) για Εθνική Προβολή (`/national-view`) και Αναζήτηση πολλαπλών διελεύσεων (`/event-log`): πατήστε «Χρήση διακριτικού ομοσπονδίας (oscar_fed_...)» (ή επιλέξτε Διακριτικό υπηρεσίας ομοσπονδίας) και επικολλήστε το διακριτικό που εκδόθηκε στον απομακρυσμένο κόμβο στις Χρήστες & πρόσβαση -> Διακριτικά ομοσπονδίας.',
            },
            {
                title: 'Αντίγραφα USB (`/usb-backups`)',
                summary: 'Διαχείριση αυξητικών αντιγράφων ασφαλείας μηδενικής διακοπής (`0,0 s`) σε εξωτερικό SSD USB 3.x NVMe (`NTFS` προεπιλογή), με Συνεχή ή Περιστασιακό Συγχρονισμό, Ασφαλή Εξαγωγή 1 κλικ, επαλήθευση SHA-256 και λήψη του `oscar-backup-key.txt`.',
            },
            {
                title: 'Επεκτάσεις εκτέλεσης (`/extensions`)',
                summary: 'Μόνιμο κέντρο διαχειριστή (προστατευμένο σε αναβαθμίσεις) για άμεση αντικατάσταση μοντέλων/κανόνων OCR, τοπικών χαρτών `.pmtiles` v3 εκτός δικτύου, βιβλιοθηκών φασματοσκοπίας ισοτόπων, πιστοποιητικών CA X.509, πακέτων κωδίκων αξιολόγησης, προσθέτων Ενισχυμένης Μηχανικής Μάθησης (EML), προαιρετικών κοινόχρηστων πόρων SMBv2/SMBv3 μόνο ανάγνωσης για Φορτίο NII (WCO UFF 2.0 / 3.0) καθώς και κανόνων Προβλεπτικής Συντήρησης — συμπεριλαμβανομένου του Οπτικού επεξεργαστή ορίων 20 κανόνων, πακέτων `diagnostics-rules.json` και προσθέτων Java SPI `.jar`/`.zip` (`/extensions?tab=diagnostics`) — διατηρώντας τις ενσωματωμένες προεπιλογές.',
            },
        ],
        reportsIntro: 'Κάθε αίτημα δημιουργεί νέο αρχείο και αντικαθιστά τυχόν προηγούμενο αρχείο με τις ίδιες παραμέτρους. Οι μορφές CSV, JSON και Excel εξάγουν πλήρη πολυετή αποτελέσματα χωρίς περικοπή· οι αναλυτικοί πίνακες PDF περιορίζονται στις 10.000 γραμμές με προειδοποίηση, ενώ οι πολυετείς αναφορές συμβάντων PDF συνοψίζονται αυτόματα ανά μήνα:',
        reports: [
            {
                title: 'Αναφορά εγκατάστασης RDS (`RDS_SITE`)',
                summary: 'Συνοπτικοί δείκτες εγκατάστασης, ποσοστά συναγερμών και αυτόματης αξιολόγησης (`Κωδικός 9998`, `Κωδικός 9999` έναντι `Έλεγχος χειριστή`), βλάβες, χωρητικότητα δίσκου και πίνακας ανά λωρίδα.',
            },
            {
                title: 'Αναφορά λωρίδας (`LANE`)',
                summary: 'Λειτουργικοί δείκτες ανά λωρίδα, ποσοστά συναγερμών και αυτόματης αξιολόγησης (`9998`/`9999`), βλάβες και ημερήσια δραστηριότητα.',
            },
            {
                title: 'Αναφορά συμβάντων (`EVENT`)',
                summary: 'Χρονοσειρές και πίνακες για Συναγερμούς & διελεύσεις, Μόνο συναγερμούς ή Κατάσταση υγείας (`Γάμμα υψηλό`, `Γάμμα χαμηλό`, `Νετρόνια υψηλά`, `Παρατεταμένη διέλευση`, `Παραβίαση`). Οι πολυετείς αναφορές συμβάντων PDF συνοψίζουν αυτόματα τα ημερήσια δεδομένα σε μηνιαία σύνολα, ενώ CSV, JSON και Excel διατηρούν όλες τις ημερήσιες εγγραφές.',
            },
            {
                title: 'Αναφορά αξιολόγησης (`ADJUDICATION`)',
                summary: 'Ξεκινά με το διάγραμμα UpSet συνύπαρξης συναγερμών και κατηγοριών πηγής για Όλες οι επιλεγμένες λωρίδες (`ALL_LANES`) (με σπάνιους συνδυασμούς SNM στη στήλη `Λοιπά SNM`) και τους αθροιστικούς πίνακες Διάθεσης και Ισοτόπων, ακολουθούμενους από την ανάλυση ανά λωρίδα.',
            },
            {
                title: 'Αναλυτική εξαγωγή αξιολογήσεων (`ADJUDICATION_DETAILS`)',
                summary: 'Πίνακας ελέγχου γραμμή προς γραμμή για κάθε υποβληθείσα αξιολόγηση (ώρα, λωρίδα, χρήστης, αριθμός διέλευσης, κωδικός, σχόλια, δευτερεύων έλεγχος, ισότοπα, όχημα, αρχεία και ID διέλευσης). Οι μορφές CSV, JSON και Excel εξάγουν κάθε γραμμή χωρίς περικοπή· το PDF περιορίζει τους αναλυτικούς πίνακες στις 10.000 γραμμές με προειδοποίηση.',
            },
            {
                title: 'Αναφορά συμβάντος οχήματος (`VEHICLE_INCIDENT`)',
                summary: 'Ενοποιημένο πακέτο πολλαπλών διελεύσεων που συσχετίζει επαναληπτικούς ελέγχους επιβεβαίωσης και φασματοσκοπικές δευτερεύουσες διελεύσεις (RS350 / WebID) για αναγνωριστικό οχήματος ή εμπορευματοκιβωτίου ISO 6346 σε τοπικούς και ομόσπονδους κόμβους, με ταξινομήσεις Ενισχυμένης Μηχανικής Μάθησης (EML), καμπύλες ακτινοβολίας, τεκμήρια OCR και ιστορικό αξιολόγησης.',
            },
            {
                title: 'Αναφορά υγείας υποσυστημάτων & ιστορικού συντήρησης (`SUBSYSTEM_HEALTH`)',
                summary: 'Πακέτο συντήρησης συνεχούς ροής με ενεργούς και επιλυμένους διαγνωστικούς δείκτες, προτεινόμενους ελέγχους συμβούλων, συνόψεις διαθεσιμότητας, αστάθειας και ημερήσιας απόκλισης ανά λωρίδα, εικόνα κινητών μονάδων και διακομιστή/UPS, σημειώσεις τεχνικών και αυτοματοποιημένες 7ήμερες μεταβολές Επαλήθευσης μετά τη συντήρηση σε PDF, CSV, JSON ή Excel (`.xlsx`).',
            },
            {
                title: 'Αναφορά λειτουργικής ανάλυσης & διαθεσιμότητας SLA (`OPERATIONAL_ANALYTICS`)',
                summary: 'Άμεση πολυετής αναφορά ροής από διατηρούμενες ωριαίες συγκεντρώσεις (χωρίς ανοίγματα DuckDB ή αύξηση ευρετηρίων SQL), με όγκο κυκλοφορίας 1, 5 και 10 ετών, ποσοστά συναγερμών, θερμικούς χάρτες βαρδιών 24×7, διαθεσιμότητα SLA `99,x%` για RPM/κάμερες και συμμόρφωση ταχύτητας `> 8 km/h` σε PDF, CSV, JSON ή Excel (`.xlsx`).',
            },
            {
                title: 'Αναφορά αξιολόγησης & εποπτείας χειριστών (`OPERATOR_ASSESSMENT`)',
                summary: 'Αναφορά εποπτείας ροής αποκλειστικά για διαχειριστές, από συμπαγείς μηνιαίες συνόψεις χειριστών, με καθυστέρηση διαλογής ανά χειριστή, ποσοστό και αιτιολογήσεις μαζικής αξιολόγησης, επιβεβαιώσεις νετρονίων, αναθεωρήσεις πολλαπλών ελεγκτών και ενεργό πλαίσιο βλαβών/βροχόπτωσης σε PDF, CSV, JSON ή Excel (`.xlsx`).',
            },
        ],
        formatsTitle: 'Υποστηριζόμενες μορφές εξαγωγής',
        formats: [
            {
                title: 'PDF (`.pdf`)',
                summary: 'Μορφοποιημένο έγγραφο με κάρτες δεικτών, γραφήματα και πίνακες που προβάλλεται στον περιηγητή. Οι αναλυτικοί πίνακες περιορίζονται στις 10.000 γραμμές με προειδοποίηση περικοπής και οι πολυετείς αναφορές συμβάντων συνοψίζονται αυτόματα ανά μήνα.',
            },
            {
                title: 'CSV (`.csv`)',
                summary: 'Εξάγει πλήρη πολυετή αποτελέσματα χωρίς περικοπή σε κείμενο διαχωρισμένο με κόμματα και μεταδεδομένα· προσφέρει ενσωματωμένη προεπισκόπηση (έως το όριο περιηγητή) και ανοίγει σε κάθε λογιστικό φύλλο ή σενάριο.',
            },
            {
                title: 'JSON (`.json`)',
                summary: 'Εξάγει πλήρη πολυετή δεδομένα χωρίς περικοπή σε δομημένη μορφή αναγνώσιμη από μηχανή με μεταδεδομένα, ενότητες, κεφαλίδες και γραμμές.',
            },
            {
                title: 'Excel (`.xlsx`)',
                summary: 'Εξάγει πλήρη πολυετή βιβλία εργασίας OpenXML χωρίς περικοπή με φύλλο μεταδεδομένων και ξεχωριστά φύλλα για κάθε ενότητα αναφοράς.',
            },
        ],
        glossaryIntro: 'Ορισμοί σε απλή γλώσσα των τεχνικών όρων που χρησιμοποιούνται στο OSCAR:',
        glossaryTermHeader: 'Όρος / Ακρωνύμιο',
        glossaryMeaningHeader: 'Σημασία σε απλή γλώσσα',
        glossary: [
            {
                term: 'Διέλευση (Occupancy)',
                meaning: 'Μία πλήρης διέλευση οχήματος, εμπορευματοκιβωτίου ή πεζού από λωρίδα ανίχνευσης μεταξύ εισόδου (`GS`) και εξόδου (`GX`).',
            },
            {
                term: 'CPS (Μετρήσεις ανά δευτερόλεπτο)',
                meaning: 'Ακατέργαστος ρυθμός καταμέτρησης του ανιχνευτή ακτινοβολίας σε κάθε διάστημα δειγματοληψίας.',
            },
            {
                term: 'NSIGMA (N-Sigma)',
                meaning: 'Αριθμός τυπικών αποκλίσεων (σ) κατά τον οποίο ο ρυθμός γάμμα υπερβαίνει τον πρόσφατο μέσο όρο υποβάθρου.',
            },
            {
                term: 'NORM',
                meaning: 'Φυσικώς απαντώμενο ραδιενεργό υλικό — ακίνδυνο φορτίο με φυσικά ισότοπα (λιπάσματα, άμμος υγιεινής, κεραμικά, γρανίτης).',
            },
            {
                term: 'EML & Κωδικός 9999',
                meaning: 'Ενισχυμένη μηχανική μάθηση (Enhanced Machine Learning) — αλγόριθμος Rapiscan που συγκρίνει ενεργειακά παράθυρα γάμμα για διάκριση ακίνδυνου φορτίου NORM από απειλές. Οι μη απειλητικοί συναγερμοί αξιολογούνται αυτόματα ως `Κωδ. 9999: EML μη απειλή`.',
            },
            {
                term: 'Παρατεταμένη διέλευση (`Fault - Extended Occupancy`) & Κωδικός 9998',
                meaning: 'Όταν ένα όχημα παραμένει σε λωρίδα τουλάχιστον για το ρυθμισμένο όριο (προεπιλογή 1 λεπτό), το OSCAR δημοσιεύει `Fault - Extended Occupancy`. Αν ολοκληρωθεί με συναγερμό μόνο γάμμα (χωρίς συναγερμό νετρονίων), αποκρύπτεται από τον πίνακα και αξιολογείται αυτόματα ως `Κωδικός 9998: Συναγερμός γάμμα παρατεταμένης διέλευσης`. Οι συναγερμοί νετρονίων δεν αξιολογούνται ποτέ αυτόματα.',
            },
            {
                term: 'WebID & DRF',
                meaning: 'Υπηρεσία Sandia Full Spectrum για ταυτοποίηση ισοτόπων από φάσματα (`N42`/SPC). Το DRF καθορίζει το μοντέλο και τη γεωμετρία του ανιχνευτή.',
            },
            {
                term: 'Κωδικοί ημερήσιου αρχείου (`GB`, `GS`, `GA`, `NS`, `GX`, `SG1`–`SG3`, `SN1`–`SN2`)',
                meaning: '`GB`/`NB` = υπόβαθρο γάμμα/νετρονίων, `GS` = έναρξη διέλευσης, `GC`/`NC` = μετρήσεις, `GA`/`NA`/`NS` = συναγερμός, `GX` = λήξη διέλευσης, `TT`/`TC` = παραβίαση, `SG1`–`SG3`/`SN1`–`SN2` = ημερήσιες παράμετροι ρύθμισης.',
            },
            {
                term: 'UUID συμβάντος',
                meaning: 'Παγκοσμίως μοναδικό αναγνωριστικό για κάθε διέλευση για ακριβή αναζήτηση και μεταφορά QR.',
            },
            {
                term: 'Λειτουργική προβολή (`?view=<κλειδί>`)',
                meaning: 'Επώνυμο φίλτρο επιλέξιμο από το μενού Λειτουργική προβολή της επάνω γραμμής (ή μέσω `?view=<κλειδί>`) που περιορίζει την κονσόλα στις ανατεθειμένες λωρίδες βάσει των δικαιωμάτων του λογαριασμού.',
            },
            {
                term: 'Διατηρούμενα πολυμέσα 5 καρέ',
                meaning: 'Πέντε στιγμιότυπα JPEG (`frame-01.jpg`–`frame-05.jpg`) ανά συναγερμό. Μετά από 30 ημέρες διατηρείται το κεντρικό καρέ (`frame-03.jpg`).',
            },
            {
                term: 'Ψυχρό επίπεδο Parquet (`PARQUET_PRIMARY`)',
                meaning: 'Τυπική λειτουργία αποθήκευσης όπου τα παράθυρα 30 λεπτών της PostgreSQL για όλες τις 25 διατηρούμενες ροές (συμπεριλαμβανομένων του OCR οχημάτων και των κινητών ανιχνευτών· το `dailyFile` παραμένει μόνο ζωντανά) εξάγονται απευθείας σε αρχεία Apache Parquet V2 με συμπίεση ZSTD: τηλεμετρία μίας εγγραφής (`RAW_TELEMETRY`) και αναζητήσιμα συμβάντα με φίλτρα Bloom (`RAW_EVENTS`, συμπυκνωμένα ημερησίως και μηνιαίως) για ταχείες πολυετείς αναζητήσεις.',
            },
            {
                term: 'OCR εμπορευματοκιβωτίων & πινακίδων (`ocrConfig`)',
                meaning: 'Προαιρετικό OCR παρασκηνίου ανά λωρίδα (απενεργοποιημένο από προεπιλογή). Όταν ενεργοποιηθεί, αναλύει καρέ εντός ορίων CPU/μνήμης, αρχειοθετεί αποτελέσματα στο `PARQUET_PRIMARY`, διατηρεί μικρογραφίες JPEG για 365 ημέρες μαζί με το `frame-03.jpg` (προστατεύοντας συμβάντα σε δέσμευση ή αξιολογημένα), συμπληρώνει αυτόματα έγκυρους κωδικούς ISO 6346 ή πινακίδες υψηλής εμπιστοσύνης σε κενά πεδία και εμφανίζει επιλέξιμες προτάσεις.',
            },
            {
                term: 'Κλειδιά πρόσβασης (WebAuthn / FIDO2) & μόνιμες συνεδρίες',
                meaning: 'Σύνδεση δημόσιου κλειδιού ανθεκτική στο phishing μέσω Face ID, Touch ID, Windows Hello ή φυσικών κλειδιών ασφαλείας (όπως YubiKey), που επαληθεύεται τοπικά χωρίς διαδίκτυο. Οι συνεδρίες διατηρούνται μετά από επανεκκίνηση περιηγητή, διακομιστή και `oscar upgrade` έως την αποσύνδεση ή ανάκληση· εγκαταστάσεις χωρίς τηλέφωνα χρησιμοποιούν ατομικούς τοπικούς κωδικούς πρόσβασης.',
            },
            {
                term: 'Διακριτικά υπηρεσίας ομοσπονδίας (`oscar_fed_...`)',
                meaning: 'Περιορισμένα διαπιστευτήρια Bearer / MQTT που εκδίδονται στη σελίδα Χρήστες & πρόσβαση (`/users`) για ομοσπονδία Εθνικής προβολής και αναζήτησης πολλαπλών διελεύσεων χωρίς κοινή χρήση προσωπικών κωδικών (ρόλος `Θεατής` μόνο ανάγνωσης ή `Χειριστής`, εισάγονται στους `/servers`).',
            },
            {
                term: 'Επεκτάσεις εκτέλεσης & τοπικά πακέτα (`/extensions`)',
                meaning: 'Μόνιμο κέντρο διαχείρισης (προστατευμένο στις αναβαθμίσεις) για άμεση αντικατάσταση μοντέλων/κανόνων OCR, τοπικών χαρτών `.pmtiles` εκτός σύνδεσης, βιβλιοθηκών φασματοσκοπίας ισοτόπων, πιστοποιητικών CA X.509, πακέτων κωδίκων αξιολόγησης, προσθέτων EML, κοινόχρηστων πόρων Φορτίου NII (WCO UFF) και πακέτων κανόνων (`diagnostics-rules.json`) ή προσθέτων Java SPI `.jar`/`.zip` Προβλεπτικής Συντήρησης (`/extensions?tab=diagnostics`) χωρίς αντικατάσταση των προεπιλογών.',
            },
            {
                term: 'Συνεχή & περιστασιακά αντίγραφα ασφαλείας USB NVMe (`/usb-backups`)',
                meaning: 'Αυξητικά αντίγραφα ασφαλείας μηδενικής διακοπής (`0,0 s`) σε εξωτερικό SSD USB 3.x NVMe (`NTFS` προεπιλογή, συμβατό με Windows, macOS και Linux), με συνεχή ή κατ’ απαίτηση συγχρονισμό, ασφαλή εξαγωγή 1 κλικ, αντιγραφή σε φορητό υπολογιστή και πλήρη επαναφορά (`oscar usb-backup restore`).',
            },
            {
                term: 'WCO UFF 2.0 / 3.0 & ακτινογραφίες φορτίου HEMD (`/extensions` -> Φορτίο NII)',
                meaning: 'Πακέτα Unified File Format (`.uff`) του Παγκόσμιου Οργανισμού Τελωνείων από συστήματα ακτίνων X φορτίου (απενεργοποιημένα από προεπιλογή για μηδενική οπτική επιβάρυνση). Υποστηρίζουν τοπική επιθεώρηση αρχείων `.uff` στη Δευτερεύουσα Επιθεώρηση ή σύνδεση κοινόχρηστου πόρου SMBv2/SMBv3 μόνο ανάγνωσης ανά σαρωτή, χρονικό παράθυρο, UUID ή ασαφή συσχέτιση OCR 1 χαρακτήρα — με προβολή TIFF 16-bit και ζώνες HEMD (`Z_eff`) ευθυγραμμισμένες στο προφίλ RPM, κατακερματισμένο ευρετήριο με ειδοποιήσεις ορίου και σύνδεση χωρίς πλήρη λήψη.',
            },
            {
                term: 'Πρακτικό περιβάλλον εκπαίδευσης & καθοδηγούμενη ακαδημία (`oscar-sandbox`)',
                meaning: 'Απομονωμένο προσωρινό περιβάλλον εκπαίδευσης στη θύρα `:8444` (`sudo bash oscar.sh sandbox start` / `.\\oscar.bat sandbox start`) που δεν γράφει ποτέ στην παραγωγική PostgreSQL, στα αρχεία Parquet ή στις ρυθμίσεις. Περιλαμβάνει ενσωματωμένο εξομοιωτή RPM, κάμερας, OCR, UFF φορτίου, WebRelay και RS-350, Οδηγό Εκπαίδευσης σε 4 γλώσσες με έγχυση σεναρίων 1 κλικ, διπλή προβολή SensorHub Admin, παράταση `+2ώ`, PDF ολοκλήρωσης 1 σελίδας και πλήρη εκκαθάριση (`< 2 s`) κατά την έξοδο.',
            },
            {
                term: 'Φώτα και ήχος RPM (`webRelayConfig` — WebRelay-Quad)',
                meaning: 'Προαιρετικός δικτυακός έλεγχος ρελέ ανά λωρίδα (απενεργοποιημένος από προεπιλογή) για μονάδες ControlByWeb WebRelay-Quad που οδηγούν φώτα, σειρήνες και βοηθητικές ξηρές επαφές της πύλης RPM. Υποστηρίζει Αυτόματη λειτουργία (`AUTO`) (καταστολή `Κωδικού 9999` και προαιρετικά `Κωδικού 9998`, παλμούς γάμμα/νετρονίων σε πραγματικούς συναγερμούς και ασφαλή επαναφορά σε άμεση διέλευση κατά τη διακοπή), Άμεση διέλευση, Σίγαση και χειροκίνητο έλεγχο διαχειριστή στις σελίδες `/health`, `/lane-view` και `/sensorhub/admin`.',
            },
            {
                term: 'Διαμεσολαβητής άκρου RPM για παράλληλη λειτουργία με CAS (`oscar-rpm-proxy`)',
                meaning: 'Προαιρετική απομονωμένη στοίβα Docker (`sudo bash oscar.sh rpm-proxy` / `.\\oscar.bat rpm-proxy`) για παράλληλη λειτουργία του OSCAR με υπάρχοντα Κεντρικό Σταθμό Συναγερμών (CAS). Διανέμει `1–50` ροές TCP Rapiscan RPM σε `< 1 ms` μέσω χαρτογραφημένων θυρών ή διαφανούς εικονικής IP, αναπαράγει αποθηκευμένα πλαίσια ρύθμισης, διατηρεί τον CAS συνδεδεμένο σε επανεκκινήσεις/αναβαθμίσεις του OSCAR και μεταδίδει φυσικές αποσυνδέσεις RPM σε `<= 4,0 s`.',
            },
            {
                term: 'Προσαρμοσμένοι πίνακες (Custom Dashboards `/dashboards`)',
                meaning: 'Προαιρετικός χώρος εργασίας χειριστή (`/dashboards`) για δημιουργία, αναδιάταξη και κοινή χρήση πινάκων πολλαπλών widgets από πρότυπα (`Multi-Lane Wallboard`, `Alarm & Map Overview`, `Statistics Overview`) ή κενό πλέγμα 12 στηλών. Απομονώνει τις διατάξεις ανά χειριστή και Λειτουργική προβολή, επιβάλλει όρια ασφαλείας ανά σελίδα (`<= 4` ζωντανές ροές βίντεο, `<= 6` ζωντανά γραφήματα, εισαγωγή JSON `<= 512 KiB`, ανανέωση στατιστικών `>= 60 s` ή χειροκίνητα) και διατηρεί ανέπαφο τον κύριο πίνακα `/`.',
            },
            {
                term: 'Σύστημα κινητού ανιχνευτή (Mobile Detector System)',
                meaning: 'Εξειδικευμένη μονάδα για κινητές περιπόλους ακτινοβολίας (`RS-350 Backpack` ANSI N42.42 και `Kromek D5`). Προβάλλει ζωντανά ίχνη GPS και γεωαναφερθέντες συναγερμούς στον `/map`, φάσματα γάμμα 1.024 καναλιών και ρυθμό δόσης (με ένδειξη `Εσωτερικός χώρος / GPS μη διαθέσιμο`) στην `/lane-view`, και αποκρύπτει επιλογές σταθερών πυλών.',
            },
            {
                term: 'UPS (Αδιάλειπτη Παροχή Ισχύος) & ελεγχόμενος ομαλός τερματισμός',
                meaning: 'Προαιρετική παρακολούθηση εφεδρικής μπαταρίας (`oscar.sh ups configure` σε Linux μέσω NUT, `apcupsd` ή USB HID `sysfs`· `oscar.bat ups configure` σε Windows μέσω `Win32_Battery`, NUT ή APC) που διατηρεί το OSCAR σε λειτουργία σε σύντομες διακοπές ρεύματος και προστατεύει τα δεδομένα σε παρατεταμένες διακοπές. Όταν έχει διαμορφωθεί, η σελίδα `/health` εμφανίζει ζωντανά (μόνο ανάγνωση) ποσοστό μπαταρίας, εκτιμώμενη αυτονομία, φορτίο και όρια τερματισμού, ενώ σε ενεργή διακοπή ή σφάλμα εμφανίζεται συμπαγής ειδοποίηση σε κάθε σελίδα (χωρίς επιβάρυνση όταν δεν έχει διαμορφωθεί). Στο όριο μπαταρίας/αυτονομίας, ο πράκτορας τερματίζει ομαλά το OSCAR, εκτελεί `CHECKPOINT;` στη PostgreSQL, σταματά τη βάση και συγχρονίζει τους δίσκους πριν από την προαιρετική απενεργοποίηση του συστήματος.',
            },
            {
                term: 'Μακροχρόνια κατάσταση υγείας (Προγνωστική υγεία υποσυστημάτων)',
                meaning: 'Συνεχής χώρος συντήρησης σε `/health`, `/lane-view`, `/national-view` και το widget `Συντήρηση υποσυστημάτων`. Περιλαμβάνει τον Πίνακα υγείας στόλου 14/30 ημερών για 50 λωρίδες, συσχετισμένες διακοπές πολλών λωρίδων, κάρτες Κινητών φασματοσκοπικών μονάδων και Υλικού διακομιστή μόνο ανάγνωσης, καθώς και την ενότητα τάσεων 7/30/90 ημερών ανά λωρίδα (ζώνη ομότιμων λωρίδων, ημερήσιος θερμικός χάρτης UTC, χρονολόγιο βλαβών και δείκτες συντήρησης).',
            },
            {
                term: 'Συνεπτυγμένη λωρίδα εξαιρέσεων στον Πίνακα ελέγχου (/)',
                meaning: 'Προεπιλεγμένα συνεπτυγμένη γραμμή κατάστασης λωρίδων στον Πίνακα ελέγχου (`/`) που φέρνει τον πίνακα ενεργών συναγερμών άμεσα ορατό σε 50 λωρίδες. Εμφανίζει μόνο ενεργές εξαιρέσεις (κάμερες εκτός, RPM εκτός, παραβιάσεις, συντήρηση) με άμεση μετάβαση — ή την ένδειξη `Όλα τα υποσυστήματα φυσιολογικά` — και αναπτύσσει το πλήρες πλέγμα με ένα κλικ.',
            },
            {
                term: 'Δείκτες συντήρησης (19 ενσωματωμένοι) & έξυπνη επανενεργοποίηση',
                meaning: 'Δεκαεννέα ενσωματωμένοι κανόνες τεκμηρίωσης για ανιχνευτές ακτινοβολίας (με πλαίσιο βροχόπτωσης που αποτρέπει ψευδείς ειδοποιήσεις απόκλισης διατηρώντας τον δευτερεύοντα έλεγχο), κίνηση λωρίδων, κάμερες/OCR, κινητούς ανιχνευτές, υλικό διακομιστή/UPS και λειτουργική σταθερότητα. Κάθε κάρτα εμφανίζει τίτλους σε απλή γλώσσα, παρατηρούμενη τηλεμετρία, πιθανές αιτίες, προτεινόμενους ελέγχους, καθοδήγηση συμβούλων και σημειώσεις κλιμάκωσης και στις 4 γλώσσες με διακριτική ετικέτα τεχνικού κωδικού στο υποσέλιδο. Ενεργήστε μεμονωμένα ή επιλέξτε έως 100 δείκτες μέσω πλαισίων γραμμής ή ομάδας στη σταθερή γραμμή Μαζικής διαλογής — εφαρμόζοντας Προσωρινή αναβολή (`24ώ`/`7η`/`30η`), Αναβολή για συντήρηση (αποκρύπτει από τον Πίνακα ελέγχου επ’ αόριστον διατηρώντας το ανοικτό στο `/health`), Σήμανση ως επιλυμένο (μηδενίζει την παρακολούθηση για νέα δεδομένα μετά την επισκευή), Επανάνοιγμα ή Απόρριψη στο τρέχον επίπεδο (η έξυπνη επανενεργοποίηση ανοίγει αυτόματα ξανά αν επιδεινωθεί ο ρυθμός ή η σοβαρότητα) με κοινή σημείωση και προαιρετικές σημειώσεις συντήρησης ανά στόχο.',
            },
            {
                term: 'Κανόνες αξιολόγησης και σύμβουλοι (/health)',
                meaning: 'Αναδιπλούμενος πίνακας μόνο ανάγνωσης στην `/health` με όλους τους ενεργούς ενσωματωμένους κανόνες και πρόσθετα `ServiceLoader` Επιπέδου 1 (`SubsystemAssessmentRule`: έκδοση, προέλευση, προτεραιότητα, στόχος DTC και ενεργά όρια) μαζί με πακέτα συμβούλων Επιπέδου 2 (`EquipmentDiagnosticAdvisor`) που προσαρμόζουν πιθανές αιτίες και ελέγχους πεδίου ανά οικογένεια εξοπλισμού. Οι διαχειριστές μπορούν να μεταβούν απευθείας στο `/extensions?tab=diagnostics` (`Διαχείριση πακέτων κανόνων & προσθέτων στις Επεκτάσεις`) για μεταφόρτωση πακέτων `diagnostics-rules.json` χωρίς κώδικα ή προσθέτων Java SPI `.jar`/`.zip` με προστασία αναβαθμίσεων στο `/var/lib/oscar/extensions/diagnostics/`.',
            },
            {
                term: 'Ιστορική ευρετηρίαση συνόψεων (/health)',
                meaning: 'Περιορισμένη διεργασία παρασκηνίου που σαρώνει τα πολυετή αρχεία Parquet από τον πιο πρόσφατο μήνα προς τους παλαιότερους σε συμπαγή μηνιαία τμήματα, ώστε τα διαγνωστικά 90 ημερών να εμφανίζονται πρώτα χωρίς επιβάρυνση της ζωντανής παρακολούθησης. Η πρόοδος προβάλλεται στην `/health` με ενέργειες διαχειριστή Παύση, Συνέχιση, Επανάληψη και Ανακατασκευή.',
            },
            {
                term: 'Εξαγωγή αξιοπιστίας στόλου (/health, Διαχειριστές)',
                meaning: 'Εθελοντική, ασφαλής για απομονωμένα δίκτυα εξαγωγή JSON αυστηρά επιτρεπόμενων πεδίων με κανονικοποιημένους δείκτες αξιοπιστίας εξοπλισμού (ώρες λειτουργίας, ρυθμοί δεικτών, αποκλίσεις, φθορά SMART, τάσεις UPS) και προσωρινά ή διαχρονικά ψευδώνυμα. Οι διαχειριστές ελέγχουν τη λίστα απορρήτου και επιθεωρούν το ακριβές JSON μόνο ανάγνωσης πριν τη λήψη· ονόματα εγκατάστασης, IP, χρήστες, ID οχημάτων/κοντέινερ, πολυμέσα και ελεύθερο κείμενο αποκλείονται αυστηρά.',
            },
            {
                term: 'Παράδοση συντήρησης NMT (υπογεγραμμένα QR/JSON/CSV Ed25519 & απόδειξη συντήρησης)',
                meaning: 'Ροή παράδοσης κλειστού βρόχου εκτός δικτύου στο `/health?tab=issues` (`Παράδοση συντήρησης (NMT)` ή `Εξαγωγή επιλεγμένης παράδοσης` από τη Μαζική διαλογή). Εξάγει πολυπλαισιακούς κωδικούς QR με υπογραφή Ed25519 (`OSCAR-MH:1:`), υπογεγραμμένο `.json`, λίστες CSV και το δημόσιο κλειδί `.pem`, και εισάγει αποδείξεις συντήρησης NMT (`OSCAR-SR:1:` μέσω κάμερας, αρχείου `.json`/`.txt` ή επικολλημένου κειμένου) με υποχρεωτική δοκιμαστική προεπισκόπηση και προστασία διπλότυπων πριν ενημερωθούν οι δείκτες και καταγραφούν σημειώσεις συντήρησης.',
            },
            {
                term: 'Αξιολόγηση & πολυλιμενική εποπτεία χειριστών (`/national-view`, `/users`, `OPERATOR_ASSESSMENT`)',
                meaning: 'Χώρος εποπτείας διαχειριστών στις `/national-view?tab=oversight` και `/users?tab=oversight` με συμπαγείς μηνιαίες συνόψεις, μαζί με την αναφορά ροής `OPERATOR_ASSESSMENT` (`PDF`/`CSV`/`JSON`/`XLSX`). Παρακολουθεί καθυστέρηση διαλογής, μαζικές αξιολογήσεις, αναθεωρήσεις πολλαπλών ελεγκτών και πλαίσιο βλαβών/βροχόπτωσης, επιβάλλοντας προστατευτικά όρια μαζικής αξιολόγησης (υποχρεωτική αιτιολόγηση από `>= 5` συναγερμούς και ρητή επιβεβαίωση νετρονίων).',
            },
            {
                term: 'Πολυετής λειτουργική ανάλυση & SLA διαθεσιμότητας (`/national-view`, `/dashboards`, `OPERATIONAL_ANALYTICS`)',
                meaning: 'Ανάλυση < 50 ms για 1, 5 και 10 έτη στο `/national-view?tab=analytics`, το προαιρετικό widget στο `/dashboards` και τις αναφορές ροής `OPERATIONAL_ANALYTICS` (`PDF`/`CSV`/`JSON`/`XLSX`). Υπολογίζει κυκλοφορία, ποσοστά συναγερμών, θερμικούς χάρτες βαρδιών 24×7, διαθεσιμότητα SLA `99,x%` για RPM/κάμερες και συμμόρφωση ταχύτητας `> 8 km/h` από ωριαίες συγκεντρώσεις χωρίς ανοίγματα DuckDB ή αύξηση ευρετηρίων SQL.',
            },
            {
                term: 'Επαλήθευση Πριν/Μετά τη συντήρηση (`/health`, `/lane-view`, `SUBSYSTEM_HEALTH`)',
                meaning: 'Αυτοματοποιημένη σύγκριση μεταβολών τηλεμετρίας 7 ημερών πριν έναντι 7 ημερών μετά σε σημειώσεις συντήρησης, ιστορικό δεικτών και αναφορές `SUBSYSTEM_HEALTH`. Εμφανίζει ετικέτες επαληθευμένου αποτελέσματος (`Βελτιώθηκε`, `Αμετάβλητο — Κλιμάκωση`, `Επιδείνωση — Κλιμάκωση` ή `Εκκρεμές παράθυρο 7 ημ.`) για επιβεβαίωση επισκευών ή κλιμάκωση επίμονων βλαβών.',
            },
            {
                term: 'Διατοπική σύγκριση αξιοπιστίας εξοπλισμού & υλικολογισμικού (`/national-view`, `/health`)',
                meaning: 'Συγκεντρωτής εκτός σύνδεσης με υποχρεωτική πύλη ελέγχου απορρήτου για αρχεία πολλών εγκαταστάσεων `oscar-fleet-health-export-*.json` μαζί με κανονικοποιημένες ομοσπονδιακές συνόψεις αξιοπιστίας σε `/national-view?tab=benchmark` και `/health?tab=fleet`. Συγκρίνει μοντέλα πυλών, υλικολογισμικό κινητών και κλιματικές ζώνες απορρίπτοντας πακέτα με περιορισμένα αναγνωριστικά.',
            },
            {
                term: 'Οπτικός επεξεργαστής ορίων 20 κανόνων προβλεπτικής συντήρησης (`/extensions?tab=diagnostics`)',
                meaning: 'Οπτική διεπαφή ρύθμισης στο `/extensions?tab=diagnostics` από το `activeRuleCatalog`. Παρέχει διακόπτες ενεργοποίησης και αριθμητικά όρια `[min, max]` για όλους τους 20 ενσωματωμένους και προσαρμοσμένους κανόνες, αποθηκεύοντας ασφαλή σε αναβαθμίσεις πακέτα διαφορών χωρίς χειροκίνητη επεξεργασία JSON.',
            },
            {
                term: 'Κονσόλα διαχείρισης κεντρικού υπολογιστή χωρίς SSH (`/health?tab=infrastructure`)',
                meaning: 'Απομονωμένη κονσόλα διαχειριστή χωρίς `docker.sock` στο `/health?tab=infrastructure` για καθημερινή συντήρηση από τον περιηγητή: πολιτική UPS & μη καταστροφική δοκιμή, λήψη πιστοποιητικού ρίζας TLS `.crt` & ανανέωση SAN, επαλήθευση ψυχρού αρχείου & Νομικές δεσμεύσεις διατήρησης, έλεγχος ετοιμότητας (`host-check`), τηλεμετρία υλικού, 200 τελευταίες αποκρυμμένες γραμμές καταγραφών κοντέινερ, ανακάλυψη LAN αισθητήρων μόνο ανάγνωσης, εγγραφή στον Κόμβο Ομοσπονδίας Zero-Trust και κατάσταση διαμεσολαβητή CAS RPM.',
            },
        ],
        linksIntro: 'Ανοίξτε το πλήρες εγχειρίδιο διαχειριστή ή παρακολουθήστε τους σύντομους βιντεοοδηγούς:',
        adminLinkLabel: 'Άνοιγμα διαχείρισης SensorHub & ενσωματωμένου εγχειριδίου (`/sensorhub/admin`)',
        adminLinkDesc: 'Απαιτείται σύνδεση διαχειριστή. Επιλέξτε την Υπηρεσία OSCAR ή οποιαδήποτε μονάδα και ανοίξτε την καρτέλα README.',
        videoGuidesLinkLabel: 'Άνοιγμα βιντεοοδηγών εργασιών OSCAR (`ORNL/oscar-video-guides`)',
        videoGuidesLinkDesc: '40 σύντομα βίντεο (< 2 λεπ.) με υπότιτλους για USB αυτόματης εγκατάστασης Ubuntu Server σε φυσικό διακομιστή (προτεινόμενη εγκατάσταση παραγωγής), καθώς και χειροκίνητη εγκατάσταση σε Ubuntu Server και Windows 11 + WSL 2, Zero-Trust Federation Hub, εγγενή παρακολούθηση UPS & ελεγχόμενο τερματισμό, προγνωστική υγεία υποσυστημάτων, επαλήθευση μετά τη συντήρηση & μαζική διαλογή (/health), αξιολόγηση & εποπτεία χειριστών (/national-view, /users), πολυετή λειτουργική ανάλυση & διατοπικές συγκρίσεις στόλου (/national-view), οπτικό επεξεργαστή 20 κανόνων & διαχείριση χωρίς SSH (/extensions, /health), περιβάλλον εκπαίδευσης, προσαρμοσμένους πίνακες (/dashboards), κινητούς ανιχνευτές (RS-350 & Kromek D5), έλεγχο φώτων & ήχου RPM ανά λωρίδα (WebRelay-Quad), αντίγραφα USB NVMe, επεκτάσεις, χάρτες .pmtiles εκτός σύνδεσης, ακτινογραφίες φορτίου WCO UFF 16-bit, λωρίδες, αξιολόγηση, EML, OCR οχημάτων, χρήστες & Passkeys, ομοσπονδία, πακέτα υποστήριξης και αναφορές.',
        supportBundleTitle: 'Αντιμετώπιση προβλημάτων & πακέτο υποστήριξης (`.zip`)',
        supportBundleDesc: 'Λήψη ενιαίου διαγνωστικού αρχείου `.zip` που συνδυάζει συμβάντα του περιηγητή με αρχεία καταγραφής διακομιστή OSCAR, κατάσταση μονάδων και υγεία JVM/αποθήκευσης. Εάν ο διακομιστής δεν αποκρίνεται ή δεν εκκινεί, εκτελέστε `./oscar.sh support-bundle` (Linux) ή `oscar.bat support-bundle` (Windows) στον κεντρικό υπολογιστή.',
        supportBundlePrivacyNote: 'Απόρρητο & ασφάλεια: συλλέγονται αποκλειστικά για τεχνική διάγνωση· κωδικοί, διακριτικά, cookies συνεδρίας, διαπιστευτήρια RTSP και ιδιωτικά κλειδιά αφαιρούνται αυτόματα.',
        supportBundleButtonLabel: 'Εξαγωγή πακέτου υποστήριξης',
        supportBundleCombinedSuccess: (fileName: string) => `Ελήφθη το ${fileName} (διαγνωστικά πελάτη + διακομιστή, με απόκρυψη μυστικών).`,
        supportBundleClientFallback: (fileName: string) => `Ο διακομιστής δεν είναι προσβάσιμος· ελήφθησαν τα διαγνωστικά περιηγητή (${fileName}). Εκτελέστε ./oscar.sh support-bundle ή oscar.bat support-bundle στον διακομιστή.`,
        supportBundleUnexpectedError: 'Αδυναμία εξαγωγής πακέτου υποστήριξης περιηγητή. Εκτελέστε ./oscar.sh support-bundle ή oscar.bat support-bundle στον διακομιστή.',
        closeLabel: 'Κλείσιμο',
    },
};

const touchSafeButtonSx = {
    minInlineSize: 24,
    minBlockSize: 24,
    '@media (pointer: coarse)': {
        minInlineSize: 44,
        minBlockSize: 44,
    },
} as const;

const detailsTrackSx = {
    border: 1,
    borderColor: 'divider',
    borderRadius: 1,
    bgcolor: 'background.paper',
    '&[open] > summary': {
        borderBottom: 1,
        borderColor: 'divider',
    },
} as const;

const summaryTrackSx = {
    px: 2,
    py: 1.25,
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '0.875rem',
    userSelect: 'none',
    '&:focus-visible': {
        outline: '2px solid',
        outlineColor: 'primary.main',
        outlineOffset: -2,
    },
} as const;

const TRACK_ORDER: readonly VideoGuideTrackId[] = ['A', 'B', 'C'];

export default function HelpDialog({
    open,
    onClose,
    activePathname,
    nodes,
    stateSummary,
    fetchImpl,
    skipBrowserDownload,
    onBundleExported,
    onOpenGuidedWalkthrough,
    initialTab,
    whatsNewUnread,
    onWhatsNewViewed,
}: {
    open: boolean;
    onClose: () => void;
    activePathname?: string;
    nodes?: readonly SupportBundleNode[];
    stateSummary?: SupportClientStateSummary;
    fetchImpl?: typeof fetch;
    skipBrowserDownload?: boolean;
    onBundleExported?: (result: SupportBundleExportResult) => void;
    onOpenGuidedWalkthrough?: () => void;
    initialTab?: number;
    whatsNewUnread?: boolean;
    onWhatsNewViewed?: () => void;
}) {
    const { language } = useLanguage();
    const activeLocale: Locale = HELP_CONTENT[language] ? language : 'en';
    const content = HELP_CONTENT[activeLocale];
    const videoUi = VIDEO_GUIDE_UI_STRINGS[activeLocale];
    const whatsNewUi = WHATS_NEW_UI_STRINGS[activeLocale];
    const tracksHeadingId = React.useId();
    const activeVideoHeadingId = React.useId();
    const [tabIndex, setTabIndex] = React.useState(initialTab ?? 0);
    const [activeGuideSlug, setActiveGuideSlug] = React.useState<string | null>(null);
    const [focusPendingSlug, setFocusPendingSlug] = React.useState<string | null>(null);
    const videoRef = React.useRef<HTMLVideoElement | null>(null);
    const playerContainerRef = React.useRef<HTMLDivElement | null>(null);
    const lastTriggerButtonRef = React.useRef<HTMLButtonElement | null>(null);
    const [exporting, setExporting] = React.useState(false);
    const [exportOutcome, setExportOutcome] = React.useState<{
        severity: 'success' | 'warning' | 'error';
        message: string;
    } | null>(null);

    const effectivePathname = React.useMemo(() => {
        if (activePathname) return activePathname;
        if (typeof window !== 'undefined') return window.location.pathname;
        return '/';
    }, [activePathname]);

    const contextualGuides = React.useMemo(
        () => getContextualVideoGuidesForPath(effectivePathname),
        [effectivePathname],
    );

    const activeGuide = React.useMemo(
        () => (activeGuideSlug ? getVideoGuideBySlug(activeGuideSlug) ?? null : null),
        [activeGuideSlug],
    );

    React.useEffect(() => {
        if (!open) {
            videoRef.current?.pause();
            setActiveGuideSlug(null);
            setFocusPendingSlug(null);
            setExportOutcome(null);
            setExporting(false);
        } else if (typeof initialTab === 'number') {
            setTabIndex(initialTab);
        }
    }, [open, initialTab]);

    React.useEffect(() => {
        if (open && tabIndex === 4) {
            markWhatsNewSeen(CURRENT_WHATS_NEW_RELEASE_ID);
            onWhatsNewViewed?.();
        }
    }, [open, tabIndex, onWhatsNewViewed]);

    React.useEffect(() => {
        if (open && focusPendingSlug && activeGuide?.slug === focusPendingSlug) {
            playerContainerRef.current?.focus();
            setFocusPendingSlug(null);
        }
    }, [activeGuide, focusPendingSlug, open]);

    React.useEffect(() => {
        const videoEl = videoRef.current;
        if (!open || !videoEl || !activeGuide) return;
        const applySync = () => syncVideoElementCaptionLocale(videoEl, activeLocale);
        applySync();
        const textTracks = videoEl.textTracks;
        textTracks?.addEventListener?.('addtrack', applySync);
        return () => {
            textTracks?.removeEventListener?.('addtrack', applySync);
        };
    }, [activeGuide, activeLocale, open]);

    const handleHighlightControl = React.useCallback(
        (iconKey: PlatformIconKey) => {
            const def = PLATFORM_ICONS[iconKey];
            if (!def) return;
            onClose();
            triggerPlatformSpotlight(def.spotlightSelector, { delayMs: 80 });
        },
        [onClose],
    );

    const handleCloseActiveVideo = React.useCallback((restoreTriggerFocus = true) => {
        videoRef.current?.pause();
        setActiveGuideSlug(null);
        setFocusPendingSlug(null);
        if (restoreTriggerFocus) {
            const trigger = lastTriggerButtonRef.current;
            if (trigger && trigger.isConnected) {
                window.requestAnimationFrame(() => trigger.focus());
            }
        }
    }, []);

    const handleToggleGuide = React.useCallback(
        (guide: VideoGuideEntry, event: React.MouseEvent<HTMLButtonElement>) => {
            lastTriggerButtonRef.current = event.currentTarget;
            if (activeGuideSlug === guide.slug) {
                videoRef.current?.pause();
                setActiveGuideSlug(null);
                setFocusPendingSlug(null);
                return;
            }
            videoRef.current?.pause();
            setActiveGuideSlug(guide.slug);
            setFocusPendingSlug(guide.slug);
        },
        [activeGuideSlug],
    );

    const renderWatchButtons = React.useCallback(
        (guides: readonly VideoGuideEntry[], contextTitle?: string, testIdPrefix = 'help-watch-guide') => {
            if (guides.length === 0) return null;
            return (
                <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1 }}>
                    {guides.map((guide) => {
                        const visibleLabel = videoUi.watchButtonLabel(guide.badge, guide.durationLabel);
                        const localizedTitle = guide.titles[activeLocale];
                        const isSelected = activeGuideSlug === guide.slug;
                        return (
                            <Button
                                key={guide.slug}
                                type="button"
                                variant={isSelected ? 'contained' : 'outlined'}
                                size="small"
                                color="primary"
                                startIcon={<PlayCircleOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                aria-pressed={isSelected}
                                aria-label={videoUi.watchButtonAriaLabel(visibleLabel, localizedTitle, contextTitle)}
                                onClick={(event) => handleToggleGuide(guide, event)}
                                data-testid={`${testIdPrefix}-${guide.badge}`}
                                sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                            >
                                {visibleLabel}
                            </Button>
                        );
                    })}
                </Stack>
            );
        },
        [activeGuideSlug, activeLocale, handleToggleGuide, videoUi],
    );

    const handleExportSupportBundle = React.useCallback(async () => {
        if (exporting) return;
        setExporting(true);
        setExportOutcome(null);
        try {
            const result = await exportSupportBundle({
                nodes,
                stateSummary,
                fetchImpl,
                skipBrowserDownload,
            });
            onBundleExported?.(result);
            if (result.backendIncluded) {
                setExportOutcome({
                    severity: 'success',
                    message: content.supportBundleCombinedSuccess(result.fileName),
                });
            } else {
                setExportOutcome({
                    severity: 'warning',
                    message: content.supportBundleClientFallback(result.fileName),
                });
            }
        } catch {
            setExportOutcome({
                severity: 'error',
                message: content.supportBundleUnexpectedError,
            });
        } finally {
            setExporting(false);
        }
    }, [content, exporting, fetchImpl, nodes, onBundleExported, skipBrowserDownload, stateSummary]);

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            aria-labelledby="oscar-operator-help-title"
        >
            <DialogTitle id="oscar-operator-help-title" sx={{ pb: 1 }}>
                <Typography variant="h6" component="div" fontWeight={700}>
                    {content.dialogTitle}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    {content.dialogSubtitle}
                </Typography>
            </DialogTitle>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 3 }}>
                <Tabs
                    value={tabIndex}
                    onChange={(_event, nextValue: number) => setTabIndex(nextValue)}
                    variant="scrollable"
                    scrollButtons="auto"
                >
                    <Tab label={content.tabs.pages} />
                    <Tab label={content.tabs.reports} />
                    <Tab label={content.tabs.glossary} />
                    <Tab label={content.tabs.links} />
                    <Tab
                        data-testid="help-tab-whats-new"
                        label={
                            <Stack direction="row" spacing={0.75} alignItems="center">
                                <NewReleasesRoundedIcon fontSize="small" color={whatsNewUnread ? 'info' : 'action'} />
                                <span>{whatsNewUi.tabLabel}</span>
                                {whatsNewUnread && (
                                    <Chip
                                        size="small"
                                        color="info"
                                        label={whatsNewUi.newBadge}
                                        sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700 }}
                                    />
                                )}
                            </Stack>
                        }
                    />
                </Tabs>
            </Box>
            <DialogContent dividers sx={{ minHeight: 380 }}>
                {contextualGuides.length > 0 && (
                    <Paper
                        variant="outlined"
                        data-testid="help-contextual-video-strip"
                        sx={{ px: 1.5, py: 1, mb: 2, bgcolor: 'action.hover' }}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                            justifyContent="space-between"
                        >
                            <Typography variant="caption" fontWeight={700} color="text.secondary">
                                {videoUi.contextualStripLabel}
                            </Typography>
                            <Stack direction="row" flexWrap="wrap" gap={0.75}>
                                {contextualGuides.map((guide) => {
                                    const visibleLabel = `${videoUi.watchButtonLabel(guide.badge, guide.durationLabel)}: ${guide.titles[activeLocale]}`;
                                    const isSelected = activeGuideSlug === guide.slug;
                                    return (
                                        <Button
                                            key={guide.slug}
                                            type="button"
                                            variant={isSelected ? 'contained' : 'outlined'}
                                            size="small"
                                            startIcon={<PlayCircleOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                            aria-pressed={isSelected}
                                            onClick={(event) => handleToggleGuide(guide, event)}
                                            data-testid={`help-contextual-guide-${guide.badge}`}
                                            sx={{ ...touchSafeButtonSx, textTransform: 'none', textAlign: 'left' }}
                                        >
                                            {visibleLabel}
                                        </Button>
                                    );
                                })}
                            </Stack>
                        </Stack>
                    </Paper>
                )}

                {activeGuide && (
                    <Paper
                        ref={playerContainerRef}
                        tabIndex={-1}
                        variant="outlined"
                        role="region"
                        aria-labelledby={activeVideoHeadingId}
                        data-testid="help-inline-video-player"
                        sx={{
                            p: 1.75,
                            mb: 2,
                            borderColor: 'primary.main',
                            '&:focus-visible': {
                                outline: '2px solid',
                                outlineColor: 'primary.main',
                                outlineOffset: 2,
                            },
                        }}
                    >
                        <Stack spacing={1.25}>
                            <Stack
                                direction="row"
                                spacing={1}
                                alignItems="flex-start"
                                justifyContent="space-between"
                            >
                                <Box>
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                        <Chip
                                            label={`#${activeGuide.badge} · ${activeGuide.durationLabel} · ${activeGuide.sizeLabel}`}
                                            size="small"
                                            color="primary"
                                        />
                                        <Typography
                                            id={activeVideoHeadingId}
                                            variant="subtitle2"
                                            component="h3"
                                            fontWeight={700}
                                        >
                                            {activeGuide.titles[activeLocale]}
                                        </Typography>
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                        {activeGuide.summaries[activeLocale]}
                                    </Typography>
                                </Box>
                                <Button
                                    type="button"
                                    variant="text"
                                    size="small"
                                    startIcon={<CloseRoundedIcon fontSize="small" aria-hidden="true" />}
                                    onClick={() => handleCloseActiveVideo(true)}
                                    data-testid="help-close-video-player"
                                    sx={{ ...touchSafeButtonSx, flexShrink: 0, textTransform: 'none' }}
                                >
                                    {videoUi.closeVideoLabel}
                                </Button>
                            </Stack>
                            <Box
                                sx={{
                                    '& > video': {
                                        width: '100%',
                                        height: 'auto',
                                        aspectRatio: '16 / 9',
                                        bgcolor: 'common.black',
                                        borderRadius: 1,
                                        display: 'block',
                                    },
                                }}
                            >
                                <video
                                    ref={videoRef}
                                    key={activeGuide.slug}
                                    controls
                                    width={1280}
                                    height={720}
                                    preload="metadata"
                                    playsInline
                                    data-testid="help-video-element"
                                >
                                    <source src={activeGuide.mp4Url} type="video/mp4" />
                                    {getVideoGuideCaptionTracks(activeGuide).map((track) => (
                                        <track
                                            key={track.locale}
                                            kind="captions"
                                            src={track.src}
                                            srcLang={track.locale}
                                            label={track.label}
                                            default={activeLocale === track.locale}
                                        />
                                    ))}
                                </video>
                            </Box>
                            <Typography variant="caption" color="text.secondary">
                                {videoUi.captionsNote}
                            </Typography>
                        </Stack>
                    </Paper>
                )}

                {tabIndex === 0 && (
                    <Stack spacing={1.5}>
                        <Typography variant="body2" color="text.secondary">
                            {content.pagesIntro}
                        </Typography>
                        {content.pages.map((item, pageIndex) => {
                            const pageGuides = resolveVideoGuidesBySlugs(
                                CONSOLE_PAGE_CARD_GUIDE_SLUGS[pageIndex] ?? [],
                            );
                            const pageIconKey = CONSOLE_PAGE_CARD_ICON_KEYS[pageIndex];
                            const iconDef = pageIconKey ? PLATFORM_ICONS[pageIconKey] : undefined;
                            const IconComp = iconDef?.Icon;
                            return (
                                <Paper key={item.title} variant="outlined" sx={{ p: 1.5 }}>
                                    <Stack
                                        direction="row"
                                        justifyContent="space-between"
                                        alignItems="center"
                                        spacing={1}
                                        useFlexGap
                                        flexWrap="wrap"
                                    >
                                        <Stack direction="row" spacing={1} alignItems="center" sx={{ minInlineSize: 0 }}>
                                            {pageIconKey && <PlatformIconBadge iconKey={pageIconKey} size="card" />}
                                            <Typography variant="subtitle2" fontWeight={700}>
                                                {renderTextWithIconsAndCode(item.title)}
                                            </Typography>
                                        </Stack>
                                        {pageIconKey && iconDef && IconComp && (
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                startIcon={<IconComp fontSize="small" aria-hidden="true" />}
                                                endIcon={<GpsFixedRoundedIcon sx={{ fontSize: '14px !important', opacity: 0.78 }} aria-hidden="true" />}
                                                onClick={() => handleHighlightControl(pageIconKey)}
                                                data-testid={`help-highlight-page-${pageIconKey}`}
                                                sx={{ ...touchSafeButtonSx, textTransform: 'none', fontSize: '0.76rem' }}
                                            >
                                                {iconDef.highlightLabel[activeLocale]}
                                            </Button>
                                        )}
                                    </Stack>
                                    {pageIconKey && iconDef && (
                                        <Typography
                                            variant="caption"
                                            color="primary.main"
                                            data-testid={`help-page-symbol-note-${pageIconKey}`}
                                            sx={{ display: 'block', mt: 0.65, fontWeight: 600 }}
                                        >
                                            <PlatformIconBadge iconKey={pageIconKey} size="inline" />
                                            {iconDef.locationNote[activeLocale]}
                                        </Typography>
                                    )}
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                        {renderTextWithIconsAndCode(item.summary)}
                                    </Typography>
                                    {renderWatchButtons(pageGuides, item.title, `help-page-${pageIndex}-guide`)}
                                </Paper>
                            );
                        })}
                        <Paper variant="outlined" sx={{ p: 1.5 }} data-testid="help-top-bar-tools-card">
                            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                                {TOP_BAR_TOOLS_CARD_TITLE[activeLocale]}
                            </Typography>
                            <Stack spacing={1}>
                                {TOP_BAR_TOOL_ICON_KEYS.map((toolKey) => {
                                    const toolDef = PLATFORM_ICONS[toolKey];
                                    const ToolIcon = toolDef.Icon;
                                    return (
                                        <Stack
                                            key={toolKey}
                                            direction="row"
                                            justifyContent="space-between"
                                            alignItems="center"
                                            spacing={1}
                                            useFlexGap
                                            flexWrap="wrap"
                                        >
                                            <Typography variant="body2" color="text.secondary">
                                                <PlatformIconBadge iconKey={toolKey} size="inline" />
                                                {toolDef.locationNote[activeLocale]}
                                            </Typography>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="text"
                                                startIcon={<ToolIcon fontSize="small" aria-hidden="true" />}
                                                endIcon={<GpsFixedRoundedIcon sx={{ fontSize: '14px !important', opacity: 0.78 }} aria-hidden="true" />}
                                                onClick={() => handleHighlightControl(toolKey)}
                                                data-testid={`help-highlight-tool-${toolKey}`}
                                                sx={{ ...touchSafeButtonSx, textTransform: 'none', fontSize: '0.76rem' }}
                                            >
                                                {toolDef.highlightLabel[activeLocale]}
                                            </Button>
                                        </Stack>
                                    );
                                })}
                            </Stack>
                        </Paper>
                    </Stack>
                )}

                {tabIndex === 1 && (
                    <Stack spacing={2}>
                        <Typography variant="body2" color="text.secondary">
                            {content.reportsIntro}
                        </Typography>
                        <Stack spacing={1.25}>
                            {content.reports.map((item, reportIndex) => {
                                const reportGuides = resolveVideoGuidesBySlugs(
                                    REPORT_CARD_GUIDE_SLUGS[reportIndex] ?? [],
                                );
                                return (
                                    <Paper key={item.title} variant="outlined" sx={{ p: 1.5 }}>
                                        <Typography variant="subtitle2" fontWeight={700}>
                                            {item.title}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                            {item.summary}
                                        </Typography>
                                        {renderWatchButtons(
                                            reportGuides,
                                            item.title,
                                            `help-report-${reportIndex}-guide`,
                                        )}
                                    </Paper>
                                );
                            })}
                        </Stack>
                        <Divider />
                        <Typography variant="subtitle1" fontWeight={700}>
                            {content.formatsTitle}
                        </Typography>
                        <Stack direction="row" flexWrap="wrap" gap={1.25}>
                            {content.formats.map((format) => (
                                <Paper
                                    key={format.title}
                                    variant="outlined"
                                    sx={{ p: 1.5, flex: '1 1 220px' }}
                                >
                                    <Chip label={format.title} size="small" color="primary" sx={{ mb: 0.75 }} />
                                    <Typography variant="body2" color="text.secondary">
                                        {format.summary}
                                    </Typography>
                                </Paper>
                            ))}
                        </Stack>
                    </Stack>
                )}

                {tabIndex === 2 && (
                    <Stack spacing={1.5}>
                        <Typography variant="body2" color="text.secondary">
                            {content.glossaryIntro}
                        </Typography>
                        <TableContainer component={Paper} variant="outlined">
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 700, width: '32%' }}>
                                            {content.glossaryTermHeader}
                                        </TableCell>
                                        <TableCell sx={{ fontWeight: 700 }}>
                                            {content.glossaryMeaningHeader}
                                        </TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {content.glossary.map((entry, glossaryIndex) => {
                                        const glossaryGuides = resolveVideoGuidesBySlugs(
                                            GLOSSARY_INDEX_GUIDE_SLUGS[glossaryIndex] ?? [],
                                        );
                                        return (
                                            <TableRow key={entry.term} hover>
                                                <TableCell sx={{ fontWeight: 600, verticalAlign: 'top' }}>
                                                    {entry.term}
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">{entry.meaning}</Typography>
                                                    {renderWatchButtons(
                                                        glossaryGuides,
                                                        entry.term,
                                                        `help-glossary-${glossaryIndex}-guide`,
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Stack>
                )}

                {tabIndex === 3 && (
                    <Stack spacing={2}>
                        <Typography variant="body2" color="text.secondary">
                            {content.linksIntro}
                        </Typography>
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Stack spacing={1} alignItems="flex-start">
                                <Typography variant="subtitle2" fontWeight={700}>
                                    {content.adminLinkLabel}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {content.adminLinkDesc}
                                </Typography>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                    component="a"
                                    href="/sensorhub/admin"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    sx={touchSafeButtonSx}
                                >
                                    /sensorhub/admin
                                </Button>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2 }} data-testid="help-video-guides-card">
                            <Stack spacing={1.25} alignItems="stretch">
                                <Box>
                                    <Typography variant="subtitle2" fontWeight={700}>
                                        {videoUi.localCatalogCardTitle}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                        {videoUi.localCatalogCardDesc}
                                    </Typography>
                                </Box>
                                <Stack direction="row" flexWrap="wrap" gap={1}>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                        component="a"
                                        href="/video-guides/index.html"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        data-testid="help-open-local-video-guides"
                                        sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                    >
                                        {videoUi.openLocalCatalogButtonLabel}
                                    </Button>
                                    <Button
                                        variant="text"
                                        size="small"
                                        endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                        component="a"
                                        href="https://github.com/ORNL/oscar-video-guides"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        data-testid="help-open-github-video-guides"
                                        sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                    >
                                        {videoUi.openGithubCatalogButtonLabel}
                                    </Button>
                                </Stack>
                                <Divider />
                                <Box component="section" aria-labelledby={tracksHeadingId}>
                                    <Typography
                                        id={tracksHeadingId}
                                        variant="subtitle2"
                                        component="h3"
                                        fontWeight={700}
                                    >
                                        {videoUi.inAppCatalogHeading}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                        {videoUi.inAppCatalogHint}
                                    </Typography>
                                    <Stack spacing={1}>
                                        {TRACK_ORDER.map((trackId) => {
                                            const trackGuides = VIDEO_GUIDES_CATALOG.filter(
                                                (entry) => entry.track === trackId,
                                            );
                                            return (
                                                <Box
                                                    key={trackId}
                                                    component="details"
                                                    data-testid={`help-video-track-${trackId}`}
                                                    sx={detailsTrackSx}
                                                >
                                                    <Box component="summary" sx={summaryTrackSx}>
                                                        {videoUi.tracks[trackId]}
                                                    </Box>
                                                    <Stack spacing={1.25} sx={{ p: 1.5 }}>
                                                        {trackGuides.map((guide) => {
                                                            const visibleLabel = videoUi.watchButtonLabel(
                                                                guide.badge,
                                                                guide.durationLabel,
                                                            );
                                                            const localizedTitle = guide.titles[activeLocale];
                                                            const isSelected = activeGuideSlug === guide.slug;
                                                            return (
                                                                <Paper
                                                                    key={guide.slug}
                                                                    variant="outlined"
                                                                    sx={{ p: 1.25 }}
                                                                    data-testid={`help-catalog-item-${guide.badge}`}
                                                                >
                                                                    <Stack
                                                                        direction={{ xs: 'column', sm: 'row' }}
                                                                        spacing={1}
                                                                        alignItems={{ xs: 'flex-start', sm: 'center' }}
                                                                        justifyContent="space-between"
                                                                    >
                                                                        <Box sx={{ minInlineSize: 0 }}>
                                                                            <Typography variant="body2" fontWeight={700}>
                                                                                #{guide.badge} · {localizedTitle}{' '}
                                                                                <Typography
                                                                                    component="span"
                                                                                    variant="caption"
                                                                                    color="text.secondary"
                                                                                >
                                                                                    ({guide.durationLabel} · {guide.sizeLabel})
                                                                                </Typography>
                                                                            </Typography>
                                                                            <Typography
                                                                                variant="caption"
                                                                                color="text.secondary"
                                                                                sx={{ display: 'block', mt: 0.25 }}
                                                                            >
                                                                                {guide.summaries[activeLocale]}
                                                                            </Typography>
                                                                        </Box>
                                                                        <Button
                                                                            type="button"
                                                                            variant={isSelected ? 'contained' : 'outlined'}
                                                                            size="small"
                                                                            startIcon={
                                                                                <PlayCircleOutlineRoundedIcon
                                                                                    fontSize="small"
                                                                                    aria-hidden="true"
                                                                                />
                                                                            }
                                                                            aria-pressed={isSelected}
                                                                            aria-label={videoUi.watchButtonAriaLabel(
                                                                                visibleLabel,
                                                                                localizedTitle,
                                                                            )}
                                                                            onClick={(event) => handleToggleGuide(guide, event)}
                                                                            data-testid={`help-catalog-watch-${guide.badge}`}
                                                                            sx={{
                                                                                ...touchSafeButtonSx,
                                                                                flexShrink: 0,
                                                                                textTransform: 'none',
                                                                            }}
                                                                        >
                                                                            {visibleLabel}
                                                                        </Button>
                                                                    </Stack>
                                                                </Paper>
                                                            );
                                                        })}
                                                    </Stack>
                                                </Box>
                                            );
                                        })}
                                    </Stack>
                                </Box>
                            </Stack>
                        </Paper>
                        <TrainingSandboxLauncherCard
                            locale={activeLocale}
                            onOpenGuidedWalkthrough={onOpenGuidedWalkthrough}
                        />
                        <TlsCertificateTrustCard
                            locale={activeLocale}
                            defaultExpanded
                            testIdPrefix="help-tls-cert"
                        />
                        <Paper variant="outlined" sx={{ p: 2 }} data-testid="help-system-update-card">
                            <Stack spacing={1} alignItems="flex-start">
                                <Typography variant="subtitle2" fontWeight={700}>
                                    {(SYSTEM_UPDATE_SHORTCUT_COPY[activeLocale] || SYSTEM_UPDATE_SHORTCUT_COPY.en).title}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {(SYSTEM_UPDATE_SHORTCUT_COPY[activeLocale] || SYSTEM_UPDATE_SHORTCUT_COPY.en).desc}
                                </Typography>
                                <Button
                                    component={Link}
                                    href="/users?tab=update"
                                    prefetch={false}
                                    variant="outlined"
                                    size="small"
                                    startIcon={<SystemUpdateAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                    onClick={onClose}
                                    data-testid="help-open-system-update-btn"
                                    sx={touchSafeButtonSx}
                                >
                                    {(SYSTEM_UPDATE_SHORTCUT_COPY[activeLocale] || SYSTEM_UPDATE_SHORTCUT_COPY.en).button}
                                </Button>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2 }} data-testid="help-support-bundle-card">
                            <Stack spacing={1} alignItems="flex-start">
                                <Typography variant="subtitle2" fontWeight={700}>
                                    {content.supportBundleTitle}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    {content.supportBundleDesc}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    {content.supportBundlePrivacyNote}
                                </Typography>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    startIcon={<DownloadRoundedIcon fontSize="small" aria-hidden="true" />}
                                    disabled={exporting}
                                    onClick={handleExportSupportBundle}
                                    data-testid="help-card-export-support-bundle"
                                    sx={touchSafeButtonSx}
                                >
                                    {content.supportBundleButtonLabel}
                                </Button>
                            </Stack>
                        </Paper>
                    </Stack>
                )}

                {tabIndex === 4 && (
                    <Stack spacing={2} data-testid="help-whats-new-panel">
                        <Box>
                            <Typography variant="subtitle1" fontWeight={700}>
                                {whatsNewUi.heading}
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                                {whatsNewUi.intro}
                            </Typography>
                        </Box>

                        {WHATS_NEW_RELEASES.map((release) => (
                            <Paper
                                key={release.version}
                                variant="outlined"
                                sx={{ p: 2 }}
                                data-testid={`whats-new-release-${release.version}`}
                            >
                                <Stack spacing={1.5}>
                                    <Box>
                                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                            <Chip
                                                size="small"
                                                color={release.version === CURRENT_WHATS_NEW_RELEASE_ID ? 'primary' : 'default'}
                                                label={`v${release.version}${release.codename ? ` (${release.codename})` : ''}`}
                                                sx={{ fontWeight: 700 }}
                                            />
                                            <Typography variant="subtitle2" fontWeight={700}>
                                                {release.titles[activeLocale]}
                                            </Typography>
                                        </Stack>
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                            {release.subtitles[activeLocale]}
                                        </Typography>
                                    </Box>

                                    <Divider />

                                    <Stack spacing={1.5}>
                                        {release.items.map((item) => {
                                            const guide = item.videoGuideSlug
                                                ? getVideoGuideBySlug(item.videoGuideSlug)
                                                : undefined;
                                            return (
                                                <Box
                                                    key={item.id}
                                                    data-testid={`whats-new-item-${item.id}`}
                                                    sx={{
                                                        p: 1.5,
                                                        borderRadius: 1.5,
                                                        bgcolor: 'action.hover',
                                                        border: 1,
                                                        borderColor: 'divider',
                                                    }}
                                                >
                                                    <Stack spacing={0.75}>
                                                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color={item.audience === 'admin' ? 'warning' : 'info'}
                                                                label={whatsNewUi.audienceLabels[item.audience]}
                                                                sx={{ height: 22, fontWeight: 600 }}
                                                            />
                                                            <Typography variant="subtitle2" fontWeight={700}>
                                                                {item.titles[activeLocale]}
                                                            </Typography>
                                                        </Stack>
                                                        <Typography variant="body2" color="text.secondary">
                                                            {item.summaries[activeLocale]}
                                                        </Typography>
                                                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ pt: 0.25 }}>
                                                            {guide && (
                                                                <Button
                                                                    type="button"
                                                                    size="small"
                                                                    variant={activeGuideSlug === guide.slug ? 'contained' : 'outlined'}
                                                                    startIcon={<PlayCircleOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                    onClick={(e) => handleToggleGuide(guide, e)}
                                                                    data-testid={`whats-new-watch-${item.id}`}
                                                                    sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                                                >
                                                                    {videoUi.watchButtonLabel(guide.badge, guide.durationLabel)}
                                                                </Button>
                                                            )}
                                                            {typeof item.helpTab === 'number' && (
                                                                <Button
                                                                    type="button"
                                                                    size="small"
                                                                    variant="outlined"
                                                                    onClick={() => setTabIndex(item.helpTab!)}
                                                                    data-testid={`whats-new-help-tab-${item.id}`}
                                                                    sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                                                >
                                                                    {whatsNewUi.openHelpSectionBtn[item.helpTab]}
                                                                </Button>
                                                            )}
                                                            {item.route && (
                                                                <Button
                                                                    component={Link}
                                                                    href={item.route}
                                                                    size="small"
                                                                    variant="text"
                                                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                    onClick={onClose}
                                                                    data-testid={`whats-new-route-${item.id}`}
                                                                    sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                                                >
                                                                    {item.routeLabels?.[activeLocale] ?? item.route}
                                                                </Button>
                                                            )}
                                                        </Stack>
                                                    </Stack>
                                                </Box>
                                            );
                                        })}
                                    </Stack>
                                </Stack>
                            </Paper>
                        ))}
                    </Stack>
                )}
            </DialogContent>
            {exporting && (
                <LinearProgress
                    data-testid="help-support-bundle-progress"
                    sx={{ minHeight: 4, flexShrink: 0 }}
                />
            )}
            <Box
                aria-live="polite"
                aria-atomic="true"
                data-testid="help-support-bundle-status"
                sx={{ px: 3, pt: exportOutcome ? 1.5 : 0 }}
            >
                {exportOutcome && (
                    <Alert
                        severity={exportOutcome.severity}
                        role={exportOutcome.severity === 'error' ? 'alert' : 'status'}
                        onClose={() => setExportOutcome(null)}
                    >
                        {exportOutcome.message}
                    </Alert>
                )}
            </Box>
            <DialogActions
                sx={{
                    px: 3,
                    py: 1.5,
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1.5,
                }}
            >
                <Stack spacing={0.25} alignItems="flex-start" sx={{ flex: '1 1 280px' }}>
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<DownloadRoundedIcon fontSize="small" aria-hidden="true" />}
                        disabled={exporting}
                        onClick={handleExportSupportBundle}
                        data-testid="help-export-support-bundle"
                        sx={touchSafeButtonSx}
                    >
                        {content.supportBundleButtonLabel}
                    </Button>
                    <Typography variant="caption" color="text.secondary">
                        {content.supportBundlePrivacyNote}
                    </Typography>
                </Stack>
                <Button onClick={onClose} variant="contained" sx={touchSafeButtonSx}>
                    {content.closeLabel}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
