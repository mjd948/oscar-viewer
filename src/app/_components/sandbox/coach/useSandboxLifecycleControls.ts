"use client";

import * as React from "react";
import {
    computeSandboxShutdownSummary,
    dispatchSandboxRefreshEvents,
    endAcademySession,
    fetchSandboxActiveStatus,
    fetchSandboxHostStatus,
    formatSandboxParticipantList,
    injectSandboxScenario,
    isDedicatedAcademySession,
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
    const transitPollCleanupRef = React.useRef<(() => void) | null>(null);
    const [hostStatus, setHostStatus] = React.useState<SandboxHostStatus | null>(null);
    const [hostBusy, setHostBusy] = React.useState<boolean>(false);
    const [academyConfirmAction, setAcademyConfirmAction] = React.useState<"reset" | "end" | null>(null);
    const [academyBusy, setAcademyBusy] = React.useState<"reset" | "end" | null>(null);
    const [pendingHostAction, setPendingHostAction] = React.useState<PendingHostActionState | null>(null);

    React.useEffect(() => {
        return () => {
            transitPollCleanupRef.current?.();
        };
    }, []);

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
        hostStatus,
        hostBusy,
        hostStarting,
        pendingHostAction,
        academyConfirmAction,
        setAcademyConfirmAction,
        academyBusy,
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
        handleHostAction,
        executeTrackSwitch,
        handleSelectTrack,
        handleRestageCurrentTrack,
        handleInject,
        handleCopy,
    };
}
