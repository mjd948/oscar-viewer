/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from '@/app/contexts/LanguageContext';
import {
    getEnglishLocaleBundle,
    getLoadedHelpPack,
    getLoadedUiPack,
} from '@/lib/i18n/localeLoader';

export const CURRENT_WHATS_NEW_RELEASE_ID = '4.6.9';
export const OSCAR_LAST_SEEN_RELEASE_KEY = 'oscar.ui.lastSeenReleaseVersion.v1';
export const OSCAR_OPEN_WHATS_NEW_EVENT = 'oscar:open-help-whats-new';

export type WhatsNewAudience = 'all' | 'operator' | 'supervisor' | 'admin';

export interface WhatsNewItem {
    id: string;
    audience: WhatsNewAudience;
    titles: Record<Locale, string>;
    summaries: Record<Locale, string>;
    helpTab?: 0 | 1 | 2 | 3;
    route?: string;
    routeLabels?: Record<Locale, string>;
    videoGuideSlug?: string;
}

export interface WhatsNewRelease {
    version: string;
    codename?: string;
    titles: Record<Locale, string>;
    subtitles: Record<Locale, string>;
    items: readonly WhatsNewItem[];
}

export interface WhatsNewUiStrings {
    tabLabel: string;
    heading: string;
    intro: string;
    newBadge: string;
    markReadBtn: string;
    upToDateLabel: string;
    openHelpSectionBtn: Record<0 | 1 | 2 | 3, string>;
    audienceLabels: Record<WhatsNewAudience, string>;
    viewWhatsNewAfterUpgradeBtn: string;
}

function createLocaleStringProxy(resolver: (locale: Locale) => string): Record<Locale, string> {
    return new Proxy({} as Record<Locale, string>, {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            return resolver(prop);
        },
    });
}

function localizedFromUiKey(key: string): Record<Locale, string> {
    return createLocaleStringProxy((locale) => {
        const ui = getLoadedUiPack(locale);
        const enUi = getEnglishLocaleBundle().ui;
        return ui[key] ?? enUi[key] ?? key;
    });
}

function localizedFromReleaseField(
    version: string,
    field: 'title' | 'subtitle',
): Record<Locale, string> {
    return createLocaleStringProxy((locale) => {
        const pack = getLoadedHelpPack(locale).whatsNew.releases[version];
        const enPack = getEnglishLocaleBundle().help.whatsNew.releases[version];
        return pack?.[field] ?? enPack?.[field] ?? '';
    });
}

function localizedFromItemField(
    version: string,
    itemId: string,
    field: 'title' | 'summary' | 'routeLabel',
): Record<Locale, string> {
    return createLocaleStringProxy((locale) => {
        const pack = getLoadedHelpPack(locale).whatsNew.releases[version]?.items?.[itemId];
        const enPack = getEnglishLocaleBundle().help.whatsNew.releases[version]?.items?.[itemId];
        return pack?.[field] ?? enPack?.[field] ?? '';
    });
}

export function getWhatsNewUiStrings(locale: Locale): WhatsNewUiStrings {
    const raw = getLoadedHelpPack(locale).whatsNew.ui ?? getEnglishLocaleBundle().help.whatsNew.ui;
    return {
        tabLabel: raw.tabLabel,
        heading: raw.heading,
        intro: raw.intro,
        newBadge: raw.newBadge,
        markReadBtn: raw.markReadBtn,
        upToDateLabel: raw.upToDateLabel,
        openHelpSectionBtn: {
            0: raw.openHelpSectionBtn['0'],
            1: raw.openHelpSectionBtn['1'],
            2: raw.openHelpSectionBtn['2'],
            3: raw.openHelpSectionBtn['3'],
        },
        audienceLabels: raw.audienceLabels,
        viewWhatsNewAfterUpgradeBtn: raw.viewWhatsNewAfterUpgradeBtn,
    };
}

