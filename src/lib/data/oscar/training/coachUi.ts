/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from "@/app/contexts/LanguageContext";
import {
    getEnglishLocaleBundle,
    getLoadedTrainingPack,
} from "@/lib/i18n/localeLoader";
import { interpolateTemplate } from "@/lib/i18n/localeRegistry";
import type { TrainingCoachUiStrings } from "./types";

const NAVBAR_FALLBACK_STRINGS: Readonly<Record<string, string>> = {
    sandboxBadge: "TRAINING SANDBOX",
    sandboxBannerNote: "Practice Data Only · Zero Production DB / Parquet Impact · Auto-Wipes on Shutdown",
    coachButtonLabel: "Training Coach",
    walkthroughButtonLabel: "Guided Walkthrough",
    walkthroughButtonHint: "Open step-by-step interactive walkthroughs, 1080p videos, and 1-click :8444 Practice Sandbox launch (100% read-only on live console)",
    academyPersonalBadge: "PERSONAL ACADEMY",
};

export function getTrainingCoachUi(locale: Locale): TrainingCoachUiStrings {
    const raw = getLoadedTrainingPack(locale).coachUi;
    const en = getEnglishLocaleBundle().training.coachUi;
    const str = (key: string) => raw?.[key] ?? en?.[key] ?? NAVBAR_FALLBACK_STRINGS[key] ?? "";

    return {
        sandboxBadge: str("sandboxBadge"),
        sandboxBannerNote: str("sandboxBannerNote"),
        coachButtonLabel: str("coachButtonLabel"),
        walkthroughButtonLabel: str("walkthroughButtonLabel"),
        walkthroughButtonHint: str("walkthroughButtonHint"),
        refresherBadge: str("refresherBadge"),
        refresherOrientationSummary: str("refresherOrientationSummary"),
        refresherSafeNote: str("refresherSafeNote"),
        practiceCardTitle: str("practiceCardTitle"),
        practiceIsolationBullet: str("practiceIsolationBullet"),
        practiceShutdownBullet: (m) =>
            interpolateTemplate(str("practiceShutdownBullet"), {
                minutes: m,
                hours: Math.round((m / 60) * 10) / 10,
            }),
        practiceSignInBullet: str("practiceSignInBullet"),
        practiceRunningStatus: (dur, at) =>
            interpolateTemplate(str("practiceRunningStatus"), {
                dur,
                atSuffix: at ? interpolateTemplate(str("atTimeSuffix"), { at }) : "",
            }),
        practiceStoppedStatus: (m) =>
            interpolateTemplate(str("practiceStoppedStatus"), { ttl: m }),
        launchPracticeBtn: (b) =>
            interpolateTemplate(str("launchPracticeBtn"), { badgeLabel: b }),
        startingPracticeBtn: str("startingPracticeBtn"),
        openPracticeBtn: (b) =>
            interpolateTemplate(str("openPracticeBtn"), { badgeLabel: b }),
        extendSandboxBtn: str("extendSandboxBtn"),
        extendingSandboxBtn: str("extendingSandboxBtn"),
        resetSandboxBtn: str("resetSandboxBtn"),
        stopSandboxBtn: str("stopSandboxBtn"),
        practiceBridgeHint: str("practiceBridgeHint"),
        refresherSimulationNote: str("refresherSimulationNote"),
        refresherAdminTabLabel: str("refresherAdminTabLabel"),
        activeSandboxShutdownBanner: (dur, at) =>
            interpolateTemplate(str("activeSandboxShutdownBanner"), {
                dur,
                atSuffix: at ? interpolateTemplate(str("atTimeSuffix"), { at }) : "",
            }),
        hideCoachLabel: str("hideCoachLabel"),
        quickInjectLabel: str("quickInjectLabel"),
        resetTrackLabel: str("resetTrackLabel"),
        certificateButtonLabel: str("certificateButtonLabel"),
        traineeNamePlaceholder: str("traineeNamePlaceholder"),
        watchVideoSummary: str("watchVideoSummary"),
        referenceImageSummary: str("referenceImageSummary"),
        stepsSummary: str("stepsSummary"),
        keyTermsSummary: str("keyTermsSummary"),
        commonPitfallsHeading: str("commonPitfallsHeading"),
        trackProgressLabel: (done, total) =>
            interpolateTemplate(str("trackProgressLabel"), { done, total }),
        overallProgressLabel: (done, total) =>
            interpolateTemplate(str("overallProgressLabel"), { done, total }),
        labBadgePrefix: str("labBadgePrefix"),
        nextLabLabel: (badge) => interpolateTemplate(str("nextLabLabel"), { badge }),
        whyItMattersLabel: str("whyItMattersLabel"),
        openPageLabel: str("openPageLabel"),
        openSplitAdminLabel: str("openSplitAdminLabel"),
        closeSplitAdminLabel: str("closeSplitAdminLabel"),
        showMeWhereLabel: str("showMeWhereLabel"),
        markCompleteLabel: str("markCompleteLabel"),
        verifiedBadgeLabel: str("verifiedBadgeLabel"),
        completedBadgeLabel: str("completedBadgeLabel"),
        pendingBadgeLabel: str("pendingBadgeLabel"),
        objectivePrefix: str("objectivePrefix"),
        copiedNotice: str("copiedNotice"),
        certificateSuccessNotice: str("certificateSuccessNotice"),
        ttlRemainingLabel: (m) => interpolateTemplate(str("ttlRemainingLabel"), { minutes: m }),
        presenceSoloTooltip: str("presenceSoloTooltip"),
        presenceBadgeBrowsersOnly: (b) =>
            interpolateTemplate(str("presenceBadgeBrowsersOnly"), { browsers: b }),
        presenceBadgeBrowsersAndUsers: (b, u) =>
            interpolateTemplate(str("presenceBadgeBrowsersAndUsers"), { browsers: b, users: u }),
        presenceMoreParticipants: (c) =>
            interpolateTemplate(str("presenceMoreParticipants"), { count: c }),
        presenceSharedTooltip: (p) =>
            p
                ? interpolateTemplate(str("presenceSharedTooltipWithParticipants"), { participants: p })
                : str("presenceSharedTooltipGeneric"),
        sharedPresenceAlertTitle: (b) =>
            interpolateTemplate(str("sharedPresenceAlertTitle"), { browsers: b }),
        sharedPresenceAlertTitleWithUsers: (b, u) =>
            interpolateTemplate(str("sharedPresenceAlertTitleWithUsers"), { browsers: b, users: u }),
        sharedPresenceParticipantsLine: (p) =>
            interpolateTemplate(str("sharedPresenceParticipantsLine"), { participants: p }),
        sharedPresenceImpactNotice: str("sharedPresenceImpactNotice"),
        academyPersonalBadge: str("academyPersonalBadge"),
        academyTabsCount: (t) => interpolateTemplate(str("academyTabsCount"), { tabs: t }),
        academyBadgeTooltip: (owner, idle) => {
            const parts = [
                owner
                    ? interpolateTemplate(str("academyBadgeOwner"), { owner })
                    : str("academyBadgeGeneric"),
            ];
            if (typeof idle === "number" && idle > 0) {
                parts.push(interpolateTemplate(str("academyBadgeIdleSegment"), { idle }));
            }
            parts.push(str("academyBadgeIsolatedSegment"));
            return parts.join(" · ");
        },
        academySessionNotice: (owner) =>
            owner
                ? interpolateTemplate(str("academySessionNoticeWithOwner"), { owner })
                : str("academySessionNoticeGeneric"),
        academySessionLimitsLine: (idle, dur, at) => {
            const hard = interpolateTemplate(str("academyHardTtlSegment"), {
                dur,
                atSuffix: at ? interpolateTemplate(str("atTimeSuffix"), { at }) : "",
            });
            return typeof idle === "number" && idle > 0
                ? interpolateTemplate(str("academyIdleAutoStopLine"), { idle, hard })
                : interpolateTemplate(str("academyHardOnlyLine"), { hard });
        },
        academyResetSessionBtn: str("academyResetSessionBtn"),
        academyResettingSessionBtn: str("academyResettingSessionBtn"),
        academyEndSessionBtn: str("academyEndSessionBtn"),
        academyEndingSessionBtn: str("academyEndingSessionBtn"),
        academyResetConfirmPrompt: str("academyResetConfirmPrompt"),
        academyEndConfirmPrompt: str("academyEndConfirmPrompt"),
        academyResetConfirmBtn: str("academyResetConfirmBtn"),
        academyEndConfirmBtn: str("academyEndConfirmBtn"),
        academyCancelActionBtn: str("academyCancelActionBtn"),
        welcomeTitle: str("welcomeTitle"),
        welcomeStep1Title: str("welcomeStep1Title"),
        welcomeStep1Desc: str("welcomeStep1Desc"),
        welcomeStep2Title: str("welcomeStep2Title"),
        welcomeStep2Desc: str("welcomeStep2Desc"),
        welcomeStep3Title: str("welcomeStep3Title"),
        welcomeStep3Desc: str("welcomeStep3Desc"),
        welcomePickTrackLabel: str("welcomePickTrackLabel"),
        welcomeDismissBtn: str("welcomeDismissBtn"),
        welcomeReopenBtn: str("welcomeReopenBtn"),
        watchVideoCtaLabel: (badge, duration) =>
            interpolateTemplate(str("watchVideoCtaLabel"), { badge, duration }),
        sopReferenceSummary: str("sopReferenceSummary"),
        trackSwitchConfirmPrompt: (trackLabel) =>
            interpolateTemplate(str("trackSwitchConfirmPrompt"), { trackLabel }),
        trackSwitchConfirmBtn: str("trackSwitchConfirmBtn"),
        academyZeroProdImpactNote: str("academyZeroProdImpactNote"),
        siteFlowActiveBadge: str("siteFlowActiveBadge"),
        siteFlowHiddenCount: (count) =>
            interpolateTemplate(str("siteFlowHiddenCount"), { count }),
        siteFlowPromotedCount: (count) =>
            interpolateTemplate(str("siteFlowPromotedCount"), { count }),
        siteFlowNotesCount: (count) =>
            interpolateTemplate(str("siteFlowNotesCount"), { count }),
        siteProcedureNoteHeading: str("siteProcedureNoteHeading"),
        promotedToCoreBadge: str("promotedToCoreBadge"),
        academySeatsInUseLine: (active, max) =>
            interpolateTemplate(str("academySeatsInUseLine"), { active, max }),
        academyWaitingNudge: (waiting) =>
            interpolateTemplate(str("academyWaitingNudge"), { waiting }),
        academyExpiryWarningBanner: (minutes) =>
            interpolateTemplate(str("academyExpiryWarningBanner"), { minutes }),
        academyDrainBanner: (reason, countdownText) =>
            interpolateTemplate(str("academyDrainBanner"), { reason, countdownText }),
        certificatePrintHtmlBtn: str("certificatePrintHtmlBtn"),
        certificatePrintNowBtn: str("certificatePrintNowBtn"),
        certificateExportJsonBtn: str("certificateExportJsonBtn"),
        certificateImportJsonBtn: str("certificateImportJsonBtn"),
        certificateImportSuccessNotice: (count) =>
            interpolateTemplate(str("certificateImportSuccessNotice"), { count }),
        certificateImportErrorNotice: str("certificateImportErrorNotice"),
        certificateSuccessWithDigestNotice: (digest) =>
            interpolateTemplate(str("certificateSuccessWithDigestNotice"), { digest }),
        trackCompleteTitle: (trackLabel) =>
            interpolateTemplate(str("trackCompleteTitle"), { trackLabel }),
        trackCompleteBody: (done, total) =>
            interpolateTemplate(str("trackCompleteBody"), { done, total }),
        relatedVideosHeading: str("relatedVideosHeading"),
        mysteryDrillTitle: str("mysteryDrillTitle"),
        mysteryDrillDesc: str("mysteryDrillDesc"),
        mysteryDrillLaunchBtn: str("mysteryDrillLaunchBtn"),
        mysteryDrillCodeLabel: str("mysteryDrillCodeLabel"),
        mysteryDrillSecondaryLabel: str("mysteryDrillSecondaryLabel"),
        mysteryDrillSelectCodePlaceholder: str("mysteryDrillSelectCodePlaceholder"),
        mysteryDrillSelectSecondaryPlaceholder: str("mysteryDrillSelectSecondaryPlaceholder"),
        mysteryDrillCode1: str("mysteryDrillCode1"),
        mysteryDrillCode2: str("mysteryDrillCode2"),
        mysteryDrillCode3: str("mysteryDrillCode3"),
        mysteryDrillCode4: str("mysteryDrillCode4"),
        mysteryDrillCode5: str("mysteryDrillCode5"),
        mysteryDrillCode9999: str("mysteryDrillCode9999"),
        mysteryDrillSecondaryNone: str("mysteryDrillSecondaryNone"),
        mysteryDrillSecondaryRequested: str("mysteryDrillSecondaryRequested"),
        mysteryDrillSecondaryCompleted: str("mysteryDrillSecondaryCompleted"),
        mysteryDrillInspectLatestBtn: str("mysteryDrillInspectLatestBtn"),
        mysteryDrillWatchLiveBtn: str("mysteryDrillWatchLiveBtn"),
        mysteryDrillCheckBtn: str("mysteryDrillCheckBtn"),
        mysteryDrillPassPrefix: str("mysteryDrillPassPrefix"),
        mysteryDrillReviewPrefix: str("mysteryDrillReviewPrefix"),
        toastWebRelayStagedSuffix: str("toastWebRelayStagedSuffix"),
        toastFaultGammaHigh: str("toastFaultGammaHigh"),
        toastFaultTamper: str("toastFaultTamper"),
        toastFaultsCleared: str("toastFaultsCleared"),
        toastUpsOnBattery: str("toastUpsOnBattery"),
        toastUpsLowBattery: str("toastUpsLowBattery"),
        toastUpsRestore: str("toastUpsRestore"),
        toastHealthDemoSeeded: str("toastHealthDemoSeeded"),
        toastMysteryInjected: str("toastMysteryInjected"),
        toastTransitMystery: str("toastTransitMystery"),
        toastCompleteMystery: str("toastCompleteMystery"),
        toastTransitNormEml: str("toastTransitNormEml"),
        toastTransitExtended: str("toastTransitExtended"),
        toastTransitCleanPass: str("toastTransitCleanPass"),
        toastTransitNeutron: str("toastTransitNeutron"),
        toastTransitMedical: str("toastTransitMedical"),
        toastTransitGeneric: str("toastTransitGeneric"),
        toastCompleteNormEml: str("toastCompleteNormEml"),
        toastCompleteExtended: str("toastCompleteExtended"),
        toastCompleteCleanPass: str("toastCompleteCleanPass"),
        toastCompleteNeutron: str("toastCompleteNeutron"),
        toastCompleteMedical: str("toastCompleteMedical"),
        toastCompleteGeneric: str("toastCompleteGeneric"),
        spotlightStageWebRelayHint: str("spotlightStageWebRelayHint"),
        spotlightOpenRouteHint: (route) =>
            interpolateTemplate(str("spotlightOpenRouteHint"), { route }),
    };
}

export const TRAINING_COACH_UI: Record<Locale, TrainingCoachUiStrings> = new Proxy(
    {} as Record<Locale, TrainingCoachUiStrings>,
    {
        get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            return getTrainingCoachUi(prop);
        },
    },
);
