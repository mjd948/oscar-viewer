/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from "@/app/contexts/LanguageContext";
import type { PlatformIconKey } from "@/app/_components/common/PlatformIcons";
import {
    getEnglishLocaleBundle,
    getLoadedTrainingPack,
} from "@/lib/i18n/localeLoader";
import {
    SandboxScenarioId,
    SandboxTrackId,
    SandboxVerificationSnapshot,
} from "@/lib/data/oscar/TrainingSandboxApi";
import {
    EMPTY_TRAINING_INTERACTIONS,
    TrainingSessionInteractions,
} from "@/lib/data/oscar/training/interactions";

export interface TrainingInjectAction {
    scenario: SandboxScenarioId;
    label: string;
    labels?: Partial<Record<Locale, string>>;
    laneSlot?: 1 | 2;
}

export interface TrainingSampleFile {
    fileName: string;
    buttonLabel: string;
    buttonLabels?: Partial<Record<Locale, string>>;
}

export interface TrainingCopySnippet {
    label: string;
    labels?: Partial<Record<Locale, string>>;
    value: string;
}

export interface TrainingSpotlightTarget {
    id: string;
    selector: string;
    label: string;
    labels?: Partial<Record<Locale, string>>;
    iconKey?: PlatformIconKey;
}

export interface TrainingKeyTerm {
    term: string;
    meaning: string;
}

export interface TrainingLabLocalizedCopy {
    chipLabel: string;
    title: string;
    screenshotCaption: string;
    whyItMatters: string;
    steps: string[];
    keyTerms: TrainingKeyTerm[];
    commonPitfalls: string[];
    objectiveSummary: string;
}

export interface TrainingLabDefinition {
    id: string;
    trackId: SandboxTrackId;
    badge: string;
    chipLabel: string;
    route: string;
    pageIconKey?: PlatformIconKey;
    splitPaneAdmin?: boolean;
    videoGuideSlug: string;
    relatedVideoGuideSlugs?: readonly string[];
    screenshotFile: string;
    screenshotCaption: string;
    title: string;
    durationEstimate: string;
    whyItMatters: string;
    steps: string[];
    keyTerms: TrainingKeyTerm[];
    commonPitfalls: string[];
    translations: Record<Locale, TrainingLabLocalizedCopy>;
    injectActions?: TrainingInjectAction[];
    sampleFiles?: TrainingSampleFile[];
    copySnippets?: TrainingCopySnippet[];
    spotlights?: TrainingSpotlightTarget[];
    spotlightSelector?: string;
    spotlightLabel?: string;
    showSopReference?: boolean;
    sopScenarioIds?: readonly string[];
    sopShowDispositionTable?: boolean;
    objectiveSummary: string;
    isAutoVerified: (
        snap: SandboxVerificationSnapshot,
        interactions?: Readonly<TrainingSessionInteractions>,
    ) => boolean;
}

export interface TrainingLabMeta {
    id: string;
    trackId: SandboxTrackId;
    badge: string;
    route: string;
    pageIconKey?: PlatformIconKey;
    splitPaneAdmin?: boolean;
    videoGuideSlug: string;
    relatedVideoGuideSlugs?: readonly string[];
    screenshotFile: string;
    durationEstimate: string;
    injectActions?: Array<{ scenario: SandboxScenarioId; laneSlot?: 1 | 2 }>;
    sampleFiles?: Array<{ fileName: string }>;
    copySnippets?: Array<{ value: string }>;
    spotlights?: Array<{ id: string; selector: string; iconKey?: PlatformIconKey }>;
    spotlightSelector?: string;
    spotlightLabel?: string;
    showSopReference?: boolean;
    sopScenarioIds?: readonly string[];
    sopShowDispositionTable?: boolean;
    isAutoVerified: (
        snap: SandboxVerificationSnapshot,
        interactions: Readonly<TrainingSessionInteractions>,
    ) => boolean;
}

export interface TrainingTrackDefinition {
    id: SandboxTrackId;
    shortLabel: Record<Locale, string>;
    title: Record<Locale, string>;
    subtitle: Record<Locale, string>;
    roleScope: Record<Locale, string>;
}

