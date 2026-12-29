/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    getDefaultTrainingFlow,
    normalizeSopTrainingFlow,
    SopSiteFeatures,
    SopTrainingFlowConfig,
} from "@/lib/data/oscar/DefaultSopPack";
import type { SandboxTrackId } from "@/lib/data/oscar/TrainingSandboxApi";
import type {
    TrainingLabDefinition,
    TrainingTrackDefinition,
} from "@/lib/data/oscar/training/types";

export type CoreTrainingTrackId = "operator" | "supervisor" | "administrator";
export type TrainingModulePlacement = "optional" | "core" | "hidden";
export type TrainingModuleFeatureFlag = "cargoUff" | "webRelay" | "mobileDetector" | "ups";

export interface OptionalTrainingModuleMeta {
    labId: string;
    homeCoreTrack: CoreTrainingTrackId;
    featureFlag?: TrainingModuleFeatureFlag;
    defaultBadge: string;
}

/**
 * Canonical metadata for all 9 optional specialty labs in priority order
 * (Cargo X-Ray / WCO UFF `op-5` first so sites without Cargo NII see it immediately).
 */
export const OPTIONAL_TRAINING_MODULES: readonly OptionalTrainingModuleMeta[] = [
    {
        labId: "op-5",
        homeCoreTrack: "operator",
        featureFlag: "cargoUff",
        defaultBadge: "S.1",
    },
    {
        labId: "op-4",
        homeCoreTrack: "operator",
        defaultBadge: "S.2",
    },
    {
        labId: "op-custom-dashboards",
        homeCoreTrack: "operator",
        defaultBadge: "S.8",
    },
    {
        labId: "spec-ups-offline",
        homeCoreTrack: "operator",
        featureFlag: "ups",
        defaultBadge: "S.9",
    },
    {
        labId: "sup-federation",
        homeCoreTrack: "supervisor",
        defaultBadge: "S.6",
    },
    {
        labId: "adm-4",
        homeCoreTrack: "administrator",
        defaultBadge: "S.7",
    },
    {
        labId: "adm-5",
        homeCoreTrack: "administrator",
        featureFlag: "webRelay",
        defaultBadge: "S.4",
    },
    {
        labId: "adm-eml-ocr",
        homeCoreTrack: "administrator",
        defaultBadge: "S.5",
    },
    {
        labId: "adm-mobile-detectors",
        homeCoreTrack: "administrator",
        featureFlag: "mobileDetector",
        defaultBadge: "S.3",
    },
];

const OPTIONAL_MODULE_BY_LAB_ID = new Map<string, OptionalTrainingModuleMeta>(
    OPTIONAL_TRAINING_MODULES.map((m) => [m.labId, m]),
);

const TRACK_BADGE_PREFIX: Record<SandboxTrackId, string> = {
    operator: "1",
    supervisor: "2",
    administrator: "3",
    specialty: "S",
};

export interface ResolvedTrainingLab extends TrainingLabDefinition {
    originalTrackId: SandboxTrackId;
    promotedToCore?: boolean;
    siteNote?: string;
}

export interface ResolvedTrainingCurriculum {
    tracks: TrainingTrackDefinition[];
    labs: ResolvedTrainingLab[];
    hiddenLabIds: string[];
    autoHiddenLabIds: string[];
    promotedLabIds: string[];
    siteNotesCount: number;
    isCustomized: boolean;
}

function isFeatureFlagDisabled(
    flag: TrainingModuleFeatureFlag | undefined,
    siteFeatures?: SopSiteFeatures | null,
): boolean {
    if (!flag || !siteFeatures) {
        return false;
    }
    switch (flag) {
        case "cargoUff":
            return siteFeatures.cargoUffEnabled === false;
        case "webRelay":
            return siteFeatures.webRelayConfigured === false;
        case "mobileDetector":
            return siteFeatures.mobileDetectorConfigured === false;
        case "ups":
            return siteFeatures.upsConfigured === false;
        default:
            return false;
    }
}

