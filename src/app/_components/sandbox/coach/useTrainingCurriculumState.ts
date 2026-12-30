"use client";

import * as React from "react";
import { renderTextWithIconsAndCode } from "@/app/_components/common/PlatformIcons";
import { getDefaultSopPack } from "@/lib/data/oscar/DefaultSopPack";
import {
    ActiveSopResponse,
    fetchActiveSop,
    OSCAR_SOP_UPDATED_EVENT,
} from "@/lib/data/oscar/RuntimeExtensionsApi";
import {
    SandboxActiveStatus,
    SandboxTrackId,
    SandboxVerificationSnapshot,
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
    buildTrainingSessionStorageKey,
    CompletedLabsMap,
    loadCompletedLabsMap,
    loadSavedSelectedLabId,
    loadSavedSelectedTrack,
    loadSessionKeyedProgress,
    loadTrainingInteractions,
    loadWelcomeDismissed,
    normalizeTrainingRoute,
    OSCAR_TRAINING_INTERACTION_EVENT,
    saveCompletedLabsMap,
    saveSelectedLabId,
    saveSelectedTrack,
    saveSessionKeyedProgress,
    saveTrainingInteractions,
    saveWelcomeDismissed,
    stripMarkdownAndIconTokens,
    TrainingInteractionEventDetail,
    TrainingSessionInteractions,
} from "@/lib/data/oscar/training/interactions";

