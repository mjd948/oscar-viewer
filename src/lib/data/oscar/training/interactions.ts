/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type { SandboxTrackId } from "@/lib/data/oscar/TrainingSandboxApi";

export const STORAGE_KEY_TRAINING_INTERACTIONS = "oscar.training.interactions.v2";
export const STORAGE_KEY_COMPLETED_LABS = "oscar.training.completedLabs.v2";
export const STORAGE_KEY_SELECTED_TRACK = "oscar.training.selectedTrack.v2";
export const STORAGE_KEY_SELECTED_LAB = "oscar.training.selectedLabId.v2";
export const STORAGE_KEY_WELCOME_DISMISSED = "oscar.training.welcomeDismissed.v1";
export const STORAGE_KEY_LEGACY_MANUAL_LABS = "oscar.sandbox.manualCompletedLabs.v1";
export const STORAGE_KEY_SESSION_PROGRESS_PREFIX = "oscar.training.session.v1.";

export function buildTrainingSessionStorageKey(
    startedEpochSeconds?: number | null,
    academyOwner?: string | null,
): string | null {
    if (typeof startedEpochSeconds !== "number" || !Number.isFinite(startedEpochSeconds) || startedEpochSeconds <= 0) {
        return null;
    }
    const ownerPart = (academyOwner ?? "shared").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_") || "shared";
    return `${STORAGE_KEY_SESSION_PROGRESS_PREFIX}${Math.floor(startedEpochSeconds)}.${ownerPart}`;
}

export interface PersistedTrainingProgressBundle {
    schema: "org.oscar.training-progress";
    version: 1;
    exportedAt: string;
    sessionKey?: string;
    selectedTrack?: SandboxTrackId;
    selectedLabId?: string;
    completedLabs: CompletedLabsMap;
    interactions: TrainingSessionInteractions;
}

export function loadSessionKeyedProgress(
    sessionKey: string | null,
): {
    completedLabs: CompletedLabsMap;
    interactions: TrainingSessionInteractions;
    selectedTrack?: SandboxTrackId;
    selectedLabId?: string;
} | null {
    if (!sessionKey || typeof window === "undefined") {
        return null;
    }
    try {
        const raw = window.localStorage.getItem(sessionKey);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Partial<PersistedTrainingProgressBundle> | null;
        if (!parsed || typeof parsed !== "object") return null;
        const completedLabs: CompletedLabsMap = {};
        if (parsed.completedLabs && typeof parsed.completedLabs === "object" && !Array.isArray(parsed.completedLabs)) {
            for (const [id, st] of Object.entries(parsed.completedLabs)) {
                if (id.trim() && (st === "verified" || st === "completed")) {
                    completedLabs[id.trim()] = st;
                }
            }
        }
        const ixRaw = parsed.interactions;
        const interactions: TrainingSessionInteractions = ixRaw && typeof ixRaw === "object"
            ? {
                visitedRoutes: dedupeStrings(ixRaw.visitedRoutes),
                injectedScenarios: dedupeStrings(ixRaw.injectedScenarios),
                downloadedSamples: dedupeStrings(ixRaw.downloadedSamples),
                copiedSnippets: dedupeStrings(ixRaw.copiedSnippets),
                usedSpotlightIds: dedupeStrings(ixRaw.usedSpotlightIds),
                openedSplitAdmin: Boolean(ixRaw.openedSplitAdmin),
                openedSopPlaybook: Boolean(ixRaw.openedSopPlaybook),
                openedCargoXray: Boolean(ixRaw.openedCargoXray),
                importedCsv: Boolean(ixRaw.importedCsv),
                testedWebRelayCoil: Boolean(ixRaw.testedWebRelayCoil),
                switchedScopedView: Boolean(ixRaw.switchedScopedView),
                searchedMultiPassContainer: Boolean(ixRaw.searchedMultiPassContainer),
                performedHealthTriage: Boolean(ixRaw.performedHealthTriage),
                submittedHumanAdjudication: Boolean(ixRaw.submittedHumanAdjudication),
                inspectedEmlOrOcr: Boolean(ixRaw.inspectedEmlOrOcr),
                baselineOperatorAdjudicatedCount: asNullableNumber(ixRaw.baselineOperatorAdjudicatedCount),
                baselineAdjudicatedWithEvidenceCount: asNullableNumber(ixRaw.baselineAdjudicatedWithEvidenceCount),
                baselineAdjudicatedWithVehicleIdCount: asNullableNumber(ixRaw.baselineAdjudicatedWithVehicleIdCount),
                baselineGeneratedReportCount: asNullableNumber(ixRaw.baselineGeneratedReportCount),
                baselineConfiguredLaneCount: asNullableNumber(ixRaw.baselineConfiguredLaneCount),
            }
            : createEmptyTrainingInteractions();
        const rawTrack = typeof parsed.selectedTrack === "string"
            ? (parsed.selectedTrack.trim() as SandboxTrackId)
            : undefined;
        const selectedTrack = rawTrack && VALID_SANDBOX_TRACK_IDS.has(rawTrack) ? rawTrack : undefined;
        const selectedLabId = typeof parsed.selectedLabId === "string" && parsed.selectedLabId.trim()
            ? parsed.selectedLabId.trim()
            : undefined;
        return { completedLabs, interactions, selectedTrack, selectedLabId };
    } catch {
        return null;
    }
}