export interface TrainingCoachUiStrings {
    sandboxBadge: string;
    sandboxBannerNote: string;
    coachButtonLabel: string;
    walkthroughButtonLabel: string;
    walkthroughButtonHint: string;
    refresherBadge: string;
    refresherOrientationSummary: string;
    refresherSafeNote: string;
    practiceCardTitle: string;
    practiceIsolationBullet: string;
    practiceShutdownBullet: (ttlMinutes: number) => string;
    practiceSignInBullet: string;
    practiceRunningStatus: (durationText: string, timeText: string | null) => string;
    practiceStoppedStatus: (ttlMinutes: number) => string;
    launchPracticeBtn: (badgeLabel: string) => string;
    startingPracticeBtn: string;
    openPracticeBtn: (badgeLabel: string) => string;
    extendSandboxBtn: string;
    extendingSandboxBtn: string;
    resetSandboxBtn: string;
    stopSandboxBtn: string;
    practiceBridgeHint: string;
    refresherSimulationNote: string;
    refresherAdminTabLabel: string;
    activeSandboxShutdownBanner: (durationText: string, timeText: string | null) => string;
    hideCoachLabel: string;
    quickInjectLabel: string;
    resetTrackLabel: string;
    certificateButtonLabel: string;
    traineeNamePlaceholder: string;
    watchVideoSummary: string;
    referenceImageSummary: string;
    stepsSummary: string;
    keyTermsSummary: string;
    commonPitfallsHeading: string;
    trackProgressLabel: (done: number, total: number) => string;
    overallProgressLabel: (done: number, total: number) => string;
    labBadgePrefix: string;
    nextLabLabel: (badge: string) => string;
    whyItMattersLabel: string;
    openPageLabel: string;
    openSplitAdminLabel: string;
    closeSplitAdminLabel: string;
    showMeWhereLabel: string;
    markCompleteLabel: string;
    verifiedBadgeLabel: string;
    completedBadgeLabel: string;
    pendingBadgeLabel: string;
    objectivePrefix: string;
    copiedNotice: string;
    certificateSuccessNotice: string;
    ttlRemainingLabel: (minutes: number) => string;
    presenceSoloTooltip: string;
    presenceBadgeBrowsersOnly: (browsers: number) => string;
    presenceBadgeBrowsersAndUsers: (browsers: number, users: number) => string;
    presenceMoreParticipants: (count: number) => string;
    presenceSharedTooltip: (participants: string) => string;
    sharedPresenceAlertTitle: (browsers: number) => string;
    sharedPresenceAlertTitleWithUsers: (browsers: number, users: number) => string;
    sharedPresenceParticipantsLine: (participants: string) => string;
    sharedPresenceImpactNotice: string;
    academyPersonalBadge: string;
    academyTabsCount: (tabs: number) => string;
    academyBadgeTooltip: (owner: string | null | undefined, idleTtlMinutes: number | null | undefined) => string;
    academySessionNotice: (owner: string | null | undefined) => string;
    academySessionLimitsLine: (
        idleTtlMinutes: number | null | undefined,
        hardDurationText: string,
        hardExpiresAt: string | null,
    ) => string;
    academyResetSessionBtn: string;
    academyResettingSessionBtn: string;
    academyEndSessionBtn: string;
    academyEndingSessionBtn: string;
    academyResetConfirmPrompt: string;
    academyEndConfirmPrompt: string;
    academyResetConfirmBtn: string;
    academyEndConfirmBtn: string;
    academyCancelActionBtn: string;
    welcomeTitle: string;
    welcomeStep1Title: string;
    welcomeStep1Desc: string;
    welcomeStep2Title: string;
    welcomeStep2Desc: string;
    welcomeStep3Title: string;
    welcomeStep3Desc: string;
    welcomePickTrackLabel: string;
    welcomeDismissBtn: string;
    welcomeReopenBtn: string;
    watchVideoCtaLabel: (badge: string, duration: string) => string;
    sopReferenceSummary: string;
    trackSwitchConfirmPrompt: (trackLabel: string) => string;
    trackSwitchConfirmBtn: string;
    academyZeroProdImpactNote: string;
    siteFlowActiveBadge: string;
    siteFlowHiddenCount: (count: number) => string;
    siteFlowPromotedCount: (count: number) => string;
    siteFlowNotesCount: (count: number) => string;
    siteProcedureNoteHeading: string;
    promotedToCoreBadge: string;
    academySeatsInUseLine: (active: number, max: number) => string;
    academyWaitingNudge: (waiting: number) => string;
    academyExpiryWarningBanner: (minutes: number) => string;
    academyDrainBanner: (reason: string, countdownText: string) => string;
    certificatePrintHtmlBtn: string;
    certificatePrintNowBtn: string;
    certificateExportJsonBtn: string;
    certificateImportJsonBtn: string;
    certificateImportSuccessNotice: (count: number) => string;
    certificateImportErrorNotice: string;
    certificateSuccessWithDigestNotice: (digest: string) => string;
    trackCompleteTitle: (trackLabel: string) => string;
    trackCompleteBody: (done: number, total: number) => string;
    relatedVideosHeading: string;
    mysteryDrillTitle: string;
    mysteryDrillDesc: string;
    mysteryDrillLaunchBtn: string;
    mysteryDrillCodeLabel: string;
    mysteryDrillSecondaryLabel: string;
    mysteryDrillSelectCodePlaceholder: string;
    mysteryDrillSelectSecondaryPlaceholder: string;
    mysteryDrillCode1: string;
    mysteryDrillCode2: string;
    mysteryDrillCode3: string;
    mysteryDrillCode4: string;
    mysteryDrillCode5: string;
    mysteryDrillCode9999: string;
    mysteryDrillSecondaryNone: string;
    mysteryDrillSecondaryRequested: string;
    mysteryDrillSecondaryCompleted: string;
    mysteryDrillInspectLatestBtn: string;
    mysteryDrillWatchLiveBtn: string;
    mysteryDrillCheckBtn: string;
    mysteryDrillPassPrefix: string;
    mysteryDrillReviewPrefix: string;
    toastWebRelayStagedSuffix: string;
    toastFaultGammaHigh: string;
    toastFaultTamper: string;
    toastFaultsCleared: string;
    toastUpsOnBattery: string;
    toastUpsLowBattery: string;
    toastUpsRestore: string;
    toastHealthDemoSeeded: string;
    toastMysteryInjected: string;
    toastTransitMystery: string;
    toastCompleteMystery: string;
    toastTransitNormEml: string;
    toastTransitExtended: string;
    toastTransitCleanPass: string;
    toastTransitNeutron: string;
    toastTransitMedical: string;
    toastTransitGeneric: string;
    toastCompleteNormEml: string;
    toastCompleteExtended: string;
    toastCompleteCleanPass: string;
    toastCompleteNeutron: string;
    toastCompleteMedical: string;
    toastCompleteGeneric: string;
    spotlightStageWebRelayHint: string;
    spotlightOpenRouteHint: (route: string) => string;
}

