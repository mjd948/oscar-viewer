/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {INode} from "@/lib/data/osh/Node";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";

export type DiagnosticDomain = "ALL" | "SENSORS" | "NETWORK" | "HOST";
export type DiagnosticSeverity = "ADVISORY" | "MAINTENANCE" | "CRITICAL";
export type DiagnosticIndicatorState =
    | "ACTIVE"
    | "DEFERRED_MAINTENANCE"
    | "SNOOZED"
    | "DISMISSED"
    | "RESOLVED";
export type DiagnosticAckAction =
    | "SNOOZE_24H"
    | "SNOOZE_7D"
    | "SNOOZE_30D"
    | "DEFER_FOR_MAINTENANCE"
    | "DISMISS_AT_BASELINE"
    | "RESOLVE"
    | "REOPEN";

export type ServiceAnnotationScope = "LANE" | "MOBILE" | "NETWORK" | "HOST";
export type ServiceAnnotationCategory =
    | "HARDWARE_REPLACE"
    | "CALIBRATION"
    | "CLEANING_ALIGNMENT"
    | "NETWORK_FIX"
    | "FIRMWARE_UPDATE"
    | "OTHER";

export type FleetMatrixDailyState =
    | "OK"
    | "ADVISORY"
    | "MAINTENANCE"
    | "CRITICAL"
    | "OFFLINE"
    | "UNKNOWN";

export type FleetExportPseudonymMode = "EPHEMERAL_PER_EXPORT" | "LONGITUDINAL_SITE_HASH";

export interface AffectedSummaryItem {
    type: "CAMERA_DOWN" | "RPM_OFFLINE" | "TAMPER_ACTIVE" | "MAINTENANCE_DTC" | string;
    targetUid: string;
    label: string;
    severity: DiagnosticSeverity | string;
    dtcCode?: string | null;
    since?: string | null;
    domain?: string | null;
    subsystemType?: string | null;
    equipmentFamily?: string | null;
    drilldownLinks?: IndicatorDrilldownLinks | null;
}

export interface ExceptionStripSummary {
    camerasDown: number;
    rpmsOffline: number;
    tampersActive: number;
    activeMaintenanceCount: number;
    criticalMaintenanceCount: number;
    advisoryCount: number;
    mobileWarningsCount: number;
    hostWarningsCount: number;
    deferredMaintenanceCount?: number;
    affectedSummary: AffectedSummaryItem[];
}

export interface FleetMatrixRow {
    targetUid: string;
    label: string;
    domain: Exclude<DiagnosticDomain, "ALL"> | string;
    equipmentFamily?: string | null;
    dailyStates: FleetMatrixDailyState[];
}

export interface FleetHealthMatrix {
    days: string[];
    rows: FleetMatrixRow[];
}

export interface CorrelatedOutageGroup {
    groupId: string;
    occurredAt: string;
    affectedLaneUids: string[];
    affectedLaneLabels: string[];
    durationSeconds: number;
    windowSeconds?: number;
    summary: string;
}

export interface MobileUnitHealthSummary {
    deviceUid: string;
    label: string;
    deviceModel: string;
    firmwareVersion?: string | null;
    status: "OK" | DiagnosticSeverity | string;
    estimatedFullRuntimeMin?: number | null;
    batteryDecayMinPer30d?: number | null;
    coldStartStabP50Sec?: number | null;
    coldStartStabP95Sec?: number | null;
    k40PeakDriftPct?: number | null;
    energyResolutionFwhmPct?: number | null;
    rtcClockSkewMaxSec?: number | null;
    gpsFixLossPct?: number | null;
    runtimeSparkline?: number[];
}

export interface HostHealthSnapshot {
    configured: boolean;
    available: boolean;
    stale: boolean;
    updatedAt?: string | null;
    nvmeWearPctUsed?: number | null;
    nvmeAvailableSparePct?: number | null;
    nvmeMediaErrors?: number | null;
    usbBackupWearPctUsed?: number | null;
    hoursSinceVerifiedBackup?: number | null;
    diskUsedPct?: number | null;
    projectedDaysTo85PctDisk?: number | null;
    cpuTempCMax?: number | null;
    cpuThermalThrottleDelta?: number | null;
    nicLinkSpeedMbps?: number | null;
    ntpMaxOffsetMs?: number | null;
    tlsCertDaysRemaining?: number | null;
    upsStatus?: string | null;
}

