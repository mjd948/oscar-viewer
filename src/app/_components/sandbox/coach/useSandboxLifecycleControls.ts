"use client";

import * as React from "react";
import {
    AcademyPoolStatus,
    computeSandboxShutdownSummary,
    dispatchSandboxRefreshEvents,
    endAcademySession,
    fetchAcademyPoolStatus,
    fetchSandboxActiveStatus,
    fetchSandboxHostStatus,
    formatSandboxParticipantList,
    gradeMysteryTriageDrill,
    injectSandboxScenario,
    isDedicatedAcademySession,
    MysteryTriageGradeResult,
    normalizeSameOriginRelativePath,
    resetAcademySession,
    resolveSandboxLaunchTarget,
    SandboxActiveStatus,
    SandboxHostStatus,
    SandboxScenarioId,
    SandboxTrackId,
    SandboxVerificationSnapshot,
    stageSandboxTrack,
    submitSandboxHostAction,
} from "@/lib/data/oscar/TrainingSandboxApi";
import { ResolvedTrainingLab, TrainingLabDefinition } from "@/lib/data/oscar/TrainingCurriculum";
import {
    clearAllTrainingSessionState,
    TrainingInteractionEventDetail,
} from "@/lib/data/oscar/training/interactions";
import { dispatchUpsStatusRefreshEvent } from "@/lib/data/oscar/UpsStatusApi";
import {
    CoachFeedbackBanner,
    isLaneStagingTrack,
    normalizeViewerRoute,
    TrainingCoachUiStrings,
} from "./useTrainingCurriculumState";

export interface PendingHostActionState {
    action: "start" | "stop" | "reset" | "extend";
    requestId?: string;
    deadlineMs: number;
}

export interface UseSandboxLifecycleControlsParams {
    status: SandboxActiveStatus;
    refresherMode: boolean;
    verification: SandboxVerificationSnapshot;
    ui: TrainingCoachUiStrings;
    activePathname?: string;
    splitAdminOpen: boolean;
    onToggleSplitAdmin: (open: boolean) => void;
    onNavigateRoute: (route: string) => void;
    onStatusUpdated: (next: SandboxActiveStatus) => void;
    onRefreshRequested: () => void;
    onAcademyRedirect?: (url: string) => void;
    selectedTrack: SandboxTrackId;
    setSelectedTrack: (trackId: SandboxTrackId) => void;
    effectiveLabs: ResolvedTrainingLab[];
    activeLab: ResolvedTrainingLab;
    recordInteraction: (detail: TrainingInteractionEventDetail) => void;
    syncBaselineFromVerification: (snap: SandboxVerificationSnapshot | undefined) => void;
    navigateForLab: (lab: TrainingLabDefinition) => void;
    activateLabAndSyncRoute: (lab: TrainingLabDefinition) => void;
    setLiveAnnouncement: (msg: string) => void;
    feedbackBanner: CoachFeedbackBanner | null;
    setFeedbackBanner: (banner: CoachFeedbackBanner | null) => void;
}