export const WHATS_NEW_UI_STRINGS: Record<Locale, WhatsNewUiStrings> = new Proxy(
    {} as Record<Locale, WhatsNewUiStrings>,
    {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            return getWhatsNewUiStrings(prop);
        },
    },
);

function makePackItem(
    version: string,
    id: string,
    audience: WhatsNewAudience,
    options: {
        helpTab?: 0 | 1 | 2 | 3;
        route?: string;
        hasRouteLabel?: boolean;
        videoGuideSlug?: string;
    },
): WhatsNewItem {
    return {
        id,
        audience,
        titles: localizedFromItemField(version, id, 'title'),
        summaries: localizedFromItemField(version, id, 'summary'),
        helpTab: options.helpTab,
        route: options.route,
        routeLabels: options.hasRouteLabel ? localizedFromItemField(version, id, 'routeLabel') : undefined,
        videoGuideSlug: options.videoGuideSlug,
    };
}

export const WHATS_NEW_RELEASES: readonly WhatsNewRelease[] = [
    {
        version: '4.6.9',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.9', 'title'),
        subtitles: localizedFromReleaseField('4.6.9', 'subtitle'),
        items: [
            makePackItem('4.6.9', 'adversarial-hardening-and-renderer-rss', 'all', {
                helpTab: 3,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.8',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.8', 'title'),
        subtitles: localizedFromReleaseField('4.6.8', 'subtitle'),
        items: [
            makePackItem('4.6.8', 'multi-day-stability-and-endurance', 'all', {
                helpTab: 3,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.7',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.7', 'title'),
        subtitles: localizedFromReleaseField('4.6.7', 'subtitle'),
        items: [
            makePackItem('4.6.7', 'field-install-maintenance-and-doc-parity', 'all', {
                helpTab: 3,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
                videoGuideSlug: '31-bare-metal-autoinstall-usb-creator',
            }),
        ],
    },
    {
        version: '4.6.6',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.6', 'title'),
        subtitles: localizedFromReleaseField('4.6.6', 'subtitle'),
        items: [
            makePackItem('4.6.6', 'operator-adjudication-and-screening-polish', 'all', {
                helpTab: 0,
                route: '/event-log',
                hasRouteLabel: true,
            }),
            makePackItem('4.6.6', 'reports-dark-mode-a11y-and-rtl', 'all', {
                helpTab: 0,
                route: '/health',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.5',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.5', 'title'),
        subtitles: localizedFromReleaseField('4.6.5', 'subtitle'),
        items: [
            makePackItem('4.6.5', 'quest-grade-coach-and-spatial-spotlight', 'all', {
                helpTab: 0,
                route: '/',
                hasRouteLabel: true,
            }),
            makePackItem('4.6.5', 'health-ups-sync-and-operational-polish', 'all', {
                helpTab: 0,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.4',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.4', 'title'),
        subtitles: localizedFromReleaseField('4.6.4', 'subtitle'),
        items: [
            makePackItem('4.6.4', 'academy-excellence-and-interactive-drills', 'all', {
                helpTab: 3,
                route: '/health',
                hasRouteLabel: true,
            }),
            makePackItem('4.6.4', 'eleven-language-typst-manuals', 'all', {
                helpTab: 3,
                route: '/admin?tab=modules',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.3',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.3', 'title'),
        subtitles: localizedFromReleaseField('4.6.3', 'subtitle'),
        items: [
            makePackItem('4.6.3', 'cyber-hardening-and-supply-chain', 'admin', {
                helpTab: 0,
                route: '/health',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.2',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.2', 'title'),
        subtitles: localizedFromReleaseField('4.6.2', 'subtitle'),
        items: [
            makePackItem('4.6.2', 'view-switch-alarm-catchup-and-typst-pdfs', 'all', {
                helpTab: 0,
                route: '/',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.1',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.1', 'title'),
        subtitles: localizedFromReleaseField('4.6.1', 'subtitle'),
        items: [
            makePackItem('4.6.1', 'imager-safety-and-usb-hardening', 'all', {
                helpTab: 0,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.6.0',
        codename: 'Empanada',
        titles: localizedFromReleaseField('4.6.0', 'title'),
        subtitles: localizedFromReleaseField('4.6.0', 'subtitle'),
        items: [
            makePackItem('4.6.0', 'empanada-tier2-ctl-and-device-diagnostics', 'all', {
                helpTab: 3,
                route: '/admin?tab=lanes',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.24',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.24', 'title'),
        subtitles: localizedFromReleaseField('4.5.24', 'subtitle'),
        items: [
            makePackItem('4.5.24', 'native-installer-imager-and-oscar-ctl', 'all', {
                helpTab: 3,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
                videoGuideSlug: '31-bare-metal-autoinstall-usb-creator',
            }),
        ],
    },
    {
        version: '4.5.23',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.23', 'title'),
        subtitles: localizedFromReleaseField('4.5.23', 'subtitle'),
        items: [
            makePackItem('4.5.23', 'modular-polish-and-hardening', 'all', {
                helpTab: 2,
                route: '/health',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.22',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.22', 'title'),
        subtitles: localizedFromReleaseField('4.5.22', 'subtitle'),
        items: [
            makePackItem('4.5.22', 'build-graph-deps-and-security-ci', 'admin', {
                helpTab: 2,
                route: '/admin?tab=mobile',
                hasRouteLabel: true,
                videoGuideSlug: '33-mobile-radiation-detectors',
            }),
        ],
    },
    {
        version: '4.5.21',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.21', 'title'),
        subtitles: localizedFromReleaseField('4.5.21', 'subtitle'),
        items: [
            makePackItem('4.5.21', 'eml-trust-boundary-and-media-refresh', 'admin', {
                helpTab: 2,
                route: '/extensions',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.20',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.20', 'title'),
        subtitles: localizedFromReleaseField('4.5.20', 'subtitle'),
        items: [
            makePackItem('4.5.20', 'ingest-boundary-and-mobile-qr-pairing', 'admin', {
                helpTab: 2,
                route: '/admin',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.19',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.19', 'title'),
        subtitles: localizedFromReleaseField('4.5.19', 'subtitle'),
        items: [
            makePackItem('4.5.19', 'optional-wifi-and-4platform-sizing', 'admin', {
                helpTab: 2,
                route: '/health',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.18',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.18', 'title'),
        subtitles: localizedFromReleaseField('4.5.18', 'subtitle'),
        items: [
            makePackItem('4.5.18', 'backup-timer-wsl-defrag-and-rgl-v2', 'admin', {
                helpTab: 2,
                route: '/dashboards',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.17',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.17', 'title'),
        subtitles: localizedFromReleaseField('4.5.17', 'subtitle'),
        items: [
            makePackItem('4.5.17', 'scada-ubuntu-os-and-docker-patching', 'admin', {
                helpTab: 2,
                route: '/health?tab=infrastructure',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.5.16',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.16', 'title'),
        subtitles: localizedFromReleaseField('4.5.16', 'subtitle'),
        items: [
            makePackItem('4.5.16', 'multilingual-guided-installer-and-appliance-console', 'all', {
                helpTab: 2,
                route: '/health',
                hasRouteLabel: true,
                videoGuideSlug: '31-bare-metal-autoinstall-usb-creator',
            }),
        ],
    },
    {
        version: '4.5.12',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.12', 'title'),
        subtitles: localizedFromReleaseField('4.5.12', 'subtitle'),
        items: [
            makePackItem('4.5.12', 'event-media-toggle-and-storage-health', 'all', {
                helpTab: 0,
                route: '/health',
                hasRouteLabel: true,
                videoGuideSlug: '25-status-of-health-and-long-term-diagnostics',
            }),
        ],
    },
    {
        version: '4.5.11',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.11', 'title'),
        subtitles: localizedFromReleaseField('4.5.11', 'subtitle'),
        items: [
            makePackItem('4.5.11', 'live-multi-operator-adjudication-sync', 'all', {
                helpTab: 0,
                route: '/',
                hasRouteLabel: true,
                videoGuideSlug: '09-dashboard-monitoring-and-quick-adjudication',
            }),
        ],
    },
    {
        version: '4.5.10',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.10', 'title'),
        subtitles: localizedFromReleaseField('4.5.10', 'subtitle'),
        items: [
            makePackItem('4.5.10', 'mui-v9-platform-and-autoinstall-docs', 'all', {
                helpTab: 2,
                route: '/event-log',
                hasRouteLabel: true,
                videoGuideSlug: '31-bare-metal-autoinstall-usb-creator',
            }),
        ],
    },
    {
        version: '4.5.7',
        titles: localizedFromReleaseField('4.5.7', 'title'),
        subtitles: localizedFromReleaseField('4.5.7', 'subtitle'),
        items: [
            makePackItem('4.5.7', 'post-occupancy-multi-pill-alarm-banner', 'all', {
                helpTab: 0,
                route: '/',
                hasRouteLabel: true,
                videoGuideSlug: '09-dashboard-monitoring-and-quick-adjudication',
            }),
        ],
    },
    {
        version: '4.5.5',
        titles: localizedFromReleaseField('4.5.5', 'title'),
        subtitles: localizedFromReleaseField('4.5.5', 'subtitle'),
        items: [
            makePackItem('4.5.5', 'admin-danger-zone-and-audit-log', 'admin', {
                helpTab: 0,
                route: '/admin?tab=auditLog',
                hasRouteLabel: true,
                videoGuideSlug: '44-admin-danger-zone-locked-fields-and-audit-log',
            }),
            makePackItem('4.5.5', 'oscar-mike-phone-detectors', 'all', {
                helpTab: 0,
                route: '/admin?tab=mobile',
                hasRouteLabel: true,
                videoGuideSlug: '43-oscar-mike-phone-detectors-and-mobile-ingest',
            }),
            makePackItem('4.5.5', 'retired-lane-map-hiding-and-signed-updates', 'admin', {
                helpTab: 0,
                route: '/map',
                hasRouteLabel: true,
                videoGuideSlug: '30-zero-login-github-system-update',
            }),
        ],
    },
    {
        version: '4.5.0',
        codename: 'Gelato',
        titles: localizedFromReleaseField('4.5.0', 'title'),
        subtitles: localizedFromReleaseField('4.5.0', 'subtitle'),
        items: [
            makePackItem('4.5.0', 'unified-nextjs-admin-console', 'admin', {
                helpTab: 0,
                route: '/admin',
                hasRouteLabel: true,
                videoGuideSlug: '42-admin-modules-subsystems-and-guardrails',
            }),
            makePackItem('4.5.0', 'zero-secret-site-reference', 'admin', {
                helpTab: 0,
                route: '/admin?tab=siteReference',
                hasRouteLabel: true,
                videoGuideSlug: '41-site-architecture-and-network-reference',
            }),
            makePackItem('4.5.0', 'native-sandbox-admin-split-pane', 'all', {
                helpTab: 3,
                route: '/admin',
                hasRouteLabel: true,
                videoGuideSlug: '28-hands-on-training-sandbox',
            }),
        ],
    },
    {
        version: '4.3.3',
        titles: localizedFromReleaseField('4.3.3', 'title'),
        subtitles: localizedFromReleaseField('4.3.3', 'subtitle'),
        items: [
            makePackItem('4.3.3', 'adaptive-hls-video-quality-and-buffering', 'operator', {
                helpTab: 2,
                route: '/lane-view',
                hasRouteLabel: true,
                videoGuideSlug: '11-live-lane-video-and-charts',
            }),
            makePackItem('4.3.3', 'mobile-language-selector-and-map-popups', 'all', {
                helpTab: 0,
                route: '/map',
                hasRouteLabel: true,
                videoGuideSlug: '08-viewer-signin-language-and-nodes',
            }),
        ],
    },
    {
        version: '4.3.0',
        titles: localizedFromUiKey('whatsNew430ReleaseTitle'),
        subtitles: localizedFromUiKey('whatsNew430ReleaseSubtitle'),
        items: [
            {
                id: 'multi-tenant-oscar-academy',
                audience: 'all',
                titles: localizedFromUiKey('whatsNew430AcademySandboxTitle'),
                summaries: localizedFromUiKey('whatsNew430AcademySandboxSummary'),
                helpTab: 3,
                route: '/',
                routeLabels: localizedFromUiKey('whatsNew430AcademySandboxRouteLabel'),
            },
            {
                id: 'shared-sandbox-presence-awareness',
                audience: 'all',
                titles: localizedFromUiKey('whatsNew430SandboxPresenceTitle'),
                summaries: localizedFromUiKey('whatsNew430SandboxPresenceSummary'),
                helpTab: 3,
                routeLabels: localizedFromUiKey('whatsNew430SandboxPresenceRouteLabel'),
            },
            {
                id: 'extensions-overflow-menu-and-rule-i18n',
                audience: 'admin',
                titles: localizedFromUiKey('whatsNew430OverflowMenuTitle'),
                summaries: localizedFromUiKey('whatsNew430OverflowMenuSummary'),
                helpTab: 0,
                route: '/extensions?tab=diagnostics',
                routeLabels: localizedFromUiKey('whatsNew430OverflowMenuRouteLabel'),
            },
        ],
    },
    {
        version: '4.2.0',
        codename: 'Ramen',
        titles: localizedFromUiKey('whatsNew420ReleaseTitle'),
        subtitles: localizedFromUiKey('whatsNew420ReleaseSubtitle'),
        items: [
            {
                id: 'operator-assessment-oversight',
                audience: 'admin',
                titles: localizedFromUiKey('whatsNew420OperatorAssessmentTitle'),
                summaries: localizedFromUiKey('whatsNew420OperatorAssessmentSummary'),
                helpTab: 1,
                route: '/national-view?tab=oversight',
                routeLabels: localizedFromUiKey('whatsNew420OperatorAssessmentRouteLabel'),
                videoGuideSlug: '38-operator-assessment-and-bulk-oversight',
            },
            {
                id: 'multi-year-operational-analytics',
                audience: 'all',
                titles: localizedFromUiKey('whatsNew420OperationalAnalyticsTitle'),
                summaries: localizedFromUiKey('whatsNew420OperationalAnalyticsSummary'),
                helpTab: 1,
                route: '/national-view?tab=analytics',
                routeLabels: localizedFromUiKey('whatsNew420OperationalAnalyticsRouteLabel'),
                videoGuideSlug: '39-multi-year-operational-analytics-and-fleet-benchmarking',
            },
            {
                id: 'post-maintenance-verification',
                audience: 'all',
                titles: localizedFromUiKey('whatsNew420PostMaintVerificationTitle'),
                summaries: localizedFromUiKey('whatsNew420PostMaintVerificationSummary'),
                helpTab: 2,
                route: '/health?tab=issues',
                routeLabels: localizedFromUiKey('whatsNew420PostMaintVerificationRouteLabel'),
                videoGuideSlug: '37-predictive-subsystem-health',
            },
            {
                id: 'cross-site-fleet-benchmarking',
                audience: 'admin',
                titles: localizedFromUiKey('whatsNew420FleetBenchmarkTitle'),
                summaries: localizedFromUiKey('whatsNew420FleetBenchmarkSummary'),
                helpTab: 2,
                route: '/national-view?tab=benchmark',
                routeLabels: localizedFromUiKey('whatsNew420FleetBenchmarkRouteLabel'),
                videoGuideSlug: '39-multi-year-operational-analytics-and-fleet-benchmarking',
            },
            {
                id: 'visual-20-rule-threshold-editor',
                audience: 'admin',
                titles: localizedFromUiKey('whatsNew420VisualRuleEditorTitle'),
                summaries: localizedFromUiKey('whatsNew420VisualRuleEditorSummary'),
                helpTab: 2,
                route: '/extensions?tab=diagnostics',
                routeLabels: localizedFromUiKey('whatsNew420VisualRuleEditorRouteLabel'),
                videoGuideSlug: '40-visual-diagnostic-rule-editor-and-host-admin-console',
            },
            {
                id: 'zero-ssh-host-admin-console',
                audience: 'admin',
                titles: localizedFromUiKey('whatsNew420ZeroSshHostAdminTitle'),
                summaries: localizedFromUiKey('whatsNew420ZeroSshHostAdminSummary'),
                helpTab: 2,
                route: '/health?tab=infrastructure',
                routeLabels: localizedFromUiKey('whatsNew420ZeroSshHostAdminRouteLabel'),
                videoGuideSlug: '40-visual-diagnostic-rule-editor-and-host-admin-console',
            },
        ],
    },
    {
        version: '4.1.3',
        codename: 'Beignet',
        titles: localizedFromUiKey('whatsNew413ReleaseTitle'),
        subtitles: localizedFromUiKey('whatsNew413ReleaseSubtitle'),
        items: [
            {
                id: 'seasonal-yoy-analysis-rule-20',
                audience: 'all',
                titles: localizedFromUiKey('whatsNew413SeasonalTitle'),
                summaries: localizedFromUiKey('whatsNew413SeasonalSummary'),
                helpTab: 0,
                route: '/health?tab=issues',
                routeLabels: localizedFromUiKey('whatsNew413SeasonalRouteLabel'),
            },
            {
                id: 'two-phase-global-alarm-banner',
                audience: 'operator',
                titles: localizedFromUiKey('whatsNew413AlarmBannerTitle'),
                summaries: localizedFromUiKey('whatsNew413AlarmBannerSummary'),
                helpTab: 0,
                route: '/',
                routeLabels: localizedFromUiKey('whatsNew413AlarmBannerRouteLabel'),
            },
        ],
    },
    {
        version: '4.1.2',
        codename: 'Beignet',
        titles: localizedFromReleaseField('4.1.2', 'title'),
        subtitles: localizedFromReleaseField('4.1.2', 'subtitle'),
        items: [
            makePackItem('4.1.2', 'diagnostics-runtime-extension', 'admin', {
                helpTab: 0,
                route: '/extensions?tab=diagnostics',
                hasRouteLabel: true,
            }),
            makePackItem('4.1.2', 'isa101-lane-hmi-and-alarm-routing', 'operator', {
                helpTab: 0,
                route: '/lane-view',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.1.1',
        codename: 'Beignet',
        titles: localizedFromReleaseField('4.1.1', 'title'),
        subtitles: localizedFromReleaseField('4.1.1', 'subtitle'),
        items: [
            makePackItem('4.1.1', 'nmt-maintenance-handoff', 'operator', {
                helpTab: 0,
                route: '/health?tab=issues',
                hasRouteLabel: true,
            }),
            makePackItem('4.1.1', 'bulk-maintenance-triage-and-4lang-diagnostics', 'all', {
                helpTab: 0,
                route: '/health',
                hasRouteLabel: true,
                videoGuideSlug: '37-predictive-subsystem-health',
            }),
            makePackItem('4.1.1', 'predictive-subsystem-health', 'all', {
                helpTab: 2,
                route: '/health',
                hasRouteLabel: true,
                videoGuideSlug: '37-predictive-subsystem-health',
            }),
            makePackItem('4.1.1', 'collapsed-dashboard-exception-strip', 'operator', {
                helpTab: 0,
                route: '/',
                hasRouteLabel: true,
                videoGuideSlug: '09-dashboard-monitoring-and-quick-adjudication',
            }),
            makePackItem('4.1.1', 'lane-long-term-trends-and-backfill', 'operator', {
                helpTab: 2,
                route: '/lane-view',
                hasRouteLabel: true,
            }),
            makePackItem('4.1.1', 'subsystem-health-report-and-fleet-export', 'supervisor', {
                helpTab: 1,
                route: '/report',
                hasRouteLabel: true,
            }),
        ],
    },
    {
        version: '4.0.4',
        codename: 'Beignet',
        titles: localizedFromReleaseField('4.0.4', 'title'),
        subtitles: localizedFromReleaseField('4.0.4', 'subtitle'),
        items: [
            makePackItem('4.0.4', 'year10-reports-uff-and-ups', 'all', {
                helpTab: 1,
                route: '/report',
                hasRouteLabel: true,
                videoGuideSlug: '36-ups-monitoring-and-controlled-shutdown',
            }),
            makePackItem('4.0.4', 'training-sandbox-extend-and-video-34', 'all', {
                helpTab: 3,
                hasRouteLabel: false,
                videoGuideSlug: '34-start-training-sandbox-and-academy',
            }),
            makePackItem('4.0.4', 'custom-widget-dashboards', 'operator', {
                helpTab: 0,
                route: '/dashboards',
                hasRouteLabel: true,
                videoGuideSlug: '32-custom-widget-dashboards',
            }),
            makePackItem('4.0.4', 'mobile-radiation-detectors', 'operator', {
                helpTab: 2,
                route: '/map',
                hasRouteLabel: true,
                videoGuideSlug: '33-mobile-radiation-detectors',
            }),
            makePackItem('4.0.4', 'android-passkey-and-email-invites', 'all', {
                helpTab: 0,
                route: '/users',
                hasRouteLabel: true,
                videoGuideSlug: '19-viewer-users-passkeys-and-access',
            }),
            makePackItem('4.0.4', 'zero-login-github-system-update', 'admin', {
                helpTab: 3,
                route: '/users?tab=update',
                hasRouteLabel: true,
                videoGuideSlug: '30-zero-login-github-system-update',
            }),
            makePackItem('4.0.4', 'headscale-caddy-authentik-ztna', 'admin', {
                helpTab: 0,
                route: '/users',
                hasRouteLabel: true,
                videoGuideSlug: '35-federation-hub-setup-site-connect-and-patching',
            }),
        ],
    },
    {
        version: '3.12.0',
        titles: localizedFromReleaseField('3.12.0', 'title'),
        subtitles: localizedFromReleaseField('3.12.0', 'subtitle'),
        items: [
            makePackItem('3.12.0', 'webrelay-lights-sound', 'operator', {
                helpTab: 0,
                route: '/health',
                hasRouteLabel: true,
                videoGuideSlug: '29-lane-webrelay-lights-and-sound',
            }),
            makePackItem('3.12.0', 'cargo-uff-inspection', 'operator', {
                helpTab: 0,
                route: '/usb-backups',
                hasRouteLabel: true,
                videoGuideSlug: '27-cargo-uff-smb-and-xray-inspection',
            }),
        ],
    },
];

export function shouldShowWhatsNewBadge(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        return window.localStorage.getItem(OSCAR_LAST_SEEN_RELEASE_KEY) !== CURRENT_WHATS_NEW_RELEASE_ID;
    } catch {
        return false;
    }
}

export function markWhatsNewSeen(version: string = CURRENT_WHATS_NEW_RELEASE_ID): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(OSCAR_LAST_SEEN_RELEASE_KEY, version);
    } catch {
        // Ignore restricted storage contexts
    }
}