export interface IndicatorAckState {
    action: DiagnosticAckAction | null;
    byUser: string | null;
    at: string | null;
    until: string | null;
    note: string | null;
    baselineRate: number | null;
    rearmCount: number;
}

export interface IndicatorSparkline {
    timestamps: string[];
    laneValues: Array<number | null>;
    siteMedianValues: Array<number | null>;
}

export interface IndicatorDrilldownLinks {
    laneView?: string | null;
    eventLog?: string | null;
}

export interface DiagnosticIndicator {
    indicatorId: string;
    dtcCode: string;
    domain: Exclude<DiagnosticDomain, "ALL"> | string;
    severity: DiagnosticSeverity;
    subsystemType: string;
    targetUid: string;
    targetLabel: string;
    equipmentFamily?: string | null;
    advisorId?: string | null;
    ruleId?: string | null;
    ruleVersion?: string | null;
    state: DiagnosticIndicatorState;
    firstSeenAt: string;
    lastSeenAt: string;
    resolvedAt?: string | null;
    occurrenceCount: number;
    windowDays: number;
    currentRateMetric?: number | null;
    observedText: string;
    operatorImpact: string;
    possibleCauses: string[];
    recommendedChecks: string[];
    reachbackNotes?: string | null;
    referenceTags?: string[];
    metrics?: Record<string, string | number | boolean | null>;
    ack?: IndicatorAckState | null;
    sparkline?: IndicatorSparkline | null;
    recentFaultTimestamps?: string[];
    drilldownLinks?: IndicatorDrilldownLinks | null;
}

export interface ServiceAnnotation {
    annotationId: string;
    scopeType: ServiceAnnotationScope;
    targetUid: string;
    targetLabel: string;
    serviceTimeUtc: string;
    category: ServiceAnnotationCategory;
    summary: string;
    author?: string | null;
    linkedIndicatorIds?: string[];
}

export interface DiagnosticAdvisorMetadata {
    advisorId: string;
    displayName: string;
    supportedFamilies: string[];
}

export interface RuleParameterInfo {
    name: string;
    type: "DOUBLE" | "INT" | "BOOLEAN" | string;
    defaultValue: number | boolean | string;
    effectiveValue: number | boolean | string;
    minValue?: number | null;
    maxValue?: number | null;
    unit?: string | null;
    description: string;
}

export interface AssessmentRuleSummary {
    ruleId: string;
    version: string;
    displayName: string;
    description: string;
    targetDtc: string;
    priority: number;
    builtIn: boolean;
    enabled: boolean;
    supportedFamilies: string[];
    parameters: RuleParameterInfo[];
}

export interface AssessmentRulesResponse {
    generatedAt: string;
    rules: AssessmentRuleSummary[];
}

export interface ActiveWeatherNoticeObject {
    dtcCode?: string;
    title?: string;
    message?: string;
    summary?: string;
    observedText?: string;
    operatorImpact?: string;
    secondaryInspectionNote?: string;
    affectedLanesCount?: number;
    peakRisePct?: number;
    decayHours?: number;
    startedAt?: string;
    lastSeenAt?: string;
    since?: string;
    activeUntil?: string;
}

export type ActiveWeatherNotice = string | ActiveWeatherNoticeObject | null;

export type BackfillState = "IDLE" | "RUNNING" | "PAUSED" | "COMPLETED" | "FAILED" | "DISABLED";

export type BackfillControlAction = "start" | "pause" | "resume" | "rebuild";

export interface BackfillStatus {
    state: BackfillState;
    enabled: boolean;
    newestFirst: boolean;
    currentMonth: string | null;
    oldestArchiveMonth: string | null;
    newestArchiveMonth: string | null;
    monthsCompleted: number;
    monthsTotal: number;
    percentComplete: number;
    observationsScanned: number;
    rollupsWritten: number;
    startedAt: string | null;
    updatedAt: string | null;
    completedAt: string | null;
    lastError: string | null;
}

