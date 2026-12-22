import { Locale } from '@/app/contexts/LanguageContext';
import {
    getEnglishLocaleBundle,
    getLoadedHelpPack,
} from '@/lib/i18n/localeLoader';
import {
    interpolateTemplate,
    LOCALE_REGISTRY,
} from '@/lib/i18n/localeRegistry';

export type VideoGuideTrackId = 'A' | 'B' | 'C';

export interface VideoGuideCaptionTrack {
    locale: Locale;
    label: string;
    src: string;
}

export const VIDEO_GUIDE_CAPTION_LOCALES: readonly Locale[] = LOCALE_REGISTRY
    .filter((entry) => entry.hasVideoCaptions)
    .map((entry) => entry.code);

export const VIDEO_GUIDE_CAPTION_LABELS: Record<Locale, string> = Object.fromEntries(
    LOCALE_REGISTRY
        .filter((entry) => entry.hasVideoCaptions)
        .map((entry) => [entry.code, entry.nativeName]),
);

export interface VideoGuideEntry {
    badge: string;
    slug: string;
    track: VideoGuideTrackId;
    durationLabel: string;
    sizeLabel: string;
    mp4Url: string;
    vttUrl: string;
    captionUrlsByLocale: Record<Locale, string>;
    srtUrl: string;
    titles: Record<Locale, string>;
    summaries: Record<Locale, string>;
}

export function getVideoGuideCaptionTracks(
    guide: Pick<VideoGuideEntry, 'slug' | 'captionUrlsByLocale'>,
): VideoGuideCaptionTrack[] {
    return VIDEO_GUIDE_CAPTION_LOCALES.map((loc) => ({
        locale: loc,
        label: VIDEO_GUIDE_CAPTION_LABELS[loc],
        src: guide.captionUrlsByLocale[loc] ?? `/video-guides/captions/${loc === 'en' ? '' : `${loc}/`}${guide.slug}.vtt`,
    }));
}

export function syncVideoElementCaptionLocale(
    videoEl: HTMLVideoElement | null,
    locale: Locale,
): void {
    if (!videoEl) return;
    const targetLocale: Locale = VIDEO_GUIDE_CAPTION_LABELS[locale] ? locale : 'en';
    const trackEls = videoEl.querySelectorAll('track');
    trackEls.forEach((trackEl) => {
        if (trackEl.kind && trackEl.kind !== 'captions' && trackEl.kind !== 'subtitles') return;
        const lang = trackEl.srclang || trackEl.getAttribute('srclang') || '';
        const isMatch = lang === targetLocale;
        trackEl.default = isMatch;
        if (trackEl.track) {
            trackEl.track.mode = isMatch ? 'showing' : 'disabled';
        }
    });
    if (videoEl.textTracks) {
        for (let i = 0; i < videoEl.textTracks.length; i++) {
            const track = videoEl.textTracks[i];
            if (!track || (track.kind !== 'captions' && track.kind !== 'subtitles')) continue;
            track.mode = track.language === targetLocale ? 'showing' : 'disabled';
        }
    }
}

export interface VideoGuideUiStrings {
    contextualStripLabel: string;
    watchButtonLabel: (badge: string, durationLabel: string) => string;
    watchButtonAriaLabel: (visibleLabel: string, guideTitle: string, contextTitle?: string) => string;
    closeVideoLabel: string;
    captionsNote: string;
    localCatalogCardTitle: string;
    localCatalogCardDesc: string;
    openLocalCatalogButtonLabel: string;
    openGithubCatalogButtonLabel: string;
    inAppCatalogHeading: string;
    inAppCatalogHint: string;
    tracks: Record<VideoGuideTrackId, string>;
}

function createGuideFieldProxy(slug: string, field: 'title' | 'summary'): Record<Locale, string> {
    return new Proxy({} as Record<Locale, string>, {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            const entry = getLoadedHelpPack(prop).videoGuides.entries[slug];
            const enEntry = getEnglishLocaleBundle().help.videoGuides.entries[slug];
            return entry?.[field] ?? enEntry?.[field] ?? '';
        },
    });
}

