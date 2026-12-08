/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type {Locale} from "@/app/contexts/LanguageContext";
import type {
    ActiveWeatherNotice,
    AssessmentRuleSummary,
    CorrelatedOutageGroup,
    DiagnosticAckAction,
    DiagnosticIndicator,
    IndicatorDrilldownLinks,
} from "./SubsystemDiagnosticsApi";

export type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type MetricValue = string | number | boolean | null | undefined;
type MetricsMap = Record<string, MetricValue>;

export interface LocalizedGuidance {
    operatorImpact: string;
    possibleCauses: string[];
    recommendedChecks: string[];
    reachbackNotes: string | null;
}

export interface LocalizedWeatherNotice {
    title?: string;
    body: string;
    impact?: string;
}

const BUILTIN_DTC_TITLE_KEYS: Record<string, string> = {
    "DIAG-GAMMA-DIURNAL": "diagDtcTitleGammaDiurnal",
    "DIAG-GAMMA-SEASONAL": "diagDtcTitleGammaSeasonal",
    "DIAG-GAMMA-DRIFT": "diagDtcTitleGammaDrift",
    "DIAG-GAMMA-ALIGNMENT": "diagDtcTitleGammaAlignment",
    "DIAG-GAMMA-HV-SHORT": "diagDtcTitleGammaHvShort",
    "DIAG-GAMMA-SUPPRESSION": "diagDtcTitleGammaSuppression",
    "DIAG-GAMMA-HIGH-REPEAT": "diagDtcTitleGammaHighRepeat",
    "DIAG-NEUTRON-CORONA": "diagDtcTitleNeutronCorona",
    "DIAG-NEUTRON-DRIFT": "diagDtcTitleNeutronDrift",
    "DIAG-RF-GAMMA-NEUTRON": "diagDtcTitleRfGammaNeutron",
    "DIAG-WEATHER-RAINFALL": "diagDtcTitleWeatherRainfall",
    "DIAG-TAMPER-FLAP": "diagDtcTitleTamperFlap",
    "DIAG-POWER-LOSS-TAMPER": "diagDtcTitlePowerLossTamper",
    "DIAG-OCC-SPEED-ANOMALY": "diagDtcTitleOccSpeedAnomaly",
    "DIAG-CAM-OPTICS-OCR": "diagDtcTitleCamOpticsOcr",
    "DIAG-MOBILE-STAB-BATT": "diagDtcTitleMobileStabBatt",
    "DIAG-NET-CORRELATED-DROP": "diagDtcTitleNetCorrelatedDrop",
    "DIAG-HOST-STORAGE-THERMAL": "diagDtcTitleHostStorageThermal",
    "DIAG-UPS-POWER-QUALITY": "diagDtcTitleUpsPowerQuality",
    "DIAG-CONFIG-OR-REBOOT": "diagDtcTitleConfigOrReboot",
};

const BUILTIN_RULE_DESC_KEYS: Record<string, string> = {
    "DIAG-WEATHER-RAINFALL": "diagRuleDescWeatherRainfall",
    "DIAG-GAMMA-DIURNAL": "diagRuleDescGammaDiurnal",
    "DIAG-GAMMA-SEASONAL": "diagRuleDescGammaSeasonal",
    "DIAG-GAMMA-DRIFT": "diagRuleDescGammaDrift",
    "DIAG-GAMMA-ALIGNMENT": "diagRuleDescGammaAlignment",
    "DIAG-GAMMA-HV-SHORT": "diagRuleDescGammaHvShort",
    "DIAG-GAMMA-SUPPRESSION": "diagRuleDescGammaSuppression",
    "DIAG-GAMMA-HIGH-REPEAT": "diagRuleDescGammaHighRepeat",
    "DIAG-NEUTRON-CORONA": "diagRuleDescNeutronCorona",
    "DIAG-NEUTRON-DRIFT": "diagRuleDescNeutronDrift",
    "DIAG-RF-GAMMA-NEUTRON": "diagRuleDescRfGammaNeutron",
    "DIAG-TAMPER-FLAP": "diagRuleDescTamperFlap",
    "DIAG-POWER-LOSS-TAMPER": "diagRuleDescPowerLossTamper",
    "DIAG-OCC-SPEED-ANOMALY": "diagRuleDescOccSpeedAnomaly",
    "DIAG-CAM-OPTICS-OCR": "diagRuleDescCamOpticsOcr",
    "DIAG-MOBILE-STAB-BATT": "diagRuleDescMobileStabBatt",
    "DIAG-NET-CORRELATED-DROP": "diagRuleDescNetCorrelatedDrop",
    "DIAG-HOST-STORAGE-THERMAL": "diagRuleDescHostStorageThermal",
    "DIAG-UPS-POWER-QUALITY": "diagRuleDescUpsPowerQuality",
    "DIAG-CONFIG-OR-REBOOT": "diagRuleDescConfigOrReboot",
};

const BUILTIN_ADVISOR_KEYS: Record<string, string> = {
    "rapiscan-rpm": "diagAdvisorRapiscanRpm",
    "aspect-yantar": "diagAdvisorAspectYantar",
    "mobile-spectroscopic": "diagAdvisorMobileSpectroscopic",
    "camera-ocr": "diagAdvisorCameraOcr",
    "host-ups": "diagAdvisorHostUps",
    "generic-fallback": "diagAdvisorGenericFallback",
};

const EQUIPMENT_FAMILY_KEYS: Record<string, string> = {
    RAPISCAN_RPM: "diagEquipRapiscanRpm",
    TSA_RPM: "diagEquipRapiscanRpm",
    ASPECT_RPM: "diagEquipAspectRpm",
    YANTAR_RPM: "diagEquipAspectRpm",
    TSM_RPM: "diagEquipAspectRpm",
    GENERIC_RPM: "diagEquipGenericRpm",
    RPM: "diagEquipGenericRpm",
    CAMERA_RTSP: "diagEquipCameraRtsp",
    RTSP_CAMERA: "diagEquipCameraRtsp",
    CAMERA: "diagEquipCameraRtsp",
    OCR_ENGINE: "diagEquipCameraRtsp",
    WEBRELAY: "diagEquipWebRelay",
    MOBILE_RS350: "diagEquipMobileRs350",
    RS350: "diagEquipMobileRs350",
    MOBILE_KROMEK_D5: "diagEquipMobileKromekD5",
    KROMEK_D5: "diagEquipMobileKromekD5",
    MOBILE_SPECTROSCOPIC: "diagEquipMobileSpectroscopic",
    MOBILE: "diagEquipMobileSpectroscopic",
    NETWORK_SWITCH: "diagEquipNetworkSwitch",
    NETWORK: "diagEquipNetworkSwitch",
    HOST_SERVER: "diagEquipHostServer",
    HOST_APPLIANCE: "diagEquipHostServer",
    HOST: "diagEquipHostServer",
    UPS_POWER: "diagEquipUpsPower",
    UPS: "diagEquipUpsPower",
    GENERIC: "diagEquipGeneric",
    "*": "diagEquipAll",
};

const ACK_ACTION_SHORT_KEYS: Record<DiagnosticAckAction, string> = {
    SNOOZE_24H: "diagAckActionShortSnooze24h",
    SNOOZE_7D: "diagAckActionShortSnooze7d",
    SNOOZE_30D: "diagAckActionShortSnooze30d",
    DEFER_FOR_MAINTENANCE: "diagAckActionShortDeferMaintenance",
    DISMISS_AT_BASELINE: "diagAckActionShortDismissAtBaseline",
    RESOLVE: "diagAckActionShortResolve",
    REOPEN: "diagAckActionShortReopen",
};

const REFERENCE_TAG_KEYS: Record<string, string> = {
    "VEHICLE-OCR": "diagTagVehicleOcr",
    "CAMERA-OPTICS": "diagTagCameraOptics",
    "CAM-OPTICS": "diagTagCameraOptics",
    "OPTICS-AND-ILLUMINATION": "diagTagOpticsAndIllumination",
    "CAMERA-LINK-AND-POWER": "diagTagCameraLinkAndPower",
    "RTSP-STREAM": "diagTagRtspStream",
    WEBRELAY: "diagTagWebRelay",
    "WEBRELAY-STATUS": "diagTagWebRelay",
    "THERMAL-SWING": "diagTagThermalSwing",
    "SEASONAL-STABILITY": "diagTagSeasonalStability",
    "YOY-AGING": "diagTagYoyAging",
    "THERMAL-SENSITIVITY": "diagTagThermalSensitivity",
    "FANO-TREND": "diagTagFanoTrend",
    "CABINET-ENVIRONMENT": "diagTagCabinetEnvironment",
    "QUALIFIED-TECH-REVIEW": "diagTagQualifiedTechReview",
    "BASELINE-DRIFT": "diagTagBaselineDrift",
    "POST-TAMPER-DRIFT": "diagTagPostTamperDrift",
    "CHANNEL-DIVERGENCE": "diagTagChannelDivergence",
    "DETECTOR-BALANCE": "diagTagDetectorBalance",
    "HV-NOISE-AND-STABILITY": "diagTagHvNoiseAndStability",
    "GAMMA-LOW-FAULTS": "diagTagGammaLowFaults",
    "CABINET-MOISTURE": "diagTagCabinetMoisture",
    "BACKGROUND-SUPPRESSION": "diagTagBackgroundSuppression",
    "TRAFFIC-AND-OCCUPANCY": "diagTagTrafficAndOccupancy",
    "EXTERNAL-SOURCE-CHECK": "diagTagExternalSourceCheck",
    "GAMMA-HIGH-FAULTS": "diagTagGammaHighFaults",
    "NEUTRON-STABILITY": "diagTagNeutronStability",
    "RF-CROSSTALK-SUSPECT": "diagTagRfCrosstalkSuspect",
    "WEATHER-RAINFALL": "diagTagWeatherRainfall",
    "ENVIRONMENTAL-CONTEXT": "diagTagEnvironmentalContext",
    "TAMPER-SWITCH": "diagTagTamperSwitch",
    "CABINET-DOOR": "diagTagCabinetDoor",
    "POWER-AND-BATTERY": "diagTagPowerAndBattery",
    "AC-POWER-LOSS": "diagTagAcPowerLoss",
    "BACKUP-BATTERY-HEALTH": "diagTagBackupBatteryHealth",
    "OCCUPANCY-SENSORS": "diagTagOccupancySensors",
    "ALARM-RATE-REVIEW": "diagTagAlarmRateReview",
    "TRANSIT-SPEED": "diagTagTransitSpeed",
    "DETECTOR-MASK": "diagTagDetectorMask",
    "CONFIG-AND-BASELINE": "diagTagConfigAndBaseline",
    "POWER-AND-REBOOT": "diagTagPowerAndReboot",
    "CONTROLLER-CLOCK": "diagTagControllerClock",
    "SHARED-NETWORK-FABRIC": "diagTagSharedNetworkFabric",
    "PORTAL-COMMS": "diagTagPortalComms",
    "NIC-LINK": "diagTagNicLink",
    "NTP-SYNC": "diagTagNtpSync",
    "CARGO-UFF-SMB": "diagTagCargoUffSmb",
    "FEDERATION-TUNNEL": "diagTagFederationTunnel",
    "DETECTOR-STABILITY": "diagTagDetectorStability",
    "EXTERNAL-ENV-CHECK": "diagTagExternalEnvCheck",
    "STABILIZATION-AND-CALIBRATION": "diagTagStabilizationAndCalibration",
    "CLOCK-AND-GPS": "diagTagClockAndGps",
    "MOBILE-READINESS": "diagTagMobileReadiness",
    "HOST-STORAGE": "diagTagHostStorage",
    "STORAGE-HEALTH": "diagTagHostStorage",
    "SMART-WEAR": "diagTagHostStorage",
    "STORAGE-CAPACITY": "diagTagStorageCapacity",
    "HOST-THERMAL": "diagTagHostThermal",
    "HOST-STORAGE-THERMAL": "diagTagHostStorageThermal",
    "TLS-CERT": "diagTagTlsCert",
    "TLS-CERT-EXPIRY": "diagTagTlsCert",
    "UPS-POWER": "diagTagUpsPower",
    "UPS-POWER-QUALITY": "diagTagUpsPower",
    "UTILITY-POWER-QUALITY": "diagTagUtilityPowerQuality",
    "BACKUP-HEALTH": "diagTagBackupHealth",
    "BACKUP-RECENCY": "diagTagBackupHealth",
    "HOST-UPS": "diagTagHostUps",
    "TELEMETRY-REVIEW": "diagTagGenericDiagnostic",
    "GENERIC-DIAGNOSTIC": "diagTagGenericDiagnostic",
};

const SYNTHETIC_TARGET_LABEL_KEYS: Record<string, string> = {
    "site:power": "diagTargetSitePower",
    "site:network": "diagTargetSiteNetwork",
    "site:weather": "diagTargetSiteWeather",
    "host:server": "diagTargetHostServer",
    "host:ups": "diagTargetHostUps",
};

const SYNTHETIC_ENGLISH_LABELS: Record<string, string> = {
    "site ac power / portal backup": "diagTargetSitePower",
    "site network & uplinks": "diagTargetSiteNetwork",
    "site weather (rainfall washout)": "diagTargetSiteWeather",
    "oscar host server": "diagTargetHostServer",
    "host ups power protection": "diagTargetHostUps",
};

function normalizeCode(raw: string | null | undefined): string {
    return String(raw ?? "").trim().toUpperCase();
}

export function isBuiltinDtcCode(dtcCode: string | null | undefined): boolean {
    return Object.prototype.hasOwnProperty.call(BUILTIN_DTC_TITLE_KEYS, normalizeCode(dtcCode));
}

export function isBuiltinAdvisorId(advisorId: string | null | undefined): boolean {
    const norm = String(advisorId ?? "").trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(BUILTIN_ADVISOR_KEYS, norm);
}