export function isModuleAutoHiddenByFeatures(
    labId: string,
    trainingFlow?: SopTrainingFlowConfig | null,
    siteFeatures?: SopSiteFeatures | null,
): boolean {
    const flow = normalizeSopTrainingFlow(trainingFlow);
    if (!flow.autoHideDisabledFeatures) {
        return false;
    }
    const meta = OPTIONAL_MODULE_BY_LAB_ID.get(labId);
    if (!meta || !isFeatureFlagDisabled(meta.featureFlag, siteFeatures)) {
        return false;
    }
    const promotedSet = new Set(
        flow.promotedSpecialtyLabIds.filter((id) => !flow.hiddenLabIds.includes(id)),
    );
    return !promotedSet.has(labId);
}

/**
 * Pure curriculum resolver that applies Organization SOP `trainingFlow` overrides
 * and server `siteFeatures` flags to the shipped OSCAR tracks and labs.
 */
export function resolveEffectiveCurriculum(
    tracks: readonly TrainingTrackDefinition[],
    labs: readonly TrainingLabDefinition[],
    trainingFlow?: SopTrainingFlowConfig | null,
    siteFeatures?: SopSiteFeatures | null,
): ResolvedTrainingCurriculum {
    const flow = normalizeSopTrainingFlow(trainingFlow);
    const explicitHiddenSet = new Set<string>(flow.hiddenLabIds);
    // Also detect callers that passed every lab ID (even exceeding SOP_MAX_HIDDEN_LABS)
    // so the safeguard always preserves op-0 rather than whichever lab fell past the cap.
    const rawRequestedHiddenSet = new Set<string>(
        Array.isArray(trainingFlow?.hiddenLabIds)
            ? trainingFlow.hiddenLabIds
                  .filter((id): id is string => typeof id === "string")
                  .map((id) => id.trim())
                  .filter(Boolean)
            : [],
    );
    const promotedSet = new Set<string>(
        flow.promotedSpecialtyLabIds.filter((id) => !explicitHiddenSet.has(id)),
    );

    const autoHiddenSet = new Set<string>();
    if (flow.autoHideDisabledFeatures && siteFeatures) {
        for (const mod of OPTIONAL_TRAINING_MODULES) {
            if (isFeatureFlagDisabled(mod.featureFlag, siteFeatures) && !promotedSet.has(mod.labId)) {
                autoHiddenSet.add(mod.labId);
            }
        }
    }

    const effectiveHiddenSet = new Set<string>(explicitHiddenSet);
    for (const id of autoHiddenSet) {
        effectiveHiddenSet.add(id);
    }

    // Safeguard: never allow hiding every single lab (keep op-0 or first lab visible).
    const allRequestedHidden =
        labs.length > 0 &&
        labs.every((lab) => effectiveHiddenSet.has(lab.id) || rawRequestedHiddenSet.has(lab.id));
    if (allRequestedHidden) {
        for (const lab of labs) {
            if (rawRequestedHiddenSet.has(lab.id)) {
                effectiveHiddenSet.add(lab.id);
            }
        }
        const preservedLab = labs.find((lab) => lab.id === "op-0") ?? labs[0];
        if (preservedLab) {
            effectiveHiddenSet.delete(preservedLab.id);
            autoHiddenSet.delete(preservedLab.id);
        }
    }

    const coreByTrack = new Map<SandboxTrackId, TrainingLabDefinition[]>();
    const promotedByTrack = new Map<SandboxTrackId, TrainingLabDefinition[]>();
    for (const track of tracks) {
        coreByTrack.set(track.id, []);
        promotedByTrack.set(track.id, []);
    }

    const effectiveHiddenOrdered: string[] = [];
    const effectiveAutoHiddenOrdered: string[] = [];

    for (const lab of labs) {
        if (effectiveHiddenSet.has(lab.id)) {
            effectiveHiddenOrdered.push(lab.id);
            if (autoHiddenSet.has(lab.id)) {
                effectiveAutoHiddenOrdered.push(lab.id);
            }
            continue;
        }

        if (lab.trackId === "specialty" && promotedSet.has(lab.id)) {
            const targetTrack: CoreTrainingTrackId =
                OPTIONAL_MODULE_BY_LAB_ID.get(lab.id)?.homeCoreTrack ?? "operator";
            const bucket = promotedByTrack.get(targetTrack);
            if (bucket) {
                bucket.push(lab);
            } else {
                const fallback = coreByTrack.get("specialty");
                fallback?.push(lab);
            }
        } else {
            const bucket = coreByTrack.get(lab.trackId);
            bucket?.push(lab);
        }
    }

    const resolvedTracks: TrainingTrackDefinition[] = [];
    const resolvedLabs: ResolvedTrainingLab[] = [];
    const actualPromotedLabIds: string[] = [];
    let siteNotesCount = 0;

    for (const track of tracks) {
        const baseLabs = coreByTrack.get(track.id) ?? [];
        const promotedLabs = promotedByTrack.get(track.id) ?? [];
        const combined: Array<{ lab: TrainingLabDefinition; promoted: boolean }> = [
            ...baseLabs.map((lab) => ({ lab, promoted: false })),
            ...promotedLabs.map((lab) => ({ lab, promoted: true })),
        ];

        if (combined.length === 0) {
            continue;
        }

        resolvedTracks.push(track);
        const prefix = TRACK_BADGE_PREFIX[track.id] ?? "1";
        combined.forEach(({ lab, promoted }, idx) => {
            const rawNote = flow.siteNotesByLabId[lab.id];
            const trimmedNote = typeof rawNote === "string" && rawNote.trim().length > 0
                ? rawNote.trim()
                : undefined;
            if (trimmedNote) {
                siteNotesCount += 1;
            }
            if (promoted) {
                actualPromotedLabIds.push(lab.id);
            }
            resolvedLabs.push({
                ...lab,
                trackId: track.id,
                originalTrackId: lab.trackId,
                badge: `${prefix}.${idx + 1}`,
                promotedToCore: promoted ? true : undefined,
                siteNote: trimmedNote,
            });
        });
    }

    const isCustomized =
        effectiveHiddenOrdered.length > 0
        || actualPromotedLabIds.length > 0
        || siteNotesCount > 0;

    return {
        tracks: resolvedTracks,
        labs: resolvedLabs,
        hiddenLabIds: effectiveHiddenOrdered,
        autoHiddenLabIds: effectiveAutoHiddenOrdered,
        promotedLabIds: actualPromotedLabIds,
        siteNotesCount,
        isCustomized,
    };
}

