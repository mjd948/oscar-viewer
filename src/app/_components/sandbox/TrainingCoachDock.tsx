"use client";

import * as React from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Divider,
    IconButton,
    LinearProgress,
    Stack,
    TextField,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import GpsFixedRoundedIcon from "@mui/icons-material/GpsFixedRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import SplitscreenRoundedIcon from "@mui/icons-material/SplitscreenRounded";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import MoreTimeRoundedIcon from "@mui/icons-material/MoreTimeRounded";
import PowerSettingsNewRoundedIcon from "@mui/icons-material/PowerSettingsNewRounded";
import TipsAndUpdatesRoundedIcon from "@mui/icons-material/TipsAndUpdatesRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import PolicyRoundedIcon from "@mui/icons-material/PolicyRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import { useLanguage } from "@/app/contexts/LanguageContext";
import {
    PLATFORM_ICONS,
    PlatformIconBadge,
    renderTextWithIconsAndCode,
    triggerPlatformSpotlight,
} from "@/app/_components/common/PlatformIcons";
import SopPlaybookPanel from "@/app/_components/sop/SopPlaybookPanel";
import { getDefaultSopPack } from "@/lib/data/oscar/DefaultSopPack";
import {
    ActiveSopResponse,
    fetchActiveSop,
    OSCAR_SOP_UPDATED_EVENT,
} from "@/lib/data/oscar/RuntimeExtensionsApi";
import {
    getVideoGuideBySlug,
    getVideoGuideCaptionTracks,
    syncVideoElementCaptionLocale,
} from "@/lib/data/oscar/VideoGuidesCatalog";
import {
    buildSandboxSampleDownloadUrl,
    CompletedLabSubmission,
    computeSandboxShutdownSummary,
    dispatchSandboxRefreshEvents,
    endAcademySession,
    formatSandboxParticipantList,
    isDedicatedAcademySession,
    normalizeSameOriginRelativePath,
    resolveSandboxLaunchTarget,
    downloadTrainingCertificatePdf,
    fetchSandboxActiveStatus,
    fetchSandboxHostStatus,
    injectSandboxScenario,
    resetAcademySession,
    SandboxActiveStatus,
    SandboxHostStatus,
    SandboxScenarioId,
    SandboxTrackId,
    SandboxVerificationSnapshot,
    stageSandboxTrack,
    submitSandboxHostAction,
} from "@/lib/data/oscar/TrainingSandboxApi";
import {
    getTrainingLabsForLocale,
    resolveEffectiveCurriculum,
    ResolvedTrainingLab,
    TRAINING_COACH_UI,
    TRAINING_TRACKS,
    TrainingLabDefinition,
} from "@/lib/data/oscar/TrainingCurriculum";
import {
    applyTrainingInteraction,
    clearAllTrainingSessionState,
    CompletedLabsMap,
    loadCompletedLabsMap,
    loadSavedSelectedLabId,
    loadSavedSelectedTrack,
    loadTrainingInteractions,
    loadWelcomeDismissed,
    normalizeTrainingRoute,
    OSCAR_TRAINING_INTERACTION_EVENT,
    saveCompletedLabsMap,
    saveSelectedLabId,
    saveSelectedTrack,
    saveTrainingInteractions,
    saveWelcomeDismissed,
    stripMarkdownAndIconTokens,
    TrainingInteractionEventDetail,
    TrainingSessionInteractions,
} from "@/lib/data/oscar/training/interactions";
import "./TrainingCoachDock.css";

const EMPTY_VERIFICATION: SandboxVerificationSnapshot = {
    configuredLaneCount: 0,
    onlineLaneCount: 0,
    lanesWithCameraCount: 0,
    lanesWithOcrCount: 0,
    operationalViewCount: 0,
    totalOccupancies: 0,
    gammaAlarmCount: 0,
    neutronAlarmCount: 0,
    emlCode9999Count: 0,
    extendedCode9998Count: 0,
    activeFaultOrTamper: false,
    operatorAdjudicatedCount: 0,
    adjudicatedWithEvidenceCount: 0,
    adjudicatedWithVehicleIdCount: 0,
    multiPassVehicleCount: 0,
    generatedReportCount: 0,
    offlineMapActive: false,
    policyPackActive: false,
    cargoUffEnabled: false,
    cargoUffIndexedCount: 0,
};

function renderInlineCode(text: string): React.ReactNode {
    if (!text) return text;
    if (!text.includes("`") && !text.includes("{{icon:")) return text;
    return renderTextWithIconsAndCode(text);
}

const normalizeViewerRoute = normalizeTrainingRoute;