/**
 * Returns true when an indicator originates from OSCAR's built-in Layer 1 assessment rules
 * (as opposed to a custom third-party plugin rule).
 */
export function isBuiltinRuleIndicator(indicator: DiagnosticIndicator): boolean {
    const ruleId = indicator.ruleId?.trim() ?? "";
    if (ruleId.length > 0) {
        return ruleId.startsWith("oscar.builtin.");
    }
    return isBuiltinDtcCode(indicator.dtcCode)
        && (!indicator.advisorId || isBuiltinAdvisorId(indicator.advisorId));
}

function hasMetricsObject(indicator: DiagnosticIndicator): boolean {
    return Boolean(indicator.metrics && typeof indicator.metrics === "object" && Object.keys(indicator.metrics).length > 0);
}

/**
 * Formats a DTC code into a plain-language localized headline for operators.
 * Unknown custom codes fall back cleanly to formatted readable code text.
 */
export function formatDtcTitle(dtcCode: string | null | undefined, t: TranslateFn): string {
    const norm = normalizeCode(dtcCode);
    if (!norm) {
        return "";
    }
    const key = BUILTIN_DTC_TITLE_KEYS[norm];
    if (key) {
        return t(key);
    }
    const stripped = norm.replace(/^DIAG[-_]/, "");
    return stripped
        .split(/[-_]+/)
        .filter(Boolean)
        .map((part) => (part.length <= 3 ? part : `${part[0]}${part.slice(1).toLowerCase()}`))
        .join(" ") || norm;
}

/**
 * Localizes built-in advisor display names while preserving custom third-party advisor names verbatim.
 */
export function formatAdvisorName(
    advisorId: string | null | undefined,
    fallbackDisplayName: string | null | undefined,
    t: TranslateFn,
): string {
    const norm = String(advisorId ?? "").trim().toLowerCase();
    const key = BUILTIN_ADVISOR_KEYS[norm];
    if (key) {
        return t(key);
    }
    const fallback = fallbackDisplayName?.trim();
    return fallback || String(advisorId ?? "").trim();
}

/**
 * Localizes built-in equipment family tokens into operator-friendly names.
 */
export function formatEquipmentFamily(family: string | null | undefined, t: TranslateFn): string {
    const raw = String(family ?? "").trim();
    if (!raw) {
        return "";
    }
    const key = EQUIPMENT_FAMILY_KEYS[raw.toUpperCase()];
    return key ? t(key) : raw;
}

/**
 * Localizes acknowledgement action enums (e.g. REOPEN -> Reopened / Επαναφορά).
 */
export function formatAckAction(action: DiagnosticAckAction | string | null | undefined, t: TranslateFn): string {
    const norm = normalizeCode(action) as DiagnosticAckAction;
    const key = ACK_ACTION_SHORT_KEYS[norm];
    return key ? t(key) : String(action ?? "");
}

/**
 * Localizes built-in technical/topic reference tags into human-friendly topic chips.
 * Unknown custom tags fall back cleanly to their raw value.
 */
export function formatReferenceTag(tag: string | null | undefined, t: TranslateFn): string {
    const raw = String(tag ?? "").trim();
    if (!raw) {
        return "";
    }
    const key = REFERENCE_TAG_KEYS[raw.toUpperCase()];
    return key ? t(key) : raw;
}

/**
 * Localizes OSCAR's built-in synthetic site/host target labels (e.g. `OSCAR Host Server`)
 * while leaving physical lane and mobile unit names (e.g. `Lane07`, `RS350-01`) untouched.
 */
export function formatTargetLabel(
    targetUid: string | null | undefined,
    targetLabel: string | null | undefined,
    t: TranslateFn,
): string {
    const label = String(targetLabel ?? "").trim();
    const uidKey = SYNTHETIC_TARGET_LABEL_KEYS[String(targetUid ?? "").trim().toLowerCase()];
    if (uidKey) {
        return t(uidKey);
    }
    const labelKey = SYNTHETIC_ENGLISH_LABELS[label.toLowerCase()];
    if (labelKey) {
        return t(labelKey);
    }
    return label || String(targetUid ?? "");
}

/**
 * Localizes built-in assessment rule titles for the Rules & Advisors introspection table.
 */
export function formatRuleDisplayName(
    rule: AssessmentRuleSummary,
    t: TranslateFn,
    language: Locale,
): string {
    const ruleId = rule.ruleId?.trim() ?? "";
    const isCanonicalBuiltin = ruleId.startsWith("oscar.builtin.");
    if (isCanonicalBuiltin && isBuiltinDtcCode(rule.targetDtc)) {
        return formatDtcTitle(rule.targetDtc, t);
    }
    if (rule.builtIn && language !== "en" && isBuiltinDtcCode(rule.targetDtc)) {
        return formatDtcTitle(rule.targetDtc, t);
    }
    return rule.displayName;
}

/**
 * Localizes built-in assessment rule descriptions while preserving third-party plugin descriptions.
 */
export function formatRuleDescription(
    rule: AssessmentRuleSummary,
    t: TranslateFn,
    language: Locale,
): string {
    const ruleId = rule.ruleId?.trim() ?? "";
    const descKey = BUILTIN_RULE_DESC_KEYS[normalizeCode(rule.targetDtc)];
    if (descKey && (ruleId.startsWith("oscar.builtin.") || (rule.builtIn && language !== "en"))) {
        return t(descKey);
    }
    return rule.description;
}

// ---------------------------------------------------------------------------
// Metric extraction helpers
// ---------------------------------------------------------------------------

function numMetric(metrics: MetricsMap, key: string): number | null {
    const val = metrics[key];
    if (typeof val === "number" && Number.isFinite(val)) {
        return val;
    }
    if (typeof val === "string" && val.trim().length > 0) {
        const parsed = Number(val);
        if (Number.isFinite(parsed)) {
            return parsed;
        }
    }
    return null;
}

function boolMetric(metrics: MetricsMap, key: string): boolean {
    const val = metrics[key];
    return val === true || val === "true" || val === 1;
}

/**
 * Evaluates a multi-condition rule trigger flag when present in `metrics`.
 * When the backend explicitly provides the boolean trigger key (`true` or `false`),
 * trust it strictly so healthy contextual telemetry numbers (such as `diskUsedPct: 54.1`,
 * `backupAgeHours: 0.2`, `tlsDaysRemaining: 803`, or `cameraDrops24h: 0`) are never
 * rendered as triggered faults. Only run `fallbackWhenAbsent` when the flag key is absent.
 */
function triggerActive(
    metrics: MetricsMap,
    flagKey: string,
    fallbackWhenAbsent: () => boolean,
): boolean {
    const val = metrics[flagKey];
    if (typeof val === "boolean") {
        return val;
    }
    if (val === "true") {
        return true;
    }
    if (val === "false") {
        return false;
    }
    return fallbackWhenAbsent();
}

function strMetric(metrics: MetricsMap, key: string): string | null {
    const val = metrics[key];
    if (typeof val === "string") {
        const trimmed = val.trim();
        return trimmed.length > 0 ? trimmed : null;
    }
    if (Array.isArray(val)) {
        const joined = val.map((item) => String(item).trim()).filter(Boolean).join(", ");
        return joined.length > 0 ? joined : null;
    }
    return null;
}

function fmt0(val: number): string {
    return String(Math.round(val));
}

function fmt1(val: number): string {
    return Number(val.toFixed(1)).toFixed(1);
}

function fmt2(val: number): string {
    return Number(val.toFixed(2)).toFixed(2);
}

function hasTag(indicator: DiagnosticIndicator, ...tags: string[]): boolean {
    if (!Array.isArray(indicator.referenceTags) || indicator.referenceTags.length === 0) {
        return false;
    }
    const set = new Set(indicator.referenceTags.map((tg) => String(tg).trim().toUpperCase()));
    return tags.some((candidate) => set.has(candidate.toUpperCase()));
}

interface SeasonalTriggerFlags {
    yoyBaselineDrift: boolean;
    seasonalAmplitude: boolean;
    seasonalAmplitudeGrowth: boolean;
    yoyFanoDegradation: boolean;
}

function parseSeasonalTriggerPath(metrics: MetricsMap): Set<string> {
    const raw = strMetric(metrics, "triggerPath");
    if (!raw) {
        return new Set();
    }
    return new Set(
        raw
            .split(/[,+|;/\s]+/)
            .map((tok) => tok.trim().toUpperCase())
            .filter(Boolean),
    );
}

function resolveSeasonalTriggers(metrics: MetricsMap): SeasonalTriggerFlags {
    const tokens = parseSeasonalTriggerPath(metrics);
    const hasSpecificToken =
        tokens.has("YOY_BASELINE_DRIFT")
        || tokens.has("SEASONAL_AMPLITUDE")
        || tokens.has("SEASONAL_AMPLITUDE_GROWTH")
        || tokens.has("YOY_FANO_DEGRADATION");

    const peerNormDrift = numMetric(metrics, "yoyPeerNormalizedDriftPct") ?? numMetric(metrics, "peerNormalizedDriftPct");
    const quietDrift = numMetric(metrics, "yoyQuietBaselineDriftPct")
        ?? numMetric(metrics, "yoyBaselineDriftPct")
        ?? numMetric(metrics, "driftPct");
    const effectiveDrift = peerNormDrift ?? quietDrift;
    const latestAmp = numMetric(metrics, "seasonalAmplitudePct")
        ?? numMetric(metrics, "latestAnnualAmplitudePct")
        ?? numMetric(metrics, "annualAmplitudePct");
    const yoyAmpDelta = numMetric(metrics, "yoyAmplitudeDeltaPct");
    const yoyFanoDelta = numMetric(metrics, "yoyPeakFanoDelta");

    const yoyBaselineDrift = tokens.has("YOY_BASELINE_DRIFT")
        || boolMetric(metrics, "yoyBaselineDrift")
        || boolMetric(metrics, "yoyDriftTriggered")
        || (!hasSpecificToken && triggerActive(metrics, "yoyBaselineDrift", () => effectiveDrift !== null && Math.abs(effectiveDrift) > 0));

    const seasonalAmplitudeGrowth = tokens.has("SEASONAL_AMPLITUDE_GROWTH")
        || boolMetric(metrics, "seasonalAmplitudeGrowth")
        || boolMetric(metrics, "yoyAmplitudeGrowth")
        || (!hasSpecificToken && triggerActive(metrics, "seasonalAmplitudeGrowth", () => yoyAmpDelta !== null && yoyAmpDelta > 0));

    const seasonalAmplitude = tokens.has("SEASONAL_AMPLITUDE")
        || boolMetric(metrics, "seasonalAmplitude")
        || boolMetric(metrics, "seasonalAmplitudeTriggered")
        || (!hasSpecificToken && triggerActive(metrics, "seasonalAmplitude", () => latestAmp !== null && latestAmp > 0 && !seasonalAmplitudeGrowth));

    const yoyFanoDegradation = tokens.has("YOY_FANO_DEGRADATION")
        || boolMetric(metrics, "yoyFanoDegradation")
        || boolMetric(metrics, "yoyPeakFanoDegradation")
        || (!hasSpecificToken && triggerActive(metrics, "yoyFanoDegradation", () => yoyFanoDelta !== null && yoyFanoDelta > 0));

    return {
        yoyBaselineDrift,
        seasonalAmplitude,
        seasonalAmplitudeGrowth,
        yoyFanoDegradation,
    };
}

// ---------------------------------------------------------------------------
// Layer 1: Observed Telemetry Universal Localization
// ---------------------------------------------------------------------------

