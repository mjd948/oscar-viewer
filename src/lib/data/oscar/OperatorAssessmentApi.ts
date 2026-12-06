import {INode} from "@/lib/data/osh/Node";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import {resolveNodeDiagnosticsBases} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {parseAdjudicationProvenance} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";

export const OPERATOR_ASSESSMENT_SCHEMA_VERSION = 1;
export const DEFAULT_OPERATOR_ASSESSMENT_TIMEOUT_MS = 15_000;

export type OperatorAccountStatus =
    | "ACTIVE"
    | "INACTIVE_HISTORICAL"
    | "AUTOMATED"
    | "UNATTRIBUTED";

export type OperatorAttentionFlag =
    | "HIGH_BULK_RATIO"
    | "NEUTRON_BULK_CLEARANCE"
    | "HIGH_LATENCY"
    | "SINGLE_CODE_DOMINANCE"
    | "RAPID_BURST_CLUSTER"
    | string;

export type OperatorBackfillState = "IDLE" | "RUNNING" | "COMPLETED" | "FAILED";

export interface OperatorAttentionFlagDetail {
    code: OperatorAttentionFlag;
    severity: string;
    summary: string;
    overlappingFaultOrWeatherContext: boolean;
}

export interface OperatorAssessmentBackfillStatus {
    state: OperatorBackfillState;
    startedAt: string | null;
    completedAt: string | null;
    processedRecords: number;
    processedMonths: number;
    totalMonthsDiscovered: number;
    currentMonth: string | null;
    lastError: string | null;
}

export interface OperatorAssessmentSummary {
    operatorCount: number;
    humanOperatorCount: number;
    inactiveHistoricalOperatorCount: number;
    automatedActorCount: number;
    unattributedActorCount: number;
    totalActions: number;
    uniqueAlarmsTouched: number;
    totalInitialTriages: number;
    totalReAdjudications: number;
    totalSecondaryRequested: number;
    totalSecondaryCompleted: number;
    totalDispositionRevisions: number;
    totalOverturnedInitials: number;
    siteOverturnRatePct: number;
    modeCounts: Record<string, number>;
    totalBulkActions: number;
    totalBulkBatches: number;
    siteBulkRatioPct: number;
    totalNeutronActions: number;
    totalNeutronBulkCount: number;
    faultOrWeatherContextBulkCount: number;
    rapidBurstClusterCount: number;
    initialLatencySamples: number;
    latencyP50Sec: number | null;
    latencyP90Sec: number | null;
    latencyMaxSec: number | null;
    latencyHistogram: Record<string, number>;
    observedDwellSamples: number;
    avgDwellSec: number | null;
    flaggedOperatorCount: number;
    attentionFlagCounts: Record<string, number>;
}

export interface OperatorAssessmentRow {
    username: string;
    displayName?: string | null;
    accountStatus: OperatorAccountStatus;
    activeDays: number;
    lanesTouched: string[];
    totalActions: number;
    uniqueAlarmsTouched: number;
    initialTriageCount: number;
    reAdjudicationCount: number;
    secondaryRequestedCount: number;
    secondaryCompletedCount: number;
    dispositionRevisionCount: number;
    overturnedByLaterReviewerCount: number;
    overturnRatePct: number;
    modeCounts: Record<string, number>;
    bulkActionCount: number;
    singleActionCount: number;
    bulkBatchCount: number;
    bulkRatioPct: number;
    neutronActionCount: number;
    neutronBulkCount: number;
    gammaActionCount: number;
    faultOrWeatherContextBulkCount: number;
    rapidBurstClusterCount: number;
    rapidBurstActionCount: number;
    codeCounts: Record<string, number>;
    distinctCodeCount: number;
    dominantCode: number | null;
    dominantCodeLabel: string | null;
    dominantCodeSharePct: number;
    initialLatencySamples: number;
    latencyP50Sec: number | null;
    latencyP90Sec: number | null;
    latencyMaxSec: number | null;
    latencyHistogram: Record<string, number>;
    observedDwellSamples: number;
    avgDwellSec: number | null;
    minDwellSec: number | null;
    maxDwellSec: number | null;
    commentRatePct: number | null;
    secondaryInspectionRatePct: number;
    firstActionAt: string | null;
    lastActionAt: string | null;
    attentionFlags: OperatorAttentionFlag[];
    attentionFlagDetails: OperatorAttentionFlagDetail[];
}