export const EMPTY_VERIFICATION: SandboxVerificationSnapshot = {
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

export interface CoachFeedbackBanner {
    severity: "success" | "info" | "error";
    text: string;
}

export type TrainingCoachUiStrings = (typeof TRAINING_COACH_UI)["en"];

export function renderInlineCode(text: string): React.ReactNode {
    if (!text) return text;
    if (!text.includes("`") && !text.includes("{{icon:") && !text.includes("**")) return text;
    return renderTextWithIconsAndCode(text);
}

export const normalizeViewerRoute = normalizeTrainingRoute;

export function isLaneStagingTrack(trackId: SandboxTrackId): boolean {
    return trackId === "operator" || trackId === "supervisor" || trackId === "administrator";
}

export interface UseTrainingCurriculumStateParams {
    status: SandboxActiveStatus;
    locale: string;
    ui: TrainingCoachUiStrings;
    activePathname?: string;
    splitAdminOpen: boolean;
    onToggleSplitAdmin: (open: boolean) => void;
    onNavigateRoute: (route: string) => void;
    onClearFeedback: () => void;
}

export function useTrainingCurriculumState({
    status,
    locale,
    ui,
    activePathname,
    splitAdminOpen,
    onToggleSplitAdmin,
    onNavigateRoute,
    onClearFeedback,
}: UseTrainingCurriculumStateParams) {
    const refresherMode = !status.sandboxMode;
    const verification = status.verification ?? EMPTY_VERIFICATION;

    const localizedLabs = React.useMemo(() => getTrainingLabsForLocale(locale), [locale]);
    const [activeSop, setActiveSop] = React.useState<ActiveSopResponse>(() => ({
        activeSource: "builtin",
        customActive: false,
        backendSupported: true,
        pack: getDefaultSopPack(),
    }));
    const [sopLoaded, setSopLoaded] = React.useState<boolean>(false);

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
                })
                .finally(() => {
                    if (!cancelled) {
                        setSopLoaded(true);
                    }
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

    const sessionStorageKey = React.useMemo(
        () => buildTrainingSessionStorageKey(status.startedEpochSeconds, status.academyOwner),
        [status.startedEpochSeconds, status.academyOwner],
    );
    const [selectedTrack, setSelectedTrack] = React.useState<SandboxTrackId>(() => {
        const saved = loadSavedSelectedTrack();
        if (saved) return saved;
        const keyed = loadSessionKeyedProgress(
            buildTrainingSessionStorageKey(status.startedEpochSeconds, status.academyOwner),
        );
        return keyed?.selectedTrack ?? status.activeTrack ?? "operator";
    });
    const trackLabs = React.useMemo(
        () => effectiveLabs.filter((lab) => lab.trackId === selectedTrack),
        [effectiveLabs, selectedTrack],
    );
    const [selectedLabId, setSelectedLabId] = React.useState<string>(() => {
        const saved = loadSavedSelectedLabId();
        if (saved) return saved;
        const keyed = loadSessionKeyedProgress(
            buildTrainingSessionStorageKey(status.startedEpochSeconds, status.academyOwner),
        );
        return keyed?.selectedLabId ?? "op-0";
    });
    const [interactions, setInteractions] = React.useState<TrainingSessionInteractions>(() => {
        const fromSession = loadTrainingInteractions();
        if (
            fromSession.visitedRoutes.length > 0 ||
            fromSession.injectedScenarios.length > 0 ||
            fromSession.baselineOperatorAdjudicatedCount !== null
        ) {
            return fromSession;
        }
        const keyed = loadSessionKeyedProgress(
            buildTrainingSessionStorageKey(status.startedEpochSeconds, status.academyOwner),
        );
        return keyed?.interactions ?? fromSession;
    });
    const [completedLabsMap, setCompletedLabsMap] = React.useState<CompletedLabsMap>(() => {
        const fromSession = loadCompletedLabsMap();
        if (Object.keys(fromSession).length > 0) {
            return fromSession;
        }
        const keyed = loadSessionKeyedProgress(
            buildTrainingSessionStorageKey(status.startedEpochSeconds, status.academyOwner),
        );
        return keyed?.completedLabs ?? fromSession;
    });
    const [welcomeDismissed, setWelcomeDismissed] = React.useState<boolean>(() =>
        loadWelcomeDismissed(),
    );
    const [welcomeForcedOpen, setWelcomeForcedOpen] = React.useState<boolean>(false);
    const [liveAnnouncement, setLiveAnnouncement] = React.useState<string>("");
    const previouslyVerifiedRef = React.useRef<Set<string>>(new Set());
    const bootHydratedRef = React.useRef<boolean>(false);
    const initialPathnameRef = React.useRef<string | undefined>(activePathname);

    // Mirror active session progress (including active track & lab) to session-keyed localStorage
    // so accidental tab close/reload survives within the same session without bleeding into fresh boots.
    React.useEffect(() => {
        if (!sessionStorageKey || refresherMode) return;
        saveSessionKeyedProgress(
            sessionStorageKey,
            completedLabsMap,
            interactions,
            selectedTrack,
            selectedLabId,
        );
    }, [sessionStorageKey, refresherMode, completedLabsMap, interactions, selectedTrack, selectedLabId]);

    const handleImportCompletedLabs = React.useCallback((imported: CompletedLabsMap) => {
        setCompletedLabsMap((prev) => {
            const next: CompletedLabsMap = { ...prev };
            for (const [id, st] of Object.entries(imported)) {
                if (next[id] !== "verified") {
                    next[id] = st;
                }
            }
            saveCompletedLabsMap(next);
            return next;
        });
    }, []);

    const recordInteraction = React.useCallback((detail: TrainingInteractionEventDetail) => {
        setInteractions((prev) => {
            const next = applyTrainingInteraction(prev, detail);
            if (next !== prev) {
                saveTrainingInteractions(next);
            }
            return next;
        });
    }, []);

    const syncBaselineFromVerification = React.useCallback((snap: SandboxVerificationSnapshot | undefined) => {
        if (!snap) return;
        setInteractions((prev) => {
            const next: TrainingSessionInteractions = {
                ...prev,
                baselineOperatorAdjudicatedCount: snap.operatorAdjudicatedCount ?? 0,
                baselineAdjudicatedWithEvidenceCount: snap.adjudicatedWithEvidenceCount ?? 0,
                baselineAdjudicatedWithVehicleIdCount: snap.adjudicatedWithVehicleIdCount ?? 0,
                baselineGeneratedReportCount: snap.generatedReportCount ?? 0,
                baselineConfiguredLaneCount: snap.configuredLaneCount ?? 0,
            };
            saveTrainingInteractions(next);
            return next;
        });
    }, []);

    // Capture initial backend verification baselines on first sandbox snapshot so seeded
    // events never pre-verify labs on boot.
    React.useEffect(() => {
        if (refresherMode || !status.verification) return;
        setInteractions((prev) => {
            if (prev.baselineOperatorAdjudicatedCount !== null && prev.baselineConfiguredLaneCount !== null) {
                return prev;
            }
            const next: TrainingSessionInteractions = {
                ...prev,
                baselineOperatorAdjudicatedCount:
                    prev.baselineOperatorAdjudicatedCount ?? status.verification?.operatorAdjudicatedCount ?? 0,
                baselineAdjudicatedWithEvidenceCount:
                    prev.baselineAdjudicatedWithEvidenceCount ?? status.verification?.adjudicatedWithEvidenceCount ?? 0,
                baselineAdjudicatedWithVehicleIdCount:
                    prev.baselineAdjudicatedWithVehicleIdCount ?? status.verification?.adjudicatedWithVehicleIdCount ?? 0,
                baselineGeneratedReportCount:
                    prev.baselineGeneratedReportCount ?? status.verification?.generatedReportCount ?? 0,
                baselineConfiguredLaneCount:
                    prev.baselineConfiguredLaneCount ?? status.verification?.configuredLaneCount ?? 0,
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

    React.useEffect(() => {
        saveSelectedTrack(selectedTrack);
    }, [selectedTrack]);

    React.useEffect(() => {
        saveSelectedLabId(selectedLabId);
    }, [selectedLabId]);

    React.useEffect(() => {
        if (!sopLoaded) return;
        if (effectiveTracks.length > 0 && !effectiveTracks.some((t) => t.id === selectedTrack)) {
            setSelectedTrack(effectiveTracks[0]!.id);
        }
    }, [effectiveTracks, selectedTrack, sopLoaded]);

    React.useEffect(() => {
        if (!sopLoaded) return;
        if (!trackLabs.some((l) => l.id === selectedLabId) && trackLabs.length > 0) {
            setSelectedLabId(trackLabs[0].id);
        }
    }, [trackLabs, selectedLabId, sopLoaded]);

    const activeLab: ResolvedTrainingLab =
        trackLabs.find((l) => l.id === selectedLabId) ?? trackLabs[0] ?? effectiveLabs[0];
    const activeLabIndex = trackLabs.findIndex((l) => l.id === activeLab.id);
    const nextLabInTrack =
        activeLabIndex >= 0 && activeLabIndex + 1 < trackLabs.length
            ? trackLabs[activeLabIndex + 1]
            : null;
    const activeTrackDef =
        effectiveTracks.find((t) => t.id === selectedTrack) ?? effectiveTracks[0] ?? TRAINING_TRACKS[0];

    // Scope automatic verification strictly to the active lab so cross-track phantom
    // verifications never fire, persist once verified, and announce politely after hydration.
    React.useEffect(() => {
        if (refresherMode || !activeLab) return;
        const nowVerified = activeLab.isAutoVerified(verification, interactions);
        if (nowVerified && !previouslyVerifiedRef.current.has(activeLab.id)) {
            previouslyVerifiedRef.current.add(activeLab.id);
            setCompletedLabsMap((prev) => {
                if (prev[activeLab.id] === "verified") {
                    return prev;
                }
                const next: CompletedLabsMap = { ...prev, [activeLab.id]: "verified" };
                saveCompletedLabsMap(next);
                return next;
            });
            if (bootHydratedRef.current) {
                setLiveAnnouncement(
                    stripMarkdownAndIconTokens(
                        `${ui.verifiedBadgeLabel}: ${activeLab.badge} ${activeLab.title}`,
                    ),
                );
            }
        }
        bootHydratedRef.current = true;
    }, [activeLab, interactions, refresherMode, verification, ui.verifiedBadgeLabel]);

    const isLabVerified = React.useCallback(
        (lab: TrainingLabDefinition): boolean =>
            !refresherMode &&
            (completedLabsMap[lab.id] === "verified" ||
                (lab.id === activeLab.id && lab.isAutoVerified(verification, interactions))),
        [activeLab.id, completedLabsMap, interactions, refresherMode, verification],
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
            onClearFeedback();
            if (!lab.splitPaneAdmin && splitAdminOpen) {
                onToggleSplitAdmin(false);
            }
            if (!refresherMode && !lab.splitPaneAdmin && activePathname !== undefined) {
                const targetRoute = resolveLabNavigationRoute(lab);
                const targetPath = normalizeViewerRoute(targetRoute);
                const targetQueryIdx = targetRoute.indexOf("?");
                const targetQuery = targetQueryIdx >= 0 ? targetRoute.slice(targetQueryIdx) : "";
                const currentPath = normalizeViewerRoute(activePathname);
                const currentQuery = typeof window !== "undefined" ? window.location.search : "";
                const pathDiffers = currentPath !== targetPath;
                const queryDiffers = Boolean(targetQuery) && currentQuery !== targetQuery;
                if (pathDiffers || queryDiffers) {
                    onNavigateRoute(targetRoute);
                }
            }
        },
        [activePathname, onClearFeedback, onNavigateRoute, onToggleSplitAdmin, refresherMode, resolveLabNavigationRoute, splitAdminOpen],
    );

    return {
        refresherMode,
        verification,
        activeSop,
        effectiveCurriculum,
        effectiveTracks,
        effectiveLabs,
        selectedTrack,
        setSelectedTrack,
        trackLabs,
        activeLab,
        nextLabInTrack,
        activeTrackDef,
        completedLabsMap,
        isLabVerified,
        isLabDone,
        completedInTrackCount,
        completedOverallCount,
        showWelcomePrimer,
        setWelcomeForcedOpen,
        handleDismissWelcome,
        handleToggleManualDone,
        handleImportCompletedLabs,
        siteFlowSummaryLabel,
        liveAnnouncement,
        setLiveAnnouncement,
        recordInteraction,
        syncBaselineFromVerification,
        navigateForLab,
        activateLabAndSyncRoute,
    };
}