function buildObservedFromMetrics(
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): string | null {
    const code = normalizeCode(indicator.dtcCode);

    switch (code) {
        case "DIAG-CAM-OPTICS-OCR": {
            const parts: string[] = [];
            const drops = numMetric(metrics, "cameraDrops24h");
            const offlineSec = numMetric(metrics, "cameraOfflineSec24h");
            if (triggerActive(metrics, "rtspChurn", () => (drops !== null && drops > 0) || (offlineSec !== null && offlineSec > 0))) {
                parts.push(t("diagObsCamRtspChurn", {
                    drops: drops !== null ? fmt0(drops) : "0",
                    offlineMin: offlineSec !== null ? fmt0(offlineSec / 60) : "0",
                }));
            }
            const lowLumaDays = numMetric(metrics, "nightLowLumaDays");
            if (triggerActive(metrics, "nightLowLuma", () => lowLumaDays !== null && lowLumaDays > 0)) {
                parts.push(t("diagObsCamNightLowLuma", {
                    nights: lowLumaDays !== null ? fmt0(lowLumaDays) : "2",
                }));
            }
            const ocrDropPct = numMetric(metrics, "ocrDropPct");
            const ocrBaseline = numMetric(metrics, "ocrBaselineP50");
            const ocrRecent = numMetric(metrics, "ocrRecentP50");
            const ocrAttempts = numMetric(metrics, "ocrAttempts");
            if (triggerActive(metrics, "ocrConfidenceDrop", () => ocrDropPct !== null && ocrDropPct > 0)) {
                if (ocrDropPct !== null && ocrBaseline !== null && ocrRecent !== null) {
                    parts.push(t("diagObsCamOcrDrop", {
                        dropPct: fmt1(ocrDropPct),
                        baseline: fmt2(ocrBaseline),
                        recent: fmt2(ocrRecent),
                        attempts: ocrAttempts !== null ? fmt0(ocrAttempts) : String(indicator.occurrenceCount || 0),
                    }));
                } else {
                    parts.push(ocrDropPct !== null
                        ? t("diagObsCamOcrDropPctOnly", {dropPct: fmt1(ocrDropPct)})
                        : t("diagObsCamOcrDropGeneric"));
                }
            }
            const webrelayErr = numMetric(metrics, "webrelayErrorCount24h");
            if (triggerActive(metrics, "webrelayErrors", () => webrelayErr !== null && webrelayErr > 0)) {
                parts.push(t("diagObsCamWebrelayErrors", {
                    errors: webrelayErr !== null ? fmt0(webrelayErr) : "0",
                }));
            }
            if (parts.length === 0) return null;
            return t("diagObsCamPrefix", {details: parts.join("; ")});
        }

        case "DIAG-GAMMA-DIURNAL": {
            const maxSwingPct = numMetric(metrics, "maxSwingPct");
            if (maxSwingPct === null) return null;
            const peerRatio = numMetric(metrics, "peerRatio");
            const flaggedDays = numMetric(metrics, "flaggedDays") ?? indicator.occurrenceCount;
            const windowDays = indicator.windowDays || 7;
            const peakWindowUtc = strMetric(metrics, "peakWindowUtc");
            const affectedChannels = strMetric(metrics, "affectedChannelIds");
            const peerClause = peerRatio !== null && peerRatio >= 1.5
                ? t("diagObsDiurnalPeerClause", {ratio: fmt1(peerRatio)})
                : "";
            const peakClause = peakWindowUtc
                ? t("diagObsDiurnalPeakClause", {window: peakWindowUtc})
                : "";
            const channelsClause = affectedChannels
                ? t("diagObsDiurnalChannelsClause", {channels: affectedChannels})
                : "";
            return t("diagObsGammaDiurnal", {
                swingPct: fmt1(maxSwingPct),
                peerClause,
                flaggedDays: fmt0(flaggedDays),
                windowDays: fmt0(windowDays),
                peakClause,
                channelsClause,
            });
        }

        case "DIAG-GAMMA-SEASONAL": {
            const flags = resolveSeasonalTriggers(metrics);
            const parts: string[] = [];

            if (flags.yoyBaselineDrift) {
                const peerNormDrift = numMetric(metrics, "yoyPeerNormalizedDriftPct") ?? numMetric(metrics, "peerNormalizedDriftPct");
                const quietDrift = numMetric(metrics, "yoyQuietBaselineDriftPct")
                    ?? numMetric(metrics, "yoyBaselineDriftPct")
                    ?? numMetric(metrics, "driftPct");
                const effectiveDrift = peerNormDrift ?? quietDrift;
                const matchedMonths = numMetric(metrics, "matchedYoyMonthCount")
                    ?? numMetric(metrics, "matchedMonths")
                    ?? numMetric(metrics, "monthsAvailable");
                if (effectiveDrift !== null) {
                    const direction = effectiveDrift >= 0 ? t("diagDirIncreased") : t("diagDirDecreased");
                    const absPct = fmt1(Math.abs(effectiveDrift));
                    if (peerNormDrift !== null && matchedMonths !== null && matchedMonths > 0) {
                        parts.push(t("diagObsSeasonalYoyDriftPeerMonths", {
                            direction,
                            pct: absPct,
                            months: fmt0(matchedMonths),
                        }));
                    } else if (matchedMonths !== null && matchedMonths > 0) {
                        parts.push(t("diagObsSeasonalYoyDriftMonths", {
                            direction,
                            pct: absPct,
                            months: fmt0(matchedMonths),
                        }));
                    } else {
                        parts.push(t("diagObsSeasonalYoyDrift", {
                            direction,
                            pct: absPct,
                        }));
                    }
                } else {
                    parts.push(t("diagObsSeasonalYoyDriftGeneric"));
                }
            }

            if (flags.seasonalAmplitude) {
                const latestAmp = numMetric(metrics, "seasonalAmplitudePct")
        ?? numMetric(metrics, "latestAnnualAmplitudePct")
        ?? numMetric(metrics, "annualAmplitudePct");
                const peerRatio = numMetric(metrics, "peerAmplitudeRatio") ?? numMetric(metrics, "peerRatio");
                if (latestAmp !== null) {
                    if (peerRatio !== null && peerRatio > 0) {
                        parts.push(t("diagObsSeasonalAmplitudePeer", {
                            ampPct: fmt1(latestAmp),
                            ratio: fmt1(peerRatio),
                        }));
                    } else {
                        parts.push(t("diagObsSeasonalAmplitude", {
                            ampPct: fmt1(latestAmp),
                        }));
                    }
                } else {
                    parts.push(t("diagObsSeasonalAmplitudeGeneric"));
                }
            }

            if (flags.seasonalAmplitudeGrowth) {
                const yoyAmpDelta = numMetric(metrics, "yoyAmplitudeDeltaPct");
                const priorAmp = numMetric(metrics, "priorSeasonalAmplitudePct")
                    ?? numMetric(metrics, "priorAnnualAmplitudePct");
                const latestAmp = numMetric(metrics, "seasonalAmplitudePct")
        ?? numMetric(metrics, "latestAnnualAmplitudePct")
        ?? numMetric(metrics, "annualAmplitudePct");
                if (yoyAmpDelta !== null && priorAmp !== null && latestAmp !== null) {
                    parts.push(t("diagObsSeasonalAmpGrowthDetailed", {
                        deltaPct: fmt1(Math.abs(yoyAmpDelta)),
                        priorPct: fmt1(priorAmp),
                        latestPct: fmt1(latestAmp),
                    }));
                } else if (yoyAmpDelta !== null) {
                    parts.push(t("diagObsSeasonalAmpGrowth", {
                        deltaPct: fmt1(Math.abs(yoyAmpDelta)),
                    }));
                } else {
                    parts.push(t("diagObsSeasonalAmpGrowthGeneric"));
                }
            }

            if (flags.yoyFanoDegradation) {
                const yoyFanoDelta = numMetric(metrics, "yoyPeakFanoDelta");
                const priorFano = numMetric(metrics, "priorPeakFanoMedian") ?? numMetric(metrics, "priorPeakFano");
                const latestFano = numMetric(metrics, "latestPeakFanoMedian") ?? numMetric(metrics, "latestPeakFano");
                if (yoyFanoDelta !== null && priorFano !== null && latestFano !== null) {
                    parts.push(t("diagObsSeasonalFanoDetailed", {
                        delta: fmt2(Math.abs(yoyFanoDelta)),
                        prior: fmt2(priorFano),
                        latest: fmt2(latestFano),
                    }));
                } else if (yoyFanoDelta !== null) {
                    parts.push(t("diagObsSeasonalFanoDelta", {
                        delta: fmt2(Math.abs(yoyFanoDelta)),
                    }));
                } else if (latestFano !== null) {
                    parts.push(t("diagObsSeasonalFanoLatest", {
                        latest: fmt2(latestFano),
                    }));
                } else {
                    parts.push(t("diagObsSeasonalFanoGeneric"));
                }
            }

            if (parts.length === 0) {
                const monthsAvailable = numMetric(metrics, "monthsAvailable");
                if (monthsAvailable !== null && monthsAvailable > 0) {
                    return t("diagObsSeasonalSummaryFallback", {months: fmt0(monthsAvailable)});
                }
                return null;
            }
            return t("diagObsSeasonalPrefix", {details: parts.join("; ")});
        }

        case "DIAG-GAMMA-DRIFT": {
            const shiftPct = numMetric(metrics, "shiftPct");
            if (shiftPct === null) return null;
            const baseline = numMetric(metrics, "baselineMean");
            const recent = numMetric(metrics, "recentMean");
            const peerBaseline = numMetric(metrics, "peerBaselineMean");
            const peerRecent = numMetric(metrics, "peerRecentMean");
            const direction = shiftPct >= 0 ? t("diagDirIncreased") : t("diagDirDecreased");
            const absPct = fmt1(Math.abs(shiftPct));
            if (boolMetric(metrics, "longTermSlowRamp")) {
                const cleanDays = numMetric(metrics, "cleanDays") ?? indicator.occurrenceCount;
                if (boolMetric(metrics, "peerNormalized")) {
                    if (peerBaseline !== null && peerRecent !== null) {
                        return t("diagObsGammaDriftSlowRampPeerValues", {
                            direction,
                            shiftPct: absPct,
                            cleanDays: fmt0(cleanDays),
                            baseline: baseline !== null ? fmt1(baseline) : "—",
                            recent: recent !== null ? fmt1(recent) : "—",
                            peerBaseline: fmt1(peerBaseline),
                            peerRecent: fmt1(peerRecent),
                        });
                    }
                    return t("diagObsGammaDriftSlowRampPeer", {
                        direction,
                        shiftPct: absPct,
                        cleanDays: fmt0(cleanDays),
                        baseline: baseline !== null ? fmt1(baseline) : "—",
                        recent: recent !== null ? fmt1(recent) : "—",
                    });
                }
                return t("diagObsGammaDriftSlowRamp", {
                    direction,
                    shiftPct: absPct,
                    cleanDays: fmt0(cleanDays),
                    baseline: baseline !== null ? fmt1(baseline) : "—",
                    recent: recent !== null ? fmt1(recent) : "—",
                });
            }
            if (boolMetric(metrics, "postTamper")) {
                return t("diagObsGammaDriftPostTamper", {
                    direction,
                    shiftPct: absPct,
                    baseline: baseline !== null ? fmt1(baseline) : "—",
                    recent: recent !== null ? fmt1(recent) : "—",
                });
            }
            return t("diagObsGammaDriftShortTerm", {
                direction,
                shiftPct: absPct,
                baseline: baseline !== null ? fmt1(baseline) : "—",
                recent: recent !== null ? fmt1(recent) : "—",
            });
        }

        case "DIAG-GAMMA-ALIGNMENT": {
            const divergencePct = numMetric(metrics, "divergencePct");
            if (divergencePct === null) return null;
            const hours = numMetric(metrics, "divergentHours24h") ?? indicator.occurrenceCount;
            const affectedChannel = strMetric(metrics, "affectedChannel");
            if (affectedChannel && !/pillar|master|slave/i.test(affectedChannel)) {
                return t("diagObsGammaAlignmentChannel", {
                    channel: affectedChannel,
                    divergencePct: fmt1(divergencePct),
                    hours: fmt0(hours),
                });
            }
            return t("diagObsGammaAlignmentPillars", {
                divergencePct: fmt1(divergencePct),
                hours: fmt0(hours),
            });
        }

        case "DIAG-GAMMA-HV-SHORT": {
            const badHours = numMetric(metrics, "badHours24h");
            const maxFano = numMetric(metrics, "maxFano");
            const stuckHours = numMetric(metrics, "stuckOrDeadHours");
            const gl7d = numMetric(metrics, "gammaLow7d");
            const gl24h = numMetric(metrics, "gammaLow24h");
            const channels = strMetric(metrics, "affectedChannelIds")
                || strMetric(metrics, "affectedChannel")
                || t("diagGammaChannelsGeneric");

            const parts: string[] = [];
            if (stuckHours !== null && stuckHours >= 3) {
                parts.push(t("diagObsGammaHvStuck", {
                    channels,
                    hours: fmt0(badHours ?? stuckHours),
                }));
            } else if (badHours !== null && badHours > 0) {
                if (maxFano !== null && maxFano > 0) {
                    parts.push(t("diagObsGammaHvNoiseFano", {
                        channels,
                        hours: fmt0(badHours),
                        maxFano: fmt2(maxFano),
                    }));
                } else {
                    parts.push(t("diagObsGammaHvNoise", {
                        channels,
                        hours: fmt0(badHours),
                    }));
                }
            }
            if (triggerActive(metrics, "repeatedGammaLow", () => (gl7d !== null && gl7d > 0) || (gl24h !== null && gl24h > 0))) {
                parts.push(t("diagObsGammaHvRepeatedGl", {
                    count7d: fmt0(gl7d ?? 0),
                    count24h: fmt0(gl24h ?? 0),
                }));
            }
            if (parts.length === 0) return null;
            return `${parts.join("; ")}.`;
        }

        case "DIAG-GAMMA-SUPPRESSION": {
            const dips = numMetric(metrics, "dipEvents7d");
            const alarms = numMetric(metrics, "subThresholdAlarms7d");
            if (dips === null && alarms === null) return null;
            return t("diagObsGammaSuppression", {
                dips: fmt0(dips ?? 0),
                alarms: fmt0(alarms ?? indicator.occurrenceCount),
            });
        }

        case "DIAG-GAMMA-HIGH-REPEAT": {
            const gh7d = numMetric(metrics, "gh7d");
            const gh24h = numMetric(metrics, "gh24h");
            if (gh7d === null && gh24h === null) return null;
            const clusterPct = numMetric(metrics, "shiftClusterPct");
            const peakWindow = strMetric(metrics, "peakShiftWindowUtc");
            if (clusterPct !== null && peakWindow) {
                return t("diagObsGammaHighRepeatClustered", {
                    count7d: fmt0(gh7d ?? indicator.occurrenceCount),
                    count24h: fmt0(gh24h ?? 0),
                    clusterPct: fmt0(clusterPct),
                    window: peakWindow,
                });
            }
            return t("diagObsGammaHighRepeat", {
                count7d: fmt0(gh7d ?? indicator.occurrenceCount),
                count24h: fmt0(gh24h ?? 0),
            });
        }

        case "DIAG-NEUTRON-CORONA": {
            const spikes = numMetric(metrics, "coronaSpikes7d");
            const channel = strMetric(metrics, "coronaChannel") ?? "n1";
            const morningDays = numMetric(metrics, "morningCoronaDays");
            const morningRatio = numMetric(metrics, "morningCoronaRatio");
            const hasSpikes = triggerActive(metrics, "singleChannelSpikes", () => spikes !== null && spikes > 0);
            const hasMorning = triggerActive(metrics, "morningCondensation", () => morningDays !== null && morningDays > 0);
            if (hasSpikes && hasMorning) {
                return t("diagObsNeutronCoronaBoth", {
                    channel,
                    spikes: fmt0(spikes ?? 0),
                    days: fmt0(morningDays ?? 0),
                    ratio: fmt1(morningRatio ?? 1.5),
                });
            }
            if (hasSpikes) {
                return t("diagObsNeutronCoronaSpikes", {
                    channel,
                    spikes: fmt0(spikes ?? 0),
                });
            }
            if (hasMorning) {
                return t("diagObsNeutronCoronaMorning", {
                    days: fmt0(morningDays ?? 0),
                    ratio: fmt1(morningRatio ?? 1.5),
                });
            }
            return null;
        }

        case "DIAG-NEUTRON-DRIFT": {
            const parts: string[] = [];
            const shiftPct = numMetric(metrics, "shiftPct");
            const baseline = numMetric(metrics, "baselineMean");
            const recent = numMetric(metrics, "recentMean");
            if (triggerActive(metrics, "rateShift", () => shiftPct !== null && Math.abs(shiftPct) > 0)) {
                if (shiftPct !== null && Math.abs(shiftPct) > 0) {
                    if (baseline !== null && recent !== null) {
                        parts.push(t("diagObsNeutronDriftShiftRates", {
                            shiftPct: fmt1(Math.abs(shiftPct)),
                            baseline: fmt2(baseline),
                            recent: fmt2(recent),
                        }));
                    } else {
                        parts.push(t("diagObsNeutronDriftShift", {shiftPct: fmt1(Math.abs(shiftPct))}));
                    }
                }
            }
            const abnormalFanoHours = numMetric(metrics, "abnormalFanoHours");
            const worstFano = numMetric(metrics, "worstFano");
            if (triggerActive(metrics, "abnormalFano", () => abnormalFanoHours !== null && abnormalFanoHours > 0)) {
                if (abnormalFanoHours !== null && abnormalFanoHours > 0) {
                    if (worstFano !== null && worstFano > 0) {
                        parts.push(t("diagObsNeutronDriftFanoValue", {
                            fano: fmt2(worstFano),
                            hours: fmt0(abnormalFanoHours),
                        }));
                    } else {
                        parts.push(t("diagObsNeutronDriftFano", {hours: fmt0(abnormalFanoHours)}));
                    }
                }
            }
            if (parts.length === 0) return null;
            return parts.join(" ");
        }

        case "DIAG-RF-GAMMA-NEUTRON": {
            const count = numMetric(metrics, "rfGammaNeutronCount7d");
            if (count === null) return null;
            return t("diagObsRfGammaNeutron", {count: fmt0(count)});
        }

        case "DIAG-WEATHER-RAINFALL": {
            const lanes = numMetric(metrics, "affectedLanesCount");
            if (lanes === null) return null;
            const risePct = numMetric(metrics, "peakRisePct");
            const decayHours = numMetric(metrics, "decayHours");
            if (risePct !== null && decayHours !== null) {
                return t("diagObsWeatherRainfallDetailed", {
                    lanes: fmt0(lanes),
                    risePct: fmt0(risePct),
                    decayHours: fmt1(decayHours),
                });
            }
            return t("diagObsWeatherRainfall", {lanes: fmt0(lanes)});
        }

        case "DIAG-TAMPER-FLAP": {
            const transitions = numMetric(metrics, "transitions24h");
            if (transitions === null) return null;
            const dwellSec = numMetric(metrics, "medianDwellSec");
            return t("diagObsTamperFlap", {
                transitions: fmt0(transitions),
                dwellSec: dwellSec !== null ? fmt1(dwellSec) : "0.0",
            });
        }

        case "DIAG-POWER-LOSS-TAMPER": {
            const parts: string[] = [];
            const simulLanes = numMetric(metrics, "simultaneousTamperLanes");
            const simulLaneLabels = strMetric(metrics, "simultaneousTamperLaneLabels");
            if (simulLanes !== null && simulLanes >= 2) {
                if (simulLaneLabels) {
                    parts.push(t("diagObsPowerLossSimultaneousWithLabels", {
                        lanes: fmt0(simulLanes),
                        laneLabels: simulLaneLabels,
                    }));
                } else {
                    parts.push(t("diagObsPowerLossSimultaneous", {lanes: fmt0(simulLanes)}));
                }
            }
            const depletionLaneLabels = strMetric(metrics, "batteryDepletionLaneLabels");
            const legacyDepletionStr = strMetric(metrics, "batteryDepletionLanes");
            const resolvedDepletionLabels = depletionLaneLabels
                ?? (legacyDepletionStr && !/^\d+$/.test(legacyDepletionStr) ? legacyDepletionStr : null);
            const depletionLanesNum = numMetric(metrics, "batteryDepletionLanes");
            if (resolvedDepletionLabels) {
                parts.push(t("diagObsPowerLossDepletionLanes", {lanes: resolvedDepletionLabels}));
            } else if (depletionLanesNum !== null && depletionLanesNum > 0) {
                parts.push(t("diagObsPowerLossDepletionCount", {count: fmt0(depletionLanesNum)}));
            }
            const survivalMin = numMetric(metrics, "tamperToOfflineMinutes");
            if (triggerActive(metrics, "shortBatteryRuntime", () => survivalMin !== null)) {
                if (survivalMin !== null) {
                    parts.push(t("diagObsPowerLossShortBattery", {minutes: fmt0(survivalMin)}));
                } else {
                    parts.push(t("diagObsPowerLossShortBatteryGeneric"));
                }
            }
            if (parts.length === 0) return null;
            return `${parts.join("; ")}.`;
        }

        case "DIAG-OCC-SPEED-ANOMALY": {
            const parts: string[] = [];
            if (boolMetric(metrics, "deadOccupancySensor")) {
                parts.push(t("diagObsOccDeadSensor"));
            }
            if (boolMetric(metrics, "stuckEveryOccAlarming")) {
                const pct = numMetric(metrics, "alarmRate24hPct");
                parts.push(t("diagObsOccStuckAlarming", {pct: pct !== null ? fmt0(pct) : "100"}));
            }
            const ghostCount = numMetric(metrics, "ghostCount24h");
            if (triggerActive(metrics, "ghostOccupancy", () => ghostCount !== null && ghostCount > 0)) {
                parts.push(t("diagObsOccGhost", {count: fmt0(ghostCount ?? 0)}));
            }
            const missingSpeedPct = numMetric(metrics, "missingSpeedPct");
            if (triggerActive(metrics, "missingSpeed", () => missingSpeedPct !== null && missingSpeedPct > 0)) {
                parts.push(t("diagObsOccMissingSpeed", {pct: fmt0(missingSpeedPct ?? 0)}));
            }
            const modalSpeed = numMetric(metrics, "modalSpeedKph");
            if (triggerActive(metrics, "highModalSpeed", () => modalSpeed !== null && modalSpeed > 16)) {
                parts.push(t("diagObsOccHighSpeed", {speed: fmt0(modalSpeed ?? 0)}));
            }
            const gammaAlarmRatePct = numMetric(metrics, "gammaAlarmRatePct");
            if (boolMetric(metrics, "highGammaAlarmRate") && !boolMetric(metrics, "stuckEveryOccAlarming")) {
                parts.push(t("diagObsOccHighGammaRate", {pct: fmt1(gammaAlarmRatePct ?? 0)}));
            }
            if (parts.length === 0) return null;
            return t("diagObsOccPrefix", {details: parts.join("; ")});
        }

        case "DIAG-CONFIG-OR-REBOOT": {
            const parts: string[] = [];
            const latestMask = strMetric(metrics, "latestDetectorMask");
            if (triggerActive(metrics, "detectorMaskDisabled", () => Boolean(latestMask))) {
                parts.push(latestMask
                    ? t("diagObsCfgMaskWithValue", {mask: latestMask})
                    : t("diagObsCfgMask"));
            }
            if (boolMetric(metrics, "setupConfigChanged")) {
                parts.push(t("diagObsCfgSetupChanged"));
            }
            const reboots = numMetric(metrics, "isolatedReboots7d");
            if (triggerActive(metrics, "unexpectedPowerCycles", () => reboots !== null && reboots > 0)) {
                parts.push(t("diagObsCfgReboots", {count: fmt0(reboots ?? 1)}));
            }
            const skewMin = numMetric(metrics, "clockSkewMin");
            if (triggerActive(metrics, "clockSkew", () => skewMin !== null && skewMin > 0)) {
                parts.push(t("diagObsCfgClockSkew", {minutes: fmt0(skewMin ?? 0)}));
            }
            if (parts.length === 0) return null;
            return t("diagObsCfgPrefix", {details: parts.join("; ")});
        }

        case "DIAG-MOBILE-STAB-BATT": {
            const parts: string[] = [];
            const runtimeMin = numMetric(metrics, "runtimeMin");
            const runtimeDecayPct = numMetric(metrics, "runtimeDecayPct");
            if (triggerActive(metrics, "batteryDecay", () => runtimeMin !== null || (runtimeDecayPct !== null && runtimeDecayPct > 0))) {
                parts.push(t("diagObsMobileBattery", {
                    runtimeMin: runtimeMin !== null ? fmt0(runtimeMin) : "—",
                    decayPct: fmt1(Math.max(0, runtimeDecayPct ?? 0)),
                }));
            }
            const stabP95Sec = numMetric(metrics, "stabP95Sec");
            const lockLosses = numMetric(metrics, "lockLosses");
            if (triggerActive(metrics, "stabilizationIssue", () => stabP95Sec !== null || (lockLosses !== null && lockLosses > 0))) {
                parts.push(t("diagObsMobileStab", {
                    p95Sec: stabP95Sec !== null ? fmt0(stabP95Sec) : "—",
                    lockLosses: fmt0(lockLosses ?? 0),
                }));
            }
            const k40DriftPct = numMetric(metrics, "k40DriftPct");
            const fwhmDeltaPp = numMetric(metrics, "fwhmDeltaPp");
            if (triggerActive(metrics, "k40OrFwhmDrift", () => k40DriftPct !== null || fwhmDeltaPp !== null)) {
                parts.push(t("diagObsMobileK40Fwhm", {
                    k40Pct: k40DriftPct !== null ? fmt2(k40DriftPct) : "0.00",
                    fwhmDelta: fwhmDeltaPp !== null ? fmt2(fwhmDeltaPp) : "0.00",
                }));
            }
            const rtcSkewSec = numMetric(metrics, "rtcSkewSec");
            const gpsLossPct = numMetric(metrics, "gpsLossPct");
            if (triggerActive(metrics, "rtcOrGpsIssue", () => (rtcSkewSec !== null && rtcSkewSec > 0) || (gpsLossPct !== null && gpsLossPct > 0))) {
                parts.push(t("diagObsMobileRtcGps", {
                    rtcSec: rtcSkewSec !== null ? fmt1(rtcSkewSec) : "0.0",
                    gpsPct: gpsLossPct !== null ? fmt1(gpsLossPct) : "0.0",
                }));
            }
            if (parts.length === 0) return null;
            return t("diagObsMobilePrefix", {
                target: indicator.targetLabel,
                details: parts.join("; "),
            });
        }

        case "DIAG-NET-CORRELATED-DROP": {
            const parts: string[] = [];
            const burstLanes = numMetric(metrics, "burstLanes");
            if (triggerActive(metrics, "correlatedBurst", () => burstLanes !== null && burstLanes > 0)) {
                parts.push(t("diagObsNetBurst", {lanes: fmt0(burstLanes ?? indicator.occurrenceCount)}));
            }
            const nicSpeed = numMetric(metrics, "nicSpeedMbps");
            const nicPriorSpeed = numMetric(metrics, "nicPriorSpeedMbps");
            const nicLinkDowngraded = boolMetric(metrics, "nicLinkDowngraded");
            const nicErrors = numMetric(metrics, "nicErrors24h");
            const nicCarrierChanges = numMetric(metrics, "nicCarrierChanges24h");
            const nicDropped = numMetric(metrics, "nicDropped24h");
            if (triggerActive(metrics, "nicIssue", () =>
                nicLinkDowngraded
                || (nicSpeed !== null && nicSpeed > 0 && nicSpeed <= 100)
                || (nicErrors !== null && nicErrors > 0)
                || (nicCarrierChanges !== null && nicCarrierChanges >= 3)
                || (nicDropped !== null && nicDropped > 0)
            )) {
                const nicParts: string[] = [];
                if (nicLinkDowngraded && nicPriorSpeed !== null && nicSpeed !== null) {
                    nicParts.push(t("diagObsNetNicDowngraded", {
                        priorMbps: fmt0(nicPriorSpeed),
                        speedMbps: fmt0(nicSpeed),
                    }));
                } else if (nicLinkDowngraded && nicSpeed !== null) {
                    nicParts.push(t("diagObsNetNicSpeedLow", {speedMbps: fmt0(nicSpeed)}));
                }
                if (nicErrors !== null && nicErrors > 0) {
                    nicParts.push(t("diagObsNetNicErrors", {errors: fmt0(nicErrors)}));
                }
                if (nicCarrierChanges !== null && nicCarrierChanges >= 3) {
                    nicParts.push(t("diagObsNetNicCarrierChanges", {changes: fmt0(nicCarrierChanges)}));
                }
                if (nicDropped !== null && nicDropped > 0) {
                    nicParts.push(t("diagObsNetNicDropped", {dropped: fmt0(nicDropped)}));
                }
                if (nicParts.length === 0 && nicCarrierChanges !== null && nicCarrierChanges > 0) {
                    nicParts.push(t("diagObsNetNicCarrierChanges", {changes: fmt0(nicCarrierChanges)}));
                }
                if (nicParts.length > 0) {
                    parts.push(t("diagObsNetNicIssue", {details: nicParts.join(", ")}));
                } else if (nicSpeed !== null && nicSpeed > 0 && nicSpeed <= 100) {
                    parts.push(t("diagObsNetNicIssue", {
                        details: t("diagObsNetNicSpeedLow", {speedMbps: fmt0(nicSpeed)}),
                    }));
                } else {
                    parts.push(t("diagObsNetNic", {
                        speedMbps: nicSpeed !== null ? fmt0(nicSpeed) : "—",
                        errors: fmt0(nicErrors ?? 0),
                    }));
                }
            }
            const ntpOffsetMs = numMetric(metrics, "ntpOffsetMs");
            if (triggerActive(metrics, "ntpDrift", () => ntpOffsetMs !== null && Math.abs(ntpOffsetMs) > 0)) {
                parts.push(t("diagObsNetNtp", {offsetMs: fmt0(ntpOffsetMs ?? 0)}));
            }
            const uffErrors = numMetric(metrics, "uffErrors");
            const uffLatencyMs = numMetric(metrics, "uffLatencyMs");
            if (triggerActive(metrics, "uffIssue", () =>
                (uffErrors !== null && uffErrors > 0) || (uffLatencyMs !== null && uffLatencyMs >= 5000)
            )) {
                parts.push(t("diagObsNetUff", {
                    errors: fmt0(uffErrors ?? 0),
                    latencyMs: fmt0(uffLatencyMs ?? 0),
                }));
            }
            const tunnelDrops = numMetric(metrics, "tunnelDrops24h");
            if (triggerActive(metrics, "tunnelChurn", () => tunnelDrops !== null && tunnelDrops > 0)) {
                parts.push(t("diagObsNetTunnel", {drops: fmt0(tunnelDrops ?? 0)}));
            }
            if (parts.length === 0) return null;
            return t("diagObsNetPrefix", {details: parts.join("; ")});
        }

        case "DIAG-HOST-STORAGE-THERMAL": {
            const parts: string[] = [];
            const nvmeWear = numMetric(metrics, "nvmeWearPct");
            const nvmeSpare = numMetric(metrics, "nvmeSparePct");
            const nvmeMediaErr = numMetric(metrics, "nvmeMediaErrors");
            const usbBackupWear = numMetric(metrics, "usbBackupWearPct");
            if (triggerActive(metrics, "nvmeIssue", () =>
                (nvmeWear !== null && nvmeWear >= 80)
                || (usbBackupWear !== null && usbBackupWear >= 80)
                || (nvmeSpare !== null && nvmeSpare <= 15)
                || (nvmeMediaErr !== null && nvmeMediaErr > 0)
            )) {
                const hasNvmeMetrics = nvmeWear !== null || nvmeSpare !== null || (nvmeMediaErr !== null && nvmeMediaErr > 0);
                if (!hasNvmeMetrics && usbBackupWear !== null) {
                    parts.push(t("diagObsHostSmartUsbOnly", {
                        usbWearPct: fmt1(usbBackupWear),
                    }));
                } else if (usbBackupWear !== null) {
                    parts.push(t("diagObsHostSmartWithUsb", {
                        wearPct: nvmeWear !== null ? fmt1(nvmeWear) : "—",
                        sparePct: nvmeSpare !== null ? fmt1(nvmeSpare) : "—",
                        mediaErrors: nvmeMediaErr !== null ? fmt0(nvmeMediaErr) : "0",
                        usbWearPct: fmt1(usbBackupWear),
                    }));
                } else {
                    parts.push(t("diagObsHostSmart", {
                        wearPct: nvmeWear !== null ? fmt1(nvmeWear) : "—",
                        sparePct: nvmeSpare !== null ? fmt1(nvmeSpare) : "—",
                        mediaErrors: nvmeMediaErr !== null ? fmt0(nvmeMediaErr) : "0",
                    }));
                }
            }
            const throttleHours = numMetric(metrics, "thermalThrottleHours24h");
            if (triggerActive(metrics, "thermalThrottle", () => throttleHours !== null && throttleHours > 0)) {
                parts.push(t("diagObsHostThermal", {hours: fmt0(throttleHours ?? 0)}));
            }
            const diskUsedPct = numMetric(metrics, "diskUsedPct");
            const diskDaysTo85 = numMetric(metrics, "diskDaysTo85");
            if (triggerActive(metrics, "diskPressure", () => (diskUsedPct !== null && diskUsedPct >= 85) || (diskDaysTo85 !== null && diskDaysTo85 <= 30))) {
                if (diskDaysTo85 !== null && diskDaysTo85 > 0) {
                    parts.push(t("diagObsHostDiskProjected", {
                        usedPct: diskUsedPct !== null ? fmt1(diskUsedPct) : "—",
                        days: fmt1(diskDaysTo85),
                    }));
                } else {
                    parts.push(t("diagObsHostDiskAtThreshold", {
                        usedPct: diskUsedPct !== null ? fmt1(diskUsedPct) : "—",
                    }));
                }
            }
            const backupAgeHours = numMetric(metrics, "backupAgeHours");
            if (triggerActive(metrics, "staleBackup", () => backupAgeHours !== null && backupAgeHours > 48)) {
                parts.push(t("diagObsHostStaleBackup", {
                    hours: backupAgeHours !== null ? fmt1(backupAgeHours) : "48.0",
                }));
            }
            const tlsDays = numMetric(metrics, "tlsDaysRemaining");
            if (triggerActive(metrics, "tlsExpiring", () => tlsDays !== null && tlsDays <= 30)) {
                parts.push(t("diagObsHostTlsExpiry", {
                    days: fmt0(Math.max(0, tlsDays ?? 0)),
                }));
            }
            if (parts.length === 0) return null;
            return t("diagObsHostPrefix", {details: parts.join("; ")});
        }

        case "DIAG-UPS-POWER-QUALITY": {
            const parts: string[] = [];
            if (boolMetric(metrics, "replaceBattery")) {
                parts.push(t("diagObsUpsReplaceBattery"));
            }
            const brownouts = numMetric(metrics, "brownouts30d");
            if (triggerActive(metrics, "brownoutBurst", () => brownouts !== null && brownouts > 0)) {
                parts.push(t("diagObsUpsBrownouts", {count: fmt0(brownouts ?? 0)}));
            }
            const outages7d = numMetric(metrics, "outages7d");
            const outages30d = numMetric(metrics, "outages30d");
            if (triggerActive(metrics, "outageBurst", () => (outages7d !== null && outages7d > 0) || (outages30d !== null && outages30d > 0))) {
                parts.push(t("diagObsUpsOutages", {
                    count7d: fmt0(outages7d ?? 0),
                    count30d: fmt0(outages30d ?? outages7d ?? 0),
                }));
            }
            const decayPct = numMetric(metrics, "upsRuntimeDecayPct");
            if (triggerActive(metrics, "runtimeDecay", () => decayPct !== null && decayPct > 0)) {
                parts.push(t("diagObsUpsRuntimeDecay", {
                    decayPct: fmt1(decayPct ?? 0),
                }));
            }
            if (parts.length === 0) return null;
            return t("diagObsUpsPrefix", {details: parts.join("; ")});
        }

        default:
            return null;
    }
}