export interface OperatorBulkBatchRecord {
    batchId: string;
    username: string;
    accountStatus: OperatorAccountStatus;
    submissionMode: string;
    rapidBurstDetected: boolean;
    startedAt: string;
    endedAt: string;
    durationSec: number;
    eventCount: number;
    declaredBatchSize: number | null;
    primaryCode: number | null;
    primaryCodeLabel: string | null;
    codeCounts: Record<string, number>;
    laneUids: string[];
    laneNames: string[];
    neutronAlarmCount: number;
    gammaAlarmCount: number;
    observedDwellSamples: number;
    avgDwellSec: number | null;
    overlappingFaultOrWeatherContext: boolean;
    overlappingContextCodes: string[];
    overlappingContextSummary: string;
    commentSummary: string;
}

export interface OperatorAssessmentPayload {
    schemaVersion: number;
    generatedAt: string;
    nodeId: string;
    siteName: string;
    windowStart: string;
    windowEnd: string;
    laneUidFilter: string[];
    backfill: OperatorAssessmentBackfillStatus | null;
    summary: OperatorAssessmentSummary;
    operators: OperatorAssessmentRow[];
    recentBulkBatches: OperatorBulkBatchRecord[];
}

export interface FetchOperatorAssessmentOptions {
    start?: string | null;
    end?: string | null;
    laneUIDs?: readonly string[] | null;
    includeBatches?: boolean;
    signal?: AbortSignal;
    timeoutMs?: number;
}

export type OperatorAssessmentErrorCode =
    | "unauthorized"
    | "forbidden"
    | "unsupported"
    | "timeout"
    | "aborted"
    | "network"
    | "invalid"
    | "error";

export class OperatorAssessmentApiError extends Error {
    status: number | null;
    code: OperatorAssessmentErrorCode;

    constructor(message: string, code: OperatorAssessmentErrorCode, status: number | null = null) {
        super(message);
        this.name = "OperatorAssessmentApiError";
        this.code = code;
        this.status = status;
    }
}

export interface OperatorAssessmentFetchResult {
    ok: boolean;
    status: number | null;
    payload: OperatorAssessmentPayload | null;
    errorCode?: OperatorAssessmentErrorCode;
    errorMessage?: string;
}

export interface OperatorAssessmentBackfillResult {
    ok: boolean;
    status: number | null;
    backfill: OperatorAssessmentBackfillStatus | null;
    error?: string;
}

function asNumber(value: unknown, fallback = 0): number {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim().length > 0) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function asNullableNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === "") return null;
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function asNonEmptyString(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

function asStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value
        .map((item) => String(item ?? "").trim())
        .filter((item) => item.length > 0);
}

function asNumberMap(value: unknown): Record<string, number> {
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const out: Record<string, number> = {};
    for (const [key, rawVal] of Object.entries(value as Record<string, unknown>)) {
        const num = asNumber(rawVal, NaN);
        if (Number.isFinite(num)) {
            out[key] = num;
        }
    }
    return out;
}

function normalizeAccountStatus(value: unknown): OperatorAccountStatus {
    const upper = String(value ?? "").trim().toUpperCase();
    if (upper === "ACTIVE") return "ACTIVE";
    if (upper === "INACTIVE_HISTORICAL" || upper === "INACTIVE" || upper === "HISTORICAL") {
        return "INACTIVE_HISTORICAL";
    }
    if (upper === "AUTOMATED" || upper === "AUTO") return "AUTOMATED";
    if (upper === "UNATTRIBUTED" || upper === "UNKNOWN") return "UNATTRIBUTED";
    return "ACTIVE";
}

function normalizeBackfillState(rawState: unknown, obj: Record<string, unknown>): OperatorBackfillState {
    const upper = String(rawState ?? "").trim().toUpperCase();
    if (upper === "RUNNING" || upper === "IN_PROGRESS") return "RUNNING";
    if (upper === "COMPLETED" || upper === "COMPLETE") return "COMPLETED";
    if (upper === "FAILED" || upper === "ERROR") return "FAILED";
    if (upper === "IDLE" || upper === "PENDING") return "IDLE";
    if (obj.inProgress === true || obj.running === true) return "RUNNING";
    if (obj.complete === true || obj.completed === true) return "COMPLETED";
    return "IDLE";
}

