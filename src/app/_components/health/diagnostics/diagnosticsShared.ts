/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type {Theme} from "@mui/material";
import type {
    DiagnosticAckAction,
    DiagnosticIndicator,
    DiagnosticSeverity,
    IndicatorSparkline,
    ServiceAnnotationCategory,
    SubsystemDiagnosticsResponse,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export type DiagnosticsSectionMode = "full" | "issues";
export type DiagnosticsGroupMode = "flat" | "by_type" | "by_lane";

export interface SubsystemDiagnosticsConsoleProps {
    /** Optional preloaded diagnostics snapshot (bypasses initial network fetch when supplied). */
    initialData?: SubsystemDiagnosticsResponse | null;
    /** Optional controlled diagnostics snapshot owned by a parent page (e.g. `/health`). */
    controlledData?: SubsystemDiagnosticsResponse | null;
    /** Called when controlled data mutates (e.g. after acknowledging an indicator). */
    onControlledDataChange?: (next: SubsystemDiagnosticsResponse) => void;
    /** Optional controlled includeDismissed flag when owned by `/health`. */
    includeDismissed?: boolean;
    /** Callback invoked when the includeDismissed toggle changes in controlled mode. */
    onIncludeDismissedChange?: (checked: boolean) => void;
    /** Optional parent-supplied refresh handler when in controlled mode. */
    onRequestRefresh?: () => void | Promise<void>;
    /** Optional parent-supplied refreshing indicator. */
    externalRefreshing?: boolean;
    /** Controls whether network polling is active when `initialData`/`controlledData` is not supplied. */
    enabled?: boolean;
    /** True when the current user has admin privileges (enables Voluntary Fleet Reliability Export). */
    isAdmin?: boolean;
    /** True when the current user can acknowledge / snooze / resolve indicators (operator or admin). */
    canAcknowledge?: boolean;
    /** Optional compact mode for custom dashboard widgets. */
    compact?: boolean;
    /** Optional operational view scope key. */
    activeViewKey?: string | null;
    /**
     * - `"full"` (default): renders all diagnostic sections (standalone tests & widgets).
     * - `"issues"`: renders header, domain tabs, weather/outages, and compact triage rows
     *   (used inside `/health` Tab 2 while Fleet/Host/Rules live in Tabs 3 & 4).
     */
    sectionMode?: DiagnosticsSectionMode;
    /** Suppresses the HistoricalBackfillBanner when `/health` already shows it above the tabs. */
    hideBackfillBanner?: boolean;
    /** Optional active lane filter (when jumped from Tab 1 or Tab 3). */
    laneFilter?: string | null;
    /** Callback to clear the active lane filter. */
    onClearLaneFilter?: () => void;
}

export interface DiagnosticsIndicatorGroup {
    key: string;
    label: string;
    items: DiagnosticIndicator[];
}

export type DiagnosticsTranslateFn = (key: string, params?: Record<string, string | number>) => string;

export const ACK_ACTIONS: ReadonlyArray<{value: DiagnosticAckAction; labelKey: string; helperKey: string}> = [
    {value: "SNOOZE_24H", labelKey: "diagAckSnooze24h", helperKey: "diagAckHelperSnooze"},
    {value: "SNOOZE_7D", labelKey: "diagAckSnooze7d", helperKey: "diagAckHelperSnooze"},
    {value: "SNOOZE_30D", labelKey: "diagAckSnooze30d", helperKey: "diagAckHelperSnooze"},
    {value: "DEFER_FOR_MAINTENANCE", labelKey: "diagAckDeferMaintenance", helperKey: "diagAckHelperDeferMaintenance"},
    {value: "DISMISS_AT_BASELINE", labelKey: "diagAckDismissAtBaseline", helperKey: "diagAckHelperDismissAtBaseline"},
    {value: "RESOLVE", labelKey: "diagAckResolve", helperKey: "diagAckHelperResolve"},
    {value: "REOPEN", labelKey: "diagAckReopen", helperKey: "diagAckHelperReopen"},
];

export function isIndicatorOpenOnHealth(state: DiagnosticIndicator["state"]): boolean {
    return state === "ACTIVE" || state === "DEFERRED_MAINTENANCE";
}

export const SERVICE_CATEGORIES: ReadonlyArray<{value: ServiceAnnotationCategory; labelKey: string}> = [
    {value: "CALIBRATION", labelKey: "diagServiceCatCalibration"},
    {value: "HARDWARE_REPLACE", labelKey: "diagServiceCatHardwareReplace"},
    {value: "CLEANING_ALIGNMENT", labelKey: "diagServiceCatCleaningAlignment"},
    {value: "NETWORK_FIX", labelKey: "diagServiceCatNetworkFix"},
    {value: "FIRMWARE_UPDATE", labelKey: "diagServiceCatFirmwareUpdate"},
    {value: "OTHER", labelKey: "diagServiceCatOther"},
];

export const SEVERITY_RANK: Record<DiagnosticSeverity, number> = {
    CRITICAL: 3,
    MAINTENANCE: 2,
    ADVISORY: 1,
};

export function highestSeverity(items: DiagnosticIndicator[]): DiagnosticSeverity {
    let best: DiagnosticSeverity = "ADVISORY";
    for (const item of items) {
        if ((SEVERITY_RANK[item.severity] ?? 0) > (SEVERITY_RANK[best] ?? 0)) {
            best = item.severity;
        }
    }
    return best;
}

export function formatServiceCategoryLabel(
    cat: ServiceAnnotationCategory,
    t: DiagnosticsTranslateFn,
): string {
    const match = SERVICE_CATEGORIES.find((item) => item.value === cat);
    return match ? t(match.labelKey) : cat;
}

export function formatIndicatorStateLabel(
    st: DiagnosticIndicator["state"] | string,
    t: DiagnosticsTranslateFn,
): string {
    switch (st) {
        case "DEFERRED_MAINTENANCE":
            return t("diagIndicatorStateDeferred");
        case "SNOOZE":
        case "SNOOZED":
            return t("diagIndicatorStateSnoozed");
        case "DISMISSED":
        case "DISMISSED_AT_BASELINE":
            return t("diagIndicatorStateDismissed");
        case "RESOLVED":
            return t("diagIndicatorStateResolved");
        default:
            return t("diagIndicatorStateActive");
    }
}

export function getSeverityStyleMeta(
    sev: DiagnosticSeverity,
    t: DiagnosticsTranslateFn,
    theme: Theme,
): {color: "error" | "warning" | "info"; label: string; accentCss: string} {
    switch (sev) {
        case "CRITICAL":
            return {
                color: "error",
                label: t("diagSeverityCritical"),
                accentCss: theme.palette.error.main,
            };
        case "MAINTENANCE":
            return {
                color: "warning",
                label: t("diagSeverityMaintenance"),
                accentCss: theme.palette.warning.main,
            };
        default:
            return {
                color: "info",
                label: t("diagSeverityAdvisory"),
                accentCss: theme.palette.info.main,
            };
    }
}

export function buildDrilldownHref(
    scopedHref: (path: string) => string,
    rawPath: string | null | undefined,
    fallbackLabel?: string,
): string | null {
    if (rawPath && rawPath.startsWith("/")) {
        return scopedHref(rawPath);
    }
    if (fallbackLabel) {
        const base = scopedHref("/lane-view");
        const sep = base.includes("?") ? "&" : "?";
        return `${base}${sep}name=${encodeURIComponent(fallbackLabel)}`;
    }
    return null;
}

export function computeSparklinePoints(
    sparkline: IndicatorSparkline,
    width: number,
    height: number,
    padX: number,
    padY: number,
): {lanePoints: string | null; medianPoints: string | null} | null {
    const lanePairs: Array<{idx: number; val: number}> = [];
    const medianPairs: Array<{idx: number; val: number}> = [];

    const count = Math.max(sparkline.laneValues?.length ?? 0, sparkline.siteMedianValues?.length ?? 0);
    if (count < 2) {
        return null;
    }

    for (let i = 0; i < count; i++) {
        const lv = sparkline.laneValues?.[i];
        if (typeof lv === "number" && Number.isFinite(lv)) {
            lanePairs.push({idx: i, val: lv});
        }
        const mv = sparkline.siteMedianValues?.[i];
        if (typeof mv === "number" && Number.isFinite(mv)) {
            medianPairs.push({idx: i, val: mv});
        }
    }

    const allVals = [...lanePairs.map((p) => p.val), ...medianPairs.map((p) => p.val)];
    if (allVals.length < 2) {
        return null;
    }

    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const span = Math.max(1e-6, max - min);

    const toPoints = (pairs: Array<{idx: number; val: number}>) =>
        pairs
            .map((p) => {
                const x = padX + (p.idx / Math.max(1, count - 1)) * (width - padX * 2);
                const y = height - padY - ((p.val - min) / span) * (height - padY * 2);
                return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");

    return {
        lanePoints: lanePairs.length >= 2 ? toPoints(lanePairs) : null,
        medianPoints: medianPairs.length >= 2 ? toPoints(medianPairs) : null,
    };
}