export interface SubsystemDiagnosticsResponse {
    schemaVersion: number;
    generatedAt: string;
    windowDays: number;
    activeWeatherNotice: ActiveWeatherNotice;
    exceptionStrip: ExceptionStripSummary;
    fleetMatrix: FleetHealthMatrix;
    correlatedOutageGroups: CorrelatedOutageGroup[];
    mobileUnits: MobileUnitHealthSummary[];
    hostSnapshot: HostHealthSnapshot;
    indicators: DiagnosticIndicator[];
    serviceAnnotations: ServiceAnnotation[];
    advisors: DiagnosticAdvisorMetadata[];
    backfill?: BackfillStatus | null;
}

export interface NationalHealthSummary {
    schemaVersion: number;
    generatedAt: string;
    activeMaintenanceCount: number;
    criticalMaintenanceCount: number;
    advisoryCount: number;
    offlineSubsystemsCount: number;
    camerasDown: number;
    rpmsOffline: number;
    tampersActive: number;
    mobileWarningsCount: number;
    hostWarningsCount: number;
    topDtcCodes: string[];
}

export interface LaneTrendBucket {
    bucketHourUtc: string;
    gammaBgMean?: number | null;
    gammaBgP50?: number | null;
    gammaBgP95?: number | null;
    gammaFanoRatio?: number | null;
    gammaChannelMeans?: Array<number | null> | null;
    neutronBgMean?: number | null;
    neutronChannelMeans?: Array<number | null> | null;
    occupancyCount?: number | null;
    gammaAlarmCount?: number | null;
    neutronAlarmCount?: number | null;
    speedModeKph?: number | null;
    speedMissingRatio?: number | null;
    tamperTransitionCount?: number | null;
    gammaHighCount?: number | null;
    rpmOfflineSeconds?: number | null;
    cameraOfflineSeconds?: number | null;
    ocrConfidenceP50?: number | null;
}

export interface SitePeerRibbonBucket {
    bucketHourUtc: string;
    p25: number;
    p50: number;
    p75: number;
}

export interface DiurnalMatrix {
    dates: string[];
    hoursUtc: number[];
    deltaPctGrid: Array<Array<number | null>>;
}

export interface FaultBarcodeTick {
    timestampUtc: string;
    category: "GAMMA_HIGH" | "TAMPER" | "RPM_OFFLINE" | "CAMERA_DOWN" | "GHOST_OCC" | string;
    severity: DiagnosticSeverity | string;
}

export interface LaneHealthTrendsResponse {
    schemaVersion: number;
    laneUid: string;
    laneLabel: string;
    equipmentFamily?: string | null;
    days: number;
    peerMode: "SITE_MEDIAN" | "SELF_BASELINE" | string;
    laneSeries: LaneTrendBucket[];
    sitePeerRibbon: SitePeerRibbonBucket[];
    diurnalMatrix?: DiurnalMatrix | null;
    faultBarcodeTicks: FaultBarcodeTick[];
    serviceAnnotations: ServiceAnnotation[];
    indicators: DiagnosticIndicator[];
}

export interface MobileHealthTrendsResponse {
    schemaVersion?: number;
    deviceUid?: string;
    deviceLabel?: string;
    days?: number;
    batteryRuntimeSeries: Array<Record<string, unknown>>;
    stabilizationSeries: Array<Record<string, unknown>>;
    k40AndFwhmSeries: Array<Record<string, unknown>>;
    rtcSkewSeries: Array<Record<string, unknown>>;
    serviceAnnotations: ServiceAnnotation[];
    indicators: DiagnosticIndicator[];
}

export interface HostHealthTrendsResponse {
    schemaVersion?: number;
    days?: number;
    smartWearSeries: Array<Record<string, unknown>>;
    cpuThermalSeries: Array<Record<string, unknown>>;
    upsPowerQualitySeries: Array<Record<string, unknown>>;
    diskForecast?: Record<string, unknown> | null;
    correlatedOutageBursts: CorrelatedOutageGroup[];
    engineVitalSeries: Array<Record<string, unknown>>;
    serviceAnnotations: ServiceAnnotation[];
    indicators: DiagnosticIndicator[];
}