function normalizeBackfillStatus(raw: unknown): OperatorAssessmentBackfillStatus | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return null;
    }
    const obj = raw as Record<string, unknown>;
    return {
        state: normalizeBackfillState(obj.state ?? obj.status, obj),
        startedAt: asNonEmptyString(obj.startedAt),
        completedAt: asNonEmptyString(obj.completedAt ?? obj.lastCompletedAt),
        processedRecords: asNumber(obj.processedRecords ?? obj.processedCommands ?? obj.scannedCommands, 0),
        processedMonths: asNumber(obj.processedMonths, 0),
        totalMonthsDiscovered: asNumber(obj.totalMonthsDiscovered, 0),
        currentMonth: asNonEmptyString(obj.currentMonth),
        lastError: asNonEmptyString(obj.lastError ?? obj.error),
    };
}

function normalizeAttentionFlagDetails(raw: unknown): OperatorAttentionFlagDetail[] {
    if (!Array.isArray(raw)) return [];
    const details: OperatorAttentionFlagDetail[] = [];
    for (const item of raw) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const obj = item as Record<string, unknown>;
        const code = asNonEmptyString(obj.code);
        if (!code) continue;
        details.push({
            code,
            severity: asNonEmptyString(obj.severity) ?? "WARN",
            summary: asNonEmptyString(obj.summary) ?? "",
            overlappingFaultOrWeatherContext: Boolean(obj.overlappingFaultOrWeatherContext),
        });
    }
    return details;
}

