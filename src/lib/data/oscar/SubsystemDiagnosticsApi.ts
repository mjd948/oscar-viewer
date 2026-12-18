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
    backupEnabled?: boolean | null;
    diskUsedPct?: number | null;
    projectedDaysTo85PctDisk?: number | null;
    cpuTempCMax?: number | null;
    cpuThermalThrottleDelta?: number | null;
    nicLinkSpeedMbps?: number | null;
    ntpMaxOffsetMs?: number | null;
    tlsCertDaysRemaining?: number | null;
    upsStatus?: string | null;
    inodeUsedPct?: number | null;
    inodeUsedCount?: number | null;
    inodeTotalCount?: number | null;
    maxFlatDirEntries?: number | null;
    backupLastVerifiedAt?: string | null;
    backupVerifyPassed?: boolean | null;
    backupVerifyMessage?: string | null;
    containerRuntime?: string | null;
    wslVhdxBytes?: number | null;
    wslVhdxSparse?: boolean | null;
    wslVhdxExt4UsedBytes?: number | null;
    wslVhdxSlackBytes?: number | null;
    dockerBackendRssBytes?: number | null;
    vmmemWslBytes?: number | null;
    hostWatchdogActive?: boolean | null;
    wslGuestRebootRequired?: boolean | null;
    wslGuestPendingSecurityUpdates?: number | null;
    wslGuestLastPatchedAt?: string | null;
    hostBootFreeBytes?: number | null;
    hostBootUsedPct?: number | null;
    hostOsRebootRequired?: boolean | null;
    hostOsPendingSecurityUpdates?: number | null;
    hostOsPendingTotalUpdates?: number | null;
    hostOsPendingDockerUpdates?: number | null;
    hostOsLastPatchedAt?: string | null;
    hostOsAptCacheAgeDays?: number | null;
    hostOsLtsEolDate?: string | null;
    hostOsDockerHeld?: boolean | null;
    hostOsTpm2LuksActive?: boolean | null;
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

export type PostMaintenanceVerificationStatus =
    | "VERIFIED_IMPROVED"
    | "UNCHANGED_ESCALATE"
    | "WORSENED_ESCALATE"
    | "PENDING_POST_WINDOW"
    | "INSUFFICIENT_DATA";

export type PostMaintenanceMetricOutcome =
    | "IMPROVED"
    | "UNCHANGED"
    | "WORSENED"
    | "INSUFFICIENT_DATA";

export interface PostMaintenanceMetricDelta {
    metricKey: string;
    label: string;
    unit: string;
    higherIsBetter: boolean;
    preValue: number | null;
    postValue: number | null;
    deltaAbsolute: number | null;
    deltaPct: number | null;
    outcome: PostMaintenanceMetricOutcome;
}

export interface PostMaintenanceVerification {
    annotationId: string;
    status: PostMaintenanceVerificationStatus;
    preWindowHours: number;
    postWindowHours: number;
    daysElapsedSinceService: number;
    primaryMetricKey: string | null;
    primaryMetricLabel: string | null;
    preValue: number | null;
    postValue: number | null;
    deltaPct: number | null;
    unit: string | null;
    improved: boolean;
    escalateRecommended: boolean;
    summary: string;
    metricDeltas: PostMaintenanceMetricDelta[];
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
    postMaintenanceVerification?: PostMaintenanceVerification | null;
}

export type DiagnosticIndicatorEntry = DiagnosticIndicator;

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
    verification?: PostMaintenanceVerification | null;
}

export type ServiceAnnotationEntry = ServiceAnnotation;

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

export type StorageMaintenanceStatus = "OK" | "WARNING" | "DEGRADED";

export interface StorageCompactionHealth {
    available: boolean;
    status: StorageMaintenanceStatus;
    consecutiveFailures: number;
    totalFailures: number;
    totalCyclesSucceeded: number;
    lastSuccessAt?: string | null;
    lastFailureAt?: string | null;
    lastErrorSummary?: string | null;
    pendingUncompactedEventFiles?: number | null;
    deferredLowDisk: boolean;
    lastObservedFreeBytes?: number | null;
    requiredHeadroomBytes?: number | null;
}

export interface StoragePressureHealth {
    available: boolean;
    status: StorageMaintenanceStatus;
    usagePercent: number;
    tier: "NORMAL" | "EARLY_SECONDARY_PRUNE" | "PRESSURE" | "CRITICAL" | string;
    consecutiveFailures: number;
    totalFailures: number;
    skippedEntryErrors: number;
    lastSuccessAt?: string | null;
    lastFailureAt?: string | null;
    lastErrorSummary?: string | null;
}