const makeGuide = (
    badge: string,
    slug: string,
    track: VideoGuideTrackId,
    durationLabel: string,
    sizeLabel: string,
): VideoGuideEntry => {
    const captionUrlsByLocale: Record<Locale, string> = {};
    for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
        captionUrlsByLocale[loc] =
            loc === 'en'
                ? `/video-guides/captions/${slug}.vtt`
                : `/video-guides/captions/${loc}/${slug}.vtt`;
    }
    return {
        badge,
        slug,
        track,
        durationLabel,
        sizeLabel,
        mp4Url: `/video-guides/videos/${slug}.mp4`,
        vttUrl: `/video-guides/captions/${slug}.vtt`,
        captionUrlsByLocale,
        srtUrl: `/video-guides/captions/${slug}.srt`,
        titles: createGuideFieldProxy(slug, 'title'),
        summaries: createGuideFieldProxy(slug, 'summary'),
    };
};

export const VIDEO_GUIDES_CATALOG: readonly VideoGuideEntry[] = [
    makeGuide('01', '01-deployment-init-and-credentials', 'A', '27s', '600.1 KiB'),
    makeGuide('02', '02-clean-directory-upgrade', 'A', '31s', '557.5 KiB'),
    makeGuide('03', '03-archive-and-snapshot-backup', 'A', '27s', '612.3 KiB'),
    makeGuide('04', '04-admin-oscar-service-and-custom-codes', 'B', '34s', '1297.3 KiB'),
    makeGuide('05', '05-admin-lane-spreadsheet-sync', 'B', '31.5s', '1873.2 KiB'),
    makeGuide('06', '06-admin-manual-lane-and-site-diagram', 'B', '39s', '1421.8 KiB'),
    makeGuide('07', '07-admin-eml-plugin-setup', 'B', '28.5s', '1892 KiB'),
    makeGuide('08', '08-viewer-signin-language-and-nodes', 'C', '31.5s', '3838.2 KiB'),
    makeGuide('09', '09-dashboard-monitoring-and-quick-adjudication', 'C', '29.5s', '2274.1 KiB'),
    makeGuide('10', '10-operational-views-scoping', 'C', '29s', '1164.3 KiB'),
    makeGuide('11', '11-live-lane-video-and-charts', 'C', '62s', '3584.1 KiB'),
    makeGuide('12', '12-event-log-filtering-and-adjudication-codes', 'C', '56.5s', '4116.8 KiB'),
    makeGuide('13', '13-event-details-adjudication-and-daily-file', 'C', '39s', '2159 KiB'),
    makeGuide('14', '14-airgapped-alarm-qr-transfer', 'C', '27s', '1628.5 KiB'),
    makeGuide('15', '15-status-of-health-and-site-map', 'C', '29.5s', '2176.5 KiB'),
    makeGuide('16', '16-national-statistics-and-reports', 'C', '34.5s', '900.9 KiB'),
    makeGuide('17', '17-vehicle-ocr-and-adjudication', 'C', '48s', '3033 KiB'),
    makeGuide('18', '18-operator-help-and-support-bundle', 'C', '38.5s', '3517.1 KiB'),
    makeGuide('19', '19-viewer-users-passkeys-and-access', 'C', '40s', '3052.1 KiB'),
    makeGuide('20', '20-multi-node-federation-vehicle-search-and-report', 'C', '90s', '4423.5 KiB'),
    makeGuide('21', '21-federated-sso-passkey-onboarding-and-revocation', 'C', '60.5s', '2558.5 KiB'),
    makeGuide('22', '22-regression-suite-setup-and-certification', 'A', '42.5s', '1748.3 KiB'),
    makeGuide('23', '23-windows-wsl2-host-readiness-and-ocr-scaling', 'A', '53s', '6057.2 KiB'),
    makeGuide('24', '24-continual-and-occasional-usb-backups', 'C', '43.5s', '1570.8 KiB'),
    makeGuide('25', '25-pluggable-runtime-extensions-and-pmtiles', 'C', '48s', '2039.9 KiB'),
    makeGuide('26', '26-ubuntu-hotel-staging-and-airgapped-cutover', 'A', '33.5s', '1007.3 KiB'),
    makeGuide('27', '27-cargo-uff-smb-and-xray-inspection', 'C', '55s', '3599.7 KiB'),
    makeGuide('28', '28-hands-on-training-sandbox', 'C', '100.6s', '4151.4 KiB'),
    makeGuide('29', '29-lane-webrelay-lights-and-sound', 'C', '44.5s', '2787.6 KiB'),
    makeGuide('30', '30-zero-login-github-system-update', 'C', '42s', '2080.7 KiB'),
    makeGuide('31', '31-bare-metal-autoinstall-usb-creator', 'A', '58.5s', '2020.6 KiB'),
    makeGuide('32', '32-custom-widget-dashboards', 'C', '38.5s', '4743.3 KiB'),
    makeGuide('33', '33-mobile-radiation-detectors', 'C', '37.5s', '2929.7 KiB'),
    makeGuide('34', '34-start-training-sandbox-and-academy', 'C', '47.5s', '3743.8 KiB'),
    makeGuide('35', '35-federation-hub-setup-site-connect-and-patching', 'A', '66.5s', '2393.1 KiB'),
    makeGuide('36', '36-ups-monitoring-and-controlled-shutdown', 'A', '57.5s', '2216.5 KiB'),
    makeGuide('37', '37-predictive-subsystem-health', 'C', '71s', '5693.2 KiB'),
    makeGuide('38', '38-operator-assessment-and-bulk-oversight', 'C', '44s', '2385.1 KiB'),
    makeGuide('39', '39-multi-year-operational-analytics-and-fleet-benchmarking', 'C', '51.5s', '2939 KiB'),
    makeGuide('40', '40-visual-diagnostic-rule-editor-and-host-admin-console', 'C', '68.5s', '3358.9 KiB'),
    makeGuide('41', '41-site-architecture-and-network-reference', 'B', '42.5s', '1658.1 KiB'),
    makeGuide('42', '42-admin-modules-subsystems-and-guardrails', 'B', '53s', '2948.4 KiB'),
    makeGuide('43', '43-oscar-mike-phone-detectors-and-mobile-ingest', 'C', '52.5s', '3539.6 KiB'),
    makeGuide('44', '44-admin-danger-zone-locked-fields-and-audit-log', 'B', '55.5s', '3676.7 KiB'),
];