function normalizeOperatorRow(raw: unknown): OperatorAssessmentRow | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    const username = asNonEmptyString(obj.username ?? obj.operator ?? obj.user) ?? "(unattributed)";
    const totalActions = asNumber(obj.totalActions ?? obj.totalAdjudications, 0);
    const uniqueAlarmsTouched = asNumber(obj.uniqueAlarmsTouched ?? obj.uniqueAlarms, totalActions);
    const initialTriageCount = asNumber(obj.initialTriageCount ?? obj.initialAdjudications, 0);
    const reAdjudicationCount = asNumber(obj.reAdjudicationCount ?? obj.reAdjudications, 0);
    const secondaryRequestedCount = asNumber(obj.secondaryRequestedCount, 0);
    const secondaryCompletedCount = asNumber(obj.secondaryCompletedCount, 0);
    const dispositionRevisionCount = asNumber(obj.dispositionRevisionCount ?? obj.revisionsCount, 0);
    const overturnedByLaterReviewerCount = asNumber(obj.overturnedByLaterReviewerCount ?? obj.overturnedCount, 0);
    const overturnRatePct = asNumber(obj.overturnRatePct, 0);
    const bulkActionCount = asNumber(obj.bulkActionCount ?? obj.bulkCount, 0);
    const singleActionCount = asNumber(
        obj.singleActionCount ?? obj.singleCount,
        Math.max(0, totalActions - bulkActionCount),
    );
    const bulkRatioPct = asNumber(
        obj.bulkRatioPct,
        totalActions > 0 ? Math.round((bulkActionCount / totalActions) * 1000) / 10 : 0,
    );
    const modeCounts = asNumberMap(obj.modeCounts);
    const codeCounts = asNumberMap(obj.codeCounts);
    const distinctFromMap = Object.values(codeCounts).filter((count) => count > 0).length;
    const distinctCodeCount = asNumber(
        obj.distinctCodeCount ?? obj.distinctDispositionCodes,
        distinctFromMap,
    );
    const observedDwellSamples = asNumber(obj.observedDwellSamples ?? obj.dwellSampleCount, 0);
    const rawAvgDwell = asNullableNumber(obj.avgDwellSec ?? obj.meanDwellSec ?? obj.meanReviewDurationSec);
    const avgDwellSec = observedDwellSamples > 0 ? rawAvgDwell : null;
    const secondaryTotal = secondaryRequestedCount + secondaryCompletedCount;
    const secondaryInspectionRatePct = asNumber(
        obj.secondaryInspectionRatePct ?? obj.secondaryRatePct,
        totalActions > 0 ? Math.round((secondaryTotal / totalActions) * 1000) / 10 : 0,
    );

    return {
        username,
        displayName: asNonEmptyString(obj.displayName),
        accountStatus: normalizeAccountStatus(obj.accountStatus ?? obj.status),
        activeDays: asNumber(obj.activeDays, 0),
        lanesTouched: asStringArray(obj.lanesTouched),
        totalActions,
        uniqueAlarmsTouched,
        initialTriageCount,
        reAdjudicationCount,
        secondaryRequestedCount,
        secondaryCompletedCount,
        dispositionRevisionCount,
        overturnedByLaterReviewerCount,
        overturnRatePct,
        modeCounts,
        bulkActionCount,
        singleActionCount,
        bulkBatchCount: asNumber(obj.bulkBatchCount, 0),
        bulkRatioPct,
        neutronActionCount: asNumber(obj.neutronActionCount, 0),
        neutronBulkCount: asNumber(obj.neutronBulkCount ?? obj.neutronBulkClearanceCount, 0),
        gammaActionCount: asNumber(obj.gammaActionCount, 0),
        faultOrWeatherContextBulkCount: asNumber(obj.faultOrWeatherContextBulkCount, 0),
        rapidBurstClusterCount: asNumber(obj.rapidBurstClusterCount ?? obj.rapidBurstCount, 0),
        rapidBurstActionCount: asNumber(obj.rapidBurstActionCount, 0),
        codeCounts,
        distinctCodeCount,
        dominantCode: asNullableNumber(obj.dominantCode ?? obj.topCode),
        dominantCodeLabel: asNonEmptyString(obj.dominantCodeLabel ?? obj.topCodeLabel),
        dominantCodeSharePct: asNumber(obj.dominantCodeSharePct ?? obj.topCodeSharePct ?? obj.topCodePct, 0),
        initialLatencySamples: asNumber(obj.initialLatencySamples, 0),
        latencyP50Sec: asNullableNumber(obj.latencyP50Sec ?? obj.medianInitialLatencySec ?? obj.p50InitialLatencySec),
        latencyP90Sec: asNullableNumber(obj.latencyP90Sec ?? obj.p90InitialLatencySec),
        latencyMaxSec: asNullableNumber(obj.latencyMaxSec ?? obj.maxInitialLatencySec),
        latencyHistogram: asNumberMap(obj.latencyHistogram),
        observedDwellSamples,
        avgDwellSec,
        minDwellSec: observedDwellSamples > 0 ? asNullableNumber(obj.minDwellSec) : null,
        maxDwellSec: observedDwellSamples > 0 ? asNullableNumber(obj.maxDwellSec) : null,
        commentRatePct: asNullableNumber(obj.commentRatePct ?? obj.feedbackRatePct),
        secondaryInspectionRatePct,
        firstActionAt: asNonEmptyString(obj.firstActionAt),
        lastActionAt: asNonEmptyString(obj.lastActionAt),
        attentionFlags: asStringArray(obj.attentionFlags ?? obj.flags),
        attentionFlagDetails: normalizeAttentionFlagDetails(obj.attentionFlagDetails),
    };
}

