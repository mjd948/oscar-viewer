"use client";

import * as React from "react";
import {
    Box,
    Button,
    Chip,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    Typography,
} from "@mui/material";
import EmojiEventsRoundedIcon from "@mui/icons-material/EmojiEventsRounded";
import LiveTvRoundedIcon from "@mui/icons-material/LiveTvRounded";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import GpsFixedRoundedIcon from "@mui/icons-material/GpsFixedRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";
import PolicyRoundedIcon from "@mui/icons-material/PolicyRounded";
import SplitscreenRoundedIcon from "@mui/icons-material/SplitscreenRounded";
import { PLATFORM_ICONS, PlatformIconBadge } from "@/app/_components/common/PlatformIcons";
import SopPlaybookPanel from "@/app/_components/sop/SopPlaybookPanel";
import { ActiveSopResponse } from "@/lib/data/oscar/RuntimeExtensionsApi";
import {
    getVideoGuideBySlug,
    getVideoGuideCaptionTracks,
    syncVideoElementCaptionLocale,
} from "@/lib/data/oscar/VideoGuidesCatalog";
import {
    buildSandboxSampleDownloadUrl,
    MysteryTriageGradeResult,
    SandboxHostStatus,
    SandboxScenarioId,
} from "@/lib/data/oscar/TrainingSandboxApi";
import { ResolvedTrainingLab, TrainingLabDefinition } from "@/lib/data/oscar/TrainingCurriculum";
import {
    CompletedLabsMap,
    TrainingInteractionEventDetail,
} from "@/lib/data/oscar/training/interactions";
import { renderInlineCode, TrainingCoachUiStrings } from "./useTrainingCurriculumState";

export interface CoachActiveLabWorkspaceProps {
    locale: string;
    isDark: boolean;
    refresherMode: boolean;
    ui: TrainingCoachUiStrings;
    activeLab: ResolvedTrainingLab;
    nextLabInTrack: ResolvedTrainingLab | null;
    activeSop: ActiveSopResponse;
    hostStatus: SandboxHostStatus | null;
    splitAdminOpen: boolean;
    onToggleSplitAdmin: (open: boolean) => void;
    busyAction: boolean;
    completedLabsMap: CompletedLabsMap;
    isLabVerified: (lab: TrainingLabDefinition) => boolean;
    isLabDone: (lab: TrainingLabDefinition) => boolean;
    resolvedSpotlights: ReadonlyArray<{
        id: string;
        selector: string;
        label?: string;
        iconKey?: keyof typeof PLATFORM_ICONS;
    }>;
    onSpotlight: (selector?: string, spotlightId?: string, label?: string) => void;
    onNavigateForLab: (lab: TrainingLabDefinition) => void;
    onNavigateRoute?: (route: string) => void;
    onActivateLab: (lab: TrainingLabDefinition) => void;
    onInject: (scenario: SandboxScenarioId, laneSlot?: 1 | 2) => void;
    onCopy: (value: string) => void;
    onToggleManualDone: (labId: string) => void;
    recordInteraction: (detail: TrainingInteractionEventDetail) => void;
    transitInProgress?: boolean;
    busyOccupancy?: boolean;
    transitCountdownSec?: number | null;
    activeInjectScenario?: SandboxScenarioId | null;
    mysteryTransitPending?: boolean;
    activeMysteryDrillId?: string | null;
    mysteryGradeResult?: MysteryTriageGradeResult | null;
    onGradeMysteryDrill?: (code: number, secondaryStatus: string) => void;
    trackComplete?: boolean;
    activeTrackLabel?: string;
    completedInTrackCount?: number;
    trackTotalCount?: number;
    onDownloadCertificate?: () => void;
    nextTrackLabel?: string | null;
    onSelectNextTrack?: () => void;
}