export interface RetainedMediaMaintenanceHealth {
    available: boolean;
    status: StorageMaintenanceStatus;
    consecutiveFailures: number;
    totalFailures: number;
    selfHealedDuplicateShards: number;
    lastSuccessAt?: string | null;
    lastFailureAt?: string | null;
    lastErrorSummary?: string | null;
}

export interface StorageMaintenanceSnapshot {
    generatedAt: string;
    failureThreshold: number;
    overallStatus: StorageMaintenanceStatus;
    alertCount: number;
    compaction: StorageCompactionHealth;
    storagePressure: StoragePressureHealth;
    retainedMedia: RetainedMediaMaintenanceHealth;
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
    storageMaintenance?: StorageMaintenanceSnapshot | null;
}

export interface NationalDtcTrendItem {
    dtcCode: string;
    activeCount: number;
    ratePer1000Hours: number;
    trendDirection: "UP" | "STABLE" | "DOWN";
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
    laneCount?: number;
    observedHours30d?: number;
    rpmUptimePct30d?: number | null;
    cameraUptimePct30d?: number | null;
    dtcRatePer1000LaneHours?: number | null;
    topDtcTrends?: NationalDtcTrendItem[];
    equipmentFamilyCounts?: Record<string, number>;
}

export type OperationalAnalyticsGranularity = "daily" | "monthly";
export type OperationalAnalyticsQueryGranularity = "auto" | "daily" | "monthly";
export type OperationalAnalyticsWindowDays = 30 | 90 | 365 | 1825 | 3650;
export type OperationalAnalyticsSpeedComplianceMethod =
    | "EXACT_SAMPLE_COUNT"
    | "HOURLY_MODAL_ESTIMATE"
    | "MIXED";

export interface OperationalAnalyticsSiteSummary {
    totalOccupancies: number;
    gammaAlarms: number;
    neutronAlarms: number;
    gammaNeutronAlarms: number;
    totalAlarms: number;
    alarmRatePct: number;
    gammaAlarmRatePct: number;
    neutronAlarmRatePct: number;
    rpmUptimePct: number;
    cameraUptimePct: number;
    rpmDisconnects: number;
    cameraDisconnects: number;
    observedLaneHours: number;
    speedSamplesValid: number;
    speedArtifactsExcludedGt100: number;
    speedMissingOrZero: number;
    speedAbove8KphCount: number;
    speedAbove8KphPct: number;
    speedComplianceMethod: OperationalAnalyticsSpeedComplianceMethod;
    modalSpeedKph: number | null;
}

export interface OperationalAnalyticsSeriesBucket {
    bucketKey: string;
    bucketStartUtc: string;
    occupancies: number;
    gammaAlarms: number;
    neutronAlarms: number;
    gammaNeutronAlarms: number;
    totalAlarms: number;
    alarmRatePct: number;
    rpmUptimePct: number;
    cameraUptimePct: number;
    speedAbove8KphPct: number;
    modalSpeedKph: number | null;
}

export interface OperationalAnalyticsShiftHeatmap {
    timezone: string;
    days: string[];
    occupanciesByDayHour: number[][];
    alarmsByDayHour: number[][];
    peakDay: string | null;
    peakHour: number | null;
    peakHourOccupancies: number;
}

export interface OperationalAnalyticsSpeedBin {
    speedKph: number;
    sampleCount: number;
}

export interface OperationalAnalyticsLaneRow {
    laneUid: string;
    laneLabel: string;
    equipmentFamily: string;
    observedHours: number;
    occupancies: number;
    gammaAlarms: number;
    neutronAlarms: number;
    gammaNeutronAlarms: number;
    alarmRatePct: number;
    rpmUptimePct: number;
    cameraUptimePct: number;
    rpmOfflineSeconds: number;
    cameraOfflineSeconds: number;
    rpmDisconnects: number;
    cameraDisconnects: number;
    speedSamplesValid: number;
    speedAbove8KphPct: number;
    speedArtifactsExcludedGt100: number;
    modalSpeedKph: number | null;
}