export interface AcknowledgeIndicatorRequest {
    action: DiagnosticAckAction;
    note?: string;
    createServiceAnnotation?: boolean;
    serviceCategory?: ServiceAnnotationCategory;
}

export interface AcknowledgeIndicatorResponse {
    indicator: DiagnosticIndicator;
    serviceAnnotation?: ServiceAnnotation | null;
}

export const MAX_BULK_ACK_BATCH_SIZE = 100;

export type SubsystemAckAction = DiagnosticAckAction;
export type SubsystemIndicator = DiagnosticIndicator;

export interface BatchAcknowledgeSubsystemRequest {
    indicatorIds: string[];
    action: DiagnosticAckAction;
    note?: string;
    createServiceAnnotation?: boolean;
    serviceCategory?: ServiceAnnotationCategory;
}

export interface BatchAcknowledgeSubsystemResponse {
    requestedCount: number;
    updatedCount: number;
    notFoundCount: number;
    indicators: DiagnosticIndicator[];
    serviceAnnotations: ServiceAnnotation[];
    notFoundIds: string[];
}

export interface CreateServiceAnnotationRequest {
    scopeType: ServiceAnnotationScope;
    targetUid: string;
    targetLabel: string;
    serviceTimeUtc: string;
    category: ServiceAnnotationCategory;
    summary: string;
    linkedIndicatorIds?: string[];
}

export interface FleetExportRequest {
    windowDays: number;
    pseudonymMode: FleetExportPseudonymMode;
    climateTags: string[];
    dailyThroughputTier: string;
}

export interface FleetExportPrivacyChecklist {
    passed: boolean;
    siteIdentityCount: number;
    ipOrHostnameCount: number;
    gpsCoordinateCount: number;
    vehicleOrMediaCount: number;
    operatorFreeTextCount: number;
    violations: string[];
}

export interface FleetExportPreviewResponse {
    schemaVersion: number;
    privacyChecklist: FleetExportPrivacyChecklist;
    exportPayload: Record<string, unknown>;
}

const DIAGNOSTICS_BASES = ["/sensorhub/oscar/diagnostics", "/oscar/diagnostics"];

/**
 * Produces a deterministic, test-id safe suffix for DTC target labels (e.g. `Lane07`).
 */