export function CoachActiveLabWorkspace({
    locale,
    isDark,
    refresherMode,
    ui,
    activeLab,
    nextLabInTrack,
    activeSop,
    hostStatus,
    splitAdminOpen,
    onToggleSplitAdmin,
    busyAction,
    completedLabsMap,
    isLabVerified,
    isLabDone,
    resolvedSpotlights,
    onSpotlight,
    onNavigateForLab,
    onNavigateRoute,
    onActivateLab,
    onInject,
    onCopy,
    onToggleManualDone,
    recordInteraction,
    transitInProgress = false,
    busyOccupancy = false,
    transitCountdownSec = null,
    activeInjectScenario = null,
    mysteryTransitPending = false,
    activeMysteryDrillId,
    mysteryGradeResult,
    onGradeMysteryDrill,
    trackComplete = false,
    activeTrackLabel = "",
    completedInTrackCount = 0,
    trackTotalCount = 0,
    onDownloadCertificate,
    nextTrackLabel = null,
    onSelectNextTrack,
}: CoachActiveLabWorkspaceProps) {
    const videoDetailsRef = React.useRef<HTMLDetailsElement | null>(null);
    const coachVideoRef = React.useRef<HTMLVideoElement | null>(null);
    const [selectedVideoSlug, setSelectedVideoSlug] = React.useState<string>(activeLab.videoGuideSlug);
    const [mysteryCode, setMysteryCode] = React.useState<number | "">("");
    const [mysterySecondary, setMysterySecondary] = React.useState<string>("");

    React.useEffect(() => {
        setSelectedVideoSlug(activeLab.videoGuideSlug);
    }, [activeLab.id, activeLab.videoGuideSlug]);

    // Reset Mystery Drill selections back to neutral empty defaults on each new drill roll
    React.useEffect(() => {
        setMysteryCode("");
        setMysterySecondary("");
    }, [activeMysteryDrillId]);

    const allLabVideos = React.useMemo(() => {
        const slugs = [activeLab.videoGuideSlug, ...(activeLab.relatedVideoGuideSlugs ?? [])];
        const seen = new Set<string>();
        const entries = [];
        for (const slug of slugs) {
            if (!slug || seen.has(slug)) continue;
            seen.add(slug);
            const g = getVideoGuideBySlug(slug);
            if (g) entries.push(g);
        }
        return entries;
    }, [activeLab.videoGuideSlug, activeLab.relatedVideoGuideSlugs]);

    const videoGuide =
        allLabVideos.find((v) => v.slug === selectedVideoSlug) ??
        getVideoGuideBySlug(activeLab.videoGuideSlug);

    React.useEffect(() => {
        const videoEl = coachVideoRef.current;
        if (!videoEl || !videoGuide) return;
        const applySync = () => syncVideoElementCaptionLocale(videoEl, locale);
        applySync();
        const textTracks = videoEl.textTracks;
        textTracks?.addEventListener?.("addtrack", applySync);
        return () => {
            textTracks?.removeEventListener?.("addtrack", applySync);
        };
    }, [locale, videoGuide]);

    const handleOpenVideoGuide = () => {
        const detailsEl = videoDetailsRef.current;
        if (detailsEl) {
            detailsEl.open = true;
            detailsEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        window.requestAnimationFrame(() => {
            coachVideoRef.current?.focus();
        });
    };

    const verified = isLabVerified(activeLab);
    const done = isLabDone(activeLab);
    const isVehicleScenario = (scenario: SandboxScenarioId): boolean =>
        scenario === "gamma_alarm" ||
        scenario === "medical_pass" ||
        scenario === "norm_eml" ||
        scenario === "extended_occupancy" ||
        scenario === "neutron_alarm" ||
        scenario === "clean_pass" ||
        scenario === "mystery_triage";
    const vehicleLaneBusy = transitInProgress || Boolean(busyOccupancy);

    return (
        <>
            {!refresherMode && trackComplete && trackTotalCount > 0 && (
                <Box
                    data-testid="training-track-complete-banner"
                    role="status"
                    sx={{
                        p: 1.1,
                        mb: 1,
                        borderRadius: 2,
                        bgcolor: isDark ? "rgba(16, 185, 129, 0.16)" : "#ecfdf5",
                        border: "1.5px solid",
                        borderColor: isDark ? "#34d399" : "#10b981",
                    }}
                >
                    <Stack direction="row" spacing={0.85} sx={{ alignItems: "flex-start" }}>
                        <EmojiEventsRoundedIcon
                            sx={{ color: isDark ? "#fbbf24" : "#d97706", fontSize: 22, mt: 0.15, flexShrink: 0 }}
                            aria-hidden="true"
                        />
                        <Box sx={{ minInlineSize: 0, flex: 1 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, lineHeight: 1.25 }}>
                                {ui.trackCompleteTitle(activeTrackLabel)}
                            </Typography>
                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mt: 0.25, mb: 0.75, lineHeight: 1.35 }}>
                                {ui.trackCompleteBody(completedInTrackCount, trackTotalCount)}
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                                {onDownloadCertificate && (
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="success"
                                        disabled={busyAction}
                                        startIcon={<DownloadRoundedIcon fontSize="small" />}
                                        onClick={onDownloadCertificate}
                                        data-testid="training-track-complete-download-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.75rem", py: 0.3 }}
                                    >
                                        {ui.certificateButtonLabel}
                                    </Button>
                                )}
                                {nextTrackLabel && onSelectNextTrack && (
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="success"
                                        disabled={busyAction}
                                        onClick={onSelectNextTrack}
                                        data-testid="training-track-complete-next-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.75rem", py: 0.3 }}
                                    >
                                        {nextTrackLabel} →
                                    </Button>
                                )}
                            </Stack>
                        </Box>
                    </Stack>
                </Box>
            )}

            {/* Active Lab Header Card */}
            <Box
                data-testid="training-active-lab-card"
                sx={{
                    p: 1,
                    mb: 0.9,
                    borderRadius: 2,
                    bgcolor: isDark ? "#1e293b" : "#ffffff",
                    border: "1px solid",
                    borderColor: isDark ? "#334155" : "#cbd5e1",
                    minInlineSize: 0,
                }}
            >
                <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
                    <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Chip
                            size="small"
                            label={`${ui.labBadgePrefix} ${activeLab.badge} · ${activeLab.durationEstimate}`}
                            sx={{
                                fontWeight: 700,
                                bgcolor: isDark ? "#0c324a" : "#e0f2fe",
                                color: isDark ? "#7dd3fc" : "#0369a1",
                                height: 22,
                            }}
                        />
                        {activeLab.promotedToCore && (
                            <Chip
                                size="small"
                                label={ui.promotedToCoreBadge}
                                data-testid="training-lab-promoted-badge"
                                sx={{
                                    fontWeight: 700,
                                    height: 22,
                                    fontSize: "0.68rem",
                                    bgcolor: isDark ? "#14532d" : "#dcfce7",
                                    color: isDark ? "#bbf7d0" : "#14532d",
                                }}
                            />
                        )}
                    </Stack>
                    <Chip
                        size="small"
                        icon={done ? <CheckCircleRoundedIcon fontSize="small" /> : undefined}
                        label={verified ? ui.verifiedBadgeLabel : done ? ui.completedBadgeLabel : ui.pendingBadgeLabel}
                        color={verified ? "success" : done ? "info" : "warning"}
                        variant={done ? "filled" : "outlined"}
                        data-testid="training-active-lab-status"
                        sx={{ height: 22, fontWeight: 600 }}
                    />
                </Stack>

                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mb: 0.75 }}>
                    {activeLab.pageIconKey && (
                        <PlatformIconBadge iconKey={activeLab.pageIconKey} size="card" />
                    )}
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.28 }}>
                        {renderInlineCode(activeLab.title)}
                    </Typography>
                </Stack>

                {activeLab.siteNote && (
                    <div className="oscar-coach-site-note" role="note" data-testid="training-lab-site-note">
                        <div className="oscar-coach-site-note-heading">
                            <PolicyRoundedIcon sx={{ fontSize: 15, flexShrink: 0 }} aria-hidden="true" />
                            <span>
                                {ui.siteProcedureNoteHeading} · {activeSop.pack.organizationName}
                            </span>
                        </div>
                        <p className="oscar-coach-site-note-body">{activeLab.siteNote}</p>
                    </div>
                )}

                <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                    {activeLab.splitPaneAdmin ? (
                        refresherMode ? (
                            hostStatus?.canStopOrReset && (
                                <Button
                                    component="a"
                                    href="/admin/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    size="small"
                                    variant="outlined"
                                    color="secondary"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                                    data-testid="training-refresher-admin-link"
                                    sx={{ textTransform: "none" }}
                                >
                                    {ui.refresherAdminTabLabel}
                                </Button>
                            )
                        ) : (
                            <Button
                                size="small"
                                variant={splitAdminOpen ? "outlined" : "contained"}
                                color="secondary"
                                startIcon={<SplitscreenRoundedIcon fontSize="small" />}
                                onClick={() => {
                                    if (!splitAdminOpen) {
                                        recordInteraction({ type: "split-admin-opened" });
                                    }
                                    onToggleSplitAdmin(!splitAdminOpen);
                                }}
                                data-testid="training-toggle-split-admin"
                                sx={{ textTransform: "none" }}
                            >
                                {splitAdminOpen ? ui.closeSplitAdminLabel : ui.openSplitAdminLabel}
                            </Button>
                        )
                    ) : (
                        <Button
                            size="small"
                            variant="contained"
                            startIcon={<LaunchRoundedIcon fontSize="small" />}
                            onClick={() => {
                                if (splitAdminOpen) onToggleSplitAdmin(false);
                                onNavigateForLab(activeLab);
                            }}
                            data-testid="training-open-lab-page"
                            sx={{ textTransform: "none" }}
                        >
                            {ui.openPageLabel} ({activeLab.route})
                        </Button>
                    )}
                    {videoGuide && (
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="info"
                            startIcon={<PlayCircleOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                            onClick={handleOpenVideoGuide}
                            data-testid="training-lab-watch-video-cta"
                            sx={{ textTransform: "none", fontSize: "0.76rem", fontWeight: 600 }}
                        >
                            {ui.watchVideoCtaLabel(videoGuide.badge, videoGuide.durationLabel)}
                        </Button>
                    )}
                    {resolvedSpotlights.map((sp, spIdx) => {
                        const iconDef = sp.iconKey ? PLATFORM_ICONS[sp.iconKey] : undefined;
                        const IconComp = iconDef?.Icon;
                        const isSpecializedTarget = Boolean(sp.iconKey && sp.id !== sp.iconKey);
                        const hasExplicitLabel = Boolean(sp.label && sp.label.trim() && sp.label !== sp.id);
                        const buttonLabel = isSpecializedTarget
                            ? (hasExplicitLabel ? sp.label : (iconDef?.highlightLabel[locale] ?? ui.showMeWhereLabel))
                            : (iconDef?.highlightLabel[locale] ?? (hasExplicitLabel ? sp.label : ui.showMeWhereLabel));
                        return (
                            <Button
                                key={sp.id}
                                size="small"
                                variant="outlined"
                                startIcon={
                                    IconComp ? (
                                        <IconComp fontSize="small" aria-hidden="true" />
                                    ) : (
                                        <GpsFixedRoundedIcon fontSize="small" aria-hidden="true" />
                                    )
                                }
                                endIcon={
                                    IconComp ? (
                                        <GpsFixedRoundedIcon sx={{ fontSize: "14px !important", opacity: 0.78 }} aria-hidden="true" />
                                    ) : undefined
                                }
                                onClick={() => onSpotlight(sp.selector, sp.id, buttonLabel)}
                                data-testid={spIdx === 0 ? "training-spotlight-btn" : `training-spotlight-btn-${sp.id}`}
                                data-spotlight-id={sp.id}
                                sx={{ textTransform: "none", fontSize: "0.76rem" }}
                            >
                                {buttonLabel}
                            </Button>
                        );
                    })}
                </Stack>
            </Box>

            {/* Non-Exclusive Accordion 1: Hands-On Steps & Practice Controls (open by default) */}
            <details className="oscar-coach-accordion" open>
                <summary className="oscar-coach-summary">
                    <span>{ui.stepsSummary}</span>
                </summary>
                <div className="oscar-coach-accordion-body">
                    <Box component="ol" sx={{ m: 0, pl: 2.25, mb: 1.25 }}>
                        {activeLab.steps.map((step, idx) => (
                            <Typography
                                key={idx}
                                component="li"
                                variant="body2"
                                sx={{ fontSize: "0.82rem", mb: 0.75, lineHeight: 1.42 }}
                            >
                                {renderInlineCode(step)}
                            </Typography>
                        ))}
                    </Box>

                    {!refresherMode && activeLab.injectActions && activeLab.injectActions.length > 0 && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1 }}>
                            {activeLab.injectActions.map((act) => {
                                const isVeh = isVehicleScenario(act.scenario);
                                const isDisabled = busyAction || (isVeh && vehicleLaneBusy);
                                const showCountdown =
                                    isVeh &&
                                    vehicleLaneBusy &&
                                    transitCountdownSec !== null &&
                                    transitCountdownSec > 0 &&
                                    (activeInjectScenario === act.scenario || activeInjectScenario !== null);
                                return (
                                    <Button
                                        key={act.scenario}
                                        size="small"
                                        variant="contained"
                                        color="warning"
                                        disabled={isDisabled}
                                        startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                        onClick={() => onInject(act.scenario, act.laneSlot ?? 1)}
                                        data-testid={`training-inject-${act.scenario}`}
                                        sx={{ textTransform: "none", fontSize: "0.76rem" }}
                                    >
                                        {act.label}
                                        {showCountdown ? ` (${transitCountdownSec}s)` : ""}
                                    </Button>
                                );
                            })}
                        </Stack>
                    )}

                    {!refresherMode && activeLab.sampleFiles && activeLab.sampleFiles.length > 0 && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1 }}>
                            {activeLab.sampleFiles.map((sample) => (
                                <Button
                                    key={sample.fileName}
                                    component="a"
                                    href={buildSandboxSampleDownloadUrl(sample.fileName)}
                                    download={sample.fileName}
                                    onClick={() => recordInteraction({ type: "sample-downloaded", fileName: sample.fileName })}
                                    size="small"
                                    variant="outlined"
                                    startIcon={<DownloadRoundedIcon fontSize="small" />}
                                    data-testid={`training-sample-${sample.fileName}`}
                                    sx={{ textTransform: "none", fontSize: "0.76rem" }}
                                >
                                    {sample.buttonLabel}
                                </Button>
                            ))}
                        </Stack>
                    )}

                    {refresherMode &&
                        ((activeLab.injectActions && activeLab.injectActions.length > 0) ||
                            (activeLab.sampleFiles && activeLab.sampleFiles.length > 0)) && (
                            <Typography
                                variant="caption"
                                data-testid="training-refresher-simulation-note"
                                sx={{ color: "text.secondary", display: "block", mb: 1, fontStyle: "italic" }}>
                                {ui.refresherSimulationNote}
                            </Typography>
                        )}

                    {activeLab.copySnippets && activeLab.copySnippets.length > 0 && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1, minInlineSize: 0 }}>
                            {activeLab.copySnippets.map((snip) => {
                                const isLongSnippet = snip.value.length > 48;
                                return (
                                    <Button
                                        key={snip.label}
                                        size="small"
                                        variant="outlined"
                                        color="inherit"
                                        title={`${snip.label}: ${snip.value}`}
                                        startIcon={<ContentCopyRoundedIcon fontSize="small" sx={{ flexShrink: 0 }} />}
                                        onClick={() => onCopy(snip.value)}
                                        sx={{
                                            textTransform: "none",
                                            fontSize: "0.74rem",
                                            maxInlineSize: "100%",
                                            minInlineSize: 0,
                                            textAlign: "start",
                                            whiteSpace: isLongSnippet ? "normal" : "nowrap",
                                            lineHeight: isLongSnippet ? 1.28 : undefined,
                                            py: isLongSnippet ? 0.45 : undefined,
                                            justifyContent: "flex-start",
                                        }}
                                    >
                                        {isLongSnippet ? (
                                            <span>{snip.label}</span>
                                        ) : (
                                            <>
                                                <span style={{ flexShrink: 0 }}>{snip.label}:&nbsp;</span>
                                                <code className="oscar-coach-code">{snip.value}</code>
                                            </>
                                        )}
                                    </Button>
                                );
                            })}
                        </Stack>
                    )}

                    {!refresherMode && activeLab.id === "op-2" && onGradeMysteryDrill && (
                        <Box
                            data-testid="training-mystery-drill-card"
                            sx={{
                                mb: 1.25,
                                p: 1,
                                borderRadius: 1.5,
                                bgcolor: isDark ? "#172554" : "#eff6ff",
                                border: "1px solid",
                                borderColor: isDark ? "#3b82f6" : "#93c5fd",
                            }}
                        >
                            <Typography variant="caption" sx={{ display: "block", fontWeight: 700, mb: 0.4 }}>
                                {ui.mysteryDrillTitle}
                            </Typography>
                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mb: 0.75, lineHeight: 1.35 }}>
                                {ui.mysteryDrillDesc}
                            </Typography>
                            <Stack spacing={0.85}>
                                <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="primary"
                                        disabled={busyAction || vehicleLaneBusy}
                                        startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                        onClick={() => onInject("mystery_triage", 1)}
                                        data-testid="training-inject-mystery_triage"
                                        sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                    >
                                        {ui.mysteryDrillLaunchBtn}
                                        {mysteryTransitPending && transitCountdownSec !== null && transitCountdownSec > 0
                                            ? ` (${transitCountdownSec}s)`
                                            : ""}
                                    </Button>
                                    {(activeMysteryDrillId || mysteryTransitPending) && onNavigateRoute && (
                                        <>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="info"
                                                startIcon={<ListAltRoundedIcon fontSize="small" />}
                                                onClick={() => {
                                                    if (splitAdminOpen) onToggleSplitAdmin(false);
                                                    recordInteraction({ type: "route-visited", route: "/event-log" });
                                                    onNavigateRoute("/event-log");
                                                }}
                                                data-testid="training-mystery-inspect-event-log-btn"
                                                sx={{ textTransform: "none", fontSize: "0.72rem" }}
                                            >
                                                {ui.mysteryDrillInspectLatestBtn}
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="info"
                                                startIcon={<LiveTvRoundedIcon fontSize="small" />}
                                                onClick={() => {
                                                    if (splitAdminOpen) onToggleSplitAdmin(false);
                                                    recordInteraction({ type: "route-visited", route: "/lane-view" });
                                                    onNavigateRoute("/lane-view?name=DemoLane01");
                                                }}
                                                data-testid="training-mystery-watch-live-btn"
                                                sx={{ textTransform: "none", fontSize: "0.72rem" }}
                                            >
                                                {ui.mysteryDrillWatchLiveBtn}
                                            </Button>
                                        </>
                                    )}
                                </Stack>
                                {activeMysteryDrillId && (
                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", pt: 0.25 }}>
                                        <FormControl size="small" sx={{ minWidth: 168, flex: "1 1 155px" }}>
                                            <InputLabel shrink id="training-mystery-code-label">
                                                {ui.mysteryDrillCodeLabel}
                                            </InputLabel>
                                            <Select
                                                labelId="training-mystery-code-label"
                                                label={ui.mysteryDrillCodeLabel}
                                                displayEmpty
                                                value={mysteryCode === "" ? "" : String(mysteryCode)}
                                                onChange={(e) => {
                                                    const raw = String(e.target.value);
                                                    setMysteryCode(raw === "" ? "" : Number(raw));
                                                }}
                                                data-testid="training-mystery-code-select"
                                                sx={{ fontSize: "0.74rem", bgcolor: "background.paper" }}
                                            >
                                                <MenuItem value="">
                                                    <em>{ui.mysteryDrillSelectCodePlaceholder}</em>
                                                </MenuItem>
                                                <MenuItem value="1">{ui.mysteryDrillCode1}</MenuItem>
                                                <MenuItem value="2">{ui.mysteryDrillCode2}</MenuItem>
                                                <MenuItem value="3">{ui.mysteryDrillCode3}</MenuItem>
                                                <MenuItem value="4">{ui.mysteryDrillCode4}</MenuItem>
                                                <MenuItem value="5">{ui.mysteryDrillCode5}</MenuItem>
                                                <MenuItem value="9999">{ui.mysteryDrillCode9999}</MenuItem>
                                            </Select>
                                        </FormControl>
                                        <FormControl size="small" sx={{ minWidth: 156, flex: "1 1 145px" }}>
                                            <InputLabel shrink id="training-mystery-secondary-label">
                                                {ui.mysteryDrillSecondaryLabel}
                                            </InputLabel>
                                            <Select
                                                labelId="training-mystery-secondary-label"
                                                label={ui.mysteryDrillSecondaryLabel}
                                                displayEmpty
                                                value={mysterySecondary}
                                                onChange={(e) => setMysterySecondary(String(e.target.value))}
                                                data-testid="training-mystery-secondary-select"
                                                sx={{ fontSize: "0.74rem", bgcolor: "background.paper" }}
                                            >
                                                <MenuItem value="">
                                                    <em>{ui.mysteryDrillSelectSecondaryPlaceholder}</em>
                                                </MenuItem>
                                                <MenuItem value="NONE">{ui.mysteryDrillSecondaryNone}</MenuItem>
                                                <MenuItem value="REQUESTED">{ui.mysteryDrillSecondaryRequested}</MenuItem>
                                                <MenuItem value="COMPLETED">{ui.mysteryDrillSecondaryCompleted}</MenuItem>
                                            </Select>
                                        </FormControl>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="success"
                                            disabled={
                                                busyAction ||
                                                transitInProgress ||
                                                mysteryTransitPending ||
                                                mysteryCode === "" ||
                                                mysterySecondary === ""
                                            }
                                            onClick={() => {
                                                if (mysteryCode === "" || mysterySecondary === "") return;
                                                onGradeMysteryDrill(mysteryCode, mysterySecondary);
                                            }}
                                            data-testid="training-mystery-grade-btn"
                                            sx={{ textTransform: "none", fontSize: "0.74rem", fontWeight: 700 }}
                                        >
                                            {ui.mysteryDrillCheckBtn}
                                        </Button>
                                    </Stack>
                                )}
                            </Stack>
                            {mysteryGradeResult && (
                                <Typography
                                    variant="caption"
                                    data-testid="training-mystery-grade-result"
                                    sx={{
                                        display: "block",
                                        mt: 0.75,
                                        fontWeight: 600,
                                        color: mysteryGradeResult.passed ? "success.main" : "warning.main",
                                        lineHeight: 1.35,
                                    }}
                                >
                                    {mysteryGradeResult.passed ? ui.mysteryDrillPassPrefix : ui.mysteryDrillReviewPrefix}{" "}
                                    — {mysteryGradeResult.rationale}
                                </Typography>
                            )}
                        </Box>
                    )}

                    {activeLab.commonPitfalls && activeLab.commonPitfalls.length > 0 && (
                        <div className="oscar-coach-pitfalls" data-testid="training-coach-pitfalls">
                            <div className="oscar-coach-pitfalls-title">{ui.commonPitfallsHeading}</div>
                            <ul>
                                {activeLab.commonPitfalls.map((tip, tipIdx) => (
                                    <li key={tipIdx}>{renderInlineCode(tip)}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <Box
                        sx={{
                            mt: 1,
                            p: 1,
                            borderRadius: 1.5,
                            bgcolor: verified
                                ? (isDark ? "rgba(16, 185, 129, 0.14)" : "#ecfdf5")
                                : (isDark ? "#162033" : "#f8fafc"),
                            border: "1px solid",
                            borderColor: verified
                                ? (isDark ? "#34d399" : "#6ee7b7")
                                : (isDark ? "#334155" : "#e2e8f0"),
                        }}
                    >
                        <Typography variant="caption" sx={{ display: "block", fontWeight: 600, color: "text.secondary" }}>
                            {ui.objectivePrefix} {renderInlineCode(activeLab.objectiveSummary)}
                        </Typography>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", mt: 0.5 }}>
                            {!verified ? (
                                <Button
                                    size="small"
                                    variant="text"
                                    onClick={() => onToggleManualDone(activeLab.id)}
                                    data-testid="training-manual-complete-btn"
                                    sx={{ p: 0, textTransform: "none", fontSize: "0.76rem", minHeight: 24 }}
                                >
                                    {completedLabsMap[activeLab.id] === "completed" ? "✓ " : ""}
                                    {ui.markCompleteLabel}
                                </Button>
                            ) : (
                                <span />
                            )}
                            {nextLabInTrack && (
                                <Button
                                    size="small"
                                    variant={done ? "contained" : "outlined"}
                                    color={done ? "primary" : "inherit"}
                                    onClick={() => onActivateLab(nextLabInTrack)}
                                    data-testid="training-next-lab-btn"
                                    sx={{ textTransform: "none", fontSize: "0.75rem", py: 0.25, minHeight: 26 }}
                                >
                                    {ui.nextLabLabel(nextLabInTrack.badge)}
                                </Button>
                            )}
                        </Stack>
                    </Box>
                </div>
            </details>

            {/* Non-Exclusive Accordion 2: Key Terms Explained (Plain-Language Cheat Sheet) */}
            {activeLab.keyTerms && activeLab.keyTerms.length > 0 && (
                <details className="oscar-coach-accordion" data-testid="training-coach-key-terms">
                    <summary className="oscar-coach-summary">
                        <span>
                            {ui.keyTermsSummary} ({activeLab.keyTerms.length})
                        </span>
                    </summary>
                    <div className="oscar-coach-accordion-body">
                        <dl className="oscar-coach-glossary-list">
                            {activeLab.keyTerms.map((entry, termIdx) => (
                                <div key={termIdx} className="oscar-coach-glossary-item">
                                    <dt>{renderInlineCode(entry.term)}</dt>
                                    <dd>{renderInlineCode(entry.meaning)}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </details>
            )}

            {/* Collapsible Organization SOP Reference on Labs 1.4, 1.5, and S.9 */}
            {activeLab.showSopReference && (
                <details
                    className="oscar-coach-accordion oscar-coach-sop-accordion"
                    data-testid="training-coach-sop-reference"
                    onToggle={(e) => {
                        if ((e.currentTarget as HTMLDetailsElement).open) {
                            recordInteraction({ type: "sop-playbook-opened" });
                        }
                    }}
                >
                    <summary className="oscar-coach-summary">
                        <MenuBookRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                        <span>{ui.sopReferenceSummary}</span>
                    </summary>
                    <div className="oscar-coach-accordion-body">
                        <SopPlaybookPanel
                            compact
                            sopResponse={activeSop}
                            focusScenarioIds={activeLab.sopScenarioIds}
                            defaultOpenDispositionTable={Boolean(activeLab.sopShowDispositionTable)}
                            testId="coach-sop-playbook"
                        />
                    </div>
                </details>
            )}

            {/* Non-Exclusive Accordion 2: Bite-Sized 1080p Video Guide + Closed Captions */}
            {videoGuide && (
                <details ref={videoDetailsRef} className="oscar-coach-accordion">
                    <summary className="oscar-coach-summary">
                        <span>
                            {ui.watchVideoSummary} · #{videoGuide.badge} ({videoGuide.durationLabel})
                        </span>
                    </summary>
                    <div className="oscar-coach-accordion-body">
                        {allLabVideos.length > 1 && (
                            <Stack
                                direction="row"
                                spacing={0.5}
                                useFlexGap
                                sx={{ flexWrap: "wrap", alignItems: "center", mb: 0.75 }}
                                data-testid="training-related-videos-strip"
                            >
                                <Typography variant="caption" sx={{ fontWeight: 700, color: "text.secondary" }}>
                                    {ui.relatedVideosHeading}
                                </Typography>
                                {allLabVideos.map((v) => (
                                    <Chip
                                        key={v.slug}
                                        size="small"
                                        clickable
                                        color={v.slug === videoGuide.slug ? "info" : "default"}
                                        variant={v.slug === videoGuide.slug ? "filled" : "outlined"}
                                        label={`#${v.badge} (${v.durationLabel})`}
                                        onClick={() => setSelectedVideoSlug(v.slug)}
                                        data-testid={`training-video-chip-${v.badge}`}
                                        sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                                    />
                                ))}
                            </Stack>
                        )}
                        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 0.75 }}>
                            {videoGuide.titles[locale] ?? videoGuide.titles.en}
                        </Typography>
                        <video
                            ref={coachVideoRef}
                            key={videoGuide.slug}
                            className="oscar-coach-video"
                            width={1920}
                            height={1080}
                            controls
                            preload="metadata"
                            poster={`/manual-screenshots/${activeLab.screenshotFile}`}
                            playsInline
                            data-testid="training-coach-video"
                        >
                            <source src={videoGuide.mp4Url} type="video/mp4" />
                            {getVideoGuideCaptionTracks(videoGuide).map((track) => (
                                <track
                                    key={track.locale}
                                    kind="captions"
                                    srcLang={track.locale}
                                    label={track.label}
                                    src={track.src}
                                    default={locale === track.locale}
                                />
                            ))}
                        </video>
                    </div>
                </details>
            )}

            {/* Non-Exclusive Accordion 3: Annotated 1920x1080 Reference Screenshot & Operational Why */}
            <details className="oscar-coach-accordion">
                <summary className="oscar-coach-summary">
                    <span>{ui.referenceImageSummary}</span>
                </summary>
                <div className="oscar-coach-accordion-body">
                    <Typography variant="body2" sx={{ fontSize: "0.8rem", mb: 1, lineHeight: 1.4 }}>
                        <strong>{ui.whyItMattersLabel}</strong> {renderInlineCode(activeLab.whyItMatters)}
                    </Typography>
                    <figure className="oscar-coach-figure">
                        <img
                            className="oscar-coach-screenshot"
                            src={`/manual-screenshots/${activeLab.screenshotFile}`}
                            alt={activeLab.screenshotCaption}
                            width={1920}
                            height={1080}
                            loading="lazy"
                            decoding="async"
                            data-testid="training-coach-screenshot"
                        />
                        <figcaption className="oscar-coach-figcaption">
                            {activeLab.screenshotCaption}
                        </figcaption>
                    </figure>
                </div>
            </details>
        </>
    );
}
