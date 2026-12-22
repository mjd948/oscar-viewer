"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useMemo, useState} from "react";
import {
    Box,
    Chip,
    Paper,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import WbSunnyRounded from "@mui/icons-material/WbSunnyRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {DiurnalMatrix} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface DiurnalClockHeatmapProps {
    matrix: DiurnalMatrix | null | undefined;
    laneLabel: string;
}

type DiurnalTimeZoneMode = "local" | "utc";

interface DiurnalHourPoint {
    displayHour: number;
    utcHour: number;
    hourIdx: number;
    mean: number;
    min: number;
    max: number;
    count: number;
}

function getDeltaColor(deltaPct: number | null | undefined, isDark: boolean): string {
    if (typeof deltaPct !== "number" || !Number.isFinite(deltaPct)) {
        return isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
    }
    if (deltaPct >= 30) {
        return isDark ? "#c62828" : "#d32f2f";
    }
    if (deltaPct >= 15) {
        return isDark ? "#ef6c00" : "#f57c00";
    }
    if (deltaPct >= 6) {
        return isDark ? "#f9a825" : "#ffd54f";
    }
    if (deltaPct <= -20) {
        return isDark ? "#1565c0" : "#1976d2";
    }
    if (deltaPct <= -8) {
        return isDark ? "#0277bd" : "#64b5f6";
    }
    return isDark ? "#2e4033" : "#dcedc8";
}

function resolveShortTimeZoneName(intlLocale: string): string {
    try {
        const parts = new Intl.DateTimeFormat(intlLocale, {timeZoneName: "short"}).formatToParts(new Date());
        const tz = parts.find((p) => p.type === "timeZoneName")?.value?.trim();
        if (tz && tz.length <= 12) {
            return tz;
        }
    } catch {
        // Fallback cleanly in constrained environments
    }
    return "Local";
}

function formatHourAxis(hour: number, mode: DiurnalTimeZoneMode): string {
    const h = ((hour % 24) + 24) % 24;
    if (mode === "utc") {
        return `${String(h).padStart(2, "0")}:00`;
    }
    if (h === 0) return "12 AM";
    if (h < 12) return `${h} AM`;
    if (h === 12) return "12 PM";
    return `${h - 12} PM`;
}

function formatHourExact(hour: number, mode: DiurnalTimeZoneMode): string {
    const h = ((hour % 24) + 24) % 24;
    if (mode === "utc") {
        return `${String(h).padStart(2, "0")}:00`;
    }
    if (h === 0) return "12:00 AM";
    if (h < 12) return `${h}:00 AM`;
    if (h === 12) return "12:00 PM";
    return `${h - 12}:00 PM`;
}

function formatSignedPct(val: number): string {
    return `${val >= 0 ? "+" : ""}${val.toFixed(1)}%`;
}

const X_AXIS_TICKS = [0, 4, 8, 12, 16, 20, 23] as const;