function isLaneStagingTrack(trackId: SandboxTrackId): boolean {
    return trackId === "operator" || trackId === "supervisor" || trackId === "administrator";
}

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
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const ui = TRAINING_COACH_UI[locale] ?? TRAINING_COACH_UI.en;
    const trackProgressLabelId = React.useId();
    const refresherMode = !status.sandboxMode;
    const verification = status.verification ?? EMPTY_VERIFICATION;

    const localizedLabs = React.useMemo(() => getTrainingLabsForLocale(locale), [locale]);
    const [activeSop, setActiveSop] = React.useState<ActiveSopResponse>(() => ({
        activeSource: "builtin",
        customActive: false,
        backendSupported: true,
        pack: getDefaultSopPack(),
    }));

    React.useEffect(() => {
        let cancelled = false;
        let controller: AbortController | null = null;
        const loadSop = () => {
            controller?.abort();
            controller = new AbortController();
            fetchActiveSop({ signal: controller.signal })
                .then((res) => {
                    if (!cancelled) {
                        setActiveSop(res);
                    }
                })
                .catch(() => {
                    // Fallback already handled inside fetchActiveSop
                });
        };
        loadSop();
        const onSopUpdated = () => loadSop();
        if (typeof window !== "undefined") {
            window.addEventListener(OSCAR_SOP_UPDATED_EVENT, onSopUpdated);
        }
        return () => {
            cancelled = true;
            controller?.abort();
            if (typeof window !== "undefined") {
                window.removeEventListener(OSCAR_SOP_UPDATED_EVENT, onSopUpdated);
            }
        };
    }, []);

    const effectiveCurriculum = React.useMemo(
        () =>
            resolveEffectiveCurriculum(
                TRAINING_TRACKS,
                localizedLabs,
                activeSop.pack.trainingFlow,
                activeSop.siteFeatures,
            ),
        [activeSop.pack.trainingFlow, activeSop.siteFeatures, localizedLabs],
    );
    const effectiveTracks = effectiveCurriculum.tracks;
    const effectiveLabs = effectiveCurriculum.labs;

    const [selectedTrack, setSelectedTrack] = React.useState<SandboxTrackId>(() => {
        const saved = loadSavedSelectedTrack();
        return saved ?? status.activeTrack ?? "operator";
    });
    const trackLabs = React.useMemo(
        () => effectiveLabs.filter((lab) => lab.trackId === selectedTrack),
        [effectiveLabs, selectedTrack],
    );
    const [selectedLabId, setSelectedLabId] = React.useState<string>(() => {
        const saved = loadSavedSelectedLabId();
        return saved ?? "op-0";
    });
    const [interactions, setInteractions] = React.useState<TrainingSessionInteractions>(() =>
        loadTrainingInteractions(),
    );
    const [completedLabsMap, setCompletedLabsMap] = React.useState<CompletedLabsMap>(() =>
        loadCompletedLabsMap(),
    );
    const [welcomeDismissed, setWelcomeDismissed] = React.useState<boolean>(() =>
        loadWelcomeDismissed(),
    );
    const [welcomeForcedOpen, setWelcomeForcedOpen] = React.useState<boolean>(false);
    const [pendingTrackSwitch, setPendingTrackSwitch] = React.useState<SandboxTrackId | null>(null);
    const [busyAction, setBusyAction] = React.useState<boolean>(false);
    const [transitInProgress, setTransitInProgress] = React.useState<boolean>(false);
    const transitPollCleanupRef = React.useRef<(() => void) | null>(null);
    const spotlightPollCleanupRef = React.useRef<(() => void) | null>(null);
    const videoDetailsRef = React.useRef<HTMLDetailsElement | null>(null);
    const [hostStatus, setHostStatus] = React.useState<SandboxHostStatus | null>(null);
    const [hostBusy, setHostBusy] = React.useState<boolean>(false);
    const [academyConfirmAction, setAcademyConfirmAction] = React.useState<"reset" | "end" | null>(null);
    const [academyBusy, setAcademyBusy] = React.useState<"reset" | "end" | null>(null);
    const [pendingHostAction, setPendingHostAction] = React.useState<{
        action: "start" | "stop" | "reset" | "extend";
        requestId?: string;
        deadlineMs: number;
    } | null>(null);
    const [feedbackBanner, setFeedbackBanner] = React.useState<{
        severity: "success" | "info" | "error";
        text: string;
    } | null>(null);
    const traineeNameDirtyRef = React.useRef<boolean>(false);
    const [traineeName, setTraineeName] = React.useState<string>(
        () => status.academyOwner?.trim() ?? "",
    );
    const [liveAnnouncement, setLiveAnnouncement] = React.useState<string>("");
    const previouslyVerifiedRef = React.useRef<Set<string>>(new Set());
    const bootHydratedRef = React.useRef<boolean>(false);
    const initialPathnameRef = React.useRef<string | undefined>(activePathname);

    const recordInteraction = React.useCallback((detail: TrainingInteractionEventDetail) => {
        setInteractions((prev) => {
            const next = applyTrainingInteraction(prev, detail);
            if (next !== prev) {
                saveTrainingInteractions(next);
            }
            return next;
        });
    }, []);

    // Auto-prefill Completion PDF trainee name from Academy owner unless user typed a custom name
    React.useEffect(() => {
        const owner = status.academyOwner?.trim();
        if (!traineeNameDirtyRef.current && owner) {
            setTraineeName(owner);
        }
    }, [status.academyOwner]);

    // Capture initial backend verification baselines on first sandbox snapshot so seeded
    // events never pre-verify labs on boot.
    React.useEffect(() => {
        if (refresherMode || !status.verification) return;
        setInteractions((prev) => {
            if (prev.baselineOperatorAdjudicatedCount !== null) {
                return prev;
            }
            const next: TrainingSessionInteractions = {
                ...prev,
                baselineOperatorAdjudicatedCount: status.verification?.operatorAdjudicatedCount ?? 0,
                baselineAdjudicatedWithEvidenceCount: status.verification?.adjudicatedWithEvidenceCount ?? 0,
                baselineAdjudicatedWithVehicleIdCount: status.verification?.adjudicatedWithVehicleIdCount ?? 0,
                baselineGeneratedReportCount: status.verification?.generatedReportCount ?? 0,
            };
            saveTrainingInteractions(next);
            return next;
        });
    }, [refresherMode, status.verification]);

    // Subscribe to app-wide training interaction events (Cargo X-Ray viewer open, SOP open, etc.)
    React.useEffect(() => {
        if (typeof window === "undefined") return;
        const onInteraction = (event: Event) => {
            const custom = event as CustomEvent<TrainingInteractionEventDetail>;
            if (custom?.detail && typeof custom.detail.type === "string") {
                recordInteraction(custom.detail);
            }
        };
        window.addEventListener(OSCAR_TRAINING_INTERACTION_EVENT, onInteraction);
        return () => {
            window.removeEventListener(OSCAR_TRAINING_INTERACTION_EVENT, onInteraction);
        };
    }, [recordInteraction]);

    // Track real route visits whenever activePathname changes after initial mount
    React.useEffect(() => {
        if (activePathname === undefined) return;
        if (initialPathnameRef.current === undefined) {
            initialPathnameRef.current = activePathname;
            return;
        }
        if (normalizeViewerRoute(activePathname) !== normalizeViewerRoute(initialPathnameRef.current)) {
            initialPathnameRef.current = activePathname;
            recordInteraction({ type: "route-visited", route: activePathname });
        }
    }, [activePathname, recordInteraction]);

    // Persist selected track & lab across route transitions
    React.useEffect(() => {
        saveSelectedTrack(selectedTrack);
    }, [selectedTrack]);

    React.useEffect(() => {
        saveSelectedLabId(selectedLabId);
    }, [selectedLabId]);

    React.useEffect(() => {
        if (!refresherMode) return;
        const controller = new AbortController();
        fetchSandboxHostStatus(controller.signal)
            .then((st) => {
                if (st) setHostStatus(st);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [refresherMode]);

    const jobInFlight =
        hostStatus?.activeJob?.state === "QUEUED" || hostStatus?.activeJob?.state === "RUNNING";
    const hostStarting =
        (!hostStatus?.sandboxRunning && jobInFlight) ||
        pendingHostAction?.action === "start" ||
        pendingHostAction?.action === "reset";
    const shouldPollHost = (refresherMode && jobInFlight) || pendingHostAction !== null;

    React.useEffect(() => {
        if (!shouldPollHost) return;
        const timer = setInterval(() => {
            fetchSandboxHostStatus()
                .then((st) => {
                    if (!st) return;
                    setHostStatus(st);
                    const jobState = st.activeJob?.state;
                    if (jobState === "FAILED") {
                        setPendingHostAction(null);
                        setFeedbackBanner({
                            severity: "error",
                            text: st.activeJob?.message ?? "Training Sandbox operation failed.",
                        });
                        return;
                    }
                    if (pendingHostAction) {
                        const matchedDone =
                            jobState === "COMPLETED" &&
                            (!pendingHostAction.requestId || st.activeJob?.requestId === pendingHostAction.requestId);
                        const startReady =
                            pendingHostAction.action === "start" && st.sandboxRunning && jobState !== "RUNNING" && jobState !== "QUEUED";
                        const stopDone =
                            pendingHostAction.action === "stop" && !st.sandboxRunning && jobState !== "RUNNING" && jobState !== "QUEUED";
                        const resetDone =
                            pendingHostAction.action === "reset" && matchedDone && st.sandboxRunning;
                        const extendDone =
                            pendingHostAction.action === "extend" && matchedDone;
                        if (matchedDone || startReady || stopDone || resetDone || extendDone) {
                            const completedAction = pendingHostAction.action;
                            setPendingHostAction(null);
                            if (completedAction === "extend" && !refresherMode) {
                                fetchSandboxActiveStatus()
                                    .then((fresh) => {
                                        onStatusUpdated(fresh);
                                        onRefreshRequested();
                                    })
                                    .catch(() => {});
                            }
                            setFeedbackBanner({
                                severity: "success",
                                text:
                                    st.activeJob?.message ??
                                    (st.sandboxRunning
                                        ? `Training Sandbox ready on port ${st.httpsPort ?? 8444}.`
                                        : "Training Sandbox stopped and flushed."),
                            });
                            return;
                        }
                        if (Date.now() > pendingHostAction.deadlineMs) {
                            setPendingHostAction(null);
                        }
                    }
                })
                .catch(() => {});
        }, 2_500);
        return () => clearInterval(timer);
    }, [shouldPollHost, pendingHostAction, refresherMode, onStatusUpdated, onRefreshRequested]);

    React.useEffect(() => {
        if (effectiveTracks.length > 0 && !effectiveTracks.some((t) => t.id === selectedTrack)) {
            setSelectedTrack(effectiveTracks[0]!.id);
        }
    }, [effectiveTracks, selectedTrack]);

    React.useEffect(() => {
        if (!trackLabs.some((l) => l.id === selectedLabId) && trackLabs.length > 0) {
            setSelectedLabId(trackLabs[0].id);
        }
    }, [trackLabs, selectedLabId]);

    // Persist newly auto-verified labs across track switches and announce politely
    // ONLY after initial boot hydration (never announce pre-verified items on boot).
    React.useEffect(() => {
        if (refresherMode) return;
        const newlyVerified: ResolvedTrainingLab[] = [];
        for (const lab of effectiveLabs) {
            const nowVerified = lab.isAutoVerified(verification, interactions);
            if (nowVerified && !previouslyVerifiedRef.current.has(lab.id)) {
                previouslyVerifiedRef.current.add(lab.id);
                newlyVerified.push(lab);
            }
        }
        if (newlyVerified.length > 0) {
            setCompletedLabsMap((prev) => {
                let changed = false;
                const next = { ...prev };
                for (const lab of newlyVerified) {
                    if (next[lab.id] !== "verified") {
                        next[lab.id] = "verified";
                        changed = true;
                    }
                }
                if (changed) {
                    saveCompletedLabsMap(next);
                    return next;
                }
                return prev;
            });
            if (bootHydratedRef.current) {
                const last = newlyVerified[newlyVerified.length - 1]!;
                setLiveAnnouncement(
                    stripMarkdownAndIconTokens(`${ui.verifiedBadgeLabel}: ${last.badge} ${last.title}`),
                );
            }
        }
        bootHydratedRef.current = true;
    }, [effectiveLabs, interactions, refresherMode, verification, ui.verifiedBadgeLabel]);

    const activeLab: ResolvedTrainingLab =
        trackLabs.find((l) => l.id === selectedLabId) ?? trackLabs[0] ?? effectiveLabs[0];
    const activeLabIndex = trackLabs.findIndex((l) => l.id === activeLab.id);
    const nextLabInTrack =
        activeLabIndex >= 0 && activeLabIndex + 1 < trackLabs.length
            ? trackLabs[activeLabIndex + 1]
            : null;

    const activeTrackDef =
        effectiveTracks.find((t) => t.id === selectedTrack) ?? effectiveTracks[0] ?? TRAINING_TRACKS[0];
    const videoGuide = getVideoGuideBySlug(activeLab.videoGuideSlug);
    const coachVideoRef = React.useRef<HTMLVideoElement | null>(null);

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

    const resolvedSpotlights = React.useMemo(() => {
        if (activeLab.spotlights && activeLab.spotlights.length > 0) {
            return activeLab.spotlights;
        }
        if (activeLab.spotlightSelector) {
            return [
                {
                    id: "primary",
                    selector: activeLab.spotlightSelector,
                    label: activeLab.spotlightLabel ?? ui.showMeWhereLabel,
                },
            ];
        }
        return [];
    }, [activeLab.spotlightLabel, activeLab.spotlightSelector, activeLab.spotlights, ui.showMeWhereLabel]);

    const isLabVerified = React.useCallback(
        (lab: TrainingLabDefinition): boolean =>
            !refresherMode &&
            (completedLabsMap[lab.id] === "verified" || lab.isAutoVerified(verification, interactions)),
        [completedLabsMap, interactions, refresherMode, verification],
    );
    const isLabDone = React.useCallback(
        (lab: TrainingLabDefinition): boolean =>
            isLabVerified(lab) || completedLabsMap[lab.id] === "completed",
        [completedLabsMap, isLabVerified],
    );

    const completedInTrackCount = trackLabs.filter(isLabDone).length;
    const completedOverallCount = effectiveLabs.filter(isLabDone).length;
    const showWelcomePrimer = welcomeForcedOpen || (!welcomeDismissed && completedOverallCount === 0);

    const siteFlowSummaryLabel = React.useMemo(() => {
        if (!effectiveCurriculum.isCustomized) return "";
        const parts: string[] = [ui.siteFlowActiveBadge];
        if (effectiveCurriculum.hiddenLabIds.length > 0) {
            parts.push(ui.siteFlowHiddenCount(effectiveCurriculum.hiddenLabIds.length));
        }
        if (effectiveCurriculum.promotedLabIds.length > 0) {
            parts.push(ui.siteFlowPromotedCount(effectiveCurriculum.promotedLabIds.length));
        }
        if (effectiveCurriculum.siteNotesCount > 0) {
            parts.push(ui.siteFlowNotesCount(effectiveCurriculum.siteNotesCount));
        }
        return parts.join(" · ");
    }, [effectiveCurriculum, ui]);

    const handleDismissWelcome = () => {
        setWelcomeDismissed(true);
        setWelcomeForcedOpen(false);
        saveWelcomeDismissed(true);
    };

    const sandboxPort = hostStatus?.httpsPort ?? 8444;
    const sandboxTtl = hostStatus?.ttlMinutes ?? status.ttlMinutes ?? 120;
    const launchTarget = React.useMemo(
        () =>
            resolveSandboxLaunchTarget(
                hostStatus,
                typeof window !== "undefined" ? window.location.hostname : undefined,
            ),
        [hostStatus],
    );
    const sandboxUrl = launchTarget.url;

    const activeShutdownSummary = React.useMemo(
        () =>
            computeSandboxShutdownSummary({
                remainingSeconds: status.remainingSeconds,
                expiresEpochSeconds: status.expiresEpochSeconds,
                ttlMinutes: status.ttlMinutes ?? 120,
            }),
        [status.expiresEpochSeconds, status.remainingSeconds, status.ttlMinutes],
    );

    const isAcademyMode = isDedicatedAcademySession(status);
    const academyControlBase = normalizeSameOriginRelativePath(status.academyControlBase);
    const presence = status.presence ?? null;
    const sharedMultiBrowser = !refresherMode && !isAcademyMode && (presence?.activeBrowsers ?? 0) >= 2;
    const participantSummary = React.useMemo(
        () => formatSandboxParticipantList(presence, ui.presenceMoreParticipants),
        [presence, ui],
    );

    const handleAcademySessionAction = async (action: "reset" | "end") => {
        if (!academyControlBase) return;
        setAcademyBusy(action);
        setFeedbackBanner(null);
        try {
            const result =
                action === "reset"
                    ? await resetAcademySession(academyControlBase)
                    : await endAcademySession(academyControlBase);
            clearAllTrainingSessionState();
            setAcademyConfirmAction(null);
            if (onAcademyRedirect) {
                onAcademyRedirect(result.redirectUrl);
            } else if (typeof window !== "undefined") {
                window.location.assign(result.redirectUrl);
            }
        } catch (err: any) {
            setAcademyConfirmAction(null);
            setFeedbackBanner({
                severity: "error",
                text:
                    err?.message ??
                    (action === "reset"
                        ? "Unable to reset personal Academy session."
                        : "Unable to end personal Academy session."),
            });
        } finally {
            setAcademyBusy(null);
        }
    };

    const hostShutdownSummary = React.useMemo(
        () =>
            computeSandboxShutdownSummary({
                expiresAt: hostStatus?.expiresAt,
                ttlMinutes: sandboxTtl,
            }),
        [hostStatus?.expiresAt, sandboxTtl],
    );

    const handleHostAction = async (action: "start" | "stop" | "reset" | "extend") => {
        setHostBusy(true);
        setFeedbackBanner(null);
        try {
            const next = await submitSandboxHostAction(action, sandboxPort, sandboxTtl, 120);
            setHostStatus(next);
            const jobState = next.activeJob?.state;
            const stillInProgress =
                jobState === "QUEUED" ||
                jobState === "RUNNING" ||
                (action === "start" && !next.sandboxRunning && jobState !== "FAILED") ||
                (action === "stop" && next.sandboxRunning && jobState !== "FAILED");
            if (stillInProgress) {
                setPendingHostAction({
                    action,
                    requestId: next.activeJob?.requestId,
                    deadlineMs: Date.now() + 120_000,
                });
                setFeedbackBanner({
                    severity: "info",
                    text: next.activeJob?.message ?? `Executing sandbox '${action}'...`,
                });
            } else {
                setPendingHostAction(null);
                if (action === "extend" && !refresherMode && jobState !== "FAILED") {
                    try {
                        const fresh = await fetchSandboxActiveStatus();
                        onStatusUpdated(fresh);
                        onRefreshRequested();
                    } catch {
                        // Best-effort immediate countdown refresh
                    }
                }
                setFeedbackBanner({
                    severity: jobState === "FAILED" ? "error" : "success",
                    text: next.activeJob?.message ?? `Completed '${action}' on host sandbox agent.`,
                });
            }
        } catch (err: any) {
            setPendingHostAction(null);
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Host sandbox request failed.",
            });
        } finally {
            setHostBusy(false);
        }
    };

    React.useEffect(() => {
        return () => {
            transitPollCleanupRef.current?.();
            spotlightPollCleanupRef.current?.();
        };
    }, []);

    const resolveLabNavigationRoute = React.useCallback(
        (lab: TrainingLabDefinition): string => {
            if (!refresherMode && lab.id === "op-lane-map" && verification.onlineLaneCount >= 1) {
                return "/lane-view?name=DemoLane01";
            }
            return lab.route;
        },
        [refresherMode, verification.onlineLaneCount],
    );

    const navigateForLab = React.useCallback(
        (lab: TrainingLabDefinition) => {
            const target = resolveLabNavigationRoute(lab);
            recordInteraction({ type: "route-visited", route: target });
            onNavigateRoute(target);
        },
        [onNavigateRoute, recordInteraction, resolveLabNavigationRoute],
    );

    const activateLabAndSyncRoute = React.useCallback(
        (lab: TrainingLabDefinition) => {
            setSelectedLabId(lab.id);
            setFeedbackBanner(null);
            if (!lab.splitPaneAdmin && splitAdminOpen) {
                onToggleSplitAdmin(false);
            }
            if (
                !refresherMode &&
                !lab.splitPaneAdmin &&
                activePathname !== undefined &&
                normalizeViewerRoute(activePathname) !== normalizeViewerRoute(lab.route)
            ) {
                onNavigateRoute(resolveLabNavigationRoute(lab));
            }
        },
        [activePathname, onNavigateRoute, onToggleSplitAdmin, refresherMode, resolveLabNavigationRoute, splitAdminOpen],
    );

    const executeTrackSwitch = async (trackId: SandboxTrackId) => {
        setPendingTrackSwitch(null);
        setSelectedTrack(trackId);
        const firstLab = effectiveLabs.find((l) => l.trackId === trackId);
        if (firstLab) {
            activateLabAndSyncRoute(firstLab);
        }
        if (refresherMode) {
            return;
        }
        const shouldStage =
            isLaneStagingTrack(trackId)
                ? status.activeTrack !== trackId
                : verification.configuredLaneCount === 0;
        if (shouldStage) {
            setBusyAction(true);
            setFeedbackBanner(null);
            try {
                const updated = await stageSandboxTrack(trackId);
                onStatusUpdated(updated);
                if (updated.verification) {
                    setInteractions((prev) => {
                        const next: TrainingSessionInteractions = {
                            ...prev,
                            baselineOperatorAdjudicatedCount: updated.verification?.operatorAdjudicatedCount ?? 0,
                            baselineAdjudicatedWithEvidenceCount: updated.verification?.adjudicatedWithEvidenceCount ?? 0,
                            baselineAdjudicatedWithVehicleIdCount: updated.verification?.adjudicatedWithVehicleIdCount ?? 0,
                            baselineGeneratedReportCount: updated.verification?.generatedReportCount ?? 0,
                        };
                        saveTrainingInteractions(next);
                        return next;
                    });
                }
                dispatchSandboxRefreshEvents({ lanes: true, telemetry: true, events: true, resetForSandboxInjection: true });
                setTimeout(() => {
                    dispatchSandboxRefreshEvents({ lanes: true, telemetry: true, events: true, resetForSandboxInjection: true });
                    onRefreshRequested();
                }, 1_200);
                setFeedbackBanner({
                    severity: "success",
                    text: updated.stageStatusMessage ?? `Staged ${trackId} environment.`,
                });
            } catch (err: any) {
                setFeedbackBanner({
                    severity: "error",
                    text: err?.message ?? "Unable to stage training track.",
                });
            } finally {
                setBusyAction(false);
            }
        }
    };

    const handleSelectTrack = async (trackId: SandboxTrackId, skipConfirm = false) => {
        if (trackId === selectedTrack) {
            setPendingTrackSwitch(null);
            return;
        }
        const needsLaneRestageConfirm =
            !refresherMode &&
            !skipConfirm &&
            isLaneStagingTrack(trackId) &&
            status.activeTrack !== trackId;
        if (needsLaneRestageConfirm) {
            setPendingTrackSwitch(trackId);
            return;
        }
        await executeTrackSwitch(trackId);
    };

    const handleRestageCurrentTrack = async () => {
        setBusyAction(true);
        setFeedbackBanner(null);
        try {
            const updated = await stageSandboxTrack(selectedTrack);
            onStatusUpdated(updated);
            if (updated.verification) {
                setInteractions((prev) => {
                    const next: TrainingSessionInteractions = {
                        ...prev,
                        baselineOperatorAdjudicatedCount: updated.verification?.operatorAdjudicatedCount ?? 0,
                        baselineAdjudicatedWithEvidenceCount: updated.verification?.adjudicatedWithEvidenceCount ?? 0,
                        baselineAdjudicatedWithVehicleIdCount: updated.verification?.adjudicatedWithVehicleIdCount ?? 0,
                        baselineGeneratedReportCount: updated.verification?.generatedReportCount ?? 0,
                    };
                    saveTrainingInteractions(next);
                    return next;
                });
            }
            dispatchSandboxRefreshEvents({ lanes: true, telemetry: true, events: true, resetForSandboxInjection: true });
            setTimeout(() => {
                dispatchSandboxRefreshEvents({ lanes: true, telemetry: true, events: true, resetForSandboxInjection: true });
                onRefreshRequested();
            }, 1_200);
            setFeedbackBanner({
                severity: "success",
                text: updated.stageStatusMessage ?? "Track environment reset.",
            });
        } catch (err: any) {
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Unable to reset track.",
            });
        } finally {
            setBusyAction(false);
        }
    };

    const handleInject = async (scenario: SandboxScenarioId, laneSlot: 1 | 2 = 1) => {
        transitPollCleanupRef.current?.();
        transitPollCleanupRef.current = null;
        setBusyAction(true);
        setFeedbackBanner(null);

        const baselineTotal = verification.totalOccupancies;
        try {
            const res = await injectSandboxScenario(scenario, laneSlot);
            recordInteraction({ type: "scenario-injected", scenario });

            if (scenario === "stage_webrelay_demo") {
                if (splitAdminOpen) onToggleSplitAdmin(false);
                if (activePathname !== undefined && normalizeViewerRoute(activePathname) !== "/health") {
                    recordInteraction({ type: "route-visited", route: "/health" });
                    onNavigateRoute("/health");
                }
                dispatchSandboxRefreshEvents({ lanes: true, telemetry: true });
                onRefreshRequested();
                setTimeout(() => {
                    dispatchSandboxRefreshEvents({ lanes: true, telemetry: true });
                    onRefreshRequested();
                }, 700);
                setFeedbackBanner({
                    severity: "success",
                    text: `${res.message} Click 'Lights & Sound' on DemoLane01 to test coil modes and pulses.`,
                });
                return;
            }

            const isInstantFaultControl =
                scenario === "fault_gamma_high" ||
                scenario === "fault_tamper" ||
                scenario === "clear_faults";

            if (isInstantFaultControl) {
                if (splitAdminOpen) onToggleSplitAdmin(false);
                if (
                    activePathname !== undefined &&
                    normalizeViewerRoute(activePathname) !== "/health" &&
                    normalizeViewerRoute(activePathname) !== "/"
                ) {
                    recordInteraction({ type: "route-visited", route: "/health" });
                    onNavigateRoute("/health");
                }
                const faultExplain =
                    scenario === "fault_gamma_high"
                        ? "Injected Fault - Gamma High (GH) on DemoLane01 — observe the red 'Fault - Gamma High' badge on Status of Health (/health) and Dashboard (/)."
                        : scenario === "fault_tamper"
                            ? "Injected Tamper Alarm (TT) on DemoLane01 — observe the red 'Tamper: Active' badge on Status of Health (/health)."
                            : "Cleared faults and tamper state (TC + GB/NB) on DemoLane01 — lane restored to Online.";
                setFeedbackBanner({
                    severity: scenario === "clear_faults" ? "success" : "info",
                    text: faultExplain,
                });
                for (const delayMs of [250, 950]) {
                    setTimeout(() => {
                        dispatchSandboxRefreshEvents({ telemetry: true });
                        onRefreshRequested();
                    }, delayMs);
                }
                return;
            }

            // Occupancy transit scenario: navigate immediately to the page where the resulting row appears!
            if (splitAdminOpen) onToggleSplitAdmin(false);
            const requiresEventLog =
                scenario === "norm_eml" ||
                scenario === "extended_occupancy" ||
                scenario === "clean_pass";
            const currentNorm = normalizeViewerRoute(activePathname);
            if (activePathname !== undefined) {
                if (requiresEventLog && currentNorm !== "/event-log") {
                    recordInteraction({ type: "route-visited", route: "/event-log" });
                    onNavigateRoute("/event-log");
                } else if (!requiresEventLog && currentNorm !== "/" && currentNorm !== "/event-log" && currentNorm !== "/lane-view") {
                    navigateForLab(activeLab);
                }
            }

            const inFlightText =
                scenario === "norm_eml"
                    ? "Simulating ~4s balanced 4-panel NORM cargo transit on DemoLane01 — opening Events (/event-log) where EML auto-adjudicates Code 9999..."
                    : scenario === "extended_occupancy"
                        ? "Simulating ~10s stalled vehicle hold on DemoLane01 — Fault - Extended Occupancy fires at 8s, then exits into Events (/event-log) as Code 9998..."
                        : scenario === "clean_pass"
                            ? "Simulating ~4s non-alarm Clean Pass on DemoLane01 — opening Events (/event-log)..."
                            : scenario === "neutron_alarm"
                                ? "Simulating ~4s Neutron Alarm transit on DemoLane01 — watch EML refuse auto-release..."
                                : scenario === "medical_pass"
                                    ? "Simulating ~4s medical isotope passenger transit (Tc-99m / I-131) on DemoLane01 — watch the localized gamma spike appear on Dashboard..."
                                    : "Simulating ~4s alarm transit on DemoLane01 — watch the lane pulse red as radiation counts spike...";

            const completionText =
                scenario === "norm_eml"
                    ? "Distributed NORM pass complete! Auto-adjudicated at t=0 as 'Code 9999: EML Non-Threat' — shown at row #1 of Events (/event-log) and intentionally suppressed from the Dashboard (/) active alarm queue."
                    : scenario === "extended_occupancy"
                        ? "Extended Hold complete! Auto-adjudicated on exit as 'Code 9998: Extended Occupancy Gamma Alarm' — shown at row #1 of Events (/event-log) and suppressed from the Dashboard (/) active alarm queue."
                        : scenario === "clean_pass"
                            ? "Clean Pass complete! Recorded at row #1 of Events (/event-log) with Status 'None' (routine non-alarm traffic never enters the Dashboard alarm queue)."
                            : scenario === "neutron_alarm"
                                ? "Neutron Alarm recorded at row #1 (Unadjudicated)! Notice EML refused to auto-release it — Neutron triggers always demand human secondary inspection."
                                : scenario === "medical_pass"
                                    ? "Medical isotope pass recorded at row #1 on DemoLane01! Open the bold alarm row, check the Organization SOP Playbook, and adjudicate as Code 3: Medical Isotope Found."
                                    : "New Alarm recorded at row #1 on DemoLane01! Click the bold alarm row in the table to inspect its 5 camera frames and submit an adjudication.";

            setTransitInProgress(true);
            setFeedbackBanner({ severity: "info", text: inFlightText });
            setTimeout(() => {
                dispatchSandboxRefreshEvents({ telemetry: true });
            }, 600);

            const startedMs = Date.now();
            const maxWaitMs = scenario === "extended_occupancy" ? 14_500 : 7_800;
            const minTransitMs = scenario === "extended_occupancy" ? 8_500 : 2_200;
            let finished = false;
            let followUpTimer: ReturnType<typeof setTimeout> | null = null;

            const finishTransit = (finalStatus?: SandboxActiveStatus) => {
                if (finished) return;
                finished = true;
                clearInterval(pollTimer);
                setTransitInProgress(false);
                if (finalStatus?.sandboxMode) {
                    onStatusUpdated(finalStatus);
                } else {
                    onRefreshRequested();
                }
                dispatchSandboxRefreshEvents({
                    telemetry: true,
                    events: true,
                    resetForSandboxInjection: true,
                });
                setFeedbackBanner({ severity: "success", text: completionText });
                setLiveAnnouncement(completionText);
                followUpTimer = setTimeout(() => {
                    dispatchSandboxRefreshEvents({
                        telemetry: true,
                        events: true,
                        resetForSandboxInjection: true,
                    });
                    onRefreshRequested();
                }, 1_100);
            };

            const pollTimer = setInterval(() => {
                const elapsed = Date.now() - startedMs;
                fetchSandboxActiveStatus()
                    .then((polled) => {
                        if (finished) return;
                        if (!polled.sandboxMode) {
                            if (elapsed >= maxWaitMs) {
                                finishTransit();
                            }
                            return;
                        }
                        onStatusUpdated(polled);
                        const nextTotal = polled.verification?.totalOccupancies ?? 0;
                        const transitSettled =
                            elapsed >= minTransitMs &&
                            !polled.busyOccupancy &&
                            (nextTotal > baselineTotal || elapsed >= maxWaitMs);
                        if (transitSettled || elapsed >= maxWaitMs) {
                            finishTransit(polled);
                        }
                    })
                    .catch(() => {
                        if (!finished && elapsed >= maxWaitMs) {
                            finishTransit();
                        }
                    });
            }, 650);

            transitPollCleanupRef.current = () => {
                finished = true;
                clearInterval(pollTimer);
                if (followUpTimer) clearTimeout(followUpTimer);
            };
        } catch (err: any) {
            setTransitInProgress(false);
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Practice event injection failed.",
            });
        } finally {
            setBusyAction(false);
        }
    };

    const handleToggleManualDone = (labId: string) => {
        setCompletedLabsMap((prev) => {
            const next = { ...prev };
            if (next[labId] === "completed") {
                delete next[labId];
            } else if (next[labId] !== "verified") {
                next[labId] = "completed";
            }
            saveCompletedLabsMap(next);
            return next;
        });
    };

    const handleSpotlight = (selector?: string, spotlightId?: string) => {
        if (!selector || typeof document === "undefined") return;
        if (spotlightId) {
            recordInteraction({ type: "spotlight-used", id: spotlightId });
        }
        spotlightPollCleanupRef.current?.();
        spotlightPollCleanupRef.current = null;

        if (triggerPlatformSpotlight(selector)) {
            return;
        }

        const needsViewerPage = !selector.includes("split-admin");
        if (needsViewerPage && splitAdminOpen) {
            onToggleSplitAdmin(false);
        }
        if (
            needsViewerPage &&
            !activeLab.splitPaneAdmin &&
            (activePathname === undefined ||
                normalizeViewerRoute(activePathname) !== normalizeViewerRoute(activeLab.route))
        ) {
            navigateForLab(activeLab);
        }

        let attempts = 0;
        const timer = setInterval(() => {
            attempts += 1;
            if (triggerPlatformSpotlight(selector)) {
                clearInterval(timer);
                spotlightPollCleanupRef.current = null;
                return;
            }
            if (attempts >= 18) {
                clearInterval(timer);
                spotlightPollCleanupRef.current = null;
                setFeedbackBanner({
                    severity: "info",
                    text:
                        activeLab.id === "adm-5" && verification.configuredLaneCount === 0
                            ? "Click 'Stage DemoLane01 + Loopback WebRelay' below first so a lane is visible on Status of Health (/health)."
                            : `Open ${activeLab.route} so the highlighted control is visible on screen.`,
                });
            }
        }, 120);
        spotlightPollCleanupRef.current = () => clearInterval(timer);
    };

    const handleCopy = async (value: string) => {
        recordInteraction({ type: "snippet-copied", value });
        try {
            await navigator.clipboard.writeText(value);
            setFeedbackBanner({ severity: "success", text: `${ui.copiedNotice}: ${value}` });
        } catch {
            setFeedbackBanner({ severity: "info", text: value });
        }
    };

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

    const handleDownloadCertificate = async () => {
        setBusyAction(true);
        setFeedbackBanner(null);
        try {
            const submissions: CompletedLabSubmission[] = effectiveLabs.filter(isLabDone).map((lab) => ({
                trackId: lab.trackId,
                labId: lab.badge,
                title: stripMarkdownAndIconTokens(lab.title),
                status: isLabVerified(lab) ? "verified" : "completed",
            }));
            await downloadTrainingCertificatePdf(traineeName, submissions);
            setFeedbackBanner({
                severity: "success",
                text: ui.certificateSuccessNotice,
            });
        } catch (err: any) {
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Failed generating PDF completion record.",
            });
        } finally {
            setBusyAction(false);
        }
    };

    return (
        <aside
            className="oscar-training-coach-aside"
            data-color-scheme={theme.palette.mode}
            aria-label={refresherMode ? ui.walkthroughButtonLabel : ui.coachButtonLabel}
            data-testid="training-coach-dock"
        >
            <div className="oscar-sr-only" role="status" aria-live="polite">
                {liveAnnouncement}
            </div>

            {/* Header */}
            <Box
                sx={{
                    px: 1.75,
                    py: 1.25,
                    bgcolor: "#0f172a",
                    color: "#f8fafc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    minInlineSize: 0,
                }}
            >
                <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{
                        alignItems: "center",
                        minInlineSize: 0
                    }}>
                    <SchoolRoundedIcon sx={{ color: "#fbbf24", flexShrink: 0 }} fontSize="small" />
                    <Typography variant="subtitle2" noWrap sx={{
                        fontWeight: 700
                    }}>
                        {refresherMode ? ui.walkthroughButtonLabel : ui.coachButtonLabel}
                    </Typography>
                    {refresherMode && (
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
                        label={`${completedInTrackCount}/${trackLabs.length}`}
                        sx={{
                            height: 20,
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            bgcolor: "rgba(251, 191, 36, 0.2)",
                            color: "#fde68a",
                        }}
                    />
                </Stack>
                <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{
                        alignItems: "center",
                        flexShrink: 0
                    }}>
                    {!showWelcomePrimer && (
                        <Tooltip title={ui.welcomeReopenBtn}>
                            <IconButton
                                size="small"
                                sx={{ color: "#fde68a" }}
                                aria-label={ui.welcomeReopenBtn}
                                onClick={() => setWelcomeForcedOpen(true)}
                                data-testid="training-welcome-reopen-btn"
                            >
                                <TipsAndUpdatesRoundedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                    {!refresherMode && (
                        <Tooltip title={ui.resetTrackLabel}>
                            <span>
                                <IconButton
                                    size="small"
                                    sx={{ color: "#e2e8f0" }}
                                    aria-label={ui.resetTrackLabel}
                                    disabled={busyAction}
                                    onClick={handleRestageCurrentTrack}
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

            {(busyAction || transitInProgress || hostBusy || hostStarting || academyBusy !== null || status.stagingInProgress || status.busyOccupancy) && (
                <LinearProgress color="warning" />
            )}

            {/* Scrollable Body (overscroll-behavior: contain; scrollbar-gutter: stable) */}
            <div className="oscar-training-coach-scroll">
                {refresherMode ? (
                    <details
                        className="oscar-coach-orientation"
                        open
                        data-testid="coach-refresher-orientation"
                    >
                        <summary className="oscar-coach-summary">
                            <span>{ui.refresherOrientationSummary}</span>
                        </summary>
                        <div className="oscar-coach-accordion-body">
                            <Typography
                                variant="body2"
                                sx={{ fontSize: "0.79rem", lineHeight: 1.4, mb: 1, color: "text.primary" }}
                            >
                                {ui.refresherSafeNote}
                            </Typography>
                            <Box
                                sx={{
                                    p: 1.1,
                                    borderRadius: 1.5,
                                    bgcolor: "background.paper",
                                    border: "1px solid",
                                    borderColor: isDark ? "#b45309" : "#fcd34d",
                                }}
                                data-testid="coach-sandbox-launcher"
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 700,
                                        display: "block",
                                        color: isDark ? "#fde68a" : "#92400e",
                                        mb: 0.5
                                    }}>
                                    {ui.practiceCardTitle}
                                </Typography>
                                <Box component="ul" sx={{ m: 0, pl: 2, mb: 1 }}>
                                    <Typography
                                        component="li"
                                        variant="caption"
                                        sx={{ display: "list-item", lineHeight: 1.38, mb: 0.4, color: "text.secondary" }}
                                    >
                                        {ui.practiceIsolationBullet}
                                    </Typography>
                                    <Typography
                                        component="li"
                                        variant="caption"
                                        sx={{ display: "list-item", lineHeight: 1.38, mb: 0.4, color: "text.secondary" }}
                                    >
                                        {ui.practiceShutdownBullet(sandboxTtl)}
                                    </Typography>
                                    <Typography
                                        component="li"
                                        variant="caption"
                                        sx={{ display: "list-item", lineHeight: 1.38, color: "text.secondary" }}
                                    >
                                        {ui.practiceSignInBullet}
                                    </Typography>
                                </Box>

                                <Typography
                                    variant="caption"
                                    data-testid="coach-sandbox-host-status"
                                    sx={{
                                        fontWeight: 700,
                                        display: "block",
                                        mb: 0.75,

                                        color: hostStatus?.sandboxRunning
                                            ? (isDark ? "#4ade80" : "#15803d")
                                            : "text.secondary"
                                    }}>
                                    {hostStatus?.sandboxRunning
                                        ? ui.practiceRunningStatus(
                                              hostShutdownSummary.durationText,
                                              hostShutdownSummary.expiresTimeText,
                                          )
                                        : ui.practiceStoppedStatus(sandboxTtl)}
                                </Typography>

                                {hostStatus?.sandboxRunning ? (
                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                        flexWrap: "wrap"
                                    }}>
                                        <Button
                                            component="a"
                                            href={sandboxUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            size="small"
                                            variant="contained"
                                            color="success"
                                            endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                                            data-testid="coach-sandbox-open-btn"
                                            sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.76rem" }}
                                        >
                                            {ui.openPracticeBtn(launchTarget.badgeLabel)}
                                        </Button>
                                        {hostStatus.agentActive && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="warning"
                                                disabled={hostBusy || pendingHostAction?.action === "extend"}
                                                startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                                onClick={() => handleHostAction("extend")}
                                                data-testid="coach-sandbox-extend-btn"
                                                sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                            >
                                                {pendingHostAction?.action === "extend"
                                                    ? ui.extendingSandboxBtn
                                                    : ui.extendSandboxBtn}
                                            </Button>
                                        )}
                                        {hostStatus.canStopOrReset && (
                                            <>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    disabled={hostBusy}
                                                    startIcon={<RestartAltRoundedIcon fontSize="small" />}
                                                    onClick={() => handleHostAction("reset")}
                                                    data-testid="coach-sandbox-reset-btn"
                                                    sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                                >
                                                    {ui.resetSandboxBtn}
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    color="error"
                                                    disabled={hostBusy}
                                                    startIcon={<StopCircleOutlinedIcon fontSize="small" />}
                                                    onClick={() => handleHostAction("stop")}
                                                    data-testid="coach-sandbox-stop-btn"
                                                    sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                                >
                                                    {ui.stopSandboxBtn}
                                                </Button>
                                            </>
                                        )}
                                    </Stack>
                                ) : hostStatus?.agentActive ? (
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="warning"
                                        disabled={hostBusy || hostStarting}
                                        startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                        onClick={() => handleHostAction("start")}
                                        data-testid="coach-sandbox-launch-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.76rem" }}
                                    >
                                        {hostStarting
                                            ? ui.startingPracticeBtn
                                            : ui.launchPracticeBtn(launchTarget.badgeLabel)}
                                    </Button>
                                ) : (
                                    <Typography
                                        variant="caption"
                                        data-testid="coach-sandbox-bridge-hint"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block",
                                            lineHeight: 1.35
                                        }}>
                                        {renderInlineCode(ui.practiceBridgeHint)}
                                    </Typography>
                                )}
                            </Box>
                        </div>
                    </details>
                ) : isAcademyMode ? (
                    <Alert
                        severity="success"
                        data-testid="coach-sandbox-session-banner"
                        sx={{
                            mb: 1.25,
                            py: 0.5,
                            "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                        }}
                    >
                        <Stack spacing={0.75} sx={{
                            alignItems: "flex-start"
                        }}>
                            <Box sx={{ fontWeight: 700 }}>
                                {ui.academySessionNotice(status.academyOwner)}
                            </Box>
                            <Box>
                                {ui.academySessionLimitsLine(
                                    status.idleTtlMinutes,
                                    activeShutdownSummary.durationText,
                                    activeShutdownSummary.expiresTimeText,
                                )}
                            </Box>
                            {(academyControlBase || status.canExtend === true) && (
                                <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                    flexWrap: "wrap"
                                }}>
                                    {academyControlBase && (
                                        <>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="warning"
                                                disabled={academyBusy !== null}
                                                startIcon={<RestartAltRoundedIcon fontSize="small" />}
                                                onClick={() => setAcademyConfirmAction("reset")}
                                                data-testid="academy-reset-session-btn"
                                                sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                            >
                                                {academyBusy === "reset"
                                                    ? ui.academyResettingSessionBtn
                                                    : ui.academyResetSessionBtn}
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="error"
                                                disabled={academyBusy !== null}
                                                startIcon={<PowerSettingsNewRoundedIcon fontSize="small" />}
                                                onClick={() => setAcademyConfirmAction("end")}
                                                data-testid="academy-end-session-btn"
                                                sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                            >
                                                {academyBusy === "end"
                                                    ? ui.academyEndingSessionBtn
                                                    : ui.academyEndSessionBtn}
                                            </Button>
                                        </>
                                    )}
                                    {status.canExtend === true && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="warning"
                                            disabled={hostBusy || pendingHostAction?.action === "extend"}
                                            startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                            onClick={() => handleHostAction("extend")}
                                            data-testid="training-sandbox-extend-btn"
                                            sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                        >
                                            {pendingHostAction?.action === "extend"
                                                ? ui.extendingSandboxBtn
                                                : ui.extendSandboxBtn}
                                        </Button>
                                    )}
                                </Stack>
                            )}
                            {academyControlBase && academyConfirmAction !== null && (
                                <Box
                                    data-testid="academy-confirm-bar"
                                    sx={{
                                        width: "100%",
                                        p: 0.9,
                                        borderRadius: 1,
                                        bgcolor: "background.paper",
                                        border: "1px solid",
                                        borderColor: academyConfirmAction === "end" ? "error.main" : "warning.main",
                                    }}
                                >
                                    <Typography
                                        variant="caption"
                                        sx={{ display: "block", mb: 0.6, fontWeight: 600, color: "text.primary", lineHeight: 1.35 }}
                                    >
                                        {academyConfirmAction === "reset"
                                            ? ui.academyResetConfirmPrompt
                                            : ui.academyEndConfirmPrompt}
                                    </Typography>
                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                        flexWrap: "wrap"
                                    }}>
                                        <Button
                                            size="small"
                                            variant="contained"
                                            color={academyConfirmAction === "end" ? "error" : "warning"}
                                            disabled={academyBusy !== null}
                                            onClick={() => handleAcademySessionAction(academyConfirmAction)}
                                            data-testid="academy-confirm-action-btn"
                                            sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.73rem", py: 0.2 }}
                                        >
                                            {academyConfirmAction === "reset"
                                                ? ui.academyResetConfirmBtn
                                                : ui.academyEndConfirmBtn}
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="inherit"
                                            disabled={academyBusy !== null}
                                            onClick={() => setAcademyConfirmAction(null)}
                                            data-testid="academy-cancel-action-btn"
                                            sx={{ textTransform: "none", fontSize: "0.73rem", py: 0.2 }}
                                        >
                                            {ui.academyCancelActionBtn}
                                        </Button>
                                    </Stack>
                                </Box>
                            )}
                        </Stack>
                    </Alert>
                ) : (
                    <>
                        <Alert
                            severity="warning"
                            data-testid="coach-sandbox-session-banner"
                            sx={{
                                mb: 1.25,
                                py: 0.5,
                                "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                            }}
                        >
                            <Stack spacing={0.75} sx={{
                                alignItems: "flex-start"
                            }}>
                                <Box>
                                    {ui.activeSandboxShutdownBanner(
                                        activeShutdownSummary.durationText,
                                        activeShutdownSummary.expiresTimeText,
                                    )}
                                </Box>
                                {status.canExtend && (
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="warning"
                                        disabled={hostBusy || pendingHostAction?.action === "extend"}
                                        startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                        onClick={() => handleHostAction("extend")}
                                        data-testid="training-sandbox-extend-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                    >
                                        {pendingHostAction?.action === "extend"
                                            ? ui.extendingSandboxBtn
                                            : ui.extendSandboxBtn}
                                    </Button>
                                )}
                            </Stack>
                        </Alert>
                        {sharedMultiBrowser && presence && (
                            <Alert
                                severity="warning"
                                data-testid="coach-shared-presence-alert"
                                sx={{
                                    mb: 1.25,
                                    py: 0.5,
                                    "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                                }}
                            >
                                <Box sx={{ fontWeight: 700, mb: 0.25 }}>
                                    {presence.activeUsers >= 2
                                        ? ui.sharedPresenceAlertTitleWithUsers(
                                              presence.activeBrowsers,
                                              presence.activeUsers,
                                          )
                                        : ui.sharedPresenceAlertTitle(presence.activeBrowsers)}
                                </Box>
                                {participantSummary && (
                                    <Box sx={{ mb: 0.25 }}>
                                        {ui.sharedPresenceParticipantsLine(participantSummary)}
                                    </Box>
                                )}
                                <Box>{ui.sharedPresenceImpactNotice}</Box>
                            </Alert>
                        )}
                    </>
                )}

                {/* 30-Second Welcome Primer & Role Picker */}
                {showWelcomePrimer && (
                    <section
                        className="oscar-coach-welcome-card"
                        aria-label={ui.welcomeTitle}
                        data-testid="training-welcome-primer"
                    >
                        <Stack
                            direction="row"
                            spacing={1}
                            sx={{
                                justifyContent: "space-between",
                                alignItems: "center"
                            }}>
                            <Stack
                                direction="row"
                                spacing={0.75}
                                sx={{
                                    alignItems: "center",
                                    minInlineSize: 0
                                }}>
                                <TipsAndUpdatesRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 800,
                                        fontSize: "0.78rem",
                                        lineHeight: 1.25
                                    }}>
                                    {ui.welcomeTitle}
                                </Typography>
                            </Stack>
                            <Button
                                type="button"
                                size="small"
                                variant="text"
                                onClick={handleDismissWelcome}
                                data-testid="training-welcome-dismiss-btn"
                                sx={{ textTransform: "none", fontSize: "0.72rem", minHeight: 24, py: 0, px: 0.5, flexShrink: 0 }}
                            >
                                {ui.welcomeDismissBtn}
                            </Button>
                        </Stack>
                        <div className="oscar-coach-welcome-steps">
                            <div className="oscar-coach-welcome-step">
                                <span className="oscar-coach-welcome-step-num" aria-hidden="true">1</span>
                                <Box sx={{ minInlineSize: 0 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            display: "block",
                                            lineHeight: 1.25
                                        }}>
                                        {ui.welcomeStep1Title}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block",
                                            lineHeight: 1.32
                                        }}>
                                        {ui.welcomeStep1Desc}
                                    </Typography>
                                </Box>
                            </div>
                            <div className="oscar-coach-welcome-step">
                                <span className="oscar-coach-welcome-step-num" aria-hidden="true">2</span>
                                <Box sx={{ minInlineSize: 0 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            display: "block",
                                            lineHeight: 1.25
                                        }}>
                                        {ui.welcomeStep2Title}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block",
                                            lineHeight: 1.32
                                        }}>
                                        {ui.welcomeStep2Desc}
                                    </Typography>
                                </Box>
                            </div>
                            <div className="oscar-coach-welcome-step">
                                <span className="oscar-coach-welcome-step-num" aria-hidden="true">3</span>
                                <Box sx={{ minInlineSize: 0 }}>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 700,
                                            display: "block",
                                            lineHeight: 1.25
                                        }}>
                                        {ui.welcomeStep3Title}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block",
                                            lineHeight: 1.32
                                        }}>
                                        {ui.welcomeStep3Desc}
                                    </Typography>
                                </Box>
                            </div>
                        </div>
                        <Typography
                            variant="caption"
                            sx={{
                                fontWeight: 700,
                                color: "text.secondary",
                                display: "block",
                                mb: 0.6
                            }}>
                            {ui.welcomePickTrackLabel}
                        </Typography>
                        <div className="oscar-coach-track-grid" style={{ marginBlockEnd: 0 }}>
                            {effectiveTracks.map((track) => {
                                const count = effectiveLabs.filter((l) => l.trackId === track.id).length;
                                return (
                                    <Button
                                        key={`welcome-${track.id}`}
                                        type="button"
                                        size="small"
                                        variant={track.id === selectedTrack ? "contained" : "outlined"}
                                        color={track.id === selectedTrack ? "primary" : "inherit"}
                                        disabled={busyAction}
                                        onClick={() => {
                                            handleDismissWelcome();
                                            void handleSelectTrack(track.id);
                                        }}
                                        data-testid={`training-welcome-pick-${track.id}`}
                                        sx={{
                                            textTransform: "none",
                                            fontSize: "0.73rem",
                                            px: 0.75,
                                            py: 0.4,
                                            justifyContent: "space-between",
                                            minInlineSize: 0,
                                        }}
                                    >
                                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {track.shortLabel[locale] ?? track.shortLabel.en}
                                        </span>
                                        <span style={{ opacity: 0.78, marginInlineStart: 4, flexShrink: 0 }}>({count})</span>
                                    </Button>
                                );
                            })}
                        </div>
                    </section>
                )}

                {effectiveCurriculum.isCustomized && (
                    <div className="oscar-coach-flow-badge-row">
                        <span
                            className="oscar-coach-flow-badge"
                            data-testid="training-flow-customized-badge"
                        >
                            <TuneRoundedIcon sx={{ fontSize: 14, flexShrink: 0 }} aria-hidden="true" />
                            <span>{siteFlowSummaryLabel}</span>
                        </span>
                    </div>
                )}

                {/* 4-Track Role & Optional Specialty Switcher */}
                <div className="oscar-coach-track-grid">
                    {effectiveTracks.map((track) => {
                        const selected = track.id === selectedTrack;
                        const labsInTrack = effectiveLabs.filter((l) => l.trackId === track.id);
                        const doneInTrack = labsInTrack.filter(isLabDone).length;
                        return (
                            <Button
                                key={track.id}
                                variant={selected ? "contained" : "outlined"}
                                size="small"
                                color={selected ? "primary" : "inherit"}
                                disabled={busyAction}
                                onClick={() => void handleSelectTrack(track.id)}
                                data-testid={`training-track-btn-${track.id}`}
                                sx={{
                                    minInlineSize: 0,
                                    textTransform: "none",
                                    fontSize: "0.74rem",
                                    px: 0.75,
                                    py: 0.5,
                                    fontWeight: selected ? 700 : 500,
                                    justifyContent: "space-between",
                                }}
                            >
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {track.shortLabel[locale] ?? track.shortLabel.en}
                                </span>
                                <span style={{ fontSize: "0.68rem", opacity: 0.85, marginInlineStart: 4, flexShrink: 0 }}>
                                    {doneInTrack}/{labsInTrack.length}
                                </span>
                            </Button>
                        );
                    })}
                </div>

                {pendingTrackSwitch && (() => {
                    const targetTrack = effectiveTracks.find((t) => t.id === pendingTrackSwitch);
                    const targetLabel = targetTrack?.shortLabel[locale] ?? targetTrack?.shortLabel.en ?? pendingTrackSwitch;
                    return (
                        <div className="oscar-coach-track-confirm" data-testid="training-track-switch-confirm">
                            <Typography variant="caption" sx={{ display: "block", fontWeight: 600, mb: 0.75, lineHeight: 1.38 }}>
                                {ui.trackSwitchConfirmPrompt(targetLabel)}
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="contained"
                                    color="warning"
                                    disabled={busyAction}
                                    onClick={() => void executeTrackSwitch(pendingTrackSwitch)}
                                    data-testid="training-track-switch-confirm-btn"
                                    sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.73rem", py: 0.25 }}
                                >
                                    {ui.trackSwitchConfirmBtn}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="inherit"
                                    disabled={busyAction}
                                    onClick={() => setPendingTrackSwitch(null)}
                                    data-testid="training-track-switch-cancel-btn"
                                    sx={{ textTransform: "none", fontSize: "0.73rem", py: 0.25 }}
                                >
                                    {ui.academyCancelActionBtn}
                                </Button>
                            </Stack>
                        </div>
                    );
                })()}

                <Typography
                    variant="caption"
                    sx={{
                        color: "text.secondary",
                        display: "block",
                        mb: 0.9,
                        lineHeight: 1.38
                    }}>
                    {renderInlineCode(activeTrackDef.subtitle[locale] ?? activeTrackDef.subtitle.en)}
                </Typography>

                <div className="oscar-coach-role-scope" data-testid="training-track-role-scope">
                    {renderInlineCode(
                        isAcademyMode
                            ? (activeTrackDef.roleScope[locale] ?? activeTrackDef.roleScope.en).replace(
                                  /[^.!?\n]*:8444[^.!?\n]*[.!?]?/g,
                                  ui.academyZeroProdImpactNote,
                              )
                            : (activeTrackDef.roleScope[locale] ?? activeTrackDef.roleScope.en),
                    )}
                </div>

                {/* Semantic Native Track & Overall Progress Bar */}
                <div className="oscar-coach-progress-wrap" data-testid="training-track-progress">
                    <div className="oscar-coach-progress-meta">
                        <span id={trackProgressLabelId}>
                            {ui.trackProgressLabel(completedInTrackCount, trackLabs.length)}
                        </span>
                        <span>{ui.overallProgressLabel(completedOverallCount, effectiveLabs.length)}</span>
                    </div>
                    <progress
                        className="oscar-coach-progress"
                        value={completedInTrackCount}
                        max={Math.max(trackLabs.length, 1)}
                        aria-labelledby={trackProgressLabelId}
                    />
                </div>

                {/* Lab Pills within Track */}
                <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    sx={{
                        flexWrap: "wrap",
                        mb: 1.5
                    }}>
                    {trackLabs.map((lab) => {
                        const active = lab.id === activeLab.id;
                        const verified = isLabVerified(lab);
                        const done = isLabDone(lab);
                        return (
                            <Chip
                                key={lab.id}
                                clickable
                                size="small"
                                icon={done ? <CheckCircleRoundedIcon fontSize="small" /> : undefined}
                                label={`${lab.badge} ${lab.chipLabel}`}
                                color={active ? "primary" : verified ? "success" : done ? "info" : "default"}
                                variant={active ? "filled" : "outlined"}
                                onClick={() => activateLabAndSyncRoute(lab)}
                                data-testid={`training-lab-chip-${lab.id}`}
                                sx={{ fontWeight: active ? 700 : 500, minHeight: 26 }}
                            />
                        );
                    })}
                </Stack>

                {feedbackBanner && (
                    <Alert
                        severity={feedbackBanner.severity}
                        onClose={() => setFeedbackBanner(null)}
                        sx={{ mb: 1.25, py: 0.25, "& .MuiAlert-message": { fontSize: "0.78rem" } }}
                    >
                        {feedbackBanner.text}
                    </Alert>
                )}

                {/* Active Lab Header Card */}
                <Box
                    data-testid="training-active-lab-card"
                    sx={{
                        p: 1.25,
                        mb: 1.25,
                        borderRadius: 2,
                        bgcolor: isDark ? "#1e293b" : "#ffffff",
                        border: "1px solid",
                        borderColor: isDark ? "#334155" : "#cbd5e1",
                        minInlineSize: 0,
                    }}
                >
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                            justifyContent: "space-between",
                            alignItems: "center",
                            mb: 0.5
                        }}>
                        <Stack
                            direction="row"
                            spacing={0.5}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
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
                            icon={isLabDone(activeLab) ? <CheckCircleRoundedIcon fontSize="small" /> : undefined}
                            label={
                                isLabVerified(activeLab)
                                    ? ui.verifiedBadgeLabel
                                    : isLabDone(activeLab)
                                        ? ui.completedBadgeLabel
                                        : ui.pendingBadgeLabel
                            }
                            color={isLabVerified(activeLab) ? "success" : isLabDone(activeLab) ? "info" : "warning"}
                            variant={isLabDone(activeLab) ? "filled" : "outlined"}
                            data-testid="training-active-lab-status"
                            sx={{ height: 22, fontWeight: 600 }}
                        />
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={0.75}
                        sx={{
                            alignItems: "center",
                            mb: 0.75
                        }}>
                        {activeLab.pageIconKey && (
                            <PlatformIconBadge iconKey={activeLab.pageIconKey} size="card" />
                        )}
                        <Typography
                            variant="subtitle1"
                            sx={{
                                fontWeight: 700,
                                lineHeight: 1.28
                            }}>
                            {renderInlineCode(activeLab.title)}
                        </Typography>
                    </Stack>

                    {activeLab.siteNote && (
                        <div
                            className="oscar-coach-site-note"
                            role="note"
                            data-testid="training-lab-site-note"
                        >
                            <div className="oscar-coach-site-note-heading">
                                <PolicyRoundedIcon sx={{ fontSize: 15, flexShrink: 0 }} aria-hidden="true" />
                                <span>
                                    {ui.siteProcedureNoteHeading} · {activeSop.pack.organizationName}
                                </span>
                            </div>
                            <p className="oscar-coach-site-note-body">{activeLab.siteNote}</p>
                        </div>
                    )}

                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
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
                                    navigateForLab(activeLab);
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
                                    onClick={() => handleSpotlight(sp.selector, sp.id)}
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
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    flexWrap: "wrap",
                                    mb: 1
                                }}>
                                {activeLab.injectActions.map((act) => (
                                    <Button
                                        key={act.scenario}
                                        size="small"
                                        variant="contained"
                                        color="warning"
                                        disabled={busyAction}
                                        startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                        onClick={() => handleInject(act.scenario, act.laneSlot ?? 1)}
                                        data-testid={`training-inject-${act.scenario}`}
                                        sx={{ textTransform: "none", fontSize: "0.76rem" }}
                                    >
                                        {act.label}
                                    </Button>
                                ))}
                            </Stack>
                        )}

                        {!refresherMode && activeLab.sampleFiles && activeLab.sampleFiles.length > 0 && (
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    flexWrap: "wrap",
                                    mb: 1
                                }}>
                                {activeLab.sampleFiles.map((sample) => (
                                    <Button
                                        key={sample.fileName}
                                        component="a"
                                        href={buildSandboxSampleDownloadUrl(sample.fileName)}
                                        download={sample.fileName}
                                        onClick={() =>
                                            recordInteraction({ type: "sample-downloaded", fileName: sample.fileName })
                                        }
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
                                    sx={{
                                        color: "text.secondary",
                                        display: "block",
                                        mb: 1,
                                        fontStyle: "italic"
                                    }}>
                                    {ui.refresherSimulationNote}
                                </Typography>
                            )}

                        {activeLab.copySnippets && activeLab.copySnippets.length > 0 && (
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    flexWrap: "wrap",
                                    mb: 1
                                }}>
                                {activeLab.copySnippets.map((snip) => (
                                    <Button
                                        key={snip.label}
                                        size="small"
                                        variant="outlined"
                                        color="inherit"
                                        startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                        onClick={() => handleCopy(snip.value)}
                                        sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                    >
                                        <span>{snip.label}:&nbsp;</span>
                                        <code className="oscar-coach-code">{snip.value}</code>
                                    </Button>
                                ))}
                            </Stack>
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
                                bgcolor: isLabVerified(activeLab)
                                    ? (isDark ? "rgba(16, 185, 129, 0.14)" : "#ecfdf5")
                                    : (isDark ? "#162033" : "#f8fafc"),
                                border: "1px solid",
                                borderColor: isLabVerified(activeLab)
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
                                sx={{
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    flexWrap: "wrap",
                                    mt: 0.5
                                }}>
                                {!isLabVerified(activeLab) ? (
                                    <Button
                                        size="small"
                                        variant="text"
                                        onClick={() => handleToggleManualDone(activeLab.id)}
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
                                        variant={isLabDone(activeLab) ? "contained" : "outlined"}
                                        color={isLabDone(activeLab) ? "primary" : "inherit"}
                                        onClick={() => activateLabAndSyncRoute(nextLabInTrack)}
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
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: "block",
                                    mb: 0.75
                                }}>
                                {videoGuide.titles[locale] ?? videoGuide.titles.en}
                            </Typography>
                            <video
                                ref={coachVideoRef}
                                key={videoGuide.slug}
                                className="oscar-coach-video"
                                width={1920}
                                height={1080}
                                controls
                                preload="none"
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

                {!refresherMode && (
                    <>
                        <Divider sx={{ my: 1.5 }} />

                        {/* 1-Page PDF Training Completion Record */}
                        <Box
                            sx={{
                                p: 1.25,
                                borderRadius: 2,
                                bgcolor: isDark ? "#1e293b" : "#ffffff",
                                border: "1px solid",
                                borderColor: isDark ? "#334155" : "#cbd5e1",
                            }}
                        >
                            <TextField
                                size="small"
                                fullWidth
                                label={ui.traineeNamePlaceholder}
                                value={traineeName}
                                onChange={(e) => {
                                    traineeNameDirtyRef.current = true;
                                    setTraineeName(e.target.value);
                                }}
                                sx={{ mb: 1 }}
                                slotProps={{
                                    htmlInput: { maxLength: 80, "data-testid": "training-trainee-name-input" }
                                }}
                            />
                            <Button
                                fullWidth
                                size="small"
                                variant="outlined"
                                startIcon={<DownloadRoundedIcon fontSize="small" />}
                                disabled={busyAction}
                                onClick={handleDownloadCertificate}
                                data-testid="training-download-certificate-btn"
                                sx={{ textTransform: "none", fontWeight: 600 }}
                            >
                                {ui.certificateButtonLabel}
                            </Button>
                        </Box>
                    </>
                )}
            </div>
        </aside>
    );
}