function normalizeBulkBatchRecord(raw: unknown, index: number): OperatorBulkBatchRecord | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    const rawComment = asNonEmptyString(obj.commentSummary ?? obj.feedbackSummary ?? obj.feedback) ?? "";
    const cleanedComment = parseAdjudicationProvenance(rawComment).cleanText;
    const laneNames = asStringArray(obj.laneNames ?? obj.lanes);
    const laneUids = asStringArray(obj.laneUids);
    const overlappingContextCodes = asStringArray(
        obj.overlappingContextCodes ?? obj.contextDtcCodes ?? obj.faultCodes,
    );
    const overlappingContextSummary = asNonEmptyString(
        obj.overlappingContextSummary ?? obj.contextSummary ?? obj.faultOrWeatherSummary,
    ) ?? "";
    const overlappingFaultOrWeatherContext = Boolean(
        obj.overlappingFaultOrWeatherContext
        ?? obj.faultOrWeatherContext
        ?? obj.hasFaultOrWeatherContext
        ?? overlappingContextCodes.length > 0,
    );
    const submissionMode = asNonEmptyString(obj.submissionMode ?? obj.mode) ?? "BULK_UI";
    const startedAt = asNonEmptyString(obj.startedAt ?? obj.timestamp ?? obj.firstTimestamp) ?? "";
    const endedAt = asNonEmptyString(obj.endedAt ?? obj.timestamp ?? obj.lastTimestamp) ?? startedAt;
    const observedDwellSamples = asNumber(obj.observedDwellSamples, 0);
    const rawAvgDwell = asNullableNumber(obj.avgDwellSec ?? obj.dwellSec);

    return {
        batchId: asNonEmptyString(obj.batchId) ?? `batch-${index}`,
        username: asNonEmptyString(obj.username ?? obj.operator) ?? "(unattributed)",
        accountStatus: normalizeAccountStatus(obj.accountStatus),
        submissionMode,
        rapidBurstDetected: Boolean(
            obj.rapidBurstDetected ?? obj.rapidBurst ?? submissionMode.toUpperCase() === "RAPID_BURST",
        ),
        startedAt,
        endedAt,
        durationSec: asNumber(obj.durationSec, 0),
        eventCount: asNumber(obj.eventCount ?? obj.count ?? obj.batchSize, 0),
        declaredBatchSize: asNullableNumber(obj.declaredBatchSize),
        primaryCode: asNullableNumber(obj.primaryCode ?? obj.adjudicationCode ?? obj.code),
        primaryCodeLabel: asNonEmptyString(obj.primaryCodeLabel ?? obj.adjudicationLabel ?? obj.dispositionLabel),
        codeCounts: asNumberMap(obj.codeCounts),
        laneUids,
        laneNames: laneNames.length > 0 ? laneNames : laneUids,
        neutronAlarmCount: asNumber(obj.neutronAlarmCount ?? obj.neutronCount, 0),
        gammaAlarmCount: asNumber(obj.gammaAlarmCount, 0),
        observedDwellSamples,
        avgDwellSec: observedDwellSamples > 0 || obj.dwellSec != null ? rawAvgDwell : null,
        overlappingFaultOrWeatherContext,
        overlappingContextCodes,
        overlappingContextSummary,
        commentSummary: cleanedComment,
    };
}

