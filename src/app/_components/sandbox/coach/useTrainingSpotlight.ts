"use client";

import * as React from "react";
import { triggerPlatformSpotlight } from "@/app/_components/common/PlatformIcons";
import { SandboxVerificationSnapshot } from "@/lib/data/oscar/TrainingSandboxApi";
import { ResolvedTrainingLab, TrainingLabDefinition } from "@/lib/data/oscar/TrainingCurriculum";
import { TrainingInteractionEventDetail } from "@/lib/data/oscar/training/interactions";
import {
    CoachFeedbackBanner,
    normalizeViewerRoute,
    TrainingCoachUiStrings,
} from "./useTrainingCurriculumState";

export interface UseTrainingSpotlightParams {
    activeLab: ResolvedTrainingLab;
    ui: TrainingCoachUiStrings;
    activePathname?: string;
    splitAdminOpen: boolean;
    onToggleSplitAdmin: (open: boolean) => void;
    verification: SandboxVerificationSnapshot;
    recordInteraction: (detail: TrainingInteractionEventDetail) => void;
    navigateForLab: (lab: TrainingLabDefinition) => void;
    setFeedbackBanner: (banner: CoachFeedbackBanner | null) => void;
}

export function useTrainingSpotlight({
    activeLab,
    ui,
    activePathname,
    splitAdminOpen,
    onToggleSplitAdmin,
    verification,
    recordInteraction,
    navigateForLab,
    setFeedbackBanner,
}: UseTrainingSpotlightParams) {
    const spotlightPollCleanupRef = React.useRef<(() => void) | null>(null);

    React.useEffect(() => {
        return () => {
            spotlightPollCleanupRef.current?.();
        };
    }, []);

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

    return {
        resolvedSpotlights,
        handleSpotlight,
    };
}
