"use client";

import * as React from "react";
import {
    Box,
    Chip,
    IconButton,
    LinearProgress,
    Stack,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import TipsAndUpdatesRoundedIcon from "@mui/icons-material/TipsAndUpdatesRounded";
import { useLanguage } from "@/app/contexts/LanguageContext";
import { useTrainingPack } from "@/lib/i18n/localeLoader";
import { SandboxActiveStatus } from "@/lib/data/oscar/TrainingSandboxApi";
import { TRAINING_COACH_UI } from "@/lib/data/oscar/TrainingCurriculum";
import "./TrainingCoachDock.css";
import {
    CoachFeedbackBanner,
    useTrainingCurriculumState,
} from "./coach/useTrainingCurriculumState";
import { useSandboxLifecycleControls } from "./coach/useSandboxLifecycleControls";
import { useTrainingSpotlight } from "./coach/useTrainingSpotlight";
import { CoachSessionBanners } from "./coach/CoachSessionBanners";
import { CoachWelcomeAndTrackPicker } from "./coach/CoachWelcomeAndTrackPicker";
import { CoachActiveLabWorkspace } from "./coach/CoachActiveLabWorkspace";
import { CoachCompletionPdfCard } from "./coach/CoachCompletionPdfCard";

export interface TrainingCoachDockProps {
    status: SandboxActiveStatus;
    activePathname?: string;
    onStatusUpdated: (next: SandboxActiveStatus) => void;
    onRefreshRequested: () => void;
    onNavigateRoute: (route: string) => void;
    splitAdminOpen: boolean;
    onToggleSplitAdmin: (open: boolean) => void;
    onMinimize: () => void;
    onAcademyRedirect?: (url: string) => void;
}

export default function TrainingCoachDock({
    status,
    activePathname,
    onStatusUpdated,
    onRefreshRequested,
    onNavigateRoute,
    splitAdminOpen,
    onToggleSplitAdmin,
    onMinimize,
    onAcademyRedirect,
}: TrainingCoachDockProps) {
    const { language: locale } = useLanguage();
    useTrainingPack(locale);
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const ui = TRAINING_COACH_UI[locale] ?? TRAINING_COACH_UI.en;
    const [feedbackBanner, setFeedbackBanner] = React.useState<CoachFeedbackBanner | null>(null);
    const clearFeedback = React.useCallback(() => setFeedbackBanner(null), []);
    const asideRef = React.useRef<HTMLElement | null>(null);
    const downloadCertHandlerRef = React.useRef<(() => void) | null>(null);

    // Expose docked desktop state and measured dock width so AdminDialog / LaneWebRelayDialog
    // switch to non-modal workspace-scoped dialogs that never dim or block the Coach.
    React.useEffect(() => {
        if (typeof window === "undefined" || typeof document === "undefined") return;
        const root = document.documentElement;
        const syncDockedMetrics = () => {
            const isDesktopDocked = window.innerWidth > 1080;
            if (isDesktopDocked) {
                root.dataset.oscarCoachDocked = "true";
                const measured = asideRef.current?.getBoundingClientRect().width;
                const widthPx = measured && measured > 200 ? Math.round(measured) : 356;
                root.style.setProperty("--oscar-coach-dock-width", `${widthPx}px`);
            } else {
                delete root.dataset.oscarCoachDocked;
                root.style.removeProperty("--oscar-coach-dock-width");
            }
        };
        syncDockedMetrics();
        window.addEventListener("resize", syncDockedMetrics, { passive: true });
        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== "undefined" && asideRef.current) {
            ro = new ResizeObserver(syncDockedMetrics);
            ro.observe(asideRef.current);
        }
        return () => {
            window.removeEventListener("resize", syncDockedMetrics);
            ro?.disconnect();
            delete root.dataset.oscarCoachDocked;
            root.style.removeProperty("--oscar-coach-dock-width");
        };
    }, []);

    // Allow Escape key to dismiss the overlay Coach drawer on narrow/mobile viewports (<= 1080px)
    React.useEffect(() => {
        if (typeof window === "undefined") return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && window.innerWidth <= 1080) {
                onMinimize();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onMinimize]);

    const curriculum = useTrainingCurriculumState({
        status,
        locale,
        ui,
        activePathname,
        splitAdminOpen,
        onToggleSplitAdmin,
        onNavigateRoute,
        onClearFeedback: clearFeedback,
    });

    const lifecycle = useSandboxLifecycleControls({
        status,
        refresherMode: curriculum.refresherMode,
        verification: curriculum.verification,
        ui,
        activePathname,
        splitAdminOpen,
        onToggleSplitAdmin,
        onNavigateRoute,
        onStatusUpdated,
        onRefreshRequested,
        onAcademyRedirect,
        selectedTrack: curriculum.selectedTrack,
        setSelectedTrack: curriculum.setSelectedTrack,
        effectiveLabs: curriculum.effectiveLabs,
        activeLab: curriculum.activeLab,
        recordInteraction: curriculum.recordInteraction,
        syncBaselineFromVerification: curriculum.syncBaselineFromVerification,
        navigateForLab: curriculum.navigateForLab,
        activateLabAndSyncRoute: curriculum.activateLabAndSyncRoute,
        setLiveAnnouncement: curriculum.setLiveAnnouncement,
        feedbackBanner,
        setFeedbackBanner,
    });

    const spotlight = useTrainingSpotlight({
        activeLab: curriculum.activeLab,
        ui,
        activePathname,
        splitAdminOpen,
        onToggleSplitAdmin,
        verification: curriculum.verification,
        recordInteraction: curriculum.recordInteraction,
        navigateForLab: curriculum.navigateForLab,
        setFeedbackBanner,
    });

    const showBusyProgress =
        lifecycle.busyAction ||
        lifecycle.transitInProgress ||
        lifecycle.hostBusy ||
        lifecycle.hostStarting ||
        lifecycle.academyBusy !== null ||
        Boolean(status.stagingInProgress) ||
        Boolean(status.busyOccupancy);

    return (
        <>
            <div
                className="oscar-training-coach-backdrop"
                aria-hidden="true"
                data-testid="training-coach-backdrop"
                onClick={onMinimize}
            />
            <aside
                ref={asideRef}
                className="oscar-training-coach-aside"
            data-color-scheme={theme.palette.mode}
            aria-label={curriculum.refresherMode ? ui.walkthroughButtonLabel : ui.coachButtonLabel}
            data-testid="training-coach-dock"
        >
            <div className="oscar-sr-only" role="status" aria-live="polite">
                {curriculum.liveAnnouncement}
            </div>

            {/* Header */}
            <Box
                sx={{
                    px: 1.25,
                    py: 0.75,
                    bgcolor: "#0f172a",
                    color: "#f8fafc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 0.75,
                    minInlineSize: 0,
                }}
            >
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minInlineSize: 0 }}>
                    <SchoolRoundedIcon sx={{ color: "#fbbf24", flexShrink: 0 }} fontSize="small" />
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                        {curriculum.refresherMode ? ui.walkthroughButtonLabel : ui.coachButtonLabel}
                    </Typography>
                    {curriculum.refresherMode && (
                        <Chip
                            size="small"
                            label={ui.refresherBadge}
                            data-testid="coach-refresher-badge"
                            sx={{
                                height: 20,
                                fontSize: "0.66rem",
                                fontWeight: 700,
                                bgcolor: "rgba(56, 189, 248, 0.22)",
                                color: "#bae6fd",
                            }}
                        />
                    )}
                    <Chip
                        size="small"
                        label={`${curriculum.completedInTrackCount}/${curriculum.trackLabs.length}`}
                        sx={{
                            height: 20,
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            bgcolor: "rgba(251, 191, 36, 0.2)",
                            color: "#fde68a",
                        }}
                    />
                </Stack>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", flexShrink: 0 }}>
                    {!curriculum.showWelcomePrimer && (
                        <Tooltip title={ui.welcomeReopenBtn}>
                            <IconButton
                                size="small"
                                sx={{ color: "#fde68a" }}
                                aria-label={ui.welcomeReopenBtn}
                                onClick={() => curriculum.setWelcomeForcedOpen(true)}
                                data-testid="training-welcome-reopen-btn"
                            >
                                <TipsAndUpdatesRoundedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                    {!curriculum.refresherMode && (
                        <Tooltip title={ui.resetTrackLabel}>
                            <span>
                                <IconButton
                                    size="small"
                                    sx={{ color: "#e2e8f0" }}
                                    aria-label={ui.resetTrackLabel}
                                    disabled={lifecycle.busyAction}
                                    onClick={() => void lifecycle.handleRestageCurrentTrack()}
                                    data-testid="training-coach-restage-track"
                                >
                                    <RefreshRoundedIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                    )}
                    <Tooltip title={ui.hideCoachLabel}>
                        <IconButton
                            size="small"
                            sx={{ color: "#e2e8f0" }}
                            aria-label={ui.hideCoachLabel}
                            onClick={onMinimize}
                            data-testid="training-coach-minimize"
                        >
                            <CloseRoundedIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>
            </Box>

            {showBusyProgress && <LinearProgress color="warning" />}

            {/* Scrollable Body (overscroll-behavior: contain; scrollbar-gutter: stable) */}
            <div className="oscar-training-coach-scroll">
                <CoachSessionBanners
                    refresherMode={curriculum.refresherMode}
                    isDark={isDark}
                    isAcademyMode={lifecycle.isAcademyMode}
                    status={status}
                    ui={ui}
                    hostStatus={lifecycle.hostStatus}
                    hostBusy={lifecycle.hostBusy}
                    hostStarting={lifecycle.hostStarting}
                    pendingHostAction={lifecycle.pendingHostAction}
                    sandboxTtl={lifecycle.sandboxTtl}
                    sandboxUrl={lifecycle.sandboxUrl}
                    launchBadgeLabel={lifecycle.launchTarget.badgeLabel}
                    hostShutdownSummary={lifecycle.hostShutdownSummary}
                    activeShutdownSummary={lifecycle.activeShutdownSummary}
                    academyControlBase={lifecycle.academyControlBase}
                    academyConfirmAction={lifecycle.academyConfirmAction}
                    setAcademyConfirmAction={lifecycle.setAcademyConfirmAction}
                    academyBusy={lifecycle.academyBusy}
                    onAcademySessionAction={(action) => void lifecycle.handleAcademySessionAction(action)}
                    onHostAction={(action) => void lifecycle.handleHostAction(action)}
                    sharedMultiBrowser={lifecycle.sharedMultiBrowser}
                    presence={lifecycle.presence}
                    participantSummary={lifecycle.participantSummary}
                    academyPoolStatus={lifecycle.academyPoolStatus}
                />

                <CoachWelcomeAndTrackPicker
                    locale={locale}
                    ui={ui}
                    showWelcomePrimer={curriculum.showWelcomePrimer}
                    onDismissWelcome={curriculum.handleDismissWelcome}
                    isCustomized={curriculum.effectiveCurriculum.isCustomized}
                    siteFlowSummaryLabel={curriculum.siteFlowSummaryLabel}
                    effectiveTracks={curriculum.effectiveTracks}
                    effectiveLabs={curriculum.effectiveLabs}
                    selectedTrack={curriculum.selectedTrack}
                    activeTrackDef={curriculum.activeTrackDef}
                    trackLabs={curriculum.trackLabs}
                    activeLab={curriculum.activeLab}
                    busyAction={lifecycle.busyAction}
                    pendingTrackSwitch={lifecycle.pendingTrackSwitch}
                    onSelectTrack={(trackId) => void lifecycle.handleSelectTrack(trackId)}
                    onConfirmTrackSwitch={(trackId) => void lifecycle.executeTrackSwitch(trackId)}
                    onCancelTrackSwitch={() => lifecycle.setPendingTrackSwitch(null)}
                    isAcademyMode={lifecycle.isAcademyMode}
                    completedInTrackCount={curriculum.completedInTrackCount}
                    completedOverallCount={curriculum.completedOverallCount}
                    isLabVerified={curriculum.isLabVerified}
                    isLabDone={curriculum.isLabDone}
                    onActivateLab={curriculum.activateLabAndSyncRoute}
                    feedbackBanner={feedbackBanner}
                    onClearFeedback={clearFeedback}
                />

                <CoachActiveLabWorkspace
                    locale={locale}
                    isDark={isDark}
                    refresherMode={curriculum.refresherMode}
                    ui={ui}
                    activeLab={curriculum.activeLab}
                    nextLabInTrack={curriculum.nextLabInTrack}
                    activeSop={curriculum.activeSop}
                    hostStatus={lifecycle.hostStatus}
                    splitAdminOpen={splitAdminOpen}
                    onToggleSplitAdmin={onToggleSplitAdmin}
                    busyAction={lifecycle.busyAction}
                    completedLabsMap={curriculum.completedLabsMap}
                    isLabVerified={curriculum.isLabVerified}
                    isLabDone={curriculum.isLabDone}
                    resolvedSpotlights={spotlight.resolvedSpotlights}
                    onSpotlight={spotlight.handleSpotlight}
                    onNavigateForLab={curriculum.navigateForLab}
                    onNavigateRoute={onNavigateRoute}
                    onActivateLab={curriculum.activateLabAndSyncRoute}
                    onInject={(scenario, slot) => void lifecycle.handleInject(scenario, slot)}
                    onCopy={(val) => void lifecycle.handleCopy(val)}
                    onToggleManualDone={curriculum.handleToggleManualDone}
                    recordInteraction={curriculum.recordInteraction}
                    transitInProgress={lifecycle.transitInProgress}
                    busyOccupancy={Boolean(status.busyOccupancy)}
                    transitCountdownSec={lifecycle.transitCountdownSec}
                    activeInjectScenario={lifecycle.activeInjectScenario}
                    mysteryTransitPending={lifecycle.mysteryTransitPending}
                    activeMysteryDrillId={lifecycle.activeMysteryDrillId}
                    mysteryGradeResult={lifecycle.mysteryGradeResult}
                    onGradeMysteryDrill={(code, sec) => void lifecycle.handleGradeMysteryDrill(code, sec)}
                    trackComplete={
                        curriculum.trackLabs.length > 0 &&
                        curriculum.completedInTrackCount === curriculum.trackLabs.length
                    }
                    activeTrackLabel={
                        curriculum.activeTrackDef.shortLabel[locale] ?? curriculum.activeTrackDef.shortLabel.en
                    }
                    completedInTrackCount={curriculum.completedInTrackCount}
                    trackTotalCount={curriculum.trackLabs.length}
                    onDownloadCertificate={() => downloadCertHandlerRef.current?.()}
                    {...(() => {
                        const trackIdx = curriculum.effectiveTracks.findIndex(
                            (tr) => tr.id === curriculum.selectedTrack,
                        );
                        const nextTrack =
                            trackIdx >= 0 && trackIdx + 1 < curriculum.effectiveTracks.length
                                ? curriculum.effectiveTracks[trackIdx + 1]
                                : null;
                        return nextTrack
                            ? {
                                  nextTrackLabel:
                                      nextTrack.shortLabel[locale] ?? nextTrack.shortLabel.en,
                                  onSelectNextTrack: () =>
                                      void lifecycle.handleSelectTrack(nextTrack.id),
                              }
                            : {};
                    })()}
                />

                {!curriculum.refresherMode && (
                    <CoachCompletionPdfCard
                        locale={locale}
                        isDark={isDark}
                        ui={ui}
                        academyOwner={status.academyOwner}
                        effectiveLabs={curriculum.effectiveLabs}
                        completedLabsMap={curriculum.completedLabsMap}
                        isLabVerified={curriculum.isLabVerified}
                        isLabDone={curriculum.isLabDone}
                        busyAction={lifecycle.busyAction}
                        setBusyAction={lifecycle.setBusyAction}
                        setFeedbackBanner={setFeedbackBanner}
                        onImportCompletedLabs={curriculum.handleImportCompletedLabs}
                        downloadHandlerRef={downloadCertHandlerRef}
                    />
                )}
            </div>
        </aside>
        </>
    );
}