export function normalizeOperatorAssessmentPayload(
    raw: unknown,
    fallbackSiteName?: string,
    fallbackNodeId?: string,
): OperatorAssessmentPayload {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new OperatorAssessmentApiError(
            "Invalid operator assessment payload",
            "invalid",
        );
    }
    const obj = raw as Record<string, unknown>;
    const operators = Array.isArray(obj.operators)
        ? obj.operators.map(normalizeOperatorRow).filter((row): row is OperatorAssessmentRow => row !== null)
        : [];
    const recentBulkBatches = Array.isArray(obj.recentBulkBatches)
        ? obj.recentBulkBatches
            .map((batch, idx) => normalizeBulkBatchRecord(batch, idx))
            .filter((batch): batch is OperatorBulkBatchRecord => batch !== null)
        : [];

    const rawSummary = (obj.summary && typeof obj.summary === "object" && !Array.isArray(obj.summary))
        ? (obj.summary as Record<string, unknown>)
        : {};

    const totalActions = asNumber(
        rawSummary.totalActions ?? rawSummary.totalAdjudications,
        operators.reduce((sum, op) => sum + op.totalActions, 0),
    );
    const totalBulkActions = asNumber(
        rawSummary.totalBulkActions ?? rawSummary.bulkActionCount ?? rawSummary.bulkCount,
        operators.reduce((sum, op) => sum + op.bulkActionCount, 0),
    );
    const observedDwellSamples = asNumber(
        rawSummary.observedDwellSamples,
        operators.reduce((sum, op) => sum + op.observedDwellSamples, 0),
    );
    const summary: OperatorAssessmentSummary = {
        operatorCount: asNumber(rawSummary.operatorCount, operators.length),
        humanOperatorCount: asNumber(
            rawSummary.humanOperatorCount,
            operators.filter((op) => op.accountStatus === "ACTIVE" || op.accountStatus === "INACTIVE_HISTORICAL").length,
        ),
        inactiveHistoricalOperatorCount: asNumber(
            rawSummary.inactiveHistoricalOperatorCount,
            operators.filter((op) => op.accountStatus === "INACTIVE_HISTORICAL").length,
        ),
        automatedActorCount: asNumber(
            rawSummary.automatedActorCount,
            operators.filter((op) => op.accountStatus === "AUTOMATED").length,
        ),
        unattributedActorCount: asNumber(
            rawSummary.unattributedActorCount,
            operators.filter((op) => op.accountStatus === "UNATTRIBUTED").length,
        ),
        totalActions,
        uniqueAlarmsTouched: asNumber(
            rawSummary.uniqueAlarmsTouched ?? rawSummary.uniqueAlarms,
            operators.reduce((sum, op) => sum + op.uniqueAlarmsTouched, 0),
        ),
        totalInitialTriages: asNumber(
            rawSummary.totalInitialTriages ?? rawSummary.initialTriageCount,
            operators.reduce((sum, op) => sum + op.initialTriageCount, 0),
        ),
        totalReAdjudications: asNumber(
            rawSummary.totalReAdjudications ?? rawSummary.reAdjudicationCount,
            operators.reduce((sum, op) => sum + op.reAdjudicationCount, 0),
        ),
        totalSecondaryRequested: asNumber(
            rawSummary.totalSecondaryRequested ?? rawSummary.secondaryRequestedCount,
            operators.reduce((sum, op) => sum + op.secondaryRequestedCount, 0),
        ),
        totalSecondaryCompleted: asNumber(
            rawSummary.totalSecondaryCompleted ?? rawSummary.secondaryCompletedCount,
            operators.reduce((sum, op) => sum + op.secondaryCompletedCount, 0),
        ),
        totalDispositionRevisions: asNumber(
            rawSummary.totalDispositionRevisions ?? rawSummary.dispositionRevisionCount,
            operators.reduce((sum, op) => sum + op.dispositionRevisionCount, 0),
        ),
        totalOverturnedInitials: asNumber(
            rawSummary.totalOverturnedInitials,
            operators.reduce((sum, op) => sum + op.overturnedByLaterReviewerCount, 0),
        ),
        siteOverturnRatePct: asNumber(rawSummary.siteOverturnRatePct, 0),
        modeCounts: asNumberMap(rawSummary.modeCounts),
        totalBulkActions,
        totalBulkBatches: asNumber(
            rawSummary.totalBulkBatches,
            operators.reduce((sum, op) => sum + op.bulkBatchCount, 0),
        ),
        siteBulkRatioPct: asNumber(
            rawSummary.siteBulkRatioPct ?? rawSummary.bulkRatioPct,
            totalActions > 0 ? Math.round((totalBulkActions / totalActions) * 1000) / 10 : 0,
        ),
        totalNeutronActions: asNumber(
            rawSummary.totalNeutronActions,
            operators.reduce((sum, op) => sum + op.neutronActionCount, 0),
        ),
        totalNeutronBulkCount: asNumber(
            rawSummary.totalNeutronBulkCount ?? rawSummary.neutronBulkClearanceCount,
            operators.reduce((sum, op) => sum + op.neutronBulkCount, 0),
        ),
        faultOrWeatherContextBulkCount: asNumber(
            rawSummary.faultOrWeatherContextBulkCount,
            operators.reduce((sum, op) => sum + op.faultOrWeatherContextBulkCount, 0),
        ),
        rapidBurstClusterCount: asNumber(
            rawSummary.rapidBurstClusterCount,
            operators.reduce((sum, op) => sum + op.rapidBurstClusterCount, 0),
        ),
        initialLatencySamples: asNumber(
            rawSummary.initialLatencySamples,
            operators.reduce((sum, op) => sum + op.initialLatencySamples, 0),
        ),
        latencyP50Sec: asNullableNumber(
            rawSummary.latencyP50Sec ?? rawSummary.medianInitialLatencySec ?? rawSummary.p50InitialLatencySec,
        ),
        latencyP90Sec: asNullableNumber(
            rawSummary.latencyP90Sec ?? rawSummary.p90InitialLatencySec,
        ),
        latencyMaxSec: asNullableNumber(
            rawSummary.latencyMaxSec ?? rawSummary.maxInitialLatencySec,
        ),
        latencyHistogram: asNumberMap(rawSummary.latencyHistogram),
        observedDwellSamples,
        avgDwellSec: observedDwellSamples > 0 ? asNullableNumber(rawSummary.avgDwellSec) : null,
        flaggedOperatorCount: asNumber(
            rawSummary.flaggedOperatorCount,
            operators.filter((op) => op.attentionFlags.length > 0).length,
        ),
        attentionFlagCounts: asNumberMap(rawSummary.attentionFlagCounts),
    };

    return {
        schemaVersion: asNumber(obj.schemaVersion, OPERATOR_ASSESSMENT_SCHEMA_VERSION),
        generatedAt: asNonEmptyString(obj.generatedAt) ?? new Date().toISOString(),
        nodeId: asNonEmptyString(obj.nodeId) ?? fallbackNodeId ?? "",
        siteName: asNonEmptyString(obj.siteName) ?? fallbackSiteName ?? "",
        windowStart: asNonEmptyString(obj.windowStart) ?? "",
        windowEnd: asNonEmptyString(obj.windowEnd) ?? "",
        laneUidFilter: asStringArray(obj.laneUidFilter),
        backfill: normalizeBackfillStatus(obj.backfill),
        summary,
        operators,
        recentBulkBatches,
    };
}