export interface OperationalAnalyticsPayload {
    schemaVersion: number;
    generatedAt: string;
    windowStartUtc: string;
    windowEndUtc: string;
    windowDays: number;
    granularity: OperationalAnalyticsGranularity;
    monthsCovered: number;
    laneCount: number;
    siteSummary: OperationalAnalyticsSiteSummary;
    series: OperationalAnalyticsSeriesBucket[];
    shiftHeatmap: OperationalAnalyticsShiftHeatmap;
    speedDistribution: OperationalAnalyticsSpeedBin[];
    lanes: OperationalAnalyticsLaneRow[];
    backfill?: Record<string, unknown>;
}

export interface FetchOperationalAnalyticsParams {
    start?: string | null;
    end?: string | null;
    windowDays?: number;
    granularity?: OperationalAnalyticsQueryGranularity;
    laneUID?: string | readonly string[] | null;
    signal?: AbortSignal;
    timeoutMs?: number;
}

export interface FleetBenchmarkPortalModelRow {
    equipmentFamily: string;
    driverModel: string;
    siteCount: number;
    unitCount: number;
    operatingHours: number;
    totalDtcRatePer1000Hours: number;
    estimatedMtbfHours: number | null;
    diurnalSwingP50Pct: number | null;
    rpmUptimePct: number | null;
    cameraUptimePct: number | null;
    topDtcRatesPer1000Hours: Record<string, number>;
}

export interface FleetBenchmarkMobileModelFirmwareRow {
    equipmentFamily: string;
    deviceModel: string;
    firmwareVersion: string;
    siteCount: number;
    unitCount: number;
    operatingHours: number;
    totalDtcRatePer1000Hours: number;
    coldStartStabP95MedianSec: number | null;
    batteryDecaySlopePctPer30d: number | null;
    k40DriftP50Pct: number | null;
    topDtcRatesPer1000Hours: Record<string, number>;
}

export interface FleetBenchmarkClimateTagRow {
    climateTag: string;
    siteCount: number;
    operatingHours: number;
    totalDtcRatePer1000Hours: number;
    rpmUptimePct: number | null;
    cameraUptimePct: number | null;
    topDtcRatesPer1000Hours: Record<string, number>;
}

export interface FleetBenchmarkSiteComparisonRow {
    sitePseudonym: string;
    laneCountBucket: string;
    dailyThroughputTier: string;
    climateTags: string[];
    oscarVersion: string;
    operatingHours: number;
    totalDtcRatePer1000Hours: number;
    rpmUptimePct: number | null;
    cameraUptimePct: number | null;
}