export function saveSessionKeyedProgress(
    sessionKey: string | null,
    completedLabs: CompletedLabsMap,
    interactions: TrainingSessionInteractions,
    selectedTrack?: SandboxTrackId,
    selectedLabId?: string,
): void {
    if (!sessionKey || typeof window === "undefined") {
        return;
    }
    try {
        // Prune older session keys so stale boots never accumulate or bleed across restarts
        const staleKeys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith(STORAGE_KEY_SESSION_PROGRESS_PREFIX) && k !== sessionKey) {
                staleKeys.push(k);
            }
        }
        for (const k of staleKeys) {
            window.localStorage.removeItem(k);
        }
        const payload: PersistedTrainingProgressBundle = {
            schema: "org.oscar.training-progress",
            version: 1,
            exportedAt: new Date().toISOString(),
            sessionKey,
            ...(selectedTrack && VALID_SANDBOX_TRACK_IDS.has(selectedTrack) ? { selectedTrack } : {}),
            ...(selectedLabId && selectedLabId.trim() ? { selectedLabId: selectedLabId.trim() } : {}),
            completedLabs,
            interactions,
        };
        window.localStorage.setItem(sessionKey, JSON.stringify(payload));
    } catch {
        // Ignore storage quota or restricted-mode errors
    }
}

export function parseImportedTrainingProgressJson(
    rawJson: string,
): { completedLabs: CompletedLabsMap } | null {
    try {
        const parsed = JSON.parse(rawJson) as Record<string, unknown> | null;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return null;
        }
        const source =
            parsed.completedLabs && typeof parsed.completedLabs === "object" && !Array.isArray(parsed.completedLabs)
                ? (parsed.completedLabs as Record<string, unknown>)
                : parsed;
        const out: CompletedLabsMap = {};
        for (const [id, status] of Object.entries(source)) {
            if (/^[a-z0-9-]{2,64}$/.test(id.trim()) && (status === "verified" || status === "completed")) {
                out[id.trim()] = status;
            }
        }
        return Object.keys(out).length > 0 ? { completedLabs: out } : null;
    } catch {
        return null;
    }
}

export const OSCAR_TRAINING_INTERACTION_EVENT = "oscar:training-interaction";

export interface TrainingSessionInteractions {
    visitedRoutes: string[];
    injectedScenarios: string[];
    downloadedSamples: string[];
    copiedSnippets: string[];
    usedSpotlightIds: string[];
    openedSplitAdmin: boolean;
    openedSopPlaybook: boolean;
    openedCargoXray: boolean;
    importedCsv: boolean;
    testedWebRelayCoil: boolean;
    switchedScopedView: boolean;
    searchedMultiPassContainer: boolean;
    performedHealthTriage: boolean;
    submittedHumanAdjudication: boolean;
    inspectedEmlOrOcr: boolean;
    baselineOperatorAdjudicatedCount: number | null;
    baselineAdjudicatedWithEvidenceCount: number | null;
    baselineAdjudicatedWithVehicleIdCount: number | null;
    baselineGeneratedReportCount: number | null;
    baselineConfiguredLaneCount: number | null;
}