function countPagesInParsedLayout(parsed: unknown): number {
    if (!parsed) return 0;
    if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && typeof item === "object").length;
    }
    if (typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        if (Array.isArray(obj.pages)) {
            const count = obj.pages.filter((p) => p && typeof p === "object").length;
            if (count >= 1) return count;
        }
        if (obj.profiles && typeof obj.profiles === "object") {
            for (const profilePages of Object.values(obj.profiles as Record<string, unknown>)) {
                if (Array.isArray(profilePages)) {
                    const count = profilePages.filter((p) => p && typeof p === "object").length;
                    if (count >= 1) return count;
                }
            }
        }
    }
    return 0;
}

export function hasSavedCustomDashboardLayout(): boolean {
    if (typeof window === "undefined") return false;
    try {
        const storage = window.localStorage;
        if (!storage) return false;
        for (let i = 0; i < storage.length; i += 1) {
            const key = storage.key(i);
            if (!key || !key.startsWith("oscar.pageLayouts")) continue;
            const raw = storage.getItem(key);
            if (!raw || !raw.trim()) continue;
            if (countPagesInParsedLayout(JSON.parse(raw)) >= 1) {
                return true;
            }
        }
        const persistedRoot = storage.getItem("persist:root");
        if (persistedRoot) {
            const rootObj = JSON.parse(persistedRoot) as Record<string, unknown>;
            const rawSlice = rootObj?.pageLayoutSlice;
            const sliceObj = typeof rawSlice === "string" ? JSON.parse(rawSlice) : rawSlice;
            if (countPagesInParsedLayout(sliceObj) >= 1) {
                return true;
            }
        }
    } catch {
        return false;
    }
    return false;
}

const EMPTY_LAB_COPY: TrainingLabLocalizedCopy = {
    chipLabel: "",
    title: "",
    screenshotCaption: "",
    whyItMatters: "",
    steps: [],
    keyTerms: [],
    commonPitfalls: [],
    objectiveSummary: "",
};

