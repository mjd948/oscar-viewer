/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from "@/app/contexts/LanguageContext";
import {
    getEnglishLocaleBundle,
    getLoadedTrainingPack,
} from "@/lib/i18n/localeLoader";
import { getTrainingCoachUi, TRAINING_COACH_UI } from "@/lib/data/oscar/training/coachUi";
import {
    getLocalizedTrainingLab,
    hasSavedCustomDashboardLayout,
    TrainingCoachUiStrings,
    TrainingCopySnippet,
    TrainingInjectAction,
    TrainingKeyTerm,
    TrainingLabDefinition,
    TrainingLabLocalizedCopy,
    TrainingSampleFile,
    TrainingSpotlightTarget,
    TrainingTrackDefinition,
} from "@/lib/data/oscar/training/types";
import { OPERATOR_TRAINING_LABS } from "@/lib/data/oscar/training/operatorLabs";
import { SUPERVISOR_TRAINING_LABS } from "@/lib/data/oscar/training/supervisorLabs";
import { ADMINISTRATOR_TRAINING_LABS } from "@/lib/data/oscar/training/administratorLabs";
import { SPECIALTY_TRAINING_LABS } from "@/lib/data/oscar/training/specialtyLabs";
import {
    OPTIONAL_TRAINING_MODULES,
    resolveEffectiveCurriculum,
    ResolvedTrainingCurriculum,
    ResolvedTrainingLab,
} from "@/lib/data/oscar/training/flowResolver";
import type { SandboxTrackId } from "@/lib/data/oscar/TrainingSandboxApi";

export type {
    ResolvedTrainingCurriculum,
    ResolvedTrainingLab,
    TrainingCoachUiStrings,
    TrainingCopySnippet,
    TrainingInjectAction,
    TrainingKeyTerm,
    TrainingLabDefinition,
    TrainingLabLocalizedCopy,
    TrainingSampleFile,
    TrainingSpotlightTarget,
    TrainingTrackDefinition,
};

export {
    getLocalizedTrainingLab,
    getTrainingCoachUi,
    hasSavedCustomDashboardLayout,
    OPTIONAL_TRAINING_MODULES,
    resolveEffectiveCurriculum,
    TRAINING_COACH_UI,
};

function createTrackFieldProxy(
    trackId: string,
    field: "shortLabel" | "title" | "subtitle" | "roleScope",
): Record<Locale, string> {
    return new Proxy({} as Record<Locale, string>, {
        get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            const tr = getLoadedTrainingPack(prop).tracks[trackId];
            const enTr = getEnglishLocaleBundle().training.tracks[trackId];
            return tr?.[field] ?? enTr?.[field] ?? "";
        },
    });
}

function makeTrack(id: SandboxTrackId): TrainingTrackDefinition {
    return {
        id,
        shortLabel: createTrackFieldProxy(id, "shortLabel"),
        title: createTrackFieldProxy(id, "title"),
        subtitle: createTrackFieldProxy(id, "subtitle"),
        roleScope: createTrackFieldProxy(id, "roleScope"),
    };
}

export const TRAINING_TRACKS: readonly TrainingTrackDefinition[] = [
    makeTrack("operator"),
    makeTrack("supervisor"),
    makeTrack("administrator"),
    makeTrack("specialty"),
];

export const TRAINING_LABS: readonly TrainingLabDefinition[] = [
    ...OPERATOR_TRAINING_LABS,
    ...SUPERVISOR_TRAINING_LABS,
    ...ADMINISTRATOR_TRAINING_LABS,
    ...SPECIALTY_TRAINING_LABS,
];

export function getTrainingLabsForLocale(locale: Locale): TrainingLabDefinition[] {
    return TRAINING_LABS.map((lab) => getLocalizedTrainingLab(lab, locale));
}