export function getOptionalModulePlacement(
    flow: SopTrainingFlowConfig,
    labId: string,
): TrainingModulePlacement {
    if (flow.hiddenLabIds.includes(labId)) {
        return "hidden";
    }
    if (flow.promotedSpecialtyLabIds.includes(labId)) {
        return "core";
    }
    return "optional";
}

export function setOptionalModulePlacement(
    flow: SopTrainingFlowConfig,
    labId: string,
    mode: TrainingModulePlacement,
): SopTrainingFlowConfig {
    const nextHidden = flow.hiddenLabIds.filter((id) => id !== labId);
    const nextPromoted = flow.promotedSpecialtyLabIds.filter((id) => id !== labId);
    if (mode === "hidden") {
        nextHidden.push(labId);
    } else if (mode === "core") {
        nextPromoted.push(labId);
    }
    return normalizeSopTrainingFlow({
        ...flow,
        hiddenLabIds: nextHidden,
        promotedSpecialtyLabIds: nextPromoted,
    });
}

export function isTrainingFlowEqual(
    a: SopTrainingFlowConfig,
    b: SopTrainingFlowConfig,
): boolean {
    if (a.autoHideDisabledFeatures !== b.autoHideDisabledFeatures) {
        return false;
    }
    const aHidden = [...a.hiddenLabIds].sort();
    const bHidden = [...b.hiddenLabIds].sort();
    if (aHidden.length !== bHidden.length || aHidden.some((v, i) => v !== bHidden[i])) {
        return false;
    }
    const aProm = [...a.promotedSpecialtyLabIds].sort();
    const bProm = [...b.promotedSpecialtyLabIds].sort();
    if (aProm.length !== bProm.length || aProm.some((v, i) => v !== bProm[i])) {
        return false;
    }
    const aKeys = Object.keys(a.siteNotesByLabId).sort();
    const bKeys = Object.keys(b.siteNotesByLabId).sort();
    if (aKeys.length !== bKeys.length) {
        return false;
    }
    for (let i = 0; i < aKeys.length; i += 1) {
        const key = aKeys[i]!;
        if (key !== bKeys[i] || a.siteNotesByLabId[key] !== b.siteNotesByLabId[key]) {
            return false;
        }
    }
    return true;
}

export function isDefaultTrainingFlow(flow: SopTrainingFlowConfig): boolean {
    return isTrainingFlowEqual(flow, getDefaultTrainingFlow());
}