export function defineTrainingLab(meta: TrainingLabMeta): TrainingLabDefinition {
    const getEnPack = () => getEnglishLocaleBundle().training.labs[meta.id];
    const translationsProxy = new Proxy({} as Record<Locale, TrainingLabLocalizedCopy>, {
        get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            const entry = getLoadedTrainingPack(prop).labs[meta.id] ?? getEnPack();
            if (!entry) return EMPTY_LAB_COPY;
            return {
                chipLabel: entry.chipLabel,
                title: entry.title,
                screenshotCaption: entry.screenshotCaption,
                whyItMatters: entry.whyItMatters,
                steps: entry.steps,
                keyTerms: entry.keyTerms,
                commonPitfalls: entry.commonPitfalls,
                objectiveSummary: entry.objectiveSummary,
            };
        },
    });

    const lab: TrainingLabDefinition = {
        id: meta.id,
        trackId: meta.trackId,
        badge: meta.badge,
        route: meta.route,
        pageIconKey: meta.pageIconKey,
        splitPaneAdmin: meta.splitPaneAdmin,
        videoGuideSlug: meta.videoGuideSlug,
        relatedVideoGuideSlugs: meta.relatedVideoGuideSlugs,
        screenshotFile: meta.screenshotFile,
        durationEstimate: meta.durationEstimate,
        spotlightSelector: meta.spotlightSelector,
        spotlightLabel: meta.spotlightLabel,
        showSopReference: meta.showSopReference,
        sopScenarioIds: meta.sopScenarioIds,
        sopShowDispositionTable: meta.sopShowDispositionTable,
        isAutoVerified: (snap, interactions) =>
            meta.isAutoVerified(snap, interactions ?? EMPTY_TRAINING_INTERACTIONS),
        get chipLabel() {
            return getEnPack()?.chipLabel ?? meta.id;
        },
        get title() {
            return getEnPack()?.title ?? meta.id;
        },
        get screenshotCaption() {
            return getEnPack()?.screenshotCaption ?? "";
        },
        get whyItMatters() {
            return getEnPack()?.whyItMatters ?? "";
        },
        get steps() {
            return getEnPack()?.steps ?? [];
        },
        get keyTerms() {
            return getEnPack()?.keyTerms ?? [];
        },
        get commonPitfalls() {
            return getEnPack()?.commonPitfalls ?? [];
        },
        get objectiveSummary() {
            return getEnPack()?.objectiveSummary ?? "";
        },
        translations: translationsProxy,
        get injectActions() {
            const enPack = getEnPack();
            return meta.injectActions?.map((act, idx) => ({
                ...act,
                label: enPack?.injectActionLabels?.[idx] ?? act.scenario,
            }));
        },
        get sampleFiles() {
            const enPack = getEnPack();
            return meta.sampleFiles?.map((sample, idx) => ({
                ...sample,
                buttonLabel: enPack?.sampleFileLabels?.[idx] ?? sample.fileName,
            }));
        },
        get copySnippets() {
            const enPack = getEnPack();
            return meta.copySnippets?.map((snip, idx) => ({
                ...snip,
                label: enPack?.copySnippetLabels?.[idx] ?? snip.value,
            }));
        },
        get spotlights() {
            const enPack = getEnPack();
            return meta.spotlights?.map((sp) => ({
                ...sp,
                label: enPack?.spotlightLabels?.[sp.id] ?? sp.id,
            }));
        },
    };
    return lab;
}

export function getLocalizedTrainingLab(
    lab: TrainingLabDefinition,
    locale: Locale,
): TrainingLabDefinition {
    const pack = getLoadedTrainingPack(locale).labs[lab.id];
    const enPack = getEnglishLocaleBundle().training.labs[lab.id];
    const localized = pack ?? enPack;
    if (!localized) {
        return lab;
    }
    return {
        ...lab,
        chipLabel: localized.chipLabel ?? enPack?.chipLabel ?? lab.chipLabel,
        title: localized.title ?? enPack?.title ?? lab.title,
        screenshotCaption: localized.screenshotCaption ?? enPack?.screenshotCaption ?? lab.screenshotCaption,
        whyItMatters: localized.whyItMatters ?? enPack?.whyItMatters ?? lab.whyItMatters,
        steps: localized.steps ?? enPack?.steps ?? lab.steps,
        keyTerms: localized.keyTerms ?? enPack?.keyTerms ?? lab.keyTerms,
        commonPitfalls: localized.commonPitfalls ?? enPack?.commonPitfalls ?? lab.commonPitfalls,
        objectiveSummary: localized.objectiveSummary ?? enPack?.objectiveSummary ?? lab.objectiveSummary,
        injectActions: lab.injectActions?.map((act, idx) => ({
            ...act,
            label: pack?.injectActionLabels?.[idx] ?? enPack?.injectActionLabels?.[idx] ?? act.label,
        })),
        sampleFiles: lab.sampleFiles?.map((sample, idx) => ({
            ...sample,
            buttonLabel: pack?.sampleFileLabels?.[idx] ?? enPack?.sampleFileLabels?.[idx] ?? sample.buttonLabel,
        })),
        copySnippets: lab.copySnippets?.map((snip, idx) => ({
            ...snip,
            label: pack?.copySnippetLabels?.[idx] ?? enPack?.copySnippetLabels?.[idx] ?? snip.label,
        })),
        spotlights: lab.spotlights?.map((sp) => ({
            ...sp,
            label: pack?.spotlightLabels?.[sp.id] ?? enPack?.spotlightLabels?.[sp.id] ?? sp.label,
        })),
    };
}