/**
 * Resolves the localized Observed Telemetry sentence for an indicator.
 * - Built-in rules with structured `metrics` interpolate exact live metrics into native `en`/`es`/`fr`/`el`.
 * - External third-party rules always preserve their own `observedText`.
 * - Legacy/mock built-in payloads without `metrics` preserve `observedText` verbatim in English
 *   and present a clean localized summary in non-English locales (zero English leakage).
 */
export function formatObservedTelemetry(
    indicator: DiagnosticIndicator,
    t: TranslateFn,
    language: Locale,
): string {
    if (!isBuiltinRuleIndicator(indicator)) {
        return indicator.observedText;
    }
    if (hasMetricsObject(indicator)) {
        const composed = buildObservedFromMetrics(indicator, indicator.metrics as MetricsMap, t);
        if (composed) {
            return composed;
        }
    }
    if (language === "en") {
        return indicator.observedText;
    }
    return t("diagObsFallbackSummary", {
        title: formatDtcTitle(indicator.dtcCode, t),
        count: indicator.occurrenceCount,
        days: indicator.windowDays,
    });
}

// ---------------------------------------------------------------------------
// Layer 2: Built-In Advisor Guidance Localization (6 Built-In Advisors)
// ---------------------------------------------------------------------------

function resolveRapiscanGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance | null {
    switch (code) {
        case "DIAG-GAMMA-DIURNAL": {
            const affectedChannels = strMetric(metrics, "affectedChannelIds");
            return {
                operatorImpact: t("diagAdvRapDiurnalImpact"),
                possibleCauses: [t("diagAdvRapDiurnalCause1"), t("diagAdvRapDiurnalCause2")],
                recommendedChecks: [t("diagAdvRapDiurnalCheck1"), t("diagAdvRapDiurnalCheck2"), t("diagAdvRapDiurnalCheck3")],
                reachbackNotes: affectedChannels
                    ? t("diagAdvRapDiurnalReachbackChannels", {channels: affectedChannels})
                    : t("diagAdvRapDiurnalReachback"),
            };
        }
        case "DIAG-GAMMA-SEASONAL": {
            const flags = resolveSeasonalTriggers(metrics);
            const hasFano = flags.yoyFanoDegradation || (!hasMetricsObject(indicator) && hasTag(indicator, "FANO-TREND"));
            const hasDrift = flags.yoyBaselineDrift || (!hasMetricsObject(indicator) && hasTag(indicator, "YOY-AGING"));
            const hasThermal = flags.seasonalAmplitude
                || flags.seasonalAmplitudeGrowth
                || (!hasMetricsObject(indicator) && hasTag(indicator, "THERMAL-SENSITIVITY", "SEASONAL-STABILITY"));
            const causes: string[] = [];
            if (hasDrift) {
                causes.push(t("diagAdvRapSeasonalCauseAging"));
            }
            if (hasThermal) {
                causes.push(t("diagAdvRapSeasonalCauseThermal"));
            }
            if (hasFano) {
                causes.push(t("diagAdvRapSeasonalCauseFano"));
            }
            if (causes.length === 0) {
                causes.push(t("diagAdvRapSeasonalCauseAging"), t("diagAdvRapSeasonalCauseThermal"));
            }
            return {
                operatorImpact: hasFano
                    ? t("diagAdvRapSeasonalImpactFano")
                    : t("diagAdvRapSeasonalImpact"),
                possibleCauses: causes,
                recommendedChecks: [
                    t("diagAdvRapSeasonalCheck1"),
                    t("diagAdvRapSeasonalCheck2"),
                    t("diagAdvRapSeasonalCheck3"),
                ],
                reachbackNotes: t("diagAdvRapSeasonalReachback"),
            };
        }
        case "DIAG-GAMMA-DRIFT": {
            const postTamper = boolMetric(metrics, "postTamper") || hasTag(indicator, "POST-TAMPER-DRIFT");
            const causes: string[] = [];
            if (postTamper) causes.push(t("diagAdvRapDriftCausePostTamper"));
            causes.push(t("diagAdvRapDriftCause1"), t("diagAdvRapDriftCause2"));
            const checks: string[] = [];
            if (postTamper) checks.push(t("diagAdvRapDriftCheckPostTamper"));
            checks.push(t("diagAdvRapDriftCheck1"), t("diagAdvRapDriftCheck2"));
            return {
                operatorImpact: postTamper ? t("diagAdvRapDriftImpactPostTamper") : t("diagAdvRapDriftImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: postTamper ? t("diagAdvRapDriftReachbackPostTamper") : t("diagAdvRapDriftReachback"),
            };
        }
        case "DIAG-GAMMA-ALIGNMENT":
            return {
                operatorImpact: t("diagAdvRapAlignImpact"),
                possibleCauses: [t("diagAdvRapAlignCause1"), t("diagAdvRapAlignCause2")],
                recommendedChecks: [t("diagAdvRapAlignCheck1"), t("diagAdvRapAlignCheck2")],
                reachbackNotes: t("diagAdvRapAlignReachback"),
            };
        case "DIAG-GAMMA-HV-SHORT": {
            const repeatedGl = triggerActive(metrics, "repeatedGammaLow", () =>
                (numMetric(metrics, "gammaLow7d") ?? 0) > 0
                || (numMetric(metrics, "gammaLow24h") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "GAMMA-LOW-FAULTS")));
            const causes: string[] = [];
            const checks: string[] = [];
            if (repeatedGl) {
                causes.push(t("diagAdvRapHvCauseGl"));
                checks.push(t("diagAdvRapHvCheckGl"));
            }
            causes.push(t("diagAdvRapHvCause1"), t("diagAdvRapHvCause2"));
            checks.push(t("diagAdvRapHvCheck1"), t("diagAdvRapHvCheck2"));
            return {
                operatorImpact: repeatedGl ? t("diagAdvRapHvImpactGl") : t("diagAdvRapHvImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvRapHvReachback"),
            };
        }
        case "DIAG-GAMMA-SUPPRESSION":
            return {
                operatorImpact: t("diagAdvRapSuppressImpact"),
                possibleCauses: [t("diagAdvRapSuppressCause1"), t("diagAdvRapSuppressCause2")],
                recommendedChecks: [t("diagAdvRapSuppressCheck1"), t("diagAdvRapSuppressCheck2")],
                reachbackNotes: t("diagAdvRapSuppressReachback"),
            };
        case "DIAG-GAMMA-HIGH-REPEAT": {
            const clusterPct = numMetric(metrics, "shiftClusterPct");
            const peakWindow = strMetric(metrics, "peakShiftWindowUtc");
            return {
                operatorImpact: t("diagAdvRapGhRepeatImpact"),
                possibleCauses: [t("diagAdvRapGhRepeatCause1"), t("diagAdvRapGhRepeatCause2"), t("diagAdvRapGhRepeatCause3")],
                recommendedChecks: [t("diagAdvRapGhRepeatCheck1"), t("diagAdvRapGhRepeatCheck2")],
                reachbackNotes: clusterPct !== null && peakWindow
                    ? t("diagAdvRapGhRepeatReachbackCluster", {clusterPct: fmt0(clusterPct), window: peakWindow})
                    : t("diagAdvRapGhRepeatReachback"),
            };
        }
        case "DIAG-NEUTRON-CORONA":
            return {
                operatorImpact: t("diagAdvRapNCoronaImpact"),
                possibleCauses: [t("diagAdvRapNCoronaCause1"), t("diagAdvRapNCoronaCause2"), t("diagAdvRapNCoronaCause3")],
                recommendedChecks: [t("diagAdvRapNCoronaCheck1"), t("diagAdvRapNCoronaCheck2"), t("diagAdvRapNCoronaCheck3")],
                reachbackNotes: t("diagAdvRapNCoronaReachback"),
            };
        case "DIAG-NEUTRON-DRIFT":
            return {
                operatorImpact: t("diagAdvRapNDriftImpact"),
                possibleCauses: [t("diagAdvRapNDriftCause1"), t("diagAdvRapNDriftCause2"), t("diagAdvRapNDriftCause3")],
                recommendedChecks: [t("diagAdvRapNDriftCheck1"), t("diagAdvRapNDriftCheck2"), t("diagAdvRapNDriftCheck3")],
                reachbackNotes: t("diagAdvRapNDriftReachback"),
            };
        case "DIAG-RF-GAMMA-NEUTRON":
            return {
                operatorImpact: t("diagAdvRapRfImpact"),
                possibleCauses: [t("diagAdvRapRfCause1"), t("diagAdvRapRfCause2")],
                recommendedChecks: [t("diagAdvRapRfCheck1"), t("diagAdvRapRfCheck2")],
                reachbackNotes: t("diagAdvRapRfReachback"),
            };
        case "DIAG-WEATHER-RAINFALL":
            return {
                operatorImpact: t("diagAdvRapRainImpact"),
                possibleCauses: [t("diagAdvRapRainCause1")],
                recommendedChecks: [t("diagAdvRapRainCheck1"), t("diagAdvRapRainCheck2")],
                reachbackNotes: t("diagAdvRapRainReachback"),
            };
        case "DIAG-TAMPER-FLAP":
            return {
                operatorImpact: t("diagAdvRapTamperImpact"),
                possibleCauses: [t("diagAdvRapTamperCause1"), t("diagAdvRapTamperCause2")],
                recommendedChecks: [t("diagAdvRapTamperCheck1"), t("diagAdvRapTamperCheck2")],
                reachbackNotes: t("diagAdvRapTamperReachback"),
            };
        case "DIAG-POWER-LOSS-TAMPER": {
            const survivalMin = numMetric(metrics, "tamperToOfflineMinutes");
            const shortRuntime = triggerActive(metrics, "shortBatteryRuntime", () =>
                (survivalMin !== null && survivalMin < 120)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "BACKUP-BATTERY-HEALTH")));
            return {
                operatorImpact: shortRuntime ? t("diagAdvRapPowerImpactShort") : t("diagAdvRapPowerImpact"),
                possibleCauses: [
                    t("diagAdvRapPowerCause1"),
                    shortRuntime ? t("diagAdvRapPowerCause2Short") : t("diagAdvRapPowerCause2"),
                ],
                recommendedChecks: [
                    t("diagAdvRapPowerCheck1"),
                    shortRuntime ? t("diagAdvRapPowerCheck2Short") : t("diagAdvRapPowerCheck2"),
                ],
                reachbackNotes: t("diagAdvRapPowerReachback"),
            };
        }
        case "DIAG-OCC-SPEED-ANOMALY": {
            const deadOcc = boolMetric(metrics, "deadOccupancySensor");
            const stuckAlarm = boolMetric(metrics, "stuckEveryOccAlarming");
            const missingSpeed = triggerActive(metrics, "missingSpeed", () =>
                (numMetric(metrics, "missingSpeedPct") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "OCCUPANCY-SENSORS")));
            const highSpeed = triggerActive(metrics, "highModalSpeed", () =>
                (numMetric(metrics, "modalSpeedKph") ?? 0) > 16
                || (!hasMetricsObject(indicator) && hasTag(indicator, "TRANSIT-SPEED")));
            const highGammaRate = triggerActive(metrics, "highGammaAlarmRate", () =>
                !hasMetricsObject(indicator) && hasTag(indicator, "ALARM-RATE-REVIEW"));
            const ghostOcc = triggerActive(metrics, "ghostOccupancy", () =>
                (numMetric(metrics, "ghostCount24h") ?? 0) > 0);

            const causes: string[] = [];
            const checks: string[] = [];
            if (deadOcc) {
                causes.push(t("diagAdvRapOccCauseDead"));
                checks.push(t("diagAdvRapOccCheckDead"));
            }
            if (stuckAlarm) {
                causes.push(t("diagAdvRapOccCauseStuck"));
                checks.push(t("diagAdvRapOccCheckStuck1"), t("diagAdvRapOccCheckStuck2"));
            }
            if (missingSpeed) {
                causes.push(t("diagAdvRapOccCauseMissingSpeed"));
                checks.push(t("diagAdvRapOccCheckMissingSpeed"));
            }
            if (highSpeed) {
                causes.push(t("diagAdvRapOccCauseHighSpeed"));
                checks.push(t("diagAdvRapOccCheckHighSpeed"));
            }
            if (highGammaRate && !stuckAlarm) {
                causes.push(t("diagAdvRapOccCauseHighRate"));
                checks.push(t("diagAdvRapOccCheckHighRate"));
            }
            if (ghostOcc) {
                causes.push(t("diagAdvRapOccCauseGhost"));
                checks.push(t("diagAdvRapOccCheckGhost"));
            }
            if (causes.length === 0) causes.push(t("diagAdvRapOccCauseDefault"));
            if (checks.length === 0) checks.push(t("diagAdvRapOccCheckDefault"));

            return {
                operatorImpact: stuckAlarm
                    ? t("diagAdvRapOccImpactStuck")
                    : deadOcc
                        ? t("diagAdvRapOccImpactDead")
                        : t("diagAdvRapOccImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvRapOccReachback"),
            };
        }
        case "DIAG-CONFIG-OR-REBOOT": {
            const maskDisabled = triggerActive(metrics, "detectorMaskDisabled", () =>
                Boolean(strMetric(metrics, "latestDetectorMask"))
                || (!hasMetricsObject(indicator) && hasTag(indicator, "DETECTOR-MASK")));
            const configChanged = triggerActive(metrics, "setupConfigChanged", () =>
                !hasMetricsObject(indicator) && hasTag(indicator, "CONFIG-AND-BASELINE"));
            const reboots = triggerActive(metrics, "unexpectedPowerCycles", () =>
                (numMetric(metrics, "isolatedReboots7d") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "POWER-AND-REBOOT")));
            const clockSkew = triggerActive(metrics, "clockSkew", () =>
                (numMetric(metrics, "clockSkewMin") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "CONTROLLER-CLOCK")));

            const causes: string[] = [];
            const checks: string[] = [t("diagAdvRapCfgCheckCommon")];
            if (maskDisabled) {
                causes.push(t("diagAdvRapCfgCauseMask"));
                checks.push(t("diagAdvRapCfgCheckMask"));
            }
            if (configChanged) {
                causes.push(t("diagAdvRapCfgCauseConfig"));
                checks.push(t("diagAdvRapCfgCheckConfig"));
            }
            if (reboots) {
                causes.push(t("diagAdvRapCfgCauseReboot"));
                checks.push(t("diagAdvRapCfgCheckReboot"));
            }
            if (clockSkew) {
                causes.push(t("diagAdvRapCfgCauseClock"));
                checks.push(t("diagAdvRapCfgCheckClock"));
            }
            if (causes.length === 0) {
                causes.push(t("diagAdvRapCfgCauseDefault"));
            }

            return {
                operatorImpact: maskDisabled
                    ? t("diagAdvRapCfgImpactMask")
                    : configChanged
                        ? t("diagAdvRapCfgImpactConfig")
                        : t("diagAdvRapCfgImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvRapCfgReachback"),
            };
        }
        case "DIAG-NET-CORRELATED-DROP":
            return {
                operatorImpact: t("diagAdvRapNetImpact"),
                possibleCauses: [t("diagAdvRapNetCause1"), t("diagAdvRapNetCause2")],
                recommendedChecks: [t("diagAdvRapNetCheck1"), t("diagAdvRapNetCheck2")],
                reachbackNotes: t("diagAdvRapNetReachback"),
            };
        default:
            return null;
    }
}

function resolveAspectGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance | null {
    switch (code) {
        case "DIAG-NET-CORRELATED-DROP":
            return {
                operatorImpact: t("diagAdvAspNetImpact"),
                possibleCauses: [t("diagAdvAspNetCause1"), t("diagAdvAspNetCause2")],
                recommendedChecks: [t("diagAdvAspNetCheck1"), t("diagAdvAspNetCheck2")],
                reachbackNotes: t("diagAdvAspNetReachback"),
            };
        case "DIAG-GAMMA-DIURNAL":
        case "DIAG-GAMMA-SEASONAL":
        case "DIAG-GAMMA-DRIFT":
        case "DIAG-GAMMA-ALIGNMENT":
        case "DIAG-GAMMA-HV-SHORT":
        case "DIAG-GAMMA-HIGH-REPEAT":
        case "DIAG-NEUTRON-CORONA":
        case "DIAG-NEUTRON-DRIFT":
            return {
                operatorImpact: t("diagAdvAspDetImpact"),
                possibleCauses: [t("diagAdvAspDetCause1"), t("diagAdvAspDetCause2")],
                recommendedChecks: [t("diagAdvAspDetCheck1"), t("diagAdvAspDetCheck2")],
                reachbackNotes: t("diagAdvAspDetReachback"),
            };
        case "DIAG-OCC-SPEED-ANOMALY": {
            const deadOcc = boolMetric(metrics, "deadOccupancySensor");
            const stuckAlarm = boolMetric(metrics, "stuckEveryOccAlarming");
            const causes: string[] = [];
            const checks: string[] = [];
            if (deadOcc) {
                causes.push(t("diagAdvAspOccCauseDead"));
                checks.push(t("diagAdvAspOccCheckDead"));
            }
            if (stuckAlarm) {
                causes.push(t("diagAdvAspOccCauseStuck"));
                checks.push(t("diagAdvAspOccCheckStuck"));
            }
            if (causes.length === 0) {
                causes.push(t("diagAdvAspOccCause1"), t("diagAdvAspOccCause2"));
            }
            if (checks.length === 0) {
                checks.push(t("diagAdvAspOccCheck1"), t("diagAdvAspOccCheck2"));
            }
            return {
                operatorImpact: stuckAlarm
                    ? t("diagAdvAspOccImpactStuck")
                    : deadOcc
                        ? t("diagAdvRapOccImpactDead")
                        : t("diagAdvAspOccImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvAspOccReachback"),
            };
        }
        case "DIAG-CONFIG-OR-REBOOT":
            return {
                operatorImpact: t("diagAdvAspCfgImpact"),
                possibleCauses: [t("diagAdvAspCfgCause1"), t("diagAdvAspCfgCause2")],
                recommendedChecks: [t("diagAdvAspCfgCheck1"), t("diagAdvAspCfgCheck2")],
                reachbackNotes: t("diagAdvAspCfgReachback"),
            };
        case "DIAG-POWER-LOSS-TAMPER": {
            const survivalMin = numMetric(metrics, "tamperToOfflineMinutes");
            const shortRuntime = triggerActive(metrics, "shortBatteryRuntime", () =>
                (survivalMin !== null && survivalMin < 120)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "BACKUP-BATTERY-HEALTH")));
            return {
                operatorImpact: shortRuntime ? t("diagAdvAspPowerImpactShort") : t("diagAdvAspPowerImpact"),
                possibleCauses: [t("diagAdvAspPowerCause1"), t("diagAdvAspPowerCause2")],
                recommendedChecks: [t("diagAdvAspPowerCheck1"), t("diagAdvAspPowerCheck2")],
                reachbackNotes: t("diagAdvAspPowerReachback"),
            };
        }
        default:
            return null;
    }
}

function resolveMobileGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance | null {
    if (code !== "DIAG-MOBILE-STAB-BATT") {
        return null;
    }
    const batt = triggerActive(metrics, "batteryDecay", () =>
        numMetric(metrics, "runtimeMin") !== null
        || (numMetric(metrics, "runtimeDecayPct") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "POWER-AND-BATTERY")));
    const stab = triggerActive(metrics, "stabilizationIssue", () =>
        numMetric(metrics, "stabP95Sec") !== null
        || (numMetric(metrics, "lockLosses") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "STABILIZATION-AND-CALIBRATION")))
        || triggerActive(metrics, "k40OrFwhmDrift", () =>
            numMetric(metrics, "k40DriftPct") !== null
            || numMetric(metrics, "fwhmDeltaPp") !== null);
    const rtcGps = triggerActive(metrics, "rtcOrGpsIssue", () =>
        (numMetric(metrics, "rtcSkewSec") ?? 0) > 0
        || (numMetric(metrics, "gpsLossPct") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "CLOCK-AND-GPS")));

    const causes: string[] = [];
    const checks: string[] = [];
    if (batt) {
        causes.push(t("diagAdvMobCauseBatt"));
        checks.push(t("diagAdvMobCheckBatt"));
    }
    if (stab) {
        causes.push(t("diagAdvMobCauseStab"));
        checks.push(t("diagAdvMobCheckStab"));
    }
    if (rtcGps) {
        causes.push(t("diagAdvMobCauseRtcGps"));
        checks.push(t("diagAdvMobCheckRtcGps"));
    }
    if (causes.length === 0) causes.push(t("diagAdvMobCauseDefault"));
    if (checks.length === 0) checks.push(t("diagAdvMobCheckDefault"));

    return {
        operatorImpact: t("diagAdvMobImpact"),
        possibleCauses: causes,
        recommendedChecks: checks,
        reachbackNotes: t("diagAdvMobReachback"),
    };
}

function resolveCameraOcrGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance | null {
    if (code !== "DIAG-CAM-OPTICS-OCR" && String(indicator.subsystemType ?? "").toUpperCase() !== "CAMERA") {
        return null;
    }
    const nightLowLuma = triggerActive(metrics, "nightLowLuma", () =>
        (numMetric(metrics, "nightLowLumaDays") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "OPTICS-AND-ILLUMINATION", "CAMERA-OPTICS", "CAM-OPTICS")));
    const ocrDrop = triggerActive(metrics, "ocrConfidenceDrop", () =>
        (numMetric(metrics, "ocrDropPct") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "VEHICLE-OCR")));
    const rtspOrRelay = triggerActive(metrics, "rtspChurn", () =>
        (numMetric(metrics, "cameraDrops24h") ?? 0) > 0
        || (numMetric(metrics, "cameraOfflineSec24h") ?? 0) > 0
        || (!hasMetricsObject(indicator) && hasTag(indicator, "CAMERA-LINK-AND-POWER", "RTSP-STREAM")))
        || triggerActive(metrics, "webrelayErrors", () =>
            (numMetric(metrics, "webrelayErrorCount24h") ?? 0) > 0
            || (!hasMetricsObject(indicator) && hasTag(indicator, "WEBRELAY", "WEBRELAY-STATUS")));

    const causes: string[] = [];
    const checks: string[] = [];
    if (nightLowLuma) {
        causes.push(t("diagAdvCamCauseNightLuma"));
        checks.push(t("diagAdvCamCheckNightLuma"));
    }
    if (ocrDrop) {
        causes.push(t("diagAdvCamCauseOcrDrop"));
        checks.push(t("diagAdvCamCheckOcrDrop"));
    }
    if (rtspOrRelay) {
        causes.push(t("diagAdvCamCauseRtspRelay"));
        checks.push(t("diagAdvCamCheckRtspRelay"));
    }
    if (causes.length === 0) causes.push(t("diagAdvCamCauseDefault"));
    if (checks.length === 0) checks.push(t("diagAdvCamCheckDefault"));

    return {
        operatorImpact: t("diagAdvCamImpact"),
        possibleCauses: causes,
        recommendedChecks: checks,
        reachbackNotes: t("diagAdvCamReachback"),
    };
}

function resolveHostUpsGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance | null {
    switch (code) {
        case "DIAG-NET-CORRELATED-DROP": {
            const burst = triggerActive(metrics, "correlatedBurst", () => (numMetric(metrics, "burstLanes") ?? 0) > 0);
            const nicSpeed = numMetric(metrics, "nicSpeedMbps");
            const nic = triggerActive(metrics, "nicIssue", () =>
                boolMetric(metrics, "nicLinkDowngraded")
                || (nicSpeed !== null && nicSpeed > 0 && nicSpeed <= 100)
                || (numMetric(metrics, "nicErrors24h") ?? 0) > 0
                || (numMetric(metrics, "nicCarrierChanges24h") ?? 0) >= 3
                || (numMetric(metrics, "nicDropped24h") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "NIC-LINK")));
            const ntp = triggerActive(metrics, "ntpDrift", () =>
                (numMetric(metrics, "ntpOffsetMs") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "NTP-SYNC")));
            const uff = triggerActive(metrics, "uffIssue", () =>
                (numMetric(metrics, "uffErrors") ?? 0) > 0
                || (numMetric(metrics, "uffLatencyMs") ?? 0) >= 5000
                || (!hasMetricsObject(indicator) && hasTag(indicator, "CARGO-UFF-SMB")));
            const tunnel = triggerActive(metrics, "tunnelChurn", () =>
                (numMetric(metrics, "tunnelDrops24h") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "FEDERATION-TUNNEL")));

            const causes: string[] = [];
            const checks: string[] = [];
            if (burst) {
                causes.push(t("diagAdvHostNetCauseBurst"));
                checks.push(t("diagAdvHostNetCheckBurst"));
            }
            if (nic) {
                causes.push(t("diagAdvHostNetCauseNic"));
                checks.push(t("diagAdvHostNetCheckNic"));
            }
            if (ntp) {
                causes.push(t("diagAdvHostNetCauseNtp"));
                checks.push(t("diagAdvHostNetCheckNtp"));
            }
            if (uff) {
                causes.push(t("diagAdvHostNetCauseUff"));
                checks.push(t("diagAdvHostNetCheckUff"));
            }
            if (tunnel) {
                causes.push(t("diagAdvHostNetCauseTunnel"));
                checks.push(t("diagAdvHostNetCheckTunnel"));
            }
            if (causes.length === 0) causes.push(t("diagAdvHostNetCauseDefault"));
            if (checks.length === 0) checks.push(t("diagAdvHostNetCheckDefault"));

            return {
                operatorImpact: t("diagAdvHostNetImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvHostNetReachback"),
            };
        }
        case "DIAG-HOST-STORAGE-THERMAL": {
            const nvmeSpare = numMetric(metrics, "nvmeSparePct");
            const smart = triggerActive(metrics, "nvmeIssue", () =>
                (numMetric(metrics, "nvmeWearPct") ?? 0) >= 80
                || (numMetric(metrics, "usbBackupWearPct") ?? 0) >= 80
                || (nvmeSpare !== null && nvmeSpare <= 15)
                || (numMetric(metrics, "nvmeMediaErrors") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "STORAGE-HEALTH", "HOST-STORAGE", "SMART-WEAR")));
            const thermal = triggerActive(metrics, "thermalThrottle", () =>
                (numMetric(metrics, "thermalThrottleHours24h") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "HOST-THERMAL")));
            const disk = triggerActive(metrics, "diskPressure", () =>
                (numMetric(metrics, "diskUsedPct") ?? 0) >= 85
                || (numMetric(metrics, "diskDaysTo85") !== null && (numMetric(metrics, "diskDaysTo85") as number) <= 30)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "STORAGE-CAPACITY")));
            const backup = triggerActive(metrics, "staleBackup", () =>
                (numMetric(metrics, "backupAgeHours") ?? 0) > 48
                || (!hasMetricsObject(indicator) && hasTag(indicator, "BACKUP-RECENCY", "BACKUP-HEALTH")));
            const tls = triggerActive(metrics, "tlsExpiring", () =>
                (numMetric(metrics, "tlsDaysRemaining") !== null && (numMetric(metrics, "tlsDaysRemaining") as number) <= 30)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "TLS-CERT", "TLS-CERT-EXPIRY")));

            const causes: string[] = [];
            const checks: string[] = [];
            if (smart) {
                causes.push(t("diagAdvHostStorCauseSmart"));
                checks.push(t("diagAdvHostStorCheckSmart"));
            }
            if (thermal) {
                causes.push(t("diagAdvHostStorCauseThermal"));
                checks.push(t("diagAdvHostStorCheckThermal"));
            }
            if (disk) {
                causes.push(t("diagAdvHostStorCauseDisk"));
                checks.push(t("diagAdvHostStorCheckDisk"));
            }
            if (backup) {
                causes.push(t("diagAdvHostStorCauseBackup"));
                checks.push(t("diagAdvHostStorCheckBackup"));
            }
            if (tls) {
                causes.push(t("diagAdvHostStorCauseTls"));
                checks.push(t("diagAdvHostStorCheckTls"));
            }
            if (causes.length === 0) causes.push(t("diagAdvHostStorCauseDefault"));
            if (checks.length === 0) checks.push(t("diagAdvHostStorCheckDefault"));

            return {
                operatorImpact: t("diagAdvHostStorImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvHostStorReachback"),
            };
        }
        case "DIAG-UPS-POWER-QUALITY": {
            const replaceBatt = boolMetric(metrics, "replaceBattery");
            const runtimeDecay = triggerActive(metrics, "runtimeDecay", () =>
                (numMetric(metrics, "upsRuntimeDecayPct") ?? 0) > 0);
            const utility = triggerActive(metrics, "brownoutBurst", () => (numMetric(metrics, "brownouts30d") ?? 0) > 0)
                || triggerActive(metrics, "outageBurst", () =>
                    (numMetric(metrics, "outages7d") ?? 0) > 0
                    || (numMetric(metrics, "outages30d") ?? 0) > 0)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "UTILITY-POWER-QUALITY"));

            const causes: string[] = [];
            const checks: string[] = [];
            if (replaceBatt) {
                causes.push(t("diagAdvUpsCauseReplace"));
                checks.push(t("diagAdvUpsCheckReplace"));
            }
            if (runtimeDecay) {
                causes.push(t("diagAdvUpsCauseDecay"));
                checks.push(t("diagAdvUpsCheckDecay"));
            }
            if (utility) {
                causes.push(t("diagAdvUpsCauseUtility"));
                checks.push(t("diagAdvUpsCheckUtility"));
            }
            if (causes.length === 0) causes.push(t("diagAdvUpsCauseDefault"));
            if (checks.length === 0) checks.push(t("diagAdvUpsCheckDefault"));

            return {
                operatorImpact: t("diagAdvUpsImpact"),
                possibleCauses: causes,
                recommendedChecks: checks,
                reachbackNotes: t("diagAdvUpsReachback"),
            };
        }
        case "DIAG-POWER-LOSS-TAMPER": {
            const survivalMin = numMetric(metrics, "tamperToOfflineMinutes");
            const shortRuntime = triggerActive(metrics, "shortBatteryRuntime", () =>
                (survivalMin !== null && survivalMin < 120)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "BACKUP-BATTERY-HEALTH")));
            return {
                operatorImpact: shortRuntime ? t("diagAdvHostPowerImpactShort") : t("diagAdvHostPowerImpact"),
                possibleCauses: [
                    t("diagAdvHostPowerCause1"),
                    shortRuntime ? t("diagAdvHostPowerCause2Short") : t("diagAdvHostPowerCause2"),
                ],
                recommendedChecks: [t("diagAdvHostPowerCheck1"), t("diagAdvHostPowerCheck2")],
                reachbackNotes: t("diagAdvHostPowerReachback"),
            };
        }
        default: {
            const dom = String(indicator.domain ?? "").toUpperCase();
            if (dom === "HOST" || dom === "NETWORK") {
                return {
                    operatorImpact: t("diagAdvHostDefaultImpact"),
                    possibleCauses: [t("diagAdvHostDefaultCause")],
                    recommendedChecks: [t("diagAdvHostDefaultCheck")],
                    reachbackNotes: null,
                };
            }
            return null;
        }
    }
}

