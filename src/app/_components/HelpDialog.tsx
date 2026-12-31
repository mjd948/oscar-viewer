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
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import OverflowTabs from '@/app/_components/common/OverflowTabs';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import GpsFixedRoundedIcon from '@mui/icons-material/GpsFixedRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';
import NewReleasesRoundedIcon from '@mui/icons-material/NewReleasesRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import Link from 'next/link';
import { downloadSiteReference } from '@/lib/data/oscar/AdminApi';
import { Locale, useLanguage } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';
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
import SopPlaybookPanel from '@/app/_components/sop/SopPlaybookPanel';
import {
    CURRENT_WHATS_NEW_RELEASE_ID,
    markWhatsNewSeen,
    WHATS_NEW_RELEASES,
    WHATS_NEW_UI_STRINGS,
} from '@/lib/data/oscar/WhatsNewCatalog';

interface HelpSectionItem {
    title: string;
    summary: string;
    troubleshooting?: string[];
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
        sop: string;
    };
    pagesIntro: string;
    troubleshootingHeading?: string;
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

function useHelpContent(locale: Locale): {
    content: LocalizedHelpContent;
    systemUpdateShortcut: { title: string; desc: string; button: string };
    topBarToolsCardTitle: string;
} {
    const bundle = useLocaleBundle(locale);
    const rawDialog = bundle.help.helpDialog ?? getEnglishLocaleBundle().help.helpDialog;
    const enDialog = getEnglishLocaleBundle().help.helpDialog;
    const raw = rawDialog.content ?? enDialog.content;
    const en = enDialog.content;
    const combinedTpl = raw.supportBundleCombinedSuccess ?? en.supportBundleCombinedSuccess;
    const fallbackTpl = raw.supportBundleClientFallback ?? en.supportBundleClientFallback;

    return {
        content: {
            ...en,
            ...raw,
            tabs: { ...en.tabs, ...(raw.tabs ?? {}) },
            supportBundleCombinedSuccess: (fileName: string) =>
                interpolateTemplate(combinedTpl, { fileName }),
            supportBundleClientFallback: (fileName: string) =>
                interpolateTemplate(fallbackTpl, { fileName }),
        },
        systemUpdateShortcut: rawDialog.systemUpdateShortcut ?? enDialog.systemUpdateShortcut,
        topBarToolsCardTitle: rawDialog.topBarToolsCardTitle ?? enDialog.topBarToolsCardTitle,
    };
}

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
    isAdmin = true,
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
    isAdmin?: boolean;
}) {
    const { language } = useLanguage();
    const activeLocale: Locale = language;
    const localeBundle = useLocaleBundle(activeLocale);
    const { content, systemUpdateShortcut, topBarToolsCardTitle } = useHelpContent(activeLocale);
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
                <Stack
                    direction="row"
                    sx={{
                        flexWrap: "wrap",
                        gap: 0.75,
                        mt: 1
                    }}>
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
            maxWidth="lg"
            fullWidth
            aria-labelledby="oscar-operator-help-title"
        >
            <DialogTitle id="oscar-operator-help-title" sx={{ pb: 1 }}>
                <Typography variant="h6" component="div" sx={{
                    fontWeight: 700
                }}>
                    {content.dialogTitle}
                </Typography>
                <Typography variant="body2" sx={{
                    color: "text.secondary"
                }}>
                    {content.dialogSubtitle}
                </Typography>
            </DialogTitle>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 3 }}>
                <OverflowTabs<number>
                    items={[
                        { value: 0, label: content.tabs.pages },
                        { value: 1, label: content.tabs.reports },
                        { value: 2, label: content.tabs.glossary },
                        { value: 3, label: content.tabs.links },
                        {
                            value: 5,
                            testId: 'help-tab-sop',
                            icon: <MenuBookRoundedIcon fontSize="small" color="primary" />,
                            label: content.tabs.sop || 'Triage Playbook & Org SOP',
                        },
                        {
                            value: 4,
                            testId: 'help-tab-whats-new',
                            icon: <NewReleasesRoundedIcon fontSize="small" color={whatsNewUnread ? 'info' : 'action'} />,
                            label: whatsNewUi.tabLabel,
                            badge: whatsNewUnread ? (
                                <Chip
                                    size="small"
                                    color="info"
                                    label={whatsNewUi.newBadge}
                                    sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700 }}
                                />
                            ) : undefined,
                        },
                    ]}
                    value={tabIndex}
                    onChange={(nextValue) => setTabIndex(nextValue)}
                    ariaLabel={content.dialogTitle}
                    moreButtonTestId="help-tabs-more-btn"
                    moreMenuTestId="help-tabs-more-menu"
                    moreItemTestIdPrefix="help-more-item"
                    bordered={false}
                    recheckKey={`${open}-${activeLocale}-${whatsNewUnread}`}
                />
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
                            sx={{
                                alignItems: { xs: 'flex-start', sm: 'center' },
                                justifyContent: "space-between"
                            }}>
                            <Typography
                                variant="caption"
                                sx={{
                                    fontWeight: 700,
                                    color: "text.secondary"
                                }}>
                                {videoUi.contextualStripLabel}
                            </Typography>
                            <Stack
                                direction="row"
                                sx={{
                                    flexWrap: "wrap",
                                    gap: 0.75
                                }}>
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
                                sx={{
                                    alignItems: "flex-start",
                                    justifyContent: "space-between"
                                }}>
                                <Box>
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        sx={{
                                            alignItems: "center",
                                            flexWrap: "wrap"
                                        }}>
                                        <Chip
                                            label={`#${activeGuide.badge} · ${activeGuide.durationLabel} · ${activeGuide.sizeLabel}`}
                                            size="small"
                                            color="primary"
                                        />
                                        <Typography
                                            id={activeVideoHeadingId}
                                            variant="subtitle2"
                                            component="h3"
                                            sx={{
                                                fontWeight: 700
                                            }}
                                        >
                                            {activeGuide.titles[activeLocale]}
                                        </Typography>
                                    </Stack>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: "text.secondary",
                                            mt: 0.5
                                        }}>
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
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {videoUi.captionsNote}
                            </Typography>
                        </Stack>
                    </Paper>
                )}

                {tabIndex === 0 && (
                    <Stack spacing={1.5}>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {renderTextWithIconsAndCode(content.pagesIntro)}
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
                                        spacing={1}
                                        useFlexGap
                                        sx={{
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            flexWrap: "wrap"
                                        }}>
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{
                                                alignItems: "center",
                                                minInlineSize: 0
                                            }}>
                                            {pageIconKey && <PlatformIconBadge iconKey={pageIconKey} size="card" />}
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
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
                                            data-testid={`help-page-symbol-note-${pageIconKey}`}
                                            sx={{
                                                color: "primary.main",
                                                display: 'block',
                                                mt: 0.65,
                                                fontWeight: 600
                                            }}>
                                            <PlatformIconBadge iconKey={pageIconKey} size="inline" />
                                            {iconDef.locationNote[activeLocale]}
                                        </Typography>
                                    )}
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: "text.secondary",
                                            mt: 0.5
                                        }}>
                                        {renderTextWithIconsAndCode(item.summary)}
                                    </Typography>
                                    {item.troubleshooting && item.troubleshooting.length > 0 && (
                                        <Box
                                            component="details"
                                            data-testid={`help-page-${pageIndex}-troubleshooting`}
                                            sx={{ ...detailsTrackSx, mt: 1 }}
                                        >
                                            <Box
                                                component="summary"
                                                sx={{ ...summaryTrackSx, py: 0.75, px: 1.25, fontSize: '0.8rem' }}
                                            >
                                                {content.troubleshootingHeading || 'Common Troubleshooting'}
                                            </Box>
                                            <Stack
                                                component="ul"
                                                spacing={0.5}
                                                sx={{ m: 0, py: 1, pe: 1.5, ps: 3 }}
                                            >
                                                {item.troubleshooting.map((tip, tipIdx) => (
                                                    <Typography
                                                        key={tipIdx}
                                                        component="li"
                                                        variant="body2"
                                                        sx={{ color: 'text.secondary', fontSize: '0.82rem' }}
                                                    >
                                                        {renderTextWithIconsAndCode(tip)}
                                                    </Typography>
                                                ))}
                                            </Stack>
                                        </Box>
                                    )}
                                    {renderWatchButtons(pageGuides, item.title, `help-page-${pageIndex}-guide`)}
                                </Paper>
                            );
                        })}
                        <Paper variant="outlined" sx={{ p: 1.5 }} data-testid="help-top-bar-tools-card">
                            <Typography
                                variant="subtitle2"
                                sx={{
                                    fontWeight: 700,
                                    mb: 1
                                }}>
                                {topBarToolsCardTitle}
                            </Typography>
                            <Stack spacing={1}>
                                {TOP_BAR_TOOL_ICON_KEYS.map((toolKey) => {
                                    const toolDef = PLATFORM_ICONS[toolKey];
                                    const ToolIcon = toolDef.Icon;
                                    return (
                                        <Stack
                                            key={toolKey}
                                            direction="row"
                                            spacing={1}
                                            useFlexGap
                                            sx={{
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Typography variant="body2" sx={{
                                                color: "text.secondary"
                                            }}>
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
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {renderTextWithIconsAndCode(content.reportsIntro)}
                        </Typography>
                        <Stack spacing={1.25}>
                            {content.reports.map((item, reportIndex) => {
                                const reportGuides = resolveVideoGuidesBySlugs(
                                    REPORT_CARD_GUIDE_SLUGS[reportIndex] ?? [],
                                );
                                return (
                                    <Paper key={item.title} variant="outlined" sx={{ p: 1.5 }}>
                                        <Typography variant="subtitle2" sx={{
                                            fontWeight: 700
                                        }}>
                                            {renderTextWithIconsAndCode(item.title)}
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{
                                                color: "text.secondary",
                                                mt: 0.5
                                            }}>
                                            {renderTextWithIconsAndCode(item.summary)}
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
                        <Typography variant="subtitle1" sx={{
                            fontWeight: 700
                        }}>
                            {content.formatsTitle}
                        </Typography>
                        <Stack
                            direction="row"
                            sx={{
                                flexWrap: "wrap",
                                gap: 1.25
                            }}>
                            {content.formats.map((format) => (
                                <Paper
                                    key={format.title}
                                    variant="outlined"
                                    sx={{ p: 1.5, flex: '1 1 220px' }}
                                >
                                    <Chip label={renderTextWithIconsAndCode(format.title)} size="small" color="primary" sx={{ mb: 0.75 }} />
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {renderTextWithIconsAndCode(format.summary)}
                                    </Typography>
                                </Paper>
                            ))}
                        </Stack>
                    </Stack>
                )}

                {tabIndex === 2 && (
                    <Stack spacing={1.5}>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {renderTextWithIconsAndCode(content.glossaryIntro)}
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
                                                    {renderTextWithIconsAndCode(entry.term)}
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">{renderTextWithIconsAndCode(entry.meaning)}</Typography>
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
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {renderTextWithIconsAndCode(content.linksIntro)}
                        </Typography>
                        <Paper variant="outlined" sx={{ p: 2 }}>
                            <Stack spacing={1} sx={{
                                alignItems: "flex-start"
                            }}>
                                <Typography variant="subtitle2" sx={{
                                    fontWeight: 700
                                }}>
                                    {renderTextWithIconsAndCode(content.adminLinkLabel)}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {renderTextWithIconsAndCode(content.adminLinkDesc)}
                                </Typography>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                    component={Link}
                                    href="/admin/"
                                    onClick={onClose}
                                    data-testid="help-admin-console-link"
                                    sx={{ ...touchSafeButtonSx, textTransform: 'none' }}
                                >
                                    /admin/
                                </Button>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2 }} data-testid="help-video-guides-card">
                            <Stack spacing={1.25} sx={{
                                alignItems: "stretch"
                            }}>
                                <Box>
                                    <Typography variant="subtitle2" sx={{
                                        fontWeight: 700
                                    }}>
                                        {videoUi.localCatalogCardTitle}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: "text.secondary",
                                            mt: 0.5
                                        }}>
                                        {videoUi.localCatalogCardDesc}
                                    </Typography>
                                </Box>
                                <Stack
                                    direction="row"
                                    sx={{
                                        flexWrap: "wrap",
                                        gap: 1
                                    }}>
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
                                        sx={{
                                            fontWeight: 700
                                        }}
                                    >
                                        {videoUi.inAppCatalogHeading}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: 'block',
                                            mb: 1
                                        }}>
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
                                                                        sx={{
                                                                            alignItems: { xs: 'flex-start', sm: 'center' },
                                                                            justifyContent: "space-between"
                                                                        }}>
                                                                        <Box sx={{ minInlineSize: 0 }}>
                                                                            <Typography variant="body2" sx={{
                                                                                fontWeight: 700
                                                                            }}>
                                                                                #{guide.badge} · {localizedTitle}{' '}
                                                                                <Typography
                                                                                    component="span"
                                                                                    variant="caption"
                                                                                    sx={{
                                                                                        color: "text.secondary"
                                                                                    }}
                                                                                >
                                                                                    ({guide.durationLabel} · {guide.sizeLabel})
                                                                                </Typography>
                                                                            </Typography>
                                                                            <Typography
                                                                                variant="caption"
                                                                                sx={{
                                                                                    color: "text.secondary",
                                                                                    display: 'block',
                                                                                    mt: 0.25
                                                                                }}>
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
                            <Stack spacing={1} sx={{
                                alignItems: "flex-start"
                            }}>
                                <Typography variant="subtitle2" sx={{
                                    fontWeight: 700
                                }}>
                                    {systemUpdateShortcut.title}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {renderTextWithIconsAndCode(systemUpdateShortcut.desc)}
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
                                    {systemUpdateShortcut.button}
                                </Button>
                            </Stack>
                        </Paper>
                        <Paper variant="outlined" sx={{ p: 2 }} data-testid="help-support-bundle-card">
                            <Stack spacing={1} sx={{
                                alignItems: "flex-start"
                            }}>
                                <Typography variant="subtitle2" sx={{
                                    fontWeight: 700
                                }}>
                                    {renderTextWithIconsAndCode(content.supportBundleTitle)}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {renderTextWithIconsAndCode(content.supportBundleDesc)}
                                </Typography>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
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

                {tabIndex === 5 && (
                    <Box data-testid="help-sop-playbook-panel">
                        <SopPlaybookPanel testId="help-sop-playbook" />
                    </Box>
                )}

                {tabIndex === 4 && (
                    <Stack spacing={2} data-testid="help-whats-new-panel">
                        <Box>
                            <Typography variant="subtitle1" sx={{
                                fontWeight: 700
                            }}>
                                {whatsNewUi.heading}
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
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
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Chip
                                                size="small"
                                                color={release.version === CURRENT_WHATS_NEW_RELEASE_ID ? 'primary' : 'default'}
                                                label={`v${release.version}${release.codename ? ` (${release.codename})` : ''}`}
                                                sx={{ fontWeight: 700 }}
                                            />
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {release.titles[activeLocale]}
                                            </Typography>
                                        </Stack>
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: 'block',
                                                mt: 0.5
                                            }}>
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
                                                        <Stack
                                                            direction="row"
                                                            spacing={1}
                                                            useFlexGap
                                                            sx={{
                                                                alignItems: "center",
                                                                flexWrap: "wrap"
                                                            }}>
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color={item.audience === 'admin' ? 'warning' : 'info'}
                                                                label={whatsNewUi.audienceLabels[item.audience]}
                                                                sx={{ height: 22, fontWeight: 600 }}
                                                            />
                                                            <Typography variant="subtitle2" sx={{
                                                                fontWeight: 700
                                                            }}>
                                                                {renderTextWithIconsAndCode(item.titles[activeLocale])}
                                                            </Typography>
                                                        </Stack>
                                                        <Typography variant="body2" sx={{
                                                            color: "text.secondary"
                                                        }}>
                                                            {renderTextWithIconsAndCode(item.summaries[activeLocale])}
                                                        </Typography>
                                                        <Stack
                                                            direction="row"
                                                            spacing={1}
                                                            useFlexGap
                                                            sx={{
                                                                flexWrap: "wrap",
                                                                pt: 0.25
                                                            }}>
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
                <Stack
                    spacing={0.5}
                    sx={{
                        alignItems: "flex-start",
                        flex: '1 1 320px'
                    }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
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
                        {isAdmin && (
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={<AccountTreeRoundedIcon fontSize="small" aria-hidden="true" />}
                                disabled={exporting}
                                onClick={async () => {
                                    setExporting(true);
                                    setExportOutcome(null);
                                    try {
                                        const file = await downloadSiteReference('html', activeLocale);
                                        setExportOutcome({
                                            severity: 'success',
                                            message: `${file}`,
                                        });
                                    } catch (err) {
                                        setExportOutcome({
                                            severity: 'error',
                                            message: (err as Error)?.message || content.supportBundleUnexpectedError,
                                        });
                                    } finally {
                                        setExporting(false);
                                    }
                                }}
                                data-testid="help-export-site-reference"
                                sx={touchSafeButtonSx}
                            >
                                {localeBundle.admin.adminConsole?.exportSiteReferenceBtn ??
                                    getEnglishLocaleBundle().admin.adminConsole?.exportSiteReferenceBtn ??
                                    'Export Site Reference'}
                            </Button>
                        )}
                    </Stack>
                    <Typography variant="caption" sx={{
                        color: "text.secondary"
                    }}>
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