export type CompletedLabStatus = "verified" | "completed";
export type CompletedLabsMap = Record<string, CompletedLabStatus>;

export type TrainingInteractionEventDetail =
    | { type: "route-visited"; route: string }
    | { type: "scenario-injected"; scenario: string }
    | { type: "sample-downloaded"; fileName: string }
    | { type: "snippet-copied"; value: string }
    | { type: "spotlight-used"; id: string }
    | { type: "split-admin-opened" }
    | { type: "sop-playbook-opened" }
    | { type: "cargo-xray-opened" }
    | { type: "csv-imported" }
    | { type: "webrelay-coil-tested" }
    | { type: "scoped-view-changed" }
    | { type: "vehicle-searched"; query?: string }
    | { type: "health-triage-action" }
    | { type: "adjudication-submitted" }
    | { type: "eml-ocr-inspected" };

export const VALID_SANDBOX_TRACK_IDS: ReadonlySet<SandboxTrackId> = new Set<SandboxTrackId>([
    "operator",
    "supervisor",
    "administrator",
    "specialty",
]);

export function createEmptyTrainingInteractions(): TrainingSessionInteractions {
    return {
        visitedRoutes: [],
        injectedScenarios: [],
        downloadedSamples: [],
        copiedSnippets: [],
        usedSpotlightIds: [],
        openedSplitAdmin: false,
        openedSopPlaybook: false,
        openedCargoXray: false,
        importedCsv: false,
        testedWebRelayCoil: false,
        switchedScopedView: false,
        searchedMultiPassContainer: false,
        performedHealthTriage: false,
        submittedHumanAdjudication: false,
        inspectedEmlOrOcr: false,
        baselineOperatorAdjudicatedCount: null,
        baselineAdjudicatedWithEvidenceCount: null,
        baselineAdjudicatedWithVehicleIdCount: null,
        baselineGeneratedReportCount: null,
        baselineConfiguredLaneCount: null,
    };
}

export const EMPTY_TRAINING_INTERACTIONS: Readonly<TrainingSessionInteractions> =
    createEmptyTrainingInteractions();

export function normalizeTrainingRoute(route?: string | null): string {
    if (!route) return "/";
    const qIdx = route.indexOf("?");
    const rawPath = qIdx >= 0 ? route.slice(0, qIdx) : route;
    const trimmed = rawPath.trim().replace(/\/+$/, "");
    return trimmed === "" ? "/" : trimmed;
}

function dedupeStrings(items: unknown): string[] {
    if (!Array.isArray(items)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of items) {
        if (typeof item === "string") {
            const trimmed = item.trim();
            if (trimmed && !seen.has(trimmed)) {
                seen.add(trimmed);
                out.push(trimmed);
            }
        }
    }
    return out;
}

function asNullableNumber(val: unknown): number | null {
    return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function loadTrainingInteractions(): TrainingSessionInteractions {
    if (typeof window === "undefined") {
        return createEmptyTrainingInteractions();
    }
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY_TRAINING_INTERACTIONS);
        if (!raw) return createEmptyTrainingInteractions();
        const parsed = JSON.parse(raw) as Partial<TrainingSessionInteractions> | null;
        if (!parsed || typeof parsed !== "object") {
            return createEmptyTrainingInteractions();
        }
        return {
            visitedRoutes: dedupeStrings(parsed.visitedRoutes),
            injectedScenarios: dedupeStrings(parsed.injectedScenarios),
            downloadedSamples: dedupeStrings(parsed.downloadedSamples),
            copiedSnippets: dedupeStrings(parsed.copiedSnippets),
            usedSpotlightIds: dedupeStrings(parsed.usedSpotlightIds),
            openedSplitAdmin: Boolean(parsed.openedSplitAdmin),
            openedSopPlaybook: Boolean(parsed.openedSopPlaybook),
            openedCargoXray: Boolean(parsed.openedCargoXray),
            importedCsv: Boolean(parsed.importedCsv),
            testedWebRelayCoil: Boolean(parsed.testedWebRelayCoil),
            switchedScopedView: Boolean(parsed.switchedScopedView),
            searchedMultiPassContainer: Boolean(parsed.searchedMultiPassContainer),
            performedHealthTriage: Boolean(parsed.performedHealthTriage),
            submittedHumanAdjudication: Boolean(parsed.submittedHumanAdjudication),
            inspectedEmlOrOcr: Boolean(parsed.inspectedEmlOrOcr),
            baselineOperatorAdjudicatedCount: asNullableNumber(parsed.baselineOperatorAdjudicatedCount),
            baselineAdjudicatedWithEvidenceCount: asNullableNumber(parsed.baselineAdjudicatedWithEvidenceCount),
            baselineAdjudicatedWithVehicleIdCount: asNullableNumber(parsed.baselineAdjudicatedWithVehicleIdCount),
            baselineGeneratedReportCount: asNullableNumber(parsed.baselineGeneratedReportCount),
            baselineConfiguredLaneCount: asNullableNumber(parsed.baselineConfiguredLaneCount),
        };
    } catch {
        return createEmptyTrainingInteractions();
    }
}