export function useSandboxLifecycleControls({
    status,
    refresherMode,
    verification,
    ui,
    activePathname,
    splitAdminOpen,
    onToggleSplitAdmin,
    onNavigateRoute,
    onStatusUpdated,
    onRefreshRequested,
    onAcademyRedirect,
    selectedTrack,
    setSelectedTrack,
    effectiveLabs,
    activeLab,
    recordInteraction,
    syncBaselineFromVerification,
    navigateForLab,
    activateLabAndSyncRoute,
    setLiveAnnouncement,
    setFeedbackBanner,
}: UseSandboxLifecycleControlsParams) {
    const [pendingTrackSwitch, setPendingTrackSwitch] = React.useState<SandboxTrackId | null>(null);
    const [busyAction, setBusyAction] = React.useState<boolean>(false);
    const [transitInProgress, setTransitInProgress] = React.useState<boolean>(false);
    const [transitCountdownSec, setTransitCountdownSec] = React.useState<number | null>(null);
    const [activeInjectScenario, setActiveInjectScenario] = React.useState<SandboxScenarioId | null>(null);
    const [mysteryTransitPending, setMysteryTransitPending] = React.useState<boolean>(false);
    const transitPollCleanupRef = React.useRef<(() => void) | null>(null);
    const [hostStatus, setHostStatus] = React.useState<SandboxHostStatus | null>(null);
    const [hostBusy, setHostBusy] = React.useState<boolean>(false);
    const [academyConfirmAction, setAcademyConfirmAction] = React.useState<"reset" | "end" | null>(null);
    const [academyBusy, setAcademyBusy] = React.useState<"reset" | "end" | null>(null);
    const [academyPoolStatus, setAcademyPoolStatus] = React.useState<AcademyPoolStatus | null>(null);
    const [activeMysteryDrillId, setActiveMysteryDrillId] = React.useState<string | null>(null);
    const [mysteryGradeResult, setMysteryGradeResult] = React.useState<MysteryTriageGradeResult | null>(null);
    const [pendingHostAction, setPendingHostAction] = React.useState<PendingHostActionState | null>(null);

    React.useEffect(() => {
        return () => {
            transitPollCleanupRef.current?.();
        };
    }, []);

    React.useEffect(() => {
        if (!transitInProgress || transitCountdownSec === null || transitCountdownSec <= 0) {
            return;
        }
        const timer = window.setInterval(() => {
            setTransitCountdownSec((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
        }, 1_000);
        return () => window.clearInterval(timer);
    }, [transitInProgress, transitCountdownSec !== null && transitCountdownSec > 0]);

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
    }, [shouldPollHost, pendingHostAction, refresherMode, onStatusUpdated, onRefreshRequested, setFeedbackBanner]);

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

    const hostShutdownSummary = React.useMemo(
        () =>
            computeSandboxShutdownSummary({
                expiresAt: hostStatus?.expiresAt,
                ttlMinutes: sandboxTtl,
            }),
        [hostStatus?.expiresAt, sandboxTtl],
    );

    const isAcademyMode = isDedicatedAcademySession(status);
    const academyControlBase = normalizeSameOriginRelativePath(status.academyControlBase);
    const presence = status.presence ?? null;
    const sharedMultiBrowser = !refresherMode && !isAcademyMode && (presence?.activeBrowsers ?? 0) >= 2;
    const participantSummary = React.useMemo(
        () => formatSandboxParticipantList(presence, ui.presenceMoreParticipants),
        [presence, ui],
    );

    // Strictly gated read-only Academy pool status polling (every 30s while visible, NEVER ?ensure=1,
    // zero idle-TTL touch, zero ghost respawn) for live seat counter, 5-min expiry, and drain countdown.
    React.useEffect(() => {
        if (refresherMode || !isAcademyMode || !academyControlBase) {
            setAcademyPoolStatus(null);
            return;
        }
        let cancelled = false;
        const controller = new AbortController();
        const pollOnce = () => {
            if (cancelled) return;
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            fetchAcademyPoolStatus(academyControlBase, controller.signal)
                .then((pool) => {
                    if (!cancelled && pool) {
                        setAcademyPoolStatus(pool);
                    }
                })
                .catch(() => {});
        };
        pollOnce();
        const timer = setInterval(pollOnce, 30_000);
        const onVis = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible") {
                pollOnce();
            }
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", onVis);
        }
        return () => {
            cancelled = true;
            controller.abort();
            clearInterval(timer);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", onVis);
            }
        };
    }, [refresherMode, isAcademyMode, academyControlBase]);

    const handleGradeMysteryDrill = async (adjudicationCode: number, secondaryInspectionStatus: string) => {
        setBusyAction(true);
        setFeedbackBanner(null);
        try {
            const result = await gradeMysteryTriageDrill({
                drillId: activeMysteryDrillId,
                adjudicationCode,
                secondaryInspectionStatus,
            });
            setMysteryGradeResult(result);
            setActiveMysteryDrillId(null);
            onRefreshRequested();
            setFeedbackBanner({
                severity: result.passed ? "success" : "info",
                text: `${result.passed ? ui.mysteryDrillPassPrefix : ui.mysteryDrillReviewPrefix} ${result.rationale}`,
            });
        } catch (err: any) {
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Mystery drill grading failed.",
            });
        } finally {
            setBusyAction(false);
        }
    };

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
                syncBaselineFromVerification(updated.verification);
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
            syncBaselineFromVerification(updated.verification);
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
                    text: `${res.message} ${ui.toastWebRelayStagedSuffix}`,
                });
                return;
            }

            if (scenario === "ups_on_battery" || scenario === "ups_low_battery" || scenario === "ups_restore") {
                if (splitAdminOpen) onToggleSplitAdmin(false);
                const currentQuery = typeof window !== "undefined" ? window.location.search : "";
                if (
                    activePathname !== undefined &&
                    (normalizeViewerRoute(activePathname) !== "/health" ||
                        currentQuery !== "?tab=infrastructure")
                ) {
                    recordInteraction({ type: "route-visited", route: "/health" });
                    onNavigateRoute("/health?tab=infrastructure");
                }
                const upsText =
                    scenario === "ups_on_battery"
                        ? ui.toastUpsOnBattery
                        : scenario === "ups_low_battery"
                            ? ui.toastUpsLowBattery
                            : ui.toastUpsRestore;
                setFeedbackBanner({
                    severity: scenario === "ups_restore" ? "success" : "info",
                    text: upsText,
                });
                dispatchUpsStatusRefreshEvent();
                dispatchSandboxRefreshEvents({ telemetry: true });
                onRefreshRequested();
                return;
            }

            if (scenario === "seed_health_demo") {
                if (splitAdminOpen) onToggleSplitAdmin(false);
                const currentQuery = typeof window !== "undefined" ? window.location.search : "";
                if (
                    activePathname !== undefined &&
                    (normalizeViewerRoute(activePathname) !== "/health" ||
                        currentQuery !== "?tab=issues")
                ) {
                    recordInteraction({ type: "route-visited", route: "/health" });
                    onNavigateRoute("/health?tab=issues");
                }
                setFeedbackBanner({
                    severity: "success",
                    text: ui.toastHealthDemoSeeded,
                });
                dispatchSandboxRefreshEvents({ telemetry: true });
                onRefreshRequested();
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
                        ? ui.toastFaultGammaHigh
                        : scenario === "fault_tamper"
                            ? ui.toastFaultTamper
                            : ui.toastFaultsCleared;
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

            if (splitAdminOpen) onToggleSplitAdmin(false);
            const isMysteryDrill = scenario === "mystery_triage";
            const pendingMysteryId = isMysteryDrill ? (res.drillId ?? "active") : null;
            if (isMysteryDrill) {
                setMysteryGradeResult(null);
                setActiveMysteryDrillId(null);
                setMysteryTransitPending(true);
            }

            const requiresEventLog =
                scenario === "norm_eml" ||
                scenario === "extended_occupancy" ||
                scenario === "clean_pass";
            const currentNorm = normalizeViewerRoute(activePathname);
            if (!isMysteryDrill && activePathname !== undefined) {
                if (requiresEventLog && currentNorm !== "/event-log") {
                    recordInteraction({ type: "route-visited", route: "/event-log" });
                    onNavigateRoute("/event-log");
                } else if (!requiresEventLog && currentNorm !== "/" && currentNorm !== "/event-log" && currentNorm !== "/lane-view") {
                    navigateForLab(activeLab);
                }
            }

            const inFlightText =
                isMysteryDrill
                    ? (ui.toastTransitMystery || ui.toastMysteryInjected)
                    : scenario === "norm_eml"
                        ? ui.toastTransitNormEml
                        : scenario === "extended_occupancy"
                            ? ui.toastTransitExtended
                            : scenario === "clean_pass"
                                ? ui.toastTransitCleanPass
                                : scenario === "neutron_alarm"
                                    ? ui.toastTransitNeutron
                                    : scenario === "medical_pass"
                                        ? ui.toastTransitMedical
                                        : ui.toastTransitGeneric;

            const completionText =
                isMysteryDrill
                    ? (ui.toastCompleteMystery || ui.toastMysteryInjected)
                    : scenario === "norm_eml"
                        ? ui.toastCompleteNormEml
                        : scenario === "extended_occupancy"
                            ? ui.toastCompleteExtended
                            : scenario === "clean_pass"
                                ? ui.toastCompleteCleanPass
                                : scenario === "neutron_alarm"
                                    ? ui.toastCompleteNeutron
                                    : scenario === "medical_pass"
                                        ? ui.toastCompleteMedical
                                        : ui.toastCompleteGeneric;

            const defaultEstSeconds = scenario === "extended_occupancy" ? 10 : 4;
            const estSeconds =
                typeof res.estimatedDurationSeconds === "number" &&
                Number.isFinite(res.estimatedDurationSeconds) &&
                res.estimatedDurationSeconds >= 0
                    ? Math.round(res.estimatedDurationSeconds)
                    : defaultEstSeconds;

            if (isMysteryDrill && estSeconds === 0) {
                setMysteryTransitPending(false);
                setActiveMysteryDrillId(pendingMysteryId);
                setFeedbackBanner({ severity: "info", text: completionText });
                setLiveAnnouncement(completionText);
                dispatchSandboxRefreshEvents({ telemetry: true, events: true, resetForSandboxInjection: true });
                onRefreshRequested();
                return;
            }

            setActiveInjectScenario(scenario);
            setTransitCountdownSec(estSeconds);
            setTransitInProgress(true);
            setFeedbackBanner({ severity: "info", text: inFlightText });
            setTimeout(() => {
                dispatchSandboxRefreshEvents({ telemetry: true });
            }, 600);

            const startedMs = Date.now();
            const maxWaitMs = scenario === "extended_occupancy" ? 14_500 : isMysteryDrill ? 6_000 : 7_800;
            const minTransitMs = scenario === "extended_occupancy" ? 8_500 : 2_200;
            let finished = false;
            let followUpTimer: ReturnType<typeof setTimeout> | null = null;

            const finishTransit = (finalStatus?: SandboxActiveStatus) => {
                if (finished) return;
                finished = true;
                clearInterval(pollTimer);
                setTransitInProgress(false);
                setTransitCountdownSec(null);
                setActiveInjectScenario(null);
                if (isMysteryDrill) {
                    setMysteryTransitPending(false);
                    setActiveMysteryDrillId(pendingMysteryId);
                }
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
                setFeedbackBanner({ severity: isMysteryDrill ? "info" : "success", text: completionText });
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
                            if (elapsed >= maxWaitMs) finishTransit();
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
                        if (!finished && elapsed >= maxWaitMs) finishTransit();
                    });
            }, 650);

            transitPollCleanupRef.current = () => {
                finished = true;
                clearInterval(pollTimer);
                if (followUpTimer) clearTimeout(followUpTimer);
            };
        } catch (err: any) {
            setTransitInProgress(false);
            setTransitCountdownSec(null);
            setActiveInjectScenario(null);
            setMysteryTransitPending(false);
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Practice event injection failed.",
            });
        } finally {
            setBusyAction(false);
        }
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

    return {
        pendingTrackSwitch,
        setPendingTrackSwitch,
        busyAction,
        setBusyAction,
        transitInProgress,
        transitCountdownSec,
        activeInjectScenario,
        mysteryTransitPending,
        hostStatus,
        hostBusy,
        hostStarting,
        pendingHostAction,
        academyConfirmAction,
        setAcademyConfirmAction,
        academyBusy,
        academyPoolStatus,
        activeMysteryDrillId,
        mysteryGradeResult,
        sandboxTtl,
        launchTarget,
        sandboxUrl,
        activeShutdownSummary,
        hostShutdownSummary,
        isAcademyMode,
        academyControlBase,
        presence,
        sharedMultiBrowser,
        participantSummary,
        handleAcademySessionAction,
        handleGradeMysteryDrill,
        handleHostAction,
        executeTrackSwitch,
        handleSelectTrack,
        handleRestageCurrentTrack,
        handleInject,
        handleCopy,
    };
}