export default function DiurnalClockHeatmap({matrix, laneLabel}: DiurnalClockHeatmapProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const intlLocale = getIntlLocale(language);

    const [tzMode, setTzMode] = useState<DiurnalTimeZoneMode>("local");
    const [focusedHour, setFocusedHour] = useState<number | null>(null);

    const localOffsetHours = useMemo(() => Math.round(-new Date().getTimezoneOffset() / 60), []);
    const shortLocalTz = useMemo(() => resolveShortTimeZoneName(intlLocale), [intlLocale]);

    const dates = matrix?.dates ?? [];
    const hours = matrix?.hoursUtc ?? [];
    const grid = matrix?.deltaPctGrid ?? [];

    const hasData = dates.length > 0 && hours.length > 0 && grid.length > 0;
    const isHourMajor = hasData && grid.length === hours.length && (grid[0]?.length ?? 0) === dates.length;

    const getCellDelta = (dateIdx: number, hourIdx: number): number | null => {
        if (isHourMajor) {
            const val = grid[hourIdx]?.[dateIdx];
            return typeof val === "number" && Number.isFinite(val) ? val : null;
        }
        const val = grid[dateIdx]?.[hourIdx];
        return typeof val === "number" && Number.isFinite(val) ? val : null;
    };

    const {points, matrixRows, peakPoint, maxAbsMean} = useMemo(() => {
        if (!hasData) {
            return {
                points: [] as DiurnalHourPoint[],
                matrixRows: [] as Array<{displayHour: number; utcHour: number; hourIdx: number}>,
                peakPoint: null as DiurnalHourPoint | null,
                maxAbsMean: 0,
            };
        }

        const bucketMap = new Map<number, {utcHour: number; hourIdx: number; values: number[]}>();
        const rows: Array<{displayHour: number; utcHour: number; hourIdx: number}> = [];

        for (let hourIdx = 0; hourIdx < hours.length; hourIdx++) {
            const utcHour = ((hours[hourIdx] % 24) + 24) % 24;
            const displayHour = tzMode === "local"
                ? (((utcHour + localOffsetHours) % 24) + 24) % 24
                : utcHour;

            rows.push({displayHour, utcHour, hourIdx});

            let bucket = bucketMap.get(displayHour);
            if (!bucket) {
                bucket = {utcHour, hourIdx, values: []};
                bucketMap.set(displayHour, bucket);
            }
            for (let dateIdx = 0; dateIdx < dates.length; dateIdx++) {
                const delta = getCellDelta(dateIdx, hourIdx);
                if (delta !== null) {
                    bucket.values.push(delta);
                }
            }
        }

        rows.sort((a, b) => a.displayHour - b.displayHour);

        const aggregated: DiurnalHourPoint[] = [];
        for (const [displayHour, entry] of bucketMap.entries()) {
            if (entry.values.length === 0) continue;
            let sum = 0;
            let min = entry.values[0];
            let max = entry.values[0];
            for (const v of entry.values) {
                sum += v;
                if (v < min) min = v;
                if (v > max) max = v;
            }
            aggregated.push({
                displayHour,
                utcHour: entry.utcHour,
                hourIdx: entry.hourIdx,
                mean: sum / entry.values.length,
                min,
                max,
                count: entry.values.length,
            });
        }
        aggregated.sort((a, b) => a.displayHour - b.displayHour);

        let peak: DiurnalHourPoint | null = null;
        let maxAbs = 0;
        for (const pt of aggregated) {
            const absMean = Math.abs(pt.mean);
            if (!peak || absMean > maxAbs) {
                peak = pt;
                maxAbs = absMean;
            }
        }

        return {
            points: aggregated,
            matrixRows: rows,
            peakPoint: peak,
            maxAbsMean: maxAbs,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dates, grid, hasData, hours, isHourMajor, localOffsetHours, tzMode]);

    if (!hasData) {
        return null;
    }

    const activeTzTag = tzMode === "utc" ? "UTC" : shortLocalTz;
    const localToggleLabel = shortLocalTz === "Local"
        ? t("diagDiurnalTzLocalPlain")
        : t("diagDiurnalTzLocal", {tz: shortLocalTz});

    const isNormalPattern = maxAbsMean < 12;
    const isCriticalPeak = maxAbsMean >= 25;

    const summaryText = isNormalPattern || !peakPoint
        ? t("diagDiurnalSummaryNormal", {pct: maxAbsMean.toFixed(1)})
        : t("diagDiurnalSummaryPeak", {
            pct: formatSignedPct(peakPoint.mean),
            hour: formatHourExact(peakPoint.displayHour, tzMode),
            tz: activeTzTag,
        });

    // SVG layout coordinates
    const svgW = 640;
    const svgH = 216;
    const padL = 56;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    let globalMin = -12;
    let globalMax = 12;
    for (const pt of points) {
        if (pt.min < globalMin) globalMin = pt.min;
        if (pt.max > globalMax) globalMax = pt.max;
    }
    const yMin = Math.min(-15, Math.floor((globalMin - 3) / 5) * 5);
    const yMax = Math.max(15, Math.ceil((globalMax + 3) / 5) * 5);
    const yRange = Math.max(1, yMax - yMin);

    const xForHour = (h: number) => padL + (h / 23) * plotW;
    const yForPct = (pct: number) => padT + ((yMax - pct) / yRange) * plotH;

    const normalTopY = yForPct(10);
    const normalBottomY = yForPct(-10);
    const zeroY = yForPct(0);

    const yTickSet = new Set<number>([yMin, -10, 0, 10, yMax]);
    if (yMax >= 25) yTickSet.add(25);
    if (yMin <= -25) yTickSet.add(-25);
    const yTicks = Array.from(yTickSet)
        .filter((v) => v >= yMin && v <= yMax)
        .sort((a, b) => a - b);

    const curveStroke = isNormalPattern
        ? (isDark ? "#4fc3f7" : "#1565c0")
        : isCriticalPeak
            ? (isDark ? "#ef5350" : "#c62828")
            : (isDark ? "#ffb74d" : "#ef6c00");
    const spreadFill = isNormalPattern
        ? (isDark ? "rgba(79, 195, 247, 0.18)" : "rgba(21, 101, 192, 0.14)")
        : isCriticalPeak
            ? (isDark ? "rgba(239, 83, 80, 0.22)" : "rgba(198, 40, 40, 0.15)")
            : (isDark ? "rgba(255, 183, 77, 0.22)" : "rgba(239, 108, 0, 0.16)");
    const normalBandFill = isDark ? "rgba(102, 187, 106, 0.13)" : "rgba(46, 125, 50, 0.10)";
    const normalBandStroke = isDark ? "rgba(129, 199, 132, 0.35)" : "rgba(46, 125, 50, 0.28)";
    const gridStroke = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.08)";
    const axisTextFill = theme.palette.text.secondary;

    const polylinePoints = points
        .map((pt) => `${xForHour(pt.displayHour).toFixed(1)},${yForPct(pt.mean).toFixed(1)}`)
        .join(" ");

    const ribbonPolygonPoints = points.length >= 2
        ? [
            ...points.map((pt) => `${xForHour(pt.displayHour).toFixed(1)},${yForPct(pt.max).toFixed(1)}`),
            ...[...points].reverse().map((pt) => `${xForHour(pt.displayHour).toFixed(1)},${yForPct(pt.min).toFixed(1)}`),
        ].join(" ")
        : "";

    const legendStops = [
        {label: "≤ -20%", color: getDeltaColor(-25, isDark)},
        {label: "-10%", color: getDeltaColor(-10, isDark)},
        {label: "0%", color: getDeltaColor(0, isDark)},
        {label: "+15%", color: getDeltaColor(18, isDark)},
        {label: "≥ +30%", color: getDeltaColor(35, isDark)},
    ];

    return (
        <Paper variant="outlined" data-testid="lane-diurnal-heatmap" sx={{p: 1.5}}>
            <Stack spacing={1.25}>
                {/* Header + Timezone Toggle */}
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: {xs: "flex-start", sm: "center"},
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        minHeight: 32,
                    }}>
                    <Stack direction="row" spacing={1} sx={{
                        alignItems: "center"
                    }}>
                        <WbSunnyRounded fontSize="small" color={isNormalPattern ? "action" : "warning"} aria-hidden="true"/>
                        <Box>
                            <Typography variant="subtitle2" component="h3" sx={{
                                fontWeight: 700
                            }}>
                                {t("diagDiurnalHeatmapTitle")}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagDiurnalHeatmapSubtitle")}
                            </Typography>
                        </Box>
                    </Stack>

                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={tzMode}
                        aria-label={t("diagDiurnalTzToggleAria")}
                        data-testid="diurnal-timezone-toggle"
                        onChange={(_e, nextMode) => {
                            if (nextMode === "local" || nextMode === "utc") {
                                setTzMode(nextMode);
                            }
                        }}
                    >
                        <ToggleButton
                            value="local"
                            data-testid="diurnal-tz-local"
                            sx={{py: 0.25, px: 1, textTransform: "none", fontSize: "0.75rem", whiteSpace: "nowrap"}}
                        >
                            {localToggleLabel}
                        </ToggleButton>
                        <ToggleButton
                            value="utc"
                            data-testid="diurnal-tz-utc"
                            sx={{py: 0.25, px: 1, textTransform: "none", fontSize: "0.75rem", whiteSpace: "nowrap"}}
                        >
                            UTC
                        </ToggleButton>
                    </ToggleButtonGroup>
                </Stack>

                {/* Plain-language Conclusion Pill + Compact Chart Legend */}
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: {xs: "flex-start", sm: "center"},
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        minHeight: 32,
                    }}>
                    <Chip
                        size="small"
                        variant={isNormalPattern ? "outlined" : "filled"}
                        color={isNormalPattern ? "success" : isCriticalPeak ? "error" : "warning"}
                        icon={isNormalPattern
                            ? <CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>
                            : <WarningAmberRounded fontSize="small" aria-hidden="true"/>}
                        label={summaryText}
                        data-testid="diurnal-summary-badge"
                        sx={{fontWeight: 600, maxWidth: "100%", height: "auto", py: 0.35, "& .MuiChip-label": {whiteSpace: "normal"}}}
                    />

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
                            <Box component="span" aria-hidden="true" sx={{width: 14, height: 3, borderRadius: 1, bgcolor: curveStroke}}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>{t("diagDiurnalAverageCurveLabel")}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.5} sx={{
                            alignItems: "center"
                        }}>
                            <Box component="span" aria-hidden="true" sx={{width: 12, height: 10, borderRadius: 0.5, bgcolor: spreadFill, border: "1px solid", borderColor: "divider"}}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>{t("diagDiurnalSpreadBandLabel")}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.5} sx={{
                            alignItems: "center"
                        }}>
                            <Box component="span" aria-hidden="true" sx={{width: 12, height: 10, borderRadius: 0.5, bgcolor: normalBandFill, border: `1px dashed ${normalBandStroke}`}}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>{t("diagDiurnalNormalBandLabel")}</Typography>
                        </Stack>
                    </Stack>
                </Stack>

                {/* 24-Hour Average Day Profile SVG Chart */}
                <Box sx={{width: "100%", minHeight: svgH, overflowX: "auto"}}>
                    <svg
                        viewBox={`0 0 ${svgW} ${svgH}`}
                        width="100%"
                        height={svgH}
                        role="img"
                        aria-label={`${t("diagDiurnalHeatmapTitle")} — ${laneLabel} (${activeTzTag}): ${summaryText}`}
                        data-testid="diurnal-profile-chart"
                        style={{width: "100%", height: svgH, minWidth: 420, display: "block"}}
                    >
                        {/* Normal Band (-10% to +10%) */}
                        <rect
                            x={padL}
                            y={normalTopY}
                            width={plotW}
                            height={Math.max(1, normalBottomY - normalTopY)}
                            fill={normalBandFill}
                            stroke={normalBandStroke}
                            strokeDasharray="4 3"
                            strokeWidth={1}
                            data-testid="diurnal-normal-band"
                        />
                        <text
                            x={padL + plotW - 6}
                            y={normalTopY + 12}
                            textAnchor="end"
                            fontSize={10}
                            fill={axisTextFill}
                        >
                            {t("diagDiurnalNormalBandLabel")}
                        </text>

                        {/* Horizontal Gridlines & Y-Axis Ticks */}
                        {yTicks.map((val) => {
                            const y = yForPct(val);
                            const isZero = val === 0;
                            return (
                                <g key={val}>
                                    <line
                                        x1={padL}
                                        y1={y}
                                        x2={padL + plotW}
                                        y2={y}
                                        stroke={isZero ? axisTextFill : gridStroke}
                                        strokeOpacity={isZero ? 0.45 : 1}
                                        strokeDasharray={isZero ? "5 4" : undefined}
                                        strokeWidth={isZero ? 1.25 : 1}
                                    />
                                    <text
                                        x={padL - 8}
                                        y={y + 3.5}
                                        textAnchor="end"
                                        fontSize={10}
                                        fill={axisTextFill}
                                        style={{fontVariantNumeric: "tabular-nums"}}
                                    >
                                        {val > 0 ? `+${val}%` : `${val}%`}
                                    </text>
                                </g>
                            );
                        })}

                        {/* Y-Axis Title */}
                        <text
                            x={12}
                            y={padT + plotH / 2}
                            textAnchor="middle"
                            fontSize={10}
                            fill={axisTextFill}
                            transform={`rotate(-90 12 ${padT + plotH / 2})`}
                        >
                            {t("diagDiurnalYAxisLabel")}
                        </text>

                        {/* X-Axis Gridlines & Labels */}
                        {X_AXIS_TICKS.map((tickHour) => {
                            const x = xForHour(tickHour);
                            return (
                                <g key={tickHour}>
                                    <line
                                        x1={x}
                                        y1={padT}
                                        x2={x}
                                        y2={padT + plotH}
                                        stroke={gridStroke}
                                        strokeWidth={1}
                                    />
                                    <text
                                        x={x}
                                        y={svgH - 12}
                                        textAnchor={tickHour === 0 ? "start" : tickHour === 23 ? "end" : "middle"}
                                        fontSize={10}
                                        fill={axisTextFill}
                                    >
                                        {formatHourAxis(tickHour, tzMode)}
                                    </text>
                                </g>
                            );
                        })}

                        {/* Baseline 0% axis anchor */}
                        <line
                            x1={padL}
                            y1={zeroY}
                            x2={padL + plotW}
                            y2={zeroY}
                            stroke="transparent"
                        />

                        {/* Day-to-Day Min–Max Spread Ribbon */}
                        {ribbonPolygonPoints && (
                            <polygon
                                points={ribbonPolygonPoints}
                                fill={spreadFill}
                                stroke="none"
                                data-testid="diurnal-spread-ribbon"
                            />
                        )}

                        {/* Bold Average Daily Curve */}
                        {points.length >= 2 && (
                            <polyline
                                points={polylinePoints}
                                fill="none"
                                stroke={curveStroke}
                                strokeWidth={2.5}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                data-testid="diurnal-average-curve"
                            />
                        )}

                        {/* Interactive Points with Hover/Focus Tooltips */}
                        {points.map((pt) => {
                            const cx = xForHour(pt.displayHour);
                            const cy = yForPct(pt.mean);
                            const hourText = formatHourExact(pt.displayHour, tzMode);
                            const tip = t("diagDiurnalPointTooltip", {
                                hour: hourText,
                                tz: activeTzTag,
                                avg: formatSignedPct(pt.mean),
                                min: formatSignedPct(pt.min),
                                max: formatSignedPct(pt.max),
                                count: pt.count,
                            });
                            const isActive = focusedHour === pt.displayHour;
                            return (
                                <Tooltip key={pt.displayHour} title={tip} arrow>
                                    <g
                                        tabIndex={0}
                                        role="img"
                                        aria-label={tip}
                                        onMouseEnter={() => setFocusedHour(pt.displayHour)}
                                        onMouseLeave={() => setFocusedHour(null)}
                                        onFocus={() => setFocusedHour(pt.displayHour)}
                                        onBlur={() => setFocusedHour(null)}
                                        style={{cursor: "pointer", outline: "none"}}
                                    >
                                        <circle cx={cx} cy={cy} r={10} fill="transparent"/>
                                        <circle
                                            cx={cx}
                                            cy={cy}
                                            r={isActive ? 5 : 3.5}
                                            fill={curveStroke}
                                            stroke={theme.palette.background.paper}
                                            strokeWidth={1.5}
                                        />
                                    </g>
                                </Tooltip>
                            );
                        })}
                    </svg>
                </Box>

                {/* Collapsible Advanced Day-by-Day Matrix (collapsed by default) */}
                <Box
                    component="details"
                    data-testid="diurnal-advanced-matrix"
                    sx={{
                        border: "1px solid",
                        borderColor: "divider",
                        borderRadius: 1,
                        px: 1.25,
                        py: 0.75,
                    }}
                >
                    <Box
                        component="summary"
                        data-testid="diurnal-advanced-matrix-summary"
                        sx={{
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            fontWeight: 600,
                            color: "text.secondary",
                            userSelect: "none",
                            display: "list-item",
                            "&:focus-visible": {
                                outline: "2px solid",
                                outlineColor: "primary.main",
                                outlineOffset: 2,
                                borderRadius: 0.5,
                            },
                        }}
                    >
                        {t("diagDiurnalAdvancedMatrixSummary", {days: dates.length})}
                    </Box>

                    <Stack spacing={1} sx={{pt: 1.25}}>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            {legendStops.map((stop) => (
                                <Stack key={stop.label} direction="row" spacing={0.5} sx={{
                                    alignItems: "center"
                                }}>
                                    <Box
                                        component="span"
                                        aria-hidden="true"
                                        sx={{
                                            width: 12,
                                            height: 12,
                                            borderRadius: 0.5,
                                            bgcolor: stop.color,
                                            border: "1px solid",
                                            borderColor: "divider",
                                        }}
                                    />
                                    <Typography variant="caption" sx={{
                                        color: "text.secondary"
                                    }}>{stop.label}</Typography>
                                </Stack>
                            ))}
                        </Stack>

                        <Box sx={{overflowX: "auto", maxInlineSize: "100%"}}>
                            <Box
                                component="table"
                                aria-label={t("diagDiurnalHeatmapAria", {lane: laneLabel})}
                                sx={{
                                    borderCollapse: "separate",
                                    borderSpacing: "2px",
                                    width: "100%",
                                    minWidth: Math.max(420, 64 + dates.length * 16),
                                }}
                            >
                                <thead>
                                    <tr>
                                        <Box
                                            component="th"
                                            scope="col"
                                            sx={{
                                                fontSize: "0.68rem",
                                                fontWeight: 600,
                                                color: "text.secondary",
                                                textAlign: "left",
                                                pr: 0.75,
                                                whiteSpace: "nowrap",
                                                width: 58,
                                            }}
                                        >
                                            {activeTzTag}
                                        </Box>
                                        {dates.map((dateStr, idx) => {
                                            const showLabel = idx === 0
                                                || idx === dates.length - 1
                                                || idx % Math.max(1, Math.floor(dates.length / 6)) === 0;
                                            const shortDate = dateStr.length >= 10 ? dateStr.slice(5) : dateStr;
                                            return (
                                                <Box
                                                    key={dateStr}
                                                    component="th"
                                                    scope="col"
                                                    sx={{
                                                        fontSize: "0.62rem",
                                                        fontWeight: 500,
                                                        color: "text.secondary",
                                                        textAlign: "center",
                                                        p: 0,
                                                        whiteSpace: "nowrap",
                                                    }}
                                                    title={dateStr}
                                                >
                                                    {showLabel ? shortDate : ""}
                                                </Box>
                                            );
                                        })}
                                    </tr>
                                </thead>
                                <tbody>
                                    {matrixRows.map((row) => {
                                        const rowHourLabel = formatHourAxis(row.displayHour, tzMode);
                                        const showRowLabel = matrixRows.length <= 12 || row.displayHour % 3 === 0;
                                        return (
                                            <tr key={`${row.displayHour}-${row.hourIdx}`}>
                                                <Box
                                                    component="th"
                                                    scope="row"
                                                    sx={{
                                                        fontSize: "0.65rem",
                                                        fontWeight: row.displayHour % 6 === 0 ? 700 : 400,
                                                        color: "text.secondary",
                                                        textAlign: "left",
                                                        pr: 0.75,
                                                        p: 0,
                                                        whiteSpace: "nowrap",
                                                        lineHeight: 1,
                                                    }}
                                                >
                                                    {showRowLabel ? rowHourLabel : ""}
                                                </Box>
                                                {dates.map((dateStr, dateIdx) => {
                                                    const delta = getCellDelta(dateIdx, row.hourIdx);
                                                    const deltaLabel = delta === null
                                                        ? t("unknown")
                                                        : formatSignedPct(delta);
                                                    const tip = `${dateStr} ${rowHourLabel} ${activeTzTag} · ${deltaLabel}`;
                                                    return (
                                                        <Box component="td" key={`${dateStr}-${row.hourIdx}`} sx={{p: 0}}>
                                                            <Tooltip title={tip} arrow>
                                                                <Box
                                                                    role="img"
                                                                    aria-label={tip}
                                                                    sx={{
                                                                        height: 10,
                                                                        minWidth: 10,
                                                                        borderRadius: "2px",
                                                                        bgcolor: getDeltaColor(delta, isDark),
                                                                    }}
                                                                />
                                                            </Tooltip>
                                                        </Box>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </Box>
                        </Box>
                    </Stack>
                </Box>
            </Stack>
        </Paper>
    );
}