export function saveTrainingInteractions(next: TrainingSessionInteractions): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(STORAGE_KEY_TRAINING_INTERACTIONS, JSON.stringify(next));
    } catch {
        // Ignore storage quota or restricted-mode errors
    }
}

export function applyTrainingInteraction(
    prev: TrainingSessionInteractions,
    detail: TrainingInteractionEventDetail,
): TrainingSessionInteractions {
    switch (detail.type) {
        case "route-visited": {
            const norm = normalizeTrainingRoute(detail.route);
            if (prev.visitedRoutes.includes(norm)) return prev;
            return { ...prev, visitedRoutes: [...prev.visitedRoutes, norm] };
        }
        case "scenario-injected": {
            if (!detail.scenario || prev.injectedScenarios.includes(detail.scenario)) return prev;
            return { ...prev, injectedScenarios: [...prev.injectedScenarios, detail.scenario] };
        }
        case "sample-downloaded": {
            if (!detail.fileName || prev.downloadedSamples.includes(detail.fileName)) return prev;
            return { ...prev, downloadedSamples: [...prev.downloadedSamples, detail.fileName] };
        }
        case "snippet-copied": {
            if (!detail.value || prev.copiedSnippets.includes(detail.value)) return prev;
            return { ...prev, copiedSnippets: [...prev.copiedSnippets, detail.value] };
        }
        case "spotlight-used": {
            if (!detail.id || prev.usedSpotlightIds.includes(detail.id)) return prev;
            return { ...prev, usedSpotlightIds: [...prev.usedSpotlightIds, detail.id] };
        }
        case "split-admin-opened": {
            if (prev.openedSplitAdmin) return prev;
            return { ...prev, openedSplitAdmin: true };
        }
        case "sop-playbook-opened": {
            if (prev.openedSopPlaybook) return prev;
            return { ...prev, openedSopPlaybook: true };
        }
        case "cargo-xray-opened": {
            if (prev.openedCargoXray) return prev;
            return { ...prev, openedCargoXray: true };
        }
        case "csv-imported": {
            if (prev.importedCsv) return prev;
            return { ...prev, importedCsv: true };
        }
        case "webrelay-coil-tested": {
            if (prev.testedWebRelayCoil) return prev;
            return { ...prev, testedWebRelayCoil: true };
        }
        case "scoped-view-changed": {
            if (prev.switchedScopedView) return prev;
            return { ...prev, switchedScopedView: true };
        }
        case "vehicle-searched": {
            if (prev.searchedMultiPassContainer) return prev;
            return { ...prev, searchedMultiPassContainer: true };
        }
        case "health-triage-action": {
            if (prev.performedHealthTriage) return prev;
            return { ...prev, performedHealthTriage: true };
        }
        case "adjudication-submitted": {
            if (prev.submittedHumanAdjudication) return prev;
            return { ...prev, submittedHumanAdjudication: true };
        }
        case "eml-ocr-inspected": {
            if (prev.inspectedEmlOrOcr) return prev;
            return { ...prev, inspectedEmlOrOcr: true };
        }
        default:
            return prev;
    }
}

export function dispatchTrainingInteraction(detail: TrainingInteractionEventDetail): void {
    if (typeof window === "undefined") return;
    window.dispatchEvent(
        new CustomEvent<TrainingInteractionEventDetail>(OSCAR_TRAINING_INTERACTION_EVENT, {
            detail,
        }),
    );
}