export function sanitizeTargetForTestId(raw: string | null | undefined): string {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) {
        return "unknown";
    }
    const cleaned = trimmed
        .replace(/[^A-Za-z0-9_-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
    return cleaned || "unknown";
}

function clampDays(days: number | undefined, fallback: number): number {
    if (typeof days !== "number" || !Number.isFinite(days)) {
        return fallback;
    }
    return Math.min(365, Math.max(1, Math.round(days)));
}

export function resolveNodeDiagnosticsBases(node?: INode | null): string[] {
    if (!node) {
        return DIAGNOSTICS_BASES;
    }
    if (node.isDefaultNode && typeof window !== "undefined" && window.location?.hostname === node.address) {
        return DIAGNOSTICS_BASES;
    }
    if (node.address) {
        const root = (node.oshPathRoot || "/sensorhub").replace(/\/+$/, "");
        const portPart = node.port ? `:${node.port}` : "";
        return [`https://${node.address}${portPart}${root}/oscar/diagnostics`];
    }
    if (typeof node.getConnectedSystemsEndpoint === "function") {
        const ep = String(node.getConnectedSystemsEndpoint(false) || "").replace(/\/+$/, "");
        if (ep) {
            const stripped = ep.endsWith("/api") ? ep.slice(0, -4) : ep;
            return [`${stripped}/oscar/diagnostics`];
        }
    }
    return DIAGNOSTICS_BASES;
}

function buildGetInit(
    url: string,
    headers: Record<string, string>,
    options?: {signal?: AbortSignal; priority?: "low" | "high" | "auto"},
): RequestInit & {priority?: "low" | "high" | "auto"} {
    return {
        method: "GET",
        headers,
        credentials: resolveFetchCredentials(url, headers),
        cache: "no-store",
        ...(options?.priority ? {priority: options.priority} : {}),
        signal: options?.signal,
    };
}

function buildPostInit(
    url: string,
    body: unknown,
    signal?: AbortSignal,
    extraHeaders?: Record<string, string>,
): RequestInit {
    const headers: Record<string, string> = {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(extraHeaders ?? {}),
    };
    return {
        method: "POST",
        headers,
        credentials: resolveFetchCredentials(url, headers),
        cache: "no-store",
        body: JSON.stringify(body),
        signal,
    };
}

export async function fetchSubsystemDiagnosticsSafe(options?: {
    domain?: DiagnosticDomain;
    view?: string | null;
    includeDismissed?: boolean;
    windowDays?: number;
    signal?: AbortSignal;
    priority?: "low" | "high" | "auto";
}): Promise<SubsystemDiagnosticsResponse | null> {
    try {
        const params = new URLSearchParams();
        params.set("domain", options?.domain ?? "ALL");
        if (options?.view && options.view.trim().length > 0) {
            params.set("view", options.view.trim());
        }
        params.set("includeDismissed", options?.includeDismissed ? "true" : "false");
        params.set("windowDays", String(clampDays(options?.windowDays, 30)));
        const query = params.toString();

        for (const base of DIAGNOSTICS_BASES) {
            const url = `${base}/subsystems?${query}`;
            const headers: Record<string, string> = {Accept: "application/json"};
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: options?.priority ?? "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && Array.isArray(data.indicators)) {
                return data as SubsystemDiagnosticsResponse;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function fetchNationalHealthSummarySafe(
    node?: INode | null,
    options?: {
        view?: string | null;
        signal?: AbortSignal;
    },
): Promise<NationalHealthSummary | null> {
    try {
        const bases = resolveNodeDiagnosticsBases(node);
        const query = options?.view && options.view.trim().length > 0
            ? `?view=${encodeURIComponent(options.view.trim())}`
            : "";
        const authHeaders: Record<string, string> =
            node && typeof node.getBasicAuthHeader === "function"
                ? {...node.getBasicAuthHeader()}
                : {};
        const headers: Record<string, string> = {
            Accept: "application/json",
            ...authHeaders,
        };

        for (const base of bases) {
            const url = `${base}/national-summary${query}`;
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && typeof data.activeMaintenanceCount === "number") {
                return data as NationalHealthSummary;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function fetchLaneHealthTrendsSafe(
    laneUidOrName: string,
    options?: {
        days?: number;
        signal?: AbortSignal;
    },
): Promise<LaneHealthTrendsResponse | null> {
    const trimmed = String(laneUidOrName ?? "").trim();
    if (!trimmed) {
        return null;
    }
    try {
        const days = clampDays(options?.days, 30);
        const encodedLane = encodeURIComponent(trimmed);
        for (const base of DIAGNOSTICS_BASES) {
            const url = `${base}/lanes/${encodedLane}/trends?days=${days}`;
            const headers: Record<string, string> = {Accept: "application/json"};
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && Array.isArray(data.laneSeries)) {
                return data as LaneHealthTrendsResponse;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function fetchMobileHealthTrendsSafe(
    deviceUid: string,
    options?: {
        days?: number;
        signal?: AbortSignal;
    },
): Promise<MobileHealthTrendsResponse | null> {
    const trimmed = String(deviceUid ?? "").trim();
    if (!trimmed) {
        return null;
    }
    try {
        const days = clampDays(options?.days, 90);
        const encoded = encodeURIComponent(trimmed);
        for (const base of DIAGNOSTICS_BASES) {
            const url = `${base}/mobile/${encoded}/trends?days=${days}`;
            const headers: Record<string, string> = {Accept: "application/json"};
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && Array.isArray(data.batteryRuntimeSeries)) {
                return data as MobileHealthTrendsResponse;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function fetchHostHealthTrendsSafe(options?: {
    days?: number;
    signal?: AbortSignal;
}): Promise<HostHealthTrendsResponse | null> {
    try {
        const days = clampDays(options?.days, 30);
        for (const base of DIAGNOSTICS_BASES) {
            const url = `${base}/host/trends?days=${days}`;
            const headers: Record<string, string> = {Accept: "application/json"};
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && Array.isArray(data.smartWearSeries)) {
                return data as HostHealthTrendsResponse;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

async function parseErrorMessage(res: Response): Promise<string> {
    try {
        const payload = await res.json();
        if (payload && typeof payload.error === "string" && payload.error.trim().length > 0) {
            return payload.error;
        }
        if (payload && typeof payload.message === "string" && payload.message.trim().length > 0) {
            return payload.message;
        }
    } catch {
        // Ignore parse failure
    }
    return `Request failed (HTTP ${res.status})`;
}

export async function acknowledgeDiagnosticIndicator(
    indicatorId: string,
    body: AcknowledgeIndicatorRequest,
    options?: {signal?: AbortSignal},
): Promise<AcknowledgeIndicatorResponse> {
    const encodedId = encodeURIComponent(indicatorId);
    let lastError = "Diagnostics endpoint unavailable";
    for (const base of DIAGNOSTICS_BASES) {
        const url = `${base}/subsystems/${encodedId}/acknowledge`;
        const res = await fetch(url, buildPostInit(url, body, options?.signal));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        const data = await res.json();
        if (data && typeof data === "object" && data.indicator) {
            return data as AcknowledgeIndicatorResponse;
        }
        return {indicator: data as DiagnosticIndicator, serviceAnnotation: null};
    }
    throw new Error(lastError);
}

export async function acknowledgeSubsystemsBatch(
    payload: BatchAcknowledgeSubsystemRequest,
    options?: {signal?: AbortSignal; node?: INode | null},
): Promise<BatchAcknowledgeSubsystemResponse>;
export async function acknowledgeSubsystemsBatch(
    node: INode | null | undefined,
    payload: BatchAcknowledgeSubsystemRequest,
    options?: {signal?: AbortSignal},
): Promise<BatchAcknowledgeSubsystemResponse>;
export async function acknowledgeSubsystemsBatch(
    nodeOrPayload: INode | BatchAcknowledgeSubsystemRequest | null | undefined,
    payloadOrOptions?: BatchAcknowledgeSubsystemRequest | {signal?: AbortSignal; node?: INode | null},
    maybeOptions?: {signal?: AbortSignal},
): Promise<BatchAcknowledgeSubsystemResponse> {
    const isDirectPayload = Boolean(
        nodeOrPayload &&
        typeof nodeOrPayload === "object" &&
        "indicatorIds" in nodeOrPayload &&
        Array.isArray((nodeOrPayload as BatchAcknowledgeSubsystemRequest).indicatorIds),
    );
    const payload = isDirectPayload
        ? (nodeOrPayload as BatchAcknowledgeSubsystemRequest)
        : (payloadOrOptions as BatchAcknowledgeSubsystemRequest);
    const directOptions = isDirectPayload
        ? (payloadOrOptions as {signal?: AbortSignal; node?: INode | null} | undefined)
        : undefined;
    const signal = isDirectPayload ? directOptions?.signal : maybeOptions?.signal;
    const node = isDirectPayload
        ? directOptions?.node
        : (nodeOrPayload as INode | null | undefined);

    const bases = resolveNodeDiagnosticsBases(node);
    const authHeaders: Record<string, string> =
        node && typeof node.getBasicAuthHeader === "function"
            ? {...node.getBasicAuthHeader()}
            : {};
    let lastError = "Diagnostics endpoint unavailable";
    for (const base of bases) {
        const url = `${base}/subsystems/acknowledge-batch`;
        const res = await fetch(url, buildPostInit(url, payload, signal, authHeaders));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        const data = await res.json();
        const indicators = Array.isArray(data?.indicators)
            ? (data.indicators as DiagnosticIndicator[])
            : [];
        const serviceAnnotations = Array.isArray(data?.serviceAnnotations)
            ? (data.serviceAnnotations as ServiceAnnotation[])
            : [];
        const notFoundIds = Array.isArray(data?.notFoundIds)
            ? data.notFoundIds.map((id: unknown) => String(id))
            : [];
        return {
            requestedCount: typeof data?.requestedCount === "number" ? data.requestedCount : payload.indicatorIds.length,
            updatedCount: typeof data?.updatedCount === "number" ? data.updatedCount : indicators.length,
            notFoundCount: typeof data?.notFoundCount === "number" ? data.notFoundCount : notFoundIds.length,
            indicators,
            serviceAnnotations,
            notFoundIds,
        };
    }
    throw new Error(lastError);
}

export async function createServiceAnnotation(
    body: CreateServiceAnnotationRequest,
    options?: {signal?: AbortSignal},
): Promise<ServiceAnnotation> {
    let lastError = "Diagnostics endpoint unavailable";
    for (const base of DIAGNOSTICS_BASES) {
        const url = `${base}/service-annotations`;
        const res = await fetch(url, buildPostInit(url, body, options?.signal));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        const data = await res.json();
        if (data && typeof data === "object" && data.serviceAnnotation) {
            return data.serviceAnnotation as ServiceAnnotation;
        }
        return data as ServiceAnnotation;
    }
    throw new Error(lastError);
}

export async function previewFleetReliabilityExport(
    body: FleetExportRequest,
    options?: {signal?: AbortSignal},
): Promise<FleetExportPreviewResponse> {
    let lastError = "Fleet export preview endpoint unavailable";
    for (const base of DIAGNOSTICS_BASES) {
        const url = `${base}/fleet-export/preview`;
        const res = await fetch(url, buildPostInit(url, body, options?.signal));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        return (await res.json()) as FleetExportPreviewResponse;
    }
    throw new Error(lastError);
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
    if (!header) return null;
    const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(header);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].trim());
        } catch {
            return utf8Match[1].trim();
        }
    }
    const basicMatch = /filename="?([^";\n]+)"?/i.exec(header);
    return basicMatch?.[1]?.trim() || null;
}

export async function downloadFleetReliabilityExport(
    body: FleetExportRequest,
    options?: {signal?: AbortSignal},
): Promise<{blob: Blob; filename: string}> {
    let lastError = "Fleet export download endpoint unavailable";
    for (const base of DIAGNOSTICS_BASES) {
        const url = `${base}/fleet-export/download`;
        const res = await fetch(url, buildPostInit(url, body, options?.signal));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        const blob = await res.blob();
        const defaultName = `oscar-fleet-reliability-${body.windowDays}d-${new Date().toISOString().slice(0, 10)}.json`;
        const filename = parseFilenameFromContentDisposition(res.headers.get("Content-Disposition")) ?? defaultName;
        return {blob, filename};
    }
    throw new Error(lastError);
}

export async function controlDiagnosticsBackfill(
    action: BackfillControlAction,
    options?: {signal?: AbortSignal},
): Promise<BackfillStatus> {
    let lastError = "Historical backfill control endpoint unavailable";
    for (const base of DIAGNOSTICS_BASES) {
        const url = `${base}/backfill`;
        const res = await fetch(url, buildPostInit(url, {action}, options?.signal));
        if (res.status === 404) {
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseErrorMessage(res));
        }
        const data = await res.json();
        if (data && typeof data === "object" && typeof data.state === "string") {
            return data as BackfillStatus;
        }
        if (data && typeof data === "object" && data.backfill && typeof data.backfill.state === "string") {
            return data.backfill as BackfillStatus;
        }
        throw new Error("Invalid backfill status response");
    }
    throw new Error(lastError);
}

export async function fetchAssessmentRules(options?: {
    signal?: AbortSignal;
    priority?: "low" | "high" | "auto";
}): Promise<AssessmentRulesResponse | null> {
    try {
        for (const base of DIAGNOSTICS_BASES) {
            const url = `${base}/rules`;
            const headers: Record<string, string> = {Accept: "application/json"};
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: options?.signal,
                priority: options?.priority ?? "low",
            }));
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data === "object" && Array.isArray(data.rules)) {
                return data as AssessmentRulesResponse;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}