function buildAuthHeaders(node?: INode | null): Record<string, string> {
    if (node && typeof node.getBasicAuthHeader === "function") {
        return {...node.getBasicAuthHeader()};
    }
    return {};
}

function buildQueryString(options?: FetchOperatorAssessmentOptions): string {
    const params = new URLSearchParams();
    if (options?.start && options.start.trim().length > 0) {
        params.set("start", options.start.trim());
    }
    if (options?.end && options.end.trim().length > 0) {
        params.set("end", options.end.trim());
    }
    if (options?.laneUIDs && options.laneUIDs.length > 0) {
        const cleaned = options.laneUIDs.map((uid) => uid.trim()).filter(Boolean);
        if (cleaned.length > 0) {
            params.set("laneUID", cleaned.join(","));
        }
    }
    if (options?.includeBatches !== undefined) {
        params.set("includeBatches", options.includeBatches ? "true" : "false");
    }
    const qs = params.toString();
    return qs ? `?${qs}` : "";
}

function createBoundedSignal(
    externalSignal?: AbortSignal,
    timeoutMs: number = DEFAULT_OPERATOR_ASSESSMENT_TIMEOUT_MS,
): {
    signal: AbortSignal;
    didTimeout: () => boolean;
    cleanup: () => void;
} {
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => {
        controller.abort(externalSignal?.reason);
    };
    if (externalSignal) {
        if (externalSignal.aborted) {
            controller.abort(externalSignal.reason);
        } else {
            externalSignal.addEventListener("abort", onExternalAbort, {once: true});
        }
    }

    const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0
        ? timeoutMs
        : DEFAULT_OPERATOR_ASSESSMENT_TIMEOUT_MS;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, effectiveTimeout);

    return {
        signal: controller.signal,
        didTimeout: () => timedOut,
        cleanup: () => {
            clearTimeout(timer);
            if (externalSignal) {
                externalSignal.removeEventListener("abort", onExternalAbort);
            }
        },
    };
}