export function loadCompletedLabsMap(): CompletedLabsMap {
    if (typeof window === "undefined") return {};
    const out: CompletedLabsMap = {};
    try {
        const legacy = window.sessionStorage.getItem(STORAGE_KEY_LEGACY_MANUAL_LABS);
        if (legacy) {
            const arr = JSON.parse(legacy);
            if (Array.isArray(arr)) {
                for (const id of arr) {
                    if (typeof id === "string" && id.trim()) {
                        out[id.trim()] = "completed";
                    }
                }
            }
        }
        const saved = window.sessionStorage.getItem(STORAGE_KEY_COMPLETED_LABS);
        if (saved) {
            const parsed = JSON.parse(saved) as Record<string, unknown> | null;
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
                for (const [id, status] of Object.entries(parsed)) {
                    if (id.trim() && (status === "verified" || status === "completed")) {
                        out[id.trim()] = status;
                    }
                }
            }
        }
    } catch {
        // Ignore storage errors
    }
    return out;
}

export function saveCompletedLabsMap(next: CompletedLabsMap): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(STORAGE_KEY_COMPLETED_LABS, JSON.stringify(next));
    } catch {
        // Ignore storage errors
    }
}

export function loadSavedSelectedTrack(): SandboxTrackId | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY_SELECTED_TRACK)?.trim() as SandboxTrackId | undefined;
        return raw && VALID_SANDBOX_TRACK_IDS.has(raw) ? raw : null;
    } catch {
        return null;
    }
}

export function saveSelectedTrack(trackId: SandboxTrackId): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(STORAGE_KEY_SELECTED_TRACK, trackId);
    } catch {
        // Ignore storage errors
    }
}

export function loadSavedSelectedLabId(): string | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY_SELECTED_LAB)?.trim();
        return raw || null;
    } catch {
        return null;
    }
}

export function saveSelectedLabId(labId: string): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.setItem(STORAGE_KEY_SELECTED_LAB, labId);
    } catch {
        // Ignore storage errors
    }
}

export function loadWelcomeDismissed(): boolean {
    if (typeof window === "undefined") return false;
    try {
        return window.sessionStorage.getItem(STORAGE_KEY_WELCOME_DISMISSED) === "1";
    } catch {
        return false;
    }
}

export function saveWelcomeDismissed(dismissed: boolean): void {
    if (typeof window === "undefined") return;
    try {
        if (dismissed) {
            window.sessionStorage.setItem(STORAGE_KEY_WELCOME_DISMISSED, "1");
        } else {
            window.sessionStorage.removeItem(STORAGE_KEY_WELCOME_DISMISSED);
        }
    } catch {
        // Ignore storage errors
    }
}

export function clearAllTrainingSessionState(): void {
    if (typeof window === "undefined") return;
    try {
        window.sessionStorage.removeItem(STORAGE_KEY_TRAINING_INTERACTIONS);
        window.sessionStorage.removeItem(STORAGE_KEY_COMPLETED_LABS);
        window.sessionStorage.removeItem(STORAGE_KEY_SELECTED_TRACK);
        window.sessionStorage.removeItem(STORAGE_KEY_SELECTED_LAB);
        window.sessionStorage.removeItem(STORAGE_KEY_WELCOME_DISMISSED);
        window.sessionStorage.removeItem(STORAGE_KEY_LEGACY_MANUAL_LABS);
        const sessionKeys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
            const k = window.localStorage.key(i);
            if (k && k.startsWith(STORAGE_KEY_SESSION_PROGRESS_PREFIX)) {
                sessionKeys.push(k);
            }
        }
        for (const k of sessionKeys) {
            window.localStorage.removeItem(k);
        }
    } catch {
        // Ignore storage errors
    }
}

/**
 * Strips raw Markdown backticks and inline `{{icon:...}}` tokens for clean screen-reader
 * announcements and PDF Completion Record titles.
 */
export function stripMarkdownAndIconTokens(text: string): string {
    if (!text) return "";
    return text
        .replace(/\{\{icon:[a-z-]+\}\}/g, "")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/`+/g, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\s+/g, " ")
        .trim();
}