export interface FleetBenchmarkAggregation {
    schemaVersion: number;
    generatedAt: string;
    exportsAccepted: number;
    privacyGatePassedAll: boolean;
    totalOperatingLaneHours: number;
    totalOperatingMobileHours: number;
    climateBandsRepresented: string[];
    byPortalModel: FleetBenchmarkPortalModelRow[];
    byMobileModelFirmware: FleetBenchmarkMobileModelFirmwareRow[];
    byClimateTag: FleetBenchmarkClimateTagRow[];
    siteComparisons: FleetBenchmarkSiteComparisonRow[];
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

export interface LaneSeasonalMonthPoint {
    month: string;
    year: number;
    monthOfYear: number;
    cleanHours: number;
    gammaBgMedian?: number | null;
    quietGammaBgMedian?: number | null;
    peakGammaBgMedian?: number | null;
    peakToQuietDeltaPct?: number | null;
    sitePeerGammaMedian?: number | null;
    gammaFanoMedian?: number | null;
    quietGammaFanoMedian?: number | null;
    peakGammaFanoMedian?: number | null;
    neutronBgMedian?: number | null;
    neutronFanoMedian?: number | null;
}

export interface LaneSeasonalYoyComparison {
    monthOfYear: number;
    latestMonth: string;
    priorMonth: string;
    latestQuietGamma?: number | null;
    priorQuietGamma?: number | null;
    yoyBaselineDriftPct?: number | null;
    peerNormalizedDriftPct?: number | null;
    latestPeakFano?: number | null;
    priorPeakFano?: number | null;
    yoyPeakFanoDelta?: number | null;
    latestPeakToQuietDeltaPct?: number | null;
    priorPeakToQuietDeltaPct?: number | null;
}

export interface LaneSeasonalAnalysis {
    timeZoneId: string;
    quietWindowLocal: string;
    peakWindowLocal: string;
    monthsAvailable: number;
    yearsSpanned: number;
    sufficientForSeasonal: boolean;
    sufficientForYoy: boolean;
    peerMode: "SITE_MEDIAN" | "SELF_BASELINE" | string;
    latestAnnualAmplitudePct?: number | null;
    priorAnnualAmplitudePct?: number | null;
    yoyAmplitudeDeltaPct?: number | null;
    sitePeerAnnualAmplitudePct?: number | null;
    peerAmplitudeRatio?: number | null;
    yoyQuietBaselineDriftPct?: number | null;
    yoyPeerNormalizedDriftPct?: number | null;
    yoyPeakFanoDelta?: number | null;
    latestPeakFanoMedian?: number | null;
    priorPeakFanoMedian?: number | null;
    latestQuietFanoMedian?: number | null;
    latestPeakToQuietDeltaPct?: number | null;
    priorPeakToQuietDeltaPct?: number | null;
    yoyNeutronBaselineDriftPct?: number | null;
    matchedYoyMonthCount: number;
    monthlySeries: LaneSeasonalMonthPoint[];
    yoyMonthComparisons: LaneSeasonalYoyComparison[];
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
    seasonalAnalysis?: LaneSeasonalAnalysis | null;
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
    options?: {signal?: AbortSignal; node?: INode | null},
): Promise<FleetExportPreviewResponse> {
    let lastError = "Fleet export preview endpoint unavailable";
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders: Record<string, string> =
        options?.node && typeof options.node.getBasicAuthHeader === "function"
            ? {...options.node.getBasicAuthHeader()}
            : {};
    for (const base of bases) {
        const url = `${base}/fleet-export/preview`;
        const res = await fetch(url, buildPostInit(url, body, options?.signal, authHeaders));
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

export class DiagnosticsApiError extends Error {
    status: number | null;
    code: "unauthorized" | "forbidden" | "unsupported" | "timeout" | "aborted" | "network" | "error";

    constructor(
        message: string,
        code: "unauthorized" | "forbidden" | "unsupported" | "timeout" | "aborted" | "network" | "error",
        status: number | null = null,
    ) {
        super(message);
        this.name = "DiagnosticsApiError";
        this.code = code;
        this.status = status;
    }
}

function buildAuthHeadersForNode(node?: INode | null): Record<string, string> {
    if (node && typeof node.getBasicAuthHeader === "function") {
        return {...node.getBasicAuthHeader()};
    }
    return {};
}

function buildOperationalAnalyticsQuery(params?: FetchOperationalAnalyticsParams): string {
    const query = new URLSearchParams();
    if (params?.start && params.start.trim().length > 0) {
        query.set("start", params.start.trim());
    }
    if (params?.end && params.end.trim().length > 0) {
        query.set("end", params.end.trim());
    }
    if (typeof params?.windowDays === "number" && Number.isFinite(params.windowDays) && params.windowDays > 0) {
        query.set("windowDays", String(Math.round(params.windowDays)));
    }
    if (params?.granularity && params.granularity.trim().length > 0) {
        query.set("granularity", params.granularity.trim());
    }
    if (typeof params?.laneUID === "string" && params.laneUID.trim().length > 0) {
        query.set("laneUID", params.laneUID.trim());
    } else if (Array.isArray(params?.laneUID)) {
        const cleaned = params.laneUID.map((u) => String(u ?? "").trim()).filter(Boolean);
        if (cleaned.length > 0) {
            query.set("laneUID", cleaned.join(","));
        }
    }
    const qs = query.toString();
    return qs ? `?${qs}` : "";
}

export async function fetchOperationalAnalytics(
    node?: INode | null,
    params?: FetchOperationalAnalyticsParams,
): Promise<OperationalAnalyticsPayload> {
    const bases = resolveNodeDiagnosticsBases(node);
    const query = buildOperationalAnalyticsQuery(params);
    const headers: Record<string, string> = {
        Accept: "application/json",
        ...buildAuthHeadersForNode(node),
    };

    const controller = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => controller.abort(params?.signal?.reason);
    if (params?.signal) {
        if (params.signal.aborted) {
            controller.abort(params.signal.reason);
        } else {
            params.signal.addEventListener("abort", onExternalAbort, {once: true});
        }
    }
    const timeoutMs = typeof params?.timeoutMs === "number" && Number.isFinite(params.timeoutMs) && params.timeoutMs > 0
        ? params.timeoutMs
        : 20_000;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);

    let sawNotFound = false;
    try {
        for (const base of bases) {
            const url = `${base}/operational-analytics${query}`;
            const res = await fetch(url, buildGetInit(url, headers, {
                signal: controller.signal,
                priority: "auto",
            }));
            if (res.status === 404) {
                sawNotFound = true;
                continue;
            }
            if (res.status === 401) {
                throw new DiagnosticsApiError("Authentication required", "unauthorized", 401);
            }
            if (res.status === 403) {
                throw new DiagnosticsApiError("Permission denied", "forbidden", 403);
            }
            if (!res.ok) {
                throw new DiagnosticsApiError(await parseErrorMessage(res), "error", res.status);
            }
            const data = await res.json();
            if (data && typeof data === "object" && data.siteSummary && Array.isArray(data.series)) {
                return data as OperationalAnalyticsPayload;
            }
            throw new DiagnosticsApiError("Invalid operational analytics payload", "error", res.status);
        }

        if (sawNotFound) {
            throw new DiagnosticsApiError(
                "Operational analytics endpoint is not supported on this OSCAR node",
                "unsupported",
                404,
            );
        }
        throw new DiagnosticsApiError("Operational analytics endpoint unavailable", "error", null);
    } catch (err: unknown) {
        if (err instanceof DiagnosticsApiError) {
            throw err;
        }
        if (timedOut) {
            throw new DiagnosticsApiError("Operational analytics request timed out", "timeout", null);
        }
        if (params?.signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
            throw new DiagnosticsApiError("Operational analytics request aborted", "aborted", null);
        }
        throw new DiagnosticsApiError(err instanceof Error ? err.message : String(err), "network", null);
    } finally {
        clearTimeout(timer);
        if (params?.signal) {
            params.signal.removeEventListener("abort", onExternalAbort);
        }
    }
}

export async function fetchOperationalAnalyticsSafe(
    node?: INode | null,
    params?: FetchOperationalAnalyticsParams,
): Promise<OperationalAnalyticsPayload | null> {
    try {
        return await fetchOperationalAnalytics(node, params);
    } catch {
        return null;
    }
}

export async function fetchServiceAnnotationVerificationsSafe(
    node?: INode | null,
    options?: {signal?: AbortSignal},
): Promise<PostMaintenanceVerification[] | null> {
    try {
        const bases = resolveNodeDiagnosticsBases(node);
        const headers: Record<string, string> = {
            Accept: "application/json",
            ...buildAuthHeadersForNode(node),
        };
        for (const base of bases) {
            const url = `${base}/service-annotations/verifications`;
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
            if (Array.isArray(data)) {
                return data as PostMaintenanceVerification[];
            }
            if (data && typeof data === "object" && Array.isArray(data.verifications)) {
                return data.verifications as PostMaintenanceVerification[];
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}

export async function aggregateFleetBenchmarks(
    node: INode | null | undefined,
    exportsList: Array<Record<string, unknown>>,
    options?: {signal?: AbortSignal},
): Promise<FleetBenchmarkAggregation> {
    const bases = resolveNodeDiagnosticsBases(node);
    const authHeaders = buildAuthHeadersForNode(node);
    let lastError = "Fleet benchmark aggregation endpoint unavailable";
    let sawNotFound = false;

    for (const base of bases) {
        const url = `${base}/fleet-benchmark/aggregate`;
        const res = await fetch(
            url,
            buildPostInit(url, {exports: exportsList}, options?.signal, authHeaders),
        );
        if (res.status === 404) {
            sawNotFound = true;
            lastError = await parseErrorMessage(res);
            continue;
        }
        if (res.status === 401) {
            throw new DiagnosticsApiError("Authentication required", "unauthorized", 401);
        }
        if (res.status === 403) {
            throw new DiagnosticsApiError("Administrator privileges required", "forbidden", 403);
        }
        if (!res.ok) {
            throw new DiagnosticsApiError(await parseErrorMessage(res), "error", res.status);
        }
        const data = await res.json();
        if (data && typeof data === "object" && typeof data.exportsAccepted === "number") {
            return data as FleetBenchmarkAggregation;
        }
        throw new DiagnosticsApiError("Invalid fleet benchmark response", "error", res.status);
    }

    if (sawNotFound) {
        throw new DiagnosticsApiError(lastError, "unsupported", 404);
    }
    throw new DiagnosticsApiError(lastError, "error", null);
}
