"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useEffect, useId, useMemo, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TableSortLabel,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import {alpha, useTheme} from "@mui/material/styles";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import DirectionsCarRounded from "@mui/icons-material/DirectionsCarRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import SensorsRounded from "@mui/icons-material/SensorsRounded";
import SpeedRounded from "@mui/icons-material/SpeedRounded";
import VideocamRounded from "@mui/icons-material/VideocamRounded";
import {INode} from "@/lib/data/osh/Node";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    DiagnosticsApiError,
    fetchOperationalAnalytics,
    type OperationalAnalyticsLaneRow,
    type OperationalAnalyticsPayload,
    type OperationalAnalyticsSeriesBucket,
    type OperationalAnalyticsSpeedComplianceMethod,
    type OperationalAnalyticsWindowDays,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatEquipmentFamily} from "@/lib/data/oscar/diagnosticsI18n";

export interface OperationalAnalyticsPanelProps {
    nodes?: readonly INode[];
    node?: INode | null;
    laneOptions?: ReadonlyArray<{uid: string; label: string}>;
    laneUidsByNodeId?: ReadonlyMap<string, readonly string[]>;
    defaultWindowDays?: OperationalAnalyticsWindowDays;
    reportHref?: string;
    compact?: boolean;
    /** Optional preloaded payload (useful for controlled previews and component tests). */
    initialPayload?: OperationalAnalyticsPayload | null;
}

const WINDOW_OPTIONS: ReadonlyArray<{days: OperationalAnalyticsWindowDays; labelKey: string}> = [
    {days: 30, labelKey: "analyticsWindow30d"},
    {days: 90, labelKey: "analyticsWindow90d"},
    {days: 365, labelKey: "analyticsWindow1y"},
    {days: 1825, labelKey: "analyticsWindow5y"},
    {days: 3650, labelKey: "analyticsWindow10y"},
];

const DAY_KEY_MAP: Record<string, string> = {
    MON: "analyticsDayMon",
    TUE: "analyticsDayTue",
    WED: "analyticsDayWed",
    THU: "analyticsDayThu",
    FRI: "analyticsDayFri",
    SAT: "analyticsDaySat",
    SUN: "analyticsDaySun",
};

type LaneSortField =
    | "laneLabel"
    | "occupancies"
    | "alarmRatePct"
    | "rpmUptimePct"
    | "cameraUptimePct"
    | "speedAbove8KphPct"
    | "observedHours";

function formatPct(value: number | null | undefined, locale: string, decimals = 1): string {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return "—";
    }
    return `${new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    }).format(value)}%`;
}

function formatInt(value: number | null | undefined, locale: string): string {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return "—";
    }
    return new Intl.NumberFormat(locale, {maximumFractionDigits: 0}).format(Math.round(value));
}

function formatOfflineDuration(seconds: number | null | undefined): string {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
        return "0s";
    }
    if (seconds < 60) {
        return `${Math.round(seconds)}s`;
    }
    if (seconds < 3600) {
        return `${Math.round(seconds / 60)}m`;
    }
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.round((seconds % 3600) / 60);
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function uptimeSlaColor(pct: number | null | undefined): "success" | "warning" | "error" | "default" {
    if (typeof pct !== "number" || !Number.isFinite(pct)) return "default";
    if (pct >= 99) return "success";
    if (pct >= 95) return "warning";
    return "error";
}

function speedComplianceColor(above8Pct: number | null | undefined): "success" | "warning" | "error" | "default" {
    if (typeof above8Pct !== "number" || !Number.isFinite(above8Pct)) return "default";
    if (above8Pct <= 10) return "success";
    if (above8Pct <= 25) return "warning";
    return "error";
}

function formatMethodLabel(
    method: OperationalAnalyticsSpeedComplianceMethod | string | undefined,
    t: (key: string) => string,
): string {
    switch (method) {
        case "EXACT_SAMPLE_COUNT":
            return t("analyticsSpeedMethodExact");
        case "HOURLY_MODAL_ESTIMATE":
            return t("analyticsSpeedMethodModal");
        case "MIXED":
            return t("analyticsSpeedMethodMixed");
        default:
            return t("analyticsSpeedMethodModal");
    }
}

function formatDayLabel(dayCode: string | null | undefined, t: (key: string) => string): string {
    if (!dayCode) return "—";
    const key = DAY_KEY_MAP[dayCode.toUpperCase()];
    return key ? t(key) : dayCode;
}