function resolveGenericGuidance(
    code: string,
    indicator: DiagnosticIndicator,
    metrics: MetricsMap,
    t: TranslateFn,
): LocalizedGuidance {
    switch (code) {
        case "DIAG-GAMMA-DIURNAL":
            return {
                operatorImpact: t("diagAdvGenDiurnalImpact"),
                possibleCauses: [t("diagAdvGenDiurnalCause")],
                recommendedChecks: [t("diagAdvGenDiurnalCheck")],
                reachbackNotes: null,
            };
        case "DIAG-GAMMA-SEASONAL":
            return {
                operatorImpact: t("diagAdvGenSeasonalImpact"),
                possibleCauses: [t("diagAdvGenSeasonalCause1"), t("diagAdvGenSeasonalCause2")],
                recommendedChecks: [t("diagAdvGenSeasonalCheck1"), t("diagAdvGenSeasonalCheck2")],
                reachbackNotes: t("diagAdvGenSeasonalReachback"),
            };
        case "DIAG-GAMMA-DRIFT":
            return {
                operatorImpact: t("diagAdvGenDriftImpact"),
                possibleCauses: [t("diagAdvGenDriftCause")],
                recommendedChecks: [t("diagAdvGenDriftCheck")],
                reachbackNotes: null,
            };
        case "DIAG-GAMMA-ALIGNMENT":
            return {
                operatorImpact: t("diagAdvGenAlignImpact"),
                possibleCauses: [t("diagAdvGenAlignCause")],
                recommendedChecks: [t("diagAdvGenAlignCheck")],
                reachbackNotes: null,
            };
        case "DIAG-GAMMA-HV-SHORT": {
            const repeatedGl = triggerActive(metrics, "repeatedGammaLow", () =>
                (numMetric(metrics, "gammaLow7d") ?? 0) > 0
                || (!hasMetricsObject(indicator) && hasTag(indicator, "GAMMA-LOW-FAULTS")));
            return {
                operatorImpact: repeatedGl ? t("diagAdvGenHvImpactGl") : t("diagAdvGenHvImpact"),
                possibleCauses: [repeatedGl ? t("diagAdvGenHvCauseGl") : t("diagAdvGenHvCause")],
                recommendedChecks: [t("diagAdvGenHvCheck")],
                reachbackNotes: null,
            };
        }
        case "DIAG-GAMMA-SUPPRESSION":
            return {
                operatorImpact: t("diagAdvGenSuppressImpact"),
                possibleCauses: [t("diagAdvGenSuppressCause")],
                recommendedChecks: [t("diagAdvGenSuppressCheck")],
                reachbackNotes: null,
            };
        case "DIAG-GAMMA-HIGH-REPEAT":
            return {
                operatorImpact: t("diagAdvGenGhRepeatImpact"),
                possibleCauses: [t("diagAdvGenGhRepeatCause")],
                recommendedChecks: [t("diagAdvGenGhRepeatCheck")],
                reachbackNotes: null,
            };
        case "DIAG-NEUTRON-CORONA":
            return {
                operatorImpact: t("diagAdvGenNCoronaImpact"),
                possibleCauses: [t("diagAdvGenNCoronaCause")],
                recommendedChecks: [t("diagAdvGenNCoronaCheck")],
                reachbackNotes: null,
            };
        case "DIAG-NEUTRON-DRIFT":
            return {
                operatorImpact: t("diagAdvGenNDriftImpact"),
                possibleCauses: [t("diagAdvGenNDriftCause")],
                recommendedChecks: [t("diagAdvGenNDriftCheck")],
                reachbackNotes: null,
            };
        case "DIAG-RF-GAMMA-NEUTRON":
            return {
                operatorImpact: t("diagAdvGenRfImpact"),
                possibleCauses: [t("diagAdvGenRfCause")],
                recommendedChecks: [t("diagAdvGenRfCheck")],
                reachbackNotes: null,
            };
        case "DIAG-WEATHER-RAINFALL":
            return {
                operatorImpact: t("diagAdvGenRainImpact"),
                possibleCauses: [t("diagAdvGenRainCause")],
                recommendedChecks: [t("diagAdvGenRainCheck")],
                reachbackNotes: null,
            };
        case "DIAG-TAMPER-FLAP":
            return {
                operatorImpact: t("diagAdvGenTamperImpact"),
                possibleCauses: [t("diagAdvGenTamperCause")],
                recommendedChecks: [t("diagAdvGenTamperCheck")],
                reachbackNotes: null,
            };
        case "DIAG-POWER-LOSS-TAMPER": {
            const survivalMin = numMetric(metrics, "tamperToOfflineMinutes");
            const shortRuntime = triggerActive(metrics, "shortBatteryRuntime", () =>
                (survivalMin !== null && survivalMin < 120)
                || (!hasMetricsObject(indicator) && hasTag(indicator, "BACKUP-BATTERY-HEALTH")));
            return {
                operatorImpact: shortRuntime ? t("diagAdvGenPowerImpactShort") : t("diagAdvGenPowerImpact"),
                possibleCauses: [t("diagAdvGenPowerCause")],
                recommendedChecks: [t("diagAdvGenPowerCheck")],
                reachbackNotes: null,
            };
        }
        case "DIAG-OCC-SPEED-ANOMALY": {
            const deadOcc = boolMetric(metrics, "deadOccupancySensor");
            const stuckAlarm = boolMetric(metrics, "stuckEveryOccAlarming");
            return {
                operatorImpact: stuckAlarm
                    ? t("diagAdvAspOccImpactStuck")
                    : deadOcc
                        ? t("diagAdvGenOccImpactDead")
                        : t("diagAdvGenOccImpact"),
                possibleCauses: [t("diagAdvGenOccCause")],
                recommendedChecks: [t("diagAdvGenOccCheck")],
                reachbackNotes: null,
            };
        }
        case "DIAG-CAM-OPTICS-OCR":
            return {
                operatorImpact: t("diagAdvGenCamImpact"),
                possibleCauses: [t("diagAdvGenCamCause")],
                recommendedChecks: [t("diagAdvGenCamCheck")],
                reachbackNotes: null,
            };
        case "DIAG-MOBILE-STAB-BATT":
            return {
                operatorImpact: t("diagAdvGenMobImpact"),
                possibleCauses: [t("diagAdvGenMobCause")],
                recommendedChecks: [t("diagAdvGenMobCheck")],
                reachbackNotes: null,
            };
        case "DIAG-NET-CORRELATED-DROP":
            return {
                operatorImpact: t("diagAdvGenNetImpact"),
                possibleCauses: [t("diagAdvGenNetCause")],
                recommendedChecks: [t("diagAdvGenNetCheck")],
                reachbackNotes: null,
            };
        case "DIAG-HOST-STORAGE-THERMAL":
            return {
                operatorImpact: t("diagAdvGenHostImpact"),
                possibleCauses: [t("diagAdvGenHostCause")],
                recommendedChecks: [t("diagAdvGenHostCheck")],
                reachbackNotes: null,
            };
        case "DIAG-UPS-POWER-QUALITY":
            return {
                operatorImpact: t("diagAdvGenUpsImpact"),
                possibleCauses: [t("diagAdvGenUpsCause")],
                recommendedChecks: [t("diagAdvGenUpsCheck")],
                reachbackNotes: null,
            };
        case "DIAG-CONFIG-OR-REBOOT": {
            const maskDisabled = triggerActive(metrics, "detectorMaskDisabled", () =>
                Boolean(strMetric(metrics, "latestDetectorMask"))
                || (!hasMetricsObject(indicator) && hasTag(indicator, "DETECTOR-MASK")));
            return {
                operatorImpact: maskDisabled ? t("diagAdvGenCfgImpactMask") : t("diagAdvGenCfgImpact"),
                possibleCauses: [t("diagAdvGenCfgCause1"), t("diagAdvGenCfgCause2")],
                recommendedChecks: [t("diagAdvGenCfgCheck1"), t("diagAdvGenCfgCheck2")],
                reachbackNotes: t("diagAdvGenCfgReachback"),
            };
        }
        default:
            return {
                operatorImpact: t("diagAdvGenUnknownImpact"),
                possibleCauses: [t("diagAdvGenUnknownCause")],
                recommendedChecks: [t("diagAdvGenUnknownCheck")],
                reachbackNotes: null,
            };
    }
}

/**
 * Resolves localized Layer 2 advisor guidance (Impact, Possible Causes, Recommended Checks, Reachback Notes).
 * - External third-party plugins (custom `advisorId` or non-builtin `ruleId`) always keep their own text verbatim.
 * - Legacy/mock English fixtures without structured `metrics` keep their exact English strings verbatim.
 * - Built-in advisors render 100% localized safety-first guidance in `en`/`es`/`fr`/`el` when structured `metrics`
 *   are present or when the active locale is non-English (`es`/`fr`/`el`).
 */
export function resolveLocalizedGuidance(
    indicator: DiagnosticIndicator,
    t: TranslateFn,
    language: Locale,
): LocalizedGuidance {
    const rawFallback: LocalizedGuidance = {
        operatorImpact: indicator.operatorImpact,
        possibleCauses: Array.isArray(indicator.possibleCauses) ? indicator.possibleCauses : [],
        recommendedChecks: Array.isArray(indicator.recommendedChecks) ? indicator.recommendedChecks : [],
        reachbackNotes: indicator.reachbackNotes ?? null,
    };

    if (!isBuiltinRuleIndicator(indicator) || !isBuiltinDtcCode(indicator.dtcCode)) {
        return rawFallback;
    }
    if (indicator.advisorId && !isBuiltinAdvisorId(indicator.advisorId)) {
        return rawFallback;
    }
    if (language === "en" && !hasMetricsObject(indicator)) {
        return rawFallback;
    }

    const code = normalizeCode(indicator.dtcCode);
    const advisorId = String(indicator.advisorId ?? "generic-fallback").trim().toLowerCase();
    const metrics: MetricsMap = (indicator.metrics ?? {}) as MetricsMap;

    let resolved: LocalizedGuidance | null = null;
    if (advisorId === "rapiscan-rpm") {
        resolved = resolveRapiscanGuidance(code, indicator, metrics, t);
    } else if (advisorId === "aspect-yantar") {
        resolved = resolveAspectGuidance(code, indicator, metrics, t);
    } else if (advisorId === "mobile-spectroscopic") {
        resolved = resolveMobileGuidance(code, indicator, metrics, t);
    } else if (advisorId === "camera-ocr") {
        resolved = resolveCameraOcrGuidance(code, indicator, metrics, t);
    } else if (advisorId === "host-ups") {
        resolved = resolveHostUpsGuidance(code, indicator, metrics, t);
    }

    return resolved ?? resolveGenericGuidance(code, indicator, metrics, t);
}

// ---------------------------------------------------------------------------
// Weather Notice Banner & Correlated Outage Card Localization
// ---------------------------------------------------------------------------

export function formatWeatherNotice(
    notice: ActiveWeatherNotice,
    t: TranslateFn,
    language: Locale,
): LocalizedWeatherNotice | null {
    if (!notice) {
        return null;
    }
    if (typeof notice === "string") {
        const trimmed = notice.trim();
        return trimmed ? {body: trimmed} : null;
    }

    const isRainfallBuiltin =
        normalizeCode(notice.dtcCode) === "DIAG-WEATHER-RAINFALL"
        || typeof notice.affectedLanesCount === "number";

    const title = language === "en" && notice.title
        ? notice.title
        : isRainfallBuiltin
            ? t("diagWeatherNoticeTitle")
            : notice.title;

    let body = "";
    if (typeof notice.affectedLanesCount === "number" && notice.affectedLanesCount > 0) {
        if (typeof notice.peakRisePct === "number" && typeof notice.decayHours === "number") {
            body = t("diagWeatherNoticeBodyDetailed", {
                lanes: fmt0(notice.affectedLanesCount),
                risePct: fmt0(notice.peakRisePct),
                decayHours: fmt1(notice.decayHours),
            });
        } else if (typeof notice.peakRisePct === "number") {
            body = t("diagWeatherNoticeBodyRise", {
                lanes: fmt0(notice.affectedLanesCount),
                risePct: fmt0(notice.peakRisePct),
            });
        } else {
            body = t("diagWeatherNoticeBodyLanes", {
                lanes: fmt0(notice.affectedLanesCount),
            });
        }
    } else if (language !== "en" && isRainfallBuiltin) {
        body = t("diagWeatherNoticeBodyGeneric");
    } else {
        body = notice.message || notice.summary || notice.observedText || "";
    }

    if (!body && !title) {
        return null;
    }

    const impact = language === "en" && (notice.operatorImpact || notice.secondaryInspectionNote)
        ? (notice.operatorImpact || notice.secondaryInspectionNote)
        : t("diagWeatherSecondaryReminder");

    return {
        title,
        body: body || title || "",
        impact,
    };
}

export function formatCorrelatedOutageSummary(
    group: CorrelatedOutageGroup,
    t: TranslateFn,
    language: Locale,
): string {
    const raw = String(group.summary ?? "").trim();
    if (language === "en" && raw.length > 0) {
        return raw;
    }
    const count = group.affectedLaneLabels?.length || group.affectedLaneUids?.length || 0;
    const windowSec = typeof group.windowSeconds === "number" && group.windowSeconds > 0
        ? Math.round(group.windowSeconds)
        : 3;
    return t("diagCorrelatedOutageSummary", {count, windowSec});
}

// ---------------------------------------------------------------------------
// Target Drilldown Routing & Locale-Aware Timestamp Formatting
// ---------------------------------------------------------------------------

export type DiagnosticTargetDestinationKind = "lane" | "infrastructure" | "fleet" | "issues";

export interface DiagnosticTargetDescriptor {
    targetUid?: string | null;
    targetLabel?: string | null;
    domain?: string | null;
    subsystemType?: string | null;
    equipmentFamily?: string | null;
    dtcCode?: string | null;
    drilldownLinks?: IndicatorDrilldownLinks | null;
}

const INFRASTRUCTURE_FAMILIES = new Set([
    "HOST_SERVER",
    "HOST_APPLIANCE",
    "UPS_POWER",
    "NETWORK_SWITCH",
    "HOST",
    "UPS",
    "NETWORK",
]);

const INFRASTRUCTURE_DTCS = new Set([
    "DIAG-HOST-STORAGE-THERMAL",
    "DIAG-UPS-POWER-QUALITY",
    "DIAG-NET-CORRELATED-DROP",
]);

/**
 * Classifies where a diagnostic target should drill down so non-lane targets
 * (Host Server, UPS, Site Network, Mobile Units, Site Weather/Power) NEVER
 * produce broken `/lane-view?name=...` links.
 */
export function classifyDiagnosticTarget(desc: DiagnosticTargetDescriptor): DiagnosticTargetDestinationKind {
    const uid = String(desc.targetUid ?? "").trim().toLowerCase();
    const label = String(desc.targetLabel ?? "").trim().toLowerCase();
    const domain = String(desc.domain ?? "").trim().toUpperCase();
    const sub = String(desc.subsystemType ?? "").trim().toUpperCase();
    const fam = String(desc.equipmentFamily ?? "").trim().toUpperCase();
    const dtc = normalizeCode(desc.dtcCode);

    // 1. Site-wide weather / power targets route to Maintenance Issues
    if (
        uid === "site:weather"
        || uid === "site:power"
        || label.startsWith("site weather")
        || label.startsWith("site ac power")
    ) {
        return "issues";
    }

    // 2. Host, UPS, Storage, and Shared Network targets route to Host & Power (/health?tab=infrastructure)
    if (
        domain === "HOST"
        || domain === "NETWORK"
        || sub === "UPS"
        || sub === "STORAGE"
        || sub === "NETWORK"
        || INFRASTRUCTURE_FAMILIES.has(fam)
        || uid.startsWith("host:")
        || uid.startsWith("urn:ornl:oscar:host:")
        || uid.startsWith("urn:oscar:host:")
        || uid === "site:network"
        || INFRASTRUCTURE_DTCS.has(dtc)
        || label === "oscar host server"
        || label === "oscar-host"
        || label === "host ups power protection"
        || label === "site network & uplinks"
    ) {
        return "infrastructure";
    }

    // 3. Mobile spectroscopic units route to Fleet & Mobile (/health?tab=fleet)
    if (
        sub === "MOBILE"
        || fam.includes("MOBILE")
        || fam.includes("RS350")
        || fam.includes("KROMEK")
        || uid.includes(":mobile:")
        || uid.includes(":rs350:")
        || uid.includes(":kromek:")
        || dtc === "DIAG-MOBILE-STAB-BATT"
    ) {
        return "fleet";
    }

    // 4. Other site-wide synthetic targets route to Maintenance Issues
    if (uid.startsWith("site:") || label.startsWith("site ")) {
        return "issues";
    }

    // 5. If backend explicitly provided drilldownLinks with null/empty laneView, do not treat as lane
    if (desc.drilldownLinks !== undefined && desc.drilldownLinks !== null && !desc.drilldownLinks.laneView) {
        return "issues";
    }

    return "lane";
}

/**
 * Formats ISO-8601 timestamps (including Java Instant nanosecond strings such as
 * `2026-12-04T01:09:35.250711101Z`) into a clean locale-aware date/time string.
 */
export function formatDiagnosticTimestamp(raw: string | null | undefined, intlLocale: string): string {
    if (!raw) {
        return "—";
    }
    const trimmed = String(raw).trim();
    if (!trimmed) {
        return "—";
    }
    const normalized = trimmed.replace(/(\.\d{3})\d+(?=(Z|[+-]\d{2}:\d{2})$)/, "$1");
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) {
        return trimmed;
    }
    return parsed.toLocaleString(intlLocale);
}