const GUIDE_BY_SLUG: ReadonlyMap<string, VideoGuideEntry> = new Map(
    VIDEO_GUIDES_CATALOG.map((guide) => [guide.slug, guide]),
);

export function getVideoGuideBySlug(slug: string): VideoGuideEntry | undefined {
    return GUIDE_BY_SLUG.get(slug);
}

export function resolveVideoGuidesBySlugs(slugs: readonly string[]): VideoGuideEntry[] {
    const resolved: VideoGuideEntry[] = [];
    for (const slug of slugs) {
        const entry = GUIDE_BY_SLUG.get(slug);
        if (entry) resolved.push(entry);
    }
    return resolved;
}

const ROUTE_VIDEO_GUIDE_SLUGS: Record<string, readonly string[]> = {
    '/': ['09-dashboard-monitoring-and-quick-adjudication', '34-start-training-sandbox-and-academy', '10-operational-views-scoping'],
    '/quick-view': ['09-dashboard-monitoring-and-quick-adjudication', '10-operational-views-scoping'],
    '/dashboards': ['32-custom-widget-dashboards', '39-multi-year-operational-analytics-and-fleet-benchmarking', '09-dashboard-monitoring-and-quick-adjudication', '10-operational-views-scoping'],
    '/lane-view': ['11-live-lane-video-and-charts', '37-predictive-subsystem-health', '33-mobile-radiation-detectors', '29-lane-webrelay-lights-and-sound'],
    '/event-log': ['12-event-log-filtering-and-adjudication-codes', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/event-details': ['13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/event-preview': ['13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    '/alarm-transfer': ['14-airgapped-alarm-qr-transfer'],
    '/health': ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console', '41-site-architecture-and-network-reference', '15-status-of-health-and-site-map', '36-ups-monitoring-and-controlled-shutdown', '29-lane-webrelay-lights-and-sound'],
    '/map': ['33-mobile-radiation-detectors', '43-oscar-mike-phone-detectors-and-mobile-ingest', '25-pluggable-runtime-extensions-and-pmtiles', '15-status-of-health-and-site-map', '06-admin-manual-lane-and-site-diagram'],
    '/national-view': ['39-multi-year-operational-analytics-and-fleet-benchmarking', '38-operator-assessment-and-bulk-oversight', '20-multi-node-federation-vehicle-search-and-report', '16-national-statistics-and-reports'],
    '/report': ['20-multi-node-federation-vehicle-search-and-report', '16-national-statistics-and-reports', '38-operator-assessment-and-bulk-oversight', '39-multi-year-operational-analytics-and-fleet-benchmarking', '17-vehicle-ocr-and-adjudication'],
    '/users': ['38-operator-assessment-and-bulk-oversight', '43-oscar-mike-phone-detectors-and-mobile-ingest', '35-federation-hub-setup-site-connect-and-patching', '30-zero-login-github-system-update', '19-viewer-users-passkeys-and-access', '34-start-training-sandbox-and-academy', '21-federated-sso-passkey-onboarding-and-revocation', '08-viewer-signin-language-and-nodes'],
    '/servers': ['35-federation-hub-setup-site-connect-and-patching', '20-multi-node-federation-vehicle-search-and-report', '08-viewer-signin-language-and-nodes', '19-viewer-users-passkeys-and-access'],
    '/usb-backups': ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    '/extensions': ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
    '/admin': ['44-admin-danger-zone-locked-fields-and-audit-log', '43-oscar-mike-phone-detectors-and-mobile-ingest', '41-site-architecture-and-network-reference', '42-admin-modules-subsystems-and-guardrails', '04-admin-oscar-service-and-custom-codes', '05-admin-lane-spreadsheet-sync', '06-admin-manual-lane-and-site-diagram', '07-admin-eml-plugin-setup'],
};

export function normalizeConsolePathname(pathname?: string | null): string {
    if (!pathname) return '/';
    const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '/';
    const trimmed = withoutQuery.replace(/\/+$/, '');
    return trimmed.length > 0 ? trimmed : '/';
}

export function getContextualVideoGuidesForPath(pathname?: string | null): VideoGuideEntry[] {
    const normalized = normalizeConsolePathname(pathname);
    const slugs = ROUTE_VIDEO_GUIDE_SLUGS[normalized] ?? ['18-operator-help-and-support-bundle'];
    return resolveVideoGuidesBySlugs(slugs);
}

export const CONSOLE_PAGE_CARD_GUIDE_SLUGS: readonly (readonly string[])[] = [
    ['09-dashboard-monitoring-and-quick-adjudication', '32-custom-widget-dashboards', '10-operational-views-scoping', '11-live-lane-video-and-charts'],
    ['12-event-log-filtering-and-adjudication-codes', '13-event-details-adjudication-and-daily-file', '17-vehicle-ocr-and-adjudication', '27-cargo-uff-smb-and-xray-inspection'],
    ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console', '15-status-of-health-and-site-map', '36-ups-monitoring-and-controlled-shutdown', '29-lane-webrelay-lights-and-sound'],
    ['33-mobile-radiation-detectors', '43-oscar-mike-phone-detectors-and-mobile-ingest', '25-pluggable-runtime-extensions-and-pmtiles', '15-status-of-health-and-site-map', '06-admin-manual-lane-and-site-diagram'],
    ['39-multi-year-operational-analytics-and-fleet-benchmarking', '38-operator-assessment-and-bulk-oversight', '16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports', '38-operator-assessment-and-bulk-oversight', '39-multi-year-operational-analytics-and-fleet-benchmarking'],
    ['14-airgapped-alarm-qr-transfer'],
    ['38-operator-assessment-and-bulk-oversight', '30-zero-login-github-system-update', '19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    ['08-viewer-signin-language-and-nodes', '19-viewer-users-passkeys-and-access'],
    ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
    ['44-admin-danger-zone-locked-fields-and-audit-log', '43-oscar-mike-phone-detectors-and-mobile-ingest', '41-site-architecture-and-network-reference', '42-admin-modules-subsystems-and-guardrails', '04-admin-oscar-service-and-custom-codes', '05-admin-lane-spreadsheet-sync', '06-admin-manual-lane-and-site-diagram', '07-admin-eml-plugin-setup'],
];

export const REPORT_CARD_GUIDE_SLUGS: readonly (readonly string[])[] = [
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['16-national-statistics-and-reports'],
    ['17-vehicle-ocr-and-adjudication', '16-national-statistics-and-reports'],
    ['37-predictive-subsystem-health'],
    ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    ['38-operator-assessment-and-bulk-oversight'],
];

export const GLOSSARY_INDEX_GUIDE_SLUGS: Readonly<Record<number, readonly string[]>> = {
    4: ['07-admin-eml-plugin-setup'],
    7: ['13-event-details-adjudication-and-daily-file'],
    9: ['10-operational-views-scoping'],
    10: ['13-event-details-adjudication-and-daily-file'],
    11: ['03-archive-and-snapshot-backup'],
    12: ['17-vehicle-ocr-and-adjudication'],
    13: ['19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    14: ['19-viewer-users-passkeys-and-access', '08-viewer-signin-language-and-nodes'],
    15: ['40-visual-diagnostic-rule-editor-and-host-admin-console', '25-pluggable-runtime-extensions-and-pmtiles', '27-cargo-uff-smb-and-xray-inspection', '07-admin-eml-plugin-setup'],
    16: ['24-continual-and-occasional-usb-backups', '03-archive-and-snapshot-backup'],
    17: ['27-cargo-uff-smb-and-xray-inspection'],
    18: ['34-start-training-sandbox-and-academy', '28-hands-on-training-sandbox'],
    19: ['29-lane-webrelay-lights-and-sound'],
    21: ['32-custom-widget-dashboards'],
    22: ['33-mobile-radiation-detectors'],
    23: ['36-ups-monitoring-and-controlled-shutdown'],
    24: ['37-predictive-subsystem-health', '15-status-of-health-and-site-map'],
    25: ['09-dashboard-monitoring-and-quick-adjudication'],
    26: ['37-predictive-subsystem-health'],
    27: ['37-predictive-subsystem-health', '40-visual-diagnostic-rule-editor-and-host-admin-console'],
    28: ['37-predictive-subsystem-health'],
    29: ['39-multi-year-operational-analytics-and-fleet-benchmarking', '37-predictive-subsystem-health'],
    30: ['37-predictive-subsystem-health'],
    31: ['38-operator-assessment-and-bulk-oversight'],
    32: ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    33: ['37-predictive-subsystem-health'],
    34: ['39-multi-year-operational-analytics-and-fleet-benchmarking'],
    35: ['40-visual-diagnostic-rule-editor-and-host-admin-console'],
    36: ['40-visual-diagnostic-rule-editor-and-host-admin-console'],
    37: ['11-live-lane-video-and-charts'],
};

export function getVideoGuideUiStrings(locale: Locale): VideoGuideUiStrings {
    const raw = getLoadedHelpPack(locale).videoGuides.ui ?? getEnglishLocaleBundle().help.videoGuides.ui;
    return {
        contextualStripLabel: raw.contextualStripLabel,
        watchButtonLabel: (badge, durationLabel) =>
            interpolateTemplate(raw.watchButtonLabel, { badge, durationLabel }),
        watchButtonAriaLabel: (visibleLabel, guideTitle, contextTitle) =>
            contextTitle
                ? interpolateTemplate(raw.watchButtonAriaLabelWithContext, {
                      visibleLabel,
                      guideTitle,
                      contextTitle,
                  })
                : interpolateTemplate(raw.watchButtonAriaLabelSimple, {
                      visibleLabel,
                      guideTitle,
                  }),
        closeVideoLabel: raw.closeVideoLabel,
        captionsNote: raw.captionsNote,
        localCatalogCardTitle: raw.localCatalogCardTitle,
        localCatalogCardDesc: raw.localCatalogCardDesc,
        openLocalCatalogButtonLabel: raw.openLocalCatalogButtonLabel,
        openGithubCatalogButtonLabel: raw.openGithubCatalogButtonLabel,
        inAppCatalogHeading: raw.inAppCatalogHeading,
        inAppCatalogHint: raw.inAppCatalogHint,
        tracks: raw.tracks,
    };
}

export const VIDEO_GUIDE_UI_STRINGS: Record<Locale, VideoGuideUiStrings> = new Proxy(
    {} as Record<Locale, VideoGuideUiStrings>,
    {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            return getVideoGuideUiStrings(prop);
        },
    },
);