export default function OperationalAnalyticsPanel({
    nodes,
    node,
    laneOptions,
    laneUidsByNodeId,
    defaultWindowDays = 90,
    reportHref = "/report?reportType=OPERATIONAL_ANALYTICS",
    compact = false,
    initialPayload,
}: OperationalAnalyticsPanelProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const intlLocale = getIntlLocale(language);

    const siteSelectId = useId();
    const laneSelectId = useId();
    const lanesTableCaptionId = useId();

    const availableNodes = useMemo(() => {
        if (nodes && nodes.length > 0) return [...nodes];
        return node ? [node] : [];
    }, [node, nodes]);

    const [selectedNodeId, setSelectedNodeId] = useState<string>(() => {
        const defaultNode = availableNodes.find((n) => n.isDefaultNode) ?? availableNodes[0];
        return defaultNode?.id ?? "";
    });
    const [windowDays, setWindowDays] = useState<OperationalAnalyticsWindowDays>(defaultWindowDays);
    const [selectedLaneUid, setSelectedLaneUid] = useState<string>("ALL");
    const [payload, setPayload] = useState<OperationalAnalyticsPayload | null>(initialPayload ?? null);
    const [loading, setLoading] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [unsupportedNode, setUnsupportedNode] = useState<boolean>(false);
    const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
    const [laneSortField, setLaneSortField] = useState<LaneSortField>("occupancies");
    const [laneSortDir, setLaneSortDir] = useState<"asc" | "desc">("desc");
    const [refreshNonce, setRefreshNonce] = useState<number>(0);

    useEffect(() => {
        if (availableNodes.length === 0) {
            setSelectedNodeId("");
            return;
        }
        if (!availableNodes.some((n) => n.id === selectedNodeId)) {
            const preferred = availableNodes.find((n) => n.isDefaultNode) ?? availableNodes[0];
            setSelectedNodeId(preferred?.id ?? "");
        }
    }, [availableNodes, selectedNodeId]);

    const activeNode: INode | null = useMemo(() => {
        if (availableNodes.length === 0) return node ?? null;
        return availableNodes.find((n) => n.id === selectedNodeId) ?? availableNodes[0] ?? null;
    }, [availableNodes, node, selectedNodeId]);

    const scopedLaneUids = useMemo(() => {
        if (!activeNode || !laneUidsByNodeId) return undefined;
        return laneUidsByNodeId.get(activeNode.id);
    }, [activeNode, laneUidsByNodeId]);

    const hasControlledInitial = initialPayload !== undefined && refreshNonce === 0
        && windowDays === defaultWindowDays && selectedLaneUid === "ALL";

    const loadAnalytics = useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        setErrorMessage(null);
        setUnsupportedNode(false);
        try {
            const laneUIDParam = selectedLaneUid !== "ALL"
                ? selectedLaneUid
                : (scopedLaneUids && scopedLaneUids.length > 0 ? scopedLaneUids : undefined);
            const result = await fetchOperationalAnalytics(activeNode, {
                windowDays,
                granularity: "auto",
                laneUID: laneUIDParam,
                signal,
            });
            if (!signal?.aborted) {
                setPayload(result);
            }
        } catch (err: unknown) {
            if (signal?.aborted) {
                return;
            }
            if (err instanceof DiagnosticsApiError) {
                if (err.code === "aborted") {
                    return;
                }
                if (err.code === "unsupported") {
                    setUnsupportedNode(true);
                    setPayload(null);
                    return;
                }
                setErrorMessage(err.message);
            } else {
                setErrorMessage(err instanceof Error ? err.message : t("analyticsLoadFailed"));
            }
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    }, [activeNode, scopedLaneUids, selectedLaneUid, t, windowDays]);

    useEffect(() => {
        if (hasControlledInitial) {
            setPayload(initialPayload ?? null);
            return;
        }
        const controller = new AbortController();
        void loadAnalytics(controller.signal);
        return () => controller.abort();
    }, [hasControlledInitial, initialPayload, loadAnalytics, refreshNonce]);

    const mergedLaneOptions = useMemo(() => {
        const byUid = new Map<string, string>();
        for (const opt of laneOptions ?? []) {
            if (opt.uid) byUid.set(opt.uid, opt.label || opt.uid);
        }
        for (const lane of payload?.lanes ?? []) {
            if (lane.laneUid) byUid.set(lane.laneUid, lane.laneLabel || lane.laneUid);
        }
        return Array.from(byUid.entries())
            .map(([uid, label]) => ({uid, label}))
            .sort((a, b) => a.label.localeCompare(b.label, intlLocale, {numeric: true}));
    }, [intlLocale, laneOptions, payload?.lanes]);

    const sortedLanes = useMemo<OperationalAnalyticsLaneRow[]>(() => {
        const rows = [...(payload?.lanes ?? [])];
        rows.sort((a, b) => {
            let cmp = 0;
            if (laneSortField === "laneLabel") {
                cmp = a.laneLabel.localeCompare(b.laneLabel, intlLocale, {numeric: true});
            } else {
                cmp = (a[laneSortField] ?? 0) - (b[laneSortField] ?? 0);
            }
            return laneSortDir === "asc" ? cmp : -cmp;
        });
        return rows;
    }, [intlLocale, laneSortDir, laneSortField, payload?.lanes]);

    const handleLaneSort = (field: LaneSortField) => {
        if (laneSortField === field) {
            setLaneSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setLaneSortField(field);
            setLaneSortDir(field === "laneLabel" ? "asc" : "desc");
        }
    };

    const summary = payload?.siteSummary ?? null;
    const series = payload?.series ?? [];
    const heatmap = payload?.shiftHeatmap ?? null;
    const speedBins = useMemo(() => {
        return (payload?.speedDistribution ?? [])
            .filter((bin) => bin.speedKph >= 1 && bin.speedKph <= 100 && bin.sampleCount > 0)
            .sort((a, b) => a.speedKph - b.speedKph);
    }, [payload?.speedDistribution]);

    const heatmapMaxOcc = useMemo(() => {
        if (!heatmap) return 0;
        let max = 0;
        for (const row of heatmap.occupanciesByDayHour ?? []) {
            for (const val of row ?? []) {
                if (typeof val === "number" && val > max) max = val;
            }
        }
        return max;
    }, [heatmap]);

    const backfillState = typeof payload?.backfill?.state === "string"
        ? String(payload.backfill.state)
        : null;
    const backfillPct = typeof payload?.backfill?.percentComplete === "number"
        ? payload.backfill.percentComplete
        : null;

    // Trend chart geometry
    const trendChart = useMemo(() => {
        const width = 760;
        const height = 220;
        const padLeft = 56;
        const padRight = 52;
        const padTop = 18;
        const padBottom = 34;
        const plotW = width - padLeft - padRight;
        const plotH = height - padTop - padBottom;
        const maxOcc = Math.max(1, ...series.map((s) => s.occupancies || 0));
        const maxRate = Math.max(1, ...series.map((s) => s.alarmRatePct || 0));
        const count = series.length;
        const stepX = count > 0 ? plotW / count : plotW;
        const barW = Math.max(4, Math.min(28, stepX * 0.62));
        const points = series.map((bucket, idx) => {
            const cx = padLeft + idx * stepX + stepX / 2;
            const occH = ((bucket.occupancies || 0) / maxOcc) * plotH;
            const occY = padTop + plotH - occH;
            const rateY = padTop + plotH - ((bucket.alarmRatePct || 0) / maxRate) * plotH;
            return {bucket, idx, cx, occY, occH, rateY, barX: cx - barW / 2};
        });
        const polyline = points.map((p) => `${p.cx.toFixed(1)},${p.rateY.toFixed(1)}`).join(" ");
        return {width, height, padLeft, padRight, padTop, padBottom, plotW, plotH, maxOcc, maxRate, barW, points, polyline};
    }, [series]);

    // Speed histogram geometry (1..100 kph domain, 8 kph MDQ line)
    const speedChart = useMemo(() => {
        const width = 560;
        const height = 200;
        const padLeft = 48;
        const padRight = 18;
        const padTop = 22;
        const padBottom = 34;
        const plotW = width - padLeft - padRight;
        const plotH = height - padTop - padBottom;
        const maxSpeedInBins = speedBins.reduce((acc, b) => Math.max(acc, b.speedKph), 0);
        const domainMax = Math.min(100, Math.max(24, Math.ceil(maxSpeedInBins / 10) * 10));
        const maxCount = Math.max(1, ...speedBins.map((b) => b.sampleCount));
        const xForSpeed = (kph: number) => padLeft + ((kph - 1) / Math.max(1, domainMax - 1)) * plotW;
        const mdqX = xForSpeed(8);
        const barW = Math.max(3, Math.min(18, (plotW / domainMax) * 0.82));
        return {width, height, padLeft, padRight, padTop, padBottom, plotW, plotH, domainMax, maxCount, xForSpeed, mdqX, barW};
    }, [speedBins]);

    const hoveredBucket: OperationalAnalyticsSeriesBucket | null =
        hoveredBucketIdx != null && hoveredBucketIdx >= 0 && hoveredBucketIdx < series.length
            ? series[hoveredBucketIdx]
            : null;

    return (
        <Stack spacing={2} data-testid="operational-analytics-panel">
            {/* Header & Controls */}
            <Paper variant="outlined" sx={{p: compact ? 1.5 : 2, borderRadius: 2}}>
                <Stack spacing={1.5}>
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            alignItems: {xs: "flex-start", md: "center"},
                            justifyContent: "space-between",
                            flexWrap: "wrap"
                        }}>
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <InsightsRounded color="primary" aria-hidden="true"/>
                            <Box>
                                <Typography variant={compact ? "subtitle1" : "h6"} component="h2" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("analyticsPanelTitle")}
                                </Typography>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {payload
                                        ? t("analyticsPanelMetaSummary", {
                                            months: payload.monthsCovered,
                                            lanes: payload.laneCount,
                                            granularity: payload.granularity === "monthly"
                                                ? t("analyticsGranularityMonthly")
                                                : t("analyticsGranularityDaily"),
                                        })
                                        : t("analyticsPanelSubtitle")}
                                </Typography>
                            </Box>
                        </Stack>

                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <ToggleButtonGroup
                                size="small"
                                exclusive
                                value={windowDays}
                                aria-label={t("analyticsWindowSelectorAria")}
                                data-testid="analytics-window-selector"
                                onChange={(_e, next: OperationalAnalyticsWindowDays | null) => {
                                    if (next !== null) {
                                        setWindowDays(next);
                                    }
                                }}
                            >
                                {WINDOW_OPTIONS.map((opt) => (
                                    <ToggleButton
                                        key={opt.days}
                                        value={opt.days}
                                        data-testid={`analytics-window-${opt.days}`}
                                        sx={{px: 1.25, py: 0.4, textTransform: "none", fontWeight: 600}}
                                    >
                                        {t(opt.labelKey)}
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>

                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                disabled={loading}
                                onClick={() => setRefreshNonce((n) => n + 1)}
                                data-testid="analytics-refresh-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("refresh")}
                            </Button>

                            <Button
                                component="a"
                                href={reportHref}
                                size="small"
                                variant="outlined"
                                endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                data-testid="analytics-report-link"
                                sx={{textTransform: "none"}}
                            >
                                {t("analyticsGenerateReportBtn")}
                            </Button>
                        </Stack>
                    </Stack>

                    {/* Site selector (federated) & optional Lane filter */}
                    {(availableNodes.length > 1 || mergedLaneOptions.length > 0) && (
                        <Stack direction={{xs: "column", sm: "row"}} spacing={1.5} sx={{
                            alignItems: {xs: "stretch", sm: "center"}
                        }}>
                            {availableNodes.length > 1 && (
                                <FormControl size="small" sx={{minWidth: 220}}>
                                    <InputLabel id={`${siteSelectId}-label`}>
                                        {t("analyticsSiteSelectorLabel")}
                                    </InputLabel>
                                    <Select
                                        labelId={`${siteSelectId}-label`}
                                        id={siteSelectId}
                                        label={t("analyticsSiteSelectorLabel")}
                                        value={selectedNodeId}
                                        onChange={(e) => {
                                            setSelectedNodeId(String(e.target.value));
                                            setSelectedLaneUid("ALL");
                                        }}
                                        data-testid="analytics-site-selector"
                                    >
                                        {availableNodes.map((n) => (
                                            <MenuItem key={n.id} value={n.id}>
                                                {n.name}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}

                            {mergedLaneOptions.length > 0 && (
                                <FormControl size="small" sx={{minWidth: 220}}>
                                    <InputLabel id={`${laneSelectId}-label`}>
                                        {t("analyticsLaneFilterLabel")}
                                    </InputLabel>
                                    <Select
                                        labelId={`${laneSelectId}-label`}
                                        id={laneSelectId}
                                        label={t("analyticsLaneFilterLabel")}
                                        value={selectedLaneUid}
                                        onChange={(e) => setSelectedLaneUid(String(e.target.value))}
                                        data-testid="analytics-lane-filter"
                                    >
                                        <MenuItem value="ALL">{t("analyticsAllLanes")}</MenuItem>
                                        {mergedLaneOptions.map((lane) => (
                                            <MenuItem key={lane.uid} value={lane.uid}>
                                                {lane.label}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}
                        </Stack>
                    )}

                    {backfillState === "RUNNING" && (
                        <Alert severity="info" data-testid="analytics-backfill-notice">
                            {t("analyticsBackfillInProgress", {
                                pct: backfillPct != null ? Math.round(backfillPct) : 0,
                            })}
                        </Alert>
                    )}
                </Stack>
            </Paper>

            {loading && !payload && (
                <Paper variant="outlined" sx={{p: 4, display: "flex", justifyContent: "center", alignItems: "center", gap: 1.5}}>
                    <CircularProgress size={22}/>
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {t("analyticsLoading")}
                    </Typography>
                </Paper>
            )}

            {unsupportedNode && (
                <Alert severity="info" data-testid="analytics-unsupported-alert">
                    {t("analyticsUnsupportedNode")}
                </Alert>
            )}

            {errorMessage && (
                <Alert
                    severity="error"
                    role="alert"
                    data-testid="analytics-error-alert"
                    action={
                        <Button
                            type="button"
                            color="inherit"
                            size="small"
                            onClick={() => setRefreshNonce((n) => n + 1)}
                        >
                            {t("retry")}
                        </Button>
                    }
                >
                    {errorMessage}
                </Alert>
            )}

            {payload && summary && (
                <>
                    {/* 4 KPI SLA Scorecards */}
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: 1.5,
                        }}
                    >
                        {/* KPI 1: Occupancies & Alarm Rate */}
                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}} data-testid="analytics-kpi-occupancies">
                            <Stack spacing={0.75}>
                                <Stack direction="row" spacing={0.75} sx={{
                                    alignItems: "center"
                                }}>
                                    <DirectionsCarRounded fontSize="small" color="primary" aria-hidden="true"/>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            fontWeight: 700
                                        }}>
                                        {t("analyticsKpiOccupanciesTitle")}
                                    </Typography>
                                </Stack>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{
                                        alignItems: "baseline",
                                        flexWrap: "wrap"
                                    }}>
                                    <Typography
                                        variant="h5"
                                        sx={{
                                            fontWeight: 800,
                                            fontVariantNumeric: "tabular-nums"
                                        }}>
                                        {formatInt(summary.totalOccupancies, intlLocale)}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color="primary"
                                        variant="outlined"
                                        label={t("analyticsAlarmRateChip", {pct: formatPct(summary.alarmRatePct, intlLocale, 2)})}
                                        sx={{fontWeight: 700}}
                                    />
                                </Stack>
                                <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                    flexWrap: "wrap"
                                }}>
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={`${t("gamma")}: ${formatInt(summary.gammaAlarms, intlLocale)}`}
                                        sx={{height: 20, fontSize: "0.7rem"}}
                                    />
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={`${t("neutron")}: ${formatInt(summary.neutronAlarms, intlLocale)}`}
                                        sx={{height: 20, fontSize: "0.7rem"}}
                                    />
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={`G+N: ${formatInt(summary.gammaNeutronAlarms, intlLocale)}`}
                                        sx={{height: 20, fontSize: "0.7rem"}}
                                    />
                                </Stack>
                            </Stack>
                        </Paper>

                        {/* KPI 2: RPM Uptime SLA */}
                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}} data-testid="analytics-kpi-rpm-uptime">
                            <Stack spacing={0.75}>
                                <Stack direction="row" spacing={0.75} sx={{
                                    alignItems: "center"
                                }}>
                                    <SensorsRounded fontSize="small" color="primary" aria-hidden="true"/>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            fontWeight: 700
                                        }}>
                                        {t("analyticsKpiRpmUptimeTitle")}
                                    </Typography>
                                </Stack>
                                <Stack direction="row" spacing={1} sx={{
                                    alignItems: "center"
                                }}>
                                    <Typography
                                        variant="h5"
                                        sx={{
                                            fontWeight: 800,
                                            fontVariantNumeric: "tabular-nums"
                                        }}>
                                        {formatPct(summary.rpmUptimePct, intlLocale, 2)}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color={uptimeSlaColor(summary.rpmUptimePct)}
                                        label={summary.rpmUptimePct >= 99 ? t("analyticsSlaMet") : t("analyticsSlaWatch")}
                                        sx={{fontWeight: 700, height: 22}}
                                    />
                                </Stack>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontVariantNumeric: "tabular-nums"
                                    }}>
                                    {t("analyticsDisconnectsAndHours", {
                                        disconnects: formatInt(summary.rpmDisconnects, intlLocale),
                                        hours: formatInt(summary.observedLaneHours, intlLocale),
                                    })}
                                </Typography>
                            </Stack>
                        </Paper>

                        {/* KPI 3: Camera Uptime SLA */}
                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}} data-testid="analytics-kpi-camera-uptime">
                            <Stack spacing={0.75}>
                                <Stack direction="row" spacing={0.75} sx={{
                                    alignItems: "center"
                                }}>
                                    <VideocamRounded fontSize="small" color="primary" aria-hidden="true"/>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            fontWeight: 700
                                        }}>
                                        {t("analyticsKpiCameraUptimeTitle")}
                                    </Typography>
                                </Stack>
                                <Stack direction="row" spacing={1} sx={{
                                    alignItems: "center"
                                }}>
                                    <Typography
                                        variant="h5"
                                        sx={{
                                            fontWeight: 800,
                                            fontVariantNumeric: "tabular-nums"
                                        }}>
                                        {formatPct(summary.cameraUptimePct, intlLocale, 2)}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color={uptimeSlaColor(summary.cameraUptimePct)}
                                        label={summary.cameraUptimePct >= 99 ? t("analyticsSlaMet") : t("analyticsSlaWatch")}
                                        sx={{fontWeight: 700, height: 22}}
                                    />
                                </Stack>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontVariantNumeric: "tabular-nums"
                                    }}>
                                    {t("analyticsCameraDisconnectsCaption", {
                                        disconnects: formatInt(summary.cameraDisconnects, intlLocale),
                                    })}
                                </Typography>
                            </Stack>
                        </Paper>

                        {/* KPI 4: Speed Compliance (> 8 kph MDQ) */}
                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}} data-testid="analytics-kpi-speed-compliance">
                            <Stack spacing={0.75}>
                                <Stack direction="row" spacing={0.75} sx={{
                                    alignItems: "center"
                                }}>
                                    <SpeedRounded fontSize="small" color="primary" aria-hidden="true"/>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            fontWeight: 700
                                        }}>
                                        {t("analyticsKpiSpeedTitle")}
                                    </Typography>
                                </Stack>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{
                                        alignItems: "center",
                                        flexWrap: "wrap"
                                    }}>
                                    <Typography
                                        variant="h5"
                                        sx={{
                                            fontWeight: 800,
                                            fontVariantNumeric: "tabular-nums"
                                        }}>
                                        {formatPct(summary.speedAbove8KphPct, intlLocale, 1)}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color={speedComplianceColor(summary.speedAbove8KphPct)}
                                        variant="outlined"
                                        label={summary.modalSpeedKph != null
                                            ? t("analyticsModalSpeedChip", {kph: summary.modalSpeedKph.toFixed(1)})
                                            : t("analyticsModalSpeedNa")}
                                        sx={{fontWeight: 700, height: 22}}
                                    />
                                </Stack>
                                <Typography
                                    variant="caption"
                                    data-testid="analytics-speed-artifacts-caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontVariantNumeric: "tabular-nums"
                                    }}>
                                    {t("analyticsSpeedArtifactsCaption", {
                                        valid: formatInt(summary.speedSamplesValid, intlLocale),
                                        excluded: formatInt(summary.speedArtifactsExcludedGt100, intlLocale),
                                        method: formatMethodLabel(summary.speedComplianceMethod, t),
                                    })}
                                </Typography>
                            </Stack>
                        </Paper>
                    </Box>

                    {/* Trend Chart */}
                    <Paper variant="outlined" sx={{p: 2, borderRadius: 2}} data-testid="analytics-trend-chart">
                        <Stack spacing={1}>
                            <Stack
                                direction="row"
                                useFlexGap
                                sx={{
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <Box>
                                    <Typography variant="subtitle1" component="h3" sx={{
                                        fontWeight: 700
                                    }}>
                                        {t("analyticsTrendChartTitle")}
                                    </Typography>
                                    <Typography variant="caption" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("analyticsTrendChartSubtitle")}
                                    </Typography>
                                </Box>
                                <Stack direction="row" spacing={1.5} sx={{
                                    alignItems: "center"
                                }}>
                                    <Stack direction="row" spacing={0.5} sx={{
                                        alignItems: "center"
                                    }}>
                                        <Box sx={{width: 12, height: 12, borderRadius: 0.5, bgcolor: alpha(theme.palette.primary.main, 0.55)}}/>
                                        <Typography variant="caption" sx={{
                                            color: "text.secondary"
                                        }}>{t("occupancies")}</Typography>
                                    </Stack>
                                    <Stack direction="row" spacing={0.5} sx={{
                                        alignItems: "center"
                                    }}>
                                        <Box sx={{width: 14, height: 3, borderRadius: 1, bgcolor: theme.palette.warning.main}}/>
                                        <Typography variant="caption" sx={{
                                            color: "text.secondary"
                                        }}>{t("analyticsAlarmRateLegend")}</Typography>
                                    </Stack>
                                </Stack>
                            </Stack>

                            {series.length === 0 ? (
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: "text.secondary",
                                        py: 2
                                    }}>
                                    {t("analyticsNoSeriesData")}
                                </Typography>
                            ) : (
                                <Box component="figure" sx={{m: 0}}>
                                    <Box sx={{width: "100%", overflowX: "auto"}}>
                                        <svg
                                            role="img"
                                            aria-label={t("analyticsTrendChartAria")}
                                            viewBox={`0 0 ${trendChart.width} ${trendChart.height}`}
                                            style={{width: "100%", height: "auto", minWidth: 380, display: "block"}}
                                        >
                                            <title>{t("analyticsTrendChartAria")}</title>
                                            {/* Horizontal gridlines */}
                                            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                                                const y = trendChart.padTop + trendChart.plotH * (1 - frac);
                                                return (
                                                    <g key={frac}>
                                                        <line
                                                            x1={trendChart.padLeft}
                                                            y1={y}
                                                            x2={trendChart.width - trendChart.padRight}
                                                            y2={y}
                                                            stroke={theme.palette.divider}
                                                            strokeDasharray={frac === 0 ? undefined : "3 3"}
                                                        />
                                                        <text
                                                            x={trendChart.padLeft - 6}
                                                            y={y + 4}
                                                            textAnchor="end"
                                                            fontSize="10"
                                                            fill={theme.palette.text.secondary}
                                                        >
                                                            {formatInt(trendChart.maxOcc * frac, intlLocale)}
                                                        </text>
                                                        <text
                                                            x={trendChart.width - trendChart.padRight + 6}
                                                            y={y + 4}
                                                            textAnchor="start"
                                                            fontSize="10"
                                                            fill={theme.palette.warning.main}
                                                        >
                                                            {`${(trendChart.maxRate * frac).toFixed(1)}%`}
                                                        </text>
                                                    </g>
                                                );
                                            })}

                                            {/* Occupancy bars */}
                                            {trendChart.points.map((pt) => (
                                                <rect
                                                    key={pt.bucket.bucketKey}
                                                    x={pt.barX}
                                                    y={pt.occY}
                                                    width={trendChart.barW}
                                                    height={Math.max(1, pt.occH)}
                                                    rx={2}
                                                    fill={hoveredBucketIdx === pt.idx
                                                        ? theme.palette.primary.main
                                                        : alpha(theme.palette.primary.main, 0.52)}
                                                    onMouseEnter={() => setHoveredBucketIdx(pt.idx)}
                                                    onMouseLeave={() => setHoveredBucketIdx(null)}
                                                >
                                                    <title>
                                                        {`${pt.bucket.bucketKey}: ${formatInt(pt.bucket.occupancies, intlLocale)} | ${formatPct(pt.bucket.alarmRatePct, intlLocale, 2)}`}
                                                    </title>
                                                </rect>
                                            ))}

                                            {/* Alarm Rate polyline */}
                                            {trendChart.points.length > 1 && (
                                                <polyline
                                                    fill="none"
                                                    stroke={theme.palette.warning.main}
                                                    strokeWidth={2.25}
                                                    points={trendChart.polyline}
                                                />
                                            )}

                                            {trendChart.points.map((pt) => (
                                                <circle
                                                    key={`dot-${pt.bucket.bucketKey}`}
                                                    cx={pt.cx}
                                                    cy={pt.rateY}
                                                    r={hoveredBucketIdx === pt.idx ? 4.5 : 3}
                                                    fill={theme.palette.warning.main}
                                                    onMouseEnter={() => setHoveredBucketIdx(pt.idx)}
                                                    onMouseLeave={() => setHoveredBucketIdx(null)}
                                                />
                                            ))}

                                            {/* X-axis sparse labels */}
                                            {trendChart.points
                                                .filter((_, idx, arr) => {
                                                    const step = Math.max(1, Math.ceil(arr.length / 7));
                                                    return idx % step === 0 || idx === arr.length - 1;
                                                })
                                                .map((pt) => (
                                                    <text
                                                        key={`lbl-${pt.bucket.bucketKey}`}
                                                        x={pt.cx}
                                                        y={trendChart.height - 10}
                                                        textAnchor="middle"
                                                        fontSize="10"
                                                        fill={theme.palette.text.secondary}
                                                    >
                                                        {pt.bucket.bucketKey}
                                                    </text>
                                                ))}
                                        </svg>
                                    </Box>
                                    <Box component="figcaption" sx={{mt: 0.75}}>
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                fontVariantNumeric: "tabular-nums"
                                            }}>
                                            {hoveredBucket
                                                ? t("analyticsTrendHoverSummary", {
                                                    bucket: hoveredBucket.bucketKey,
                                                    occupancies: formatInt(hoveredBucket.occupancies, intlLocale),
                                                    alarms: formatInt(hoveredBucket.totalAlarms, intlLocale),
                                                    rate: formatPct(hoveredBucket.alarmRatePct, intlLocale, 2),
                                                    rpm: formatPct(hoveredBucket.rpmUptimePct, intlLocale, 1),
                                                    cam: formatPct(hoveredBucket.cameraUptimePct, intlLocale, 1),
                                                })
                                                : t("analyticsTrendDefaultCaption")}
                                        </Typography>
                                    </Box>
                                </Box>
                            )}
                        </Stack>
                    </Paper>

                    {/* 24x7 Shift-Staffing Heatmap & Speed Distribution Histogram */}
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: {xs: "1fr", lg: "1.25fr 1fr"},
                            gap: 2,
                        }}
                    >
                        {/* 24x7 Shift-Staffing Heatmap */}
                        <Paper variant="outlined" sx={{p: 2, borderRadius: 2}} data-testid="analytics-shift-heatmap">
                            <Stack spacing={1.25}>
                                <Stack
                                    direction="row"
                                    useFlexGap
                                    sx={{
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        flexWrap: "wrap"
                                    }}>
                                    <Box>
                                        <Typography variant="subtitle1" component="h3" sx={{
                                            fontWeight: 700
                                        }}>
                                            {t("analyticsShiftHeatmapTitle")}
                                        </Typography>
                                        <Typography variant="caption" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {t("analyticsShiftHeatmapSubtitle", {tz: heatmap?.timezone || "UTC"})}
                                        </Typography>
                                    </Box>
                                    {heatmap?.peakDay && heatmap.peakHour != null && (
                                        <Chip
                                            size="small"
                                            color="primary"
                                            variant="outlined"
                                            data-testid="analytics-peak-shift-callout"
                                            label={t("analyticsPeakShiftCallout", {
                                                day: formatDayLabel(heatmap.peakDay, t),
                                                hour: `${String(heatmap.peakHour).padStart(2, "0")}:00`,
                                                count: formatInt(heatmap.peakHourOccupancies, intlLocale),
                                            })}
                                            sx={{fontWeight: 700}}
                                        />
                                    )}
                                </Stack>

                                {heatmap && Array.isArray(heatmap.days) && heatmap.days.length > 0 ? (
                                    <Box sx={{overflowX: "auto"}}>
                                        <Box
                                            sx={{
                                                display: "grid",
                                                gridTemplateColumns: "46px repeat(24, minmax(16px, 1fr))",
                                                gap: "2px",
                                                minWidth: 460,
                                                alignItems: "center",
                                            }}
                                            role="grid"
                                            aria-label={t("analyticsShiftHeatmapAria")}
                                        >
                                            {/* Hour header row */}
                                            <Box/>
                                            {Array.from({length: 24}, (_, hr) => (
                                                <Typography
                                                    key={`hr-${hr}`}
                                                    variant="caption"
                                                    align="center"
                                                    sx={{
                                                        color: "text.secondary",
                                                        fontSize: "0.65rem",
                                                        fontVariantNumeric: "tabular-nums"
                                                    }}>
                                                    {hr % 3 === 0 ? String(hr).padStart(2, "0") : ""}
                                                </Typography>
                                            ))}

                                            {heatmap.days.map((dayCode, dayIdx) => {
                                                const occRow = heatmap.occupanciesByDayHour?.[dayIdx] ?? [];
                                                const alarmRow = heatmap.alarmsByDayHour?.[dayIdx] ?? [];
                                                return (
                                                    <React.Fragment key={dayCode}>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                fontWeight: 700,
                                                                color: "text.secondary",
                                                                fontSize: "0.72rem",
                                                                pr: 0.5
                                                            }}>
                                                            {formatDayLabel(dayCode, t)}
                                                        </Typography>
                                                        {Array.from({length: 24}, (_, hr) => {
                                                            const occ = occRow[hr] ?? 0;
                                                            const alarms = alarmRow[hr] ?? 0;
                                                            const intensity = heatmapMaxOcc > 0 ? occ / heatmapMaxOcc : 0;
                                                            const bg = intensity <= 0
                                                                ? (theme.palette.mode === "dark"
                                                                    ? "rgba(255,255,255,0.05)"
                                                                    : "rgba(15,23,42,0.05)")
                                                                : alpha(theme.palette.primary.main, 0.16 + intensity * 0.78);
                                                            const isPeak = heatmap.peakDay === dayCode && heatmap.peakHour === hr;
                                                            return (
                                                                <Tooltip
                                                                    key={`${dayCode}-${hr}`}
                                                                    arrow
                                                                    title={t("analyticsHeatmapCellTooltip", {
                                                                        day: formatDayLabel(dayCode, t),
                                                                        hour: `${String(hr).padStart(2, "0")}:00–${String(hr).padStart(2, "0")}:59`,
                                                                        occupancies: formatInt(occ, intlLocale),
                                                                        alarms: formatInt(alarms, intlLocale),
                                                                    })}
                                                                >
                                                                    <Box
                                                                        data-testid={`heatmap-cell-${dayCode}-${hr}`}
                                                                        sx={{
                                                                            height: 22,
                                                                            borderRadius: 0.5,
                                                                            bgcolor: bg,
                                                                            border: isPeak
                                                                                ? `2px solid ${theme.palette.warning.main}`
                                                                                : "1px solid transparent",
                                                                            position: "relative",
                                                                            cursor: "default",
                                                                        }}
                                                                    >
                                                                        {alarms > 0 && (
                                                                            <Box
                                                                                sx={{
                                                                                    position: "absolute",
                                                                                    top: 2,
                                                                                    right: 2,
                                                                                    width: 4,
                                                                                    height: 4,
                                                                                    borderRadius: "50%",
                                                                                    bgcolor: theme.palette.warning.main,
                                                                                }}
                                                                            />
                                                                        )}
                                                                    </Box>
                                                                </Tooltip>
                                                            );
                                                        })}
                                                    </React.Fragment>
                                                );
                                            })}
                                        </Box>
                                    </Box>
                                ) : (
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("analyticsNoHeatmapData")}
                                    </Typography>
                                )}
                            </Stack>
                        </Paper>

                        {/* Speed Distribution Histogram (1–100 kph, 8 kph MDQ line) */}
                        <Paper variant="outlined" sx={{p: 2, borderRadius: 2}} data-testid="analytics-speed-histogram">
                            <Stack spacing={1}>
                                <Box>
                                    <Typography variant="subtitle1" component="h3" sx={{
                                        fontWeight: 700
                                    }}>
                                        {t("analyticsSpeedHistogramTitle")}
                                    </Typography>
                                    <Typography variant="caption" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("analyticsSpeedHistogramSubtitle", {
                                            excluded: formatInt(summary.speedArtifactsExcludedGt100, intlLocale),
                                        })}
                                    </Typography>
                                </Box>

                                {speedBins.length === 0 ? (
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: "text.secondary",
                                            py: 2
                                        }}>
                                        {t("analyticsNoSpeedData")}
                                    </Typography>
                                ) : (
                                    <Box component="figure" sx={{m: 0}}>
                                        <svg
                                            role="img"
                                            aria-label={t("analyticsSpeedHistogramAria")}
                                            viewBox={`0 0 ${speedChart.width} ${speedChart.height}`}
                                            style={{width: "100%", height: "auto", display: "block"}}
                                        >
                                            <title>{t("analyticsSpeedHistogramAria")}</title>
                                            {/* Baseline */}
                                            <line
                                                x1={speedChart.padLeft}
                                                y1={speedChart.padTop + speedChart.plotH}
                                                x2={speedChart.width - speedChart.padRight}
                                                y2={speedChart.padTop + speedChart.plotH}
                                                stroke={theme.palette.divider}
                                            />
                                            {/* Speed bars */}
                                            {speedBins.map((bin) => {
                                                const x = speedChart.xForSpeed(bin.speedKph);
                                                const h = (bin.sampleCount / speedChart.maxCount) * speedChart.plotH;
                                                const y = speedChart.padTop + speedChart.plotH - h;
                                                const aboveMdq = bin.speedKph > 8;
                                                return (
                                                    <rect
                                                        key={bin.speedKph}
                                                        x={x - speedChart.barW / 2}
                                                        y={y}
                                                        width={speedChart.barW}
                                                        height={Math.max(1, h)}
                                                        rx={1.5}
                                                        fill={aboveMdq ? theme.palette.warning.main : theme.palette.success.main}
                                                        opacity={0.85}
                                                    >
                                                        <title>
                                                            {`${bin.speedKph} kph: ${formatInt(bin.sampleCount, intlLocale)}`}
                                                        </title>
                                                    </rect>
                                                );
                                            })}
                                            {/* 8 kph MDQ reference line */}
                                            <g data-testid="analytics-speed-mdq-line">
                                                <line
                                                    x1={speedChart.mdqX}
                                                    y1={speedChart.padTop}
                                                    x2={speedChart.mdqX}
                                                    y2={speedChart.padTop + speedChart.plotH}
                                                    stroke={theme.palette.error.main}
                                                    strokeWidth={2}
                                                    strokeDasharray="4 3"
                                                />
                                                <text
                                                    x={Math.min(speedChart.width - speedChart.padRight - 4, speedChart.mdqX + 4)}
                                                    y={speedChart.padTop + 10}
                                                    fontSize="10"
                                                    fontWeight={700}
                                                    fill={theme.palette.error.main}
                                                >
                                                    {t("analyticsMdqTargetLineLabel")}
                                                </text>
                                            </g>
                                            {/* X-axis ticks */}
                                            {[1, 8, Math.round(speedChart.domainMax / 2), speedChart.domainMax].map((tick) => (
                                                <text
                                                    key={`sp-${tick}`}
                                                    x={speedChart.xForSpeed(tick)}
                                                    y={speedChart.height - 10}
                                                    textAnchor="middle"
                                                    fontSize="10"
                                                    fill={theme.palette.text.secondary}
                                                >
                                                    {`${tick} kph`}
                                                </text>
                                            ))}
                                            {/* Y-axis max */}
                                            <text
                                                x={speedChart.padLeft - 6}
                                                y={speedChart.padTop + 8}
                                                textAnchor="end"
                                                fontSize="10"
                                                fill={theme.palette.text.secondary}
                                            >
                                                {formatInt(speedChart.maxCount, intlLocale)}
                                            </text>
                                            <text
                                                x={speedChart.padLeft - 6}
                                                y={speedChart.padTop + speedChart.plotH}
                                                textAnchor="end"
                                                fontSize="10"
                                                fill={theme.palette.text.secondary}
                                            >
                                                0
                                            </text>
                                        </svg>
                                        <Box component="figcaption" sx={{mt: 0.75}}>
                                            <Stack
                                                direction="row"
                                                spacing={1.5}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Stack direction="row" spacing={0.5} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box sx={{width: 10, height: 10, borderRadius: 0.5, bgcolor: theme.palette.success.main}}/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>{t("analyticsSpeedCompliantLegend")}</Typography>
                                                </Stack>
                                                <Stack direction="row" spacing={0.5} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box sx={{width: 10, height: 10, borderRadius: 0.5, bgcolor: theme.palette.warning.main}}/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>{t("analyticsSpeedExceedingLegend")}</Typography>
                                                </Stack>
                                            </Stack>
                                        </Box>
                                    </Box>
                                )}
                            </Stack>
                        </Paper>
                    </Box>

                    {/* Per-Lane Uptime SLA & Speed Compliance Table */}
                    <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                        <Stack spacing={1.25}>
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    flexWrap: "wrap"
                                }}>
                                <Stack direction="row" spacing={0.75} sx={{
                                    alignItems: "center"
                                }}>
                                    <AssessmentRounded fontSize="small" color="primary" aria-hidden="true"/>
                                    <Typography id={lanesTableCaptionId} variant="subtitle1" component="h3" sx={{
                                        fontWeight: 700
                                    }}>
                                        {t("analyticsLaneTableTitle")}
                                    </Typography>
                                </Stack>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t("analyticsLaneTableCount", {count: sortedLanes.length})}
                                </Typography>
                            </Stack>

                            {sortedLanes.length === 0 ? (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t("analyticsNoLaneData")}
                                </Typography>
                            ) : (
                                <TableContainer
                                    tabIndex={0}
                                    role="region"
                                    aria-labelledby={lanesTableCaptionId}
                                    sx={{maxBlockSize: 440, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                                >
                                    <Table size="small" stickyHeader data-testid="analytics-lanes-table">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "laneLabel"}
                                                        direction={laneSortField === "laneLabel" ? laneSortDir : "asc"}
                                                        onClick={() => handleLaneSort("laneLabel")}
                                                    >
                                                        {t("lane")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>
                                                    {t("analyticsColEquipment")}
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "occupancies"}
                                                        direction={laneSortField === "occupancies" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("occupancies")}
                                                    >
                                                        {t("occupancies")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "alarmRatePct"}
                                                        direction={laneSortField === "alarmRatePct" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("alarmRatePct")}
                                                    >
                                                        {t("analyticsColAlarmRate")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "rpmUptimePct"}
                                                        direction={laneSortField === "rpmUptimePct" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("rpmUptimePct")}
                                                    >
                                                        {t("analyticsColRpmUptime")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "cameraUptimePct"}
                                                        direction={laneSortField === "cameraUptimePct" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("cameraUptimePct")}
                                                    >
                                                        {t("analyticsColCameraUptime")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "speedAbove8KphPct"}
                                                        direction={laneSortField === "speedAbove8KphPct" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("speedAbove8KphPct")}
                                                    >
                                                        {t("analyticsColSpeedAbove8")}
                                                    </TableSortLabel>
                                                </TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>
                                                    <TableSortLabel
                                                        active={laneSortField === "observedHours"}
                                                        direction={laneSortField === "observedHours" ? laneSortDir : "desc"}
                                                        onClick={() => handleLaneSort("observedHours")}
                                                    >
                                                        {t("analyticsColObservedHours")}
                                                    </TableSortLabel>
                                                </TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {sortedLanes.map((lane) => {
                                                const totalLaneAlarms =
                                                    lane.gammaAlarms + lane.neutronAlarms + lane.gammaNeutronAlarms;
                                                return (
                                                    <TableRow key={lane.laneUid} hover>
                                                        <TableCell component="th" scope="row" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                                            {lane.laneLabel}
                                                        </TableCell>
                                                        <TableCell sx={{whiteSpace: "nowrap"}}>
                                                            {formatEquipmentFamily(lane.equipmentFamily, t) || lane.equipmentFamily || "—"}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatInt(lane.occupancies, intlLocale)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap"}}>
                                                            <Tooltip
                                                                arrow
                                                                title={`G: ${lane.gammaAlarms} · N: ${lane.neutronAlarms} · G+N: ${lane.gammaNeutronAlarms}`}
                                                            >
                                                                <span>{`${formatPct(lane.alarmRatePct, intlLocale, 2)} (${formatInt(totalLaneAlarms, intlLocale)})`}</span>
                                                            </Tooltip>
                                                        </TableCell>
                                                        <TableCell align="right" sx={{whiteSpace: "nowrap"}}>
                                                            <Tooltip
                                                                arrow
                                                                title={t("analyticsOfflineTooltip", {
                                                                    disconnects: lane.rpmDisconnects,
                                                                    duration: formatOfflineDuration(lane.rpmOfflineSeconds),
                                                                })}
                                                            >
                                                                <Chip
                                                                    size="small"
                                                                    color={uptimeSlaColor(lane.rpmUptimePct)}
                                                                    variant="outlined"
                                                                    label={formatPct(lane.rpmUptimePct, intlLocale, 2)}
                                                                    sx={{fontWeight: 700, fontVariantNumeric: "tabular-nums"}}
                                                                />
                                                            </Tooltip>
                                                        </TableCell>
                                                        <TableCell align="right" sx={{whiteSpace: "nowrap"}}>
                                                            <Tooltip
                                                                arrow
                                                                title={t("analyticsOfflineTooltip", {
                                                                    disconnects: lane.cameraDisconnects,
                                                                    duration: formatOfflineDuration(lane.cameraOfflineSeconds),
                                                                })}
                                                            >
                                                                <Chip
                                                                    size="small"
                                                                    color={uptimeSlaColor(lane.cameraUptimePct)}
                                                                    variant="outlined"
                                                                    label={formatPct(lane.cameraUptimePct, intlLocale, 2)}
                                                                    sx={{fontWeight: 700, fontVariantNumeric: "tabular-nums"}}
                                                                />
                                                            </Tooltip>
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap"}}>
                                                            <Tooltip
                                                                arrow
                                                                title={t("analyticsLaneSpeedTooltip", {
                                                                    valid: formatInt(lane.speedSamplesValid, intlLocale),
                                                                    excluded: formatInt(lane.speedArtifactsExcludedGt100, intlLocale),
                                                                    modal: lane.modalSpeedKph != null ? `${lane.modalSpeedKph.toFixed(1)} kph` : "—",
                                                                })}
                                                            >
                                                                <span>{formatPct(lane.speedAbove8KphPct, intlLocale, 1)}</span>
                                                            </Tooltip>
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatInt(lane.observedHours, intlLocale)}
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                        </Stack>
                    </Paper>
                </>
            )}
        </Stack>
    );
}
