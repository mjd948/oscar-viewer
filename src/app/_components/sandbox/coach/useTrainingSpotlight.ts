"use client";

import * as React from "react";
import { clearPlatformSpotlight, triggerPlatformSpotlight } from "@/app/_components/common/PlatformIcons";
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
            clearPlatformSpotlight();
        };
    }, []);

    React.useEffect(() => {
        clearPlatformSpotlight();
    }, [activePathname]);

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

    const handleSpotlight = (selector?: string, spotlightId?: string, explicitLabel?: string) => {
        if (!selector || typeof document === "undefined") return;
        if (spotlightId) {
            recordInteraction({ type: "spotlight-used", id: spotlightId });
        }
        spotlightPollCleanupRef.current?.();
        spotlightPollCleanupRef.current = null;

        const matchedTarget = spotlightId
            ? resolvedSpotlights.find((sp) => sp.id === spotlightId)
            : resolvedSpotlights.find((sp) => sp.selector === selector);
        const calloutLabel = explicitLabel ?? matchedTarget?.label ?? activeLab.spotlightLabel ?? ui.showMeWhereLabel;

        if (triggerPlatformSpotlight(selector, { label: calloutLabel })) {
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
            if (triggerPlatformSpotlight(selector, { label: calloutLabel })) {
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
                            ? ui.spotlightStageWebRelayHint
                            : ui.spotlightOpenRouteHint(activeLab.route),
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