export async function fetchOperatorAssessment(
    node?: INode | null,
    options?: FetchOperatorAssessmentOptions,
): Promise<OperatorAssessmentPayload> {
    const bases = resolveNodeDiagnosticsBases(node);
    const query = buildQueryString(options);
    const headers: Record<string, string> = {
        Accept: "application/json",
        ...buildAuthHeaders(node),
    };

    const bounded = createBoundedSignal(options?.signal, options?.timeoutMs);
    let sawNotFound = false;

    try {
        for (const base of bases) {
            const url = `${base}/operator-assessment${query}`;
            const res = await fetch(url, {
                method: "GET",
                headers,
                credentials: resolveFetchCredentials(url, headers),
                cache: "no-store",
                signal: bounded.signal,
            });
            if (res.status === 404) {
                sawNotFound = true;
                continue;
            }
            if (res.status === 401) {
                throw new OperatorAssessmentApiError(
                    "Authentication required for operator assessment",
                    "unauthorized",
                    401,
                );
            }
            if (res.status === 403) {
                throw new OperatorAssessmentApiError(
                    "Administrator privileges required for operator assessment",
                    "forbidden",
                    403,
                );
            }
            if (!res.ok) {
                throw new OperatorAssessmentApiError(
                    `Operator assessment request failed with HTTP ${res.status}`,
                    "error",
                    res.status,
                );
            }
            const data = await res.json();
            return normalizeOperatorAssessmentPayload(data, node?.name, node?.id);
        }

        if (sawNotFound) {
            throw new OperatorAssessmentApiError(
                "Operator assessment endpoint is not supported on this OSCAR node (requires v4.2.0+)",
                "unsupported",
                404,
            );
        }
        throw new OperatorAssessmentApiError(
            "Unable to resolve operator assessment endpoint",
            "error",
            null,
        );
    } catch (error: unknown) {
        if (error instanceof OperatorAssessmentApiError) {
            throw error;
        }
        if (bounded.didTimeout()) {
            throw new OperatorAssessmentApiError(
                "Operator assessment request timed out",
                "timeout",
                null,
            );
        }
        if (options?.signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) {
            throw new OperatorAssessmentApiError(
                "Operator assessment request was aborted",
                "aborted",
                null,
            );
        }
        throw new OperatorAssessmentApiError(
            error instanceof Error ? error.message : String(error),
            "network",
            null,
        );
    } finally {
        bounded.cleanup();
    }
}

export async function fetchOperatorAssessmentSafe(
    node?: INode | null,
    options?: FetchOperatorAssessmentOptions,
): Promise<OperatorAssessmentFetchResult> {
    try {
        const payload = await fetchOperatorAssessment(node, options);
        return {ok: true, status: 200, payload};
    } catch (error: unknown) {
        if (error instanceof OperatorAssessmentApiError) {
            return {
                ok: false,
                status: error.status,
                payload: null,
                errorCode: error.code,
                errorMessage: error.message,
            };
        }
        return {
            ok: false,
            status: null,
            payload: null,
            errorCode: "error",
            errorMessage: error instanceof Error ? error.message : String(error),
        };
    }
}

export async function triggerOperatorAssessmentBackfill(
    node?: INode | null,
    options?: {signal?: AbortSignal; timeoutMs?: number},
): Promise<OperatorAssessmentBackfillResult> {
    const bases = resolveNodeDiagnosticsBases(node);
    const headers: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "OSCAR-Viewer",
        ...buildAuthHeaders(node),
    };
    const bounded = createBoundedSignal(options?.signal, options?.timeoutMs);

    try {
        for (const base of bases) {
            const url = `${base}/operator-assessment/backfill`;
            const res = await fetch(url, {
                method: "POST",
                headers,
                credentials: resolveFetchCredentials(url, headers),
                cache: "no-store",
                body: JSON.stringify({}),
                signal: bounded.signal,
            });
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return {
                    ok: false,
                    status: res.status,
                    backfill: null,
                    error: `HTTP ${res.status}`,
                };
            }
            const data: unknown = await res.json().catch((): unknown => null);
            const backfillSource = data && typeof data === "object" && "backfill" in (data as Record<string, unknown>)
                ? (data as Record<string, unknown>).backfill
                : data;
            return {
                ok: true,
                status: res.status,
                backfill: normalizeBackfillStatus(backfillSource),
            };
        }
        return {
            ok: false,
            status: 404,
            backfill: null,
            error: "Unsupported on this node",
        };
    } catch (error: unknown) {
        return {
            ok: false,
            status: null,
            backfill: null,
            error: bounded.didTimeout()
                ? "Request timed out"
                : (error instanceof Error ? error.message : String(error)),
        };
    } finally {
        bounded.cleanup();
    }
}
