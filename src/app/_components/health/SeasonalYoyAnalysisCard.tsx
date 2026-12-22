"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useId, useMemo, useState} from "react";
import {
    Alert,
    Box,
    Chip,
    IconButton,
    LinearProgress,
    Paper,
    Stack,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import OverflowTabs from "@/app/_components/common/OverflowTabs";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingFlatRounded from "@mui/icons-material/TrendingFlatRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {
    LaneSeasonalAnalysis,
    LaneSeasonalMonthPoint,
    LaneSeasonalYoyComparison,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import "./SeasonalYoyAnalysisCard.css";

export interface SeasonalYoyAnalysisCardProps {
    analysis: LaneSeasonalAnalysis | null | undefined;
    laneLabel: string;
}

const SEASONAL_MONTH_TARGET = 9;
const YOY_MONTH_TARGET = 12;
const IDEAL_POISSON_FANO = 1.0;
const ADVISORY_FANO_FLOOR = 1.6;

function isFiniteNum(val: number | null | undefined): val is number {
    return typeof val === "number" && Number.isFinite(val);
}

function formatSigned(val: number, decimals: number): string {
    const fixed = Math.abs(val).toFixed(decimals);
    if (val > 0) return `+${fixed}`;
    if (val < 0) return `-${fixed}`;
    return fixed;
}

function formatSignedPct(val: number, decimals = 1): string {
    return `${formatSigned(val, decimals)}%`;
}

function formatYearMonthShort(monthKey: string, year: number, monthOfYear: number, intlLocale: string): string {
    const safeYear = Number.isFinite(year) && year > 1900 ? year : Number(monthKey.slice(0, 4));
    const safeMonth = Number.isFinite(monthOfYear) && monthOfYear >= 1 && monthOfYear <= 12
        ? monthOfYear
        : Number(monthKey.slice(5, 7));
    if (Number.isFinite(safeYear) && Number.isFinite(safeMonth) && safeMonth >= 1 && safeMonth <= 12) {
        try {
            return new Intl.DateTimeFormat(intlLocale, {
                month: "short",
                year: "2-digit",
                timeZone: "UTC",
            }).format(new Date(Date.UTC(safeYear, safeMonth - 1, 1)));
        } catch {
            // Fallback cleanly in constrained Intl environments
        }
    }
    return monthKey;
}

function formatYearMonthLong(monthKey: string, year: number, monthOfYear: number, intlLocale: string): string {
    const safeYear = Number.isFinite(year) && year > 1900 ? year : Number(monthKey.slice(0, 4));
    const safeMonth = Number.isFinite(monthOfYear) && monthOfYear >= 1 && monthOfYear <= 12
        ? monthOfYear
        : Number(monthKey.slice(5, 7));
    if (Number.isFinite(safeYear) && Number.isFinite(safeMonth) && safeMonth >= 1 && safeMonth <= 12) {
        try {
            return new Intl.DateTimeFormat(intlLocale, {
                month: "short",
                year: "numeric",
                timeZone: "UTC",
            }).format(new Date(Date.UTC(safeYear, safeMonth - 1, 1)));
        } catch {
            // Fallback cleanly in constrained Intl environments
        }
    }
    return monthKey;
}

function formatMonthOfYearShort(monthOfYear: number, intlLocale: string): string {
    if (Number.isFinite(monthOfYear) && monthOfYear >= 1 && monthOfYear <= 12) {
        try {
            return new Intl.DateTimeFormat(intlLocale, {
                month: "short",
                timeZone: "UTC",
            }).format(new Date(Date.UTC(2026, monthOfYear - 1, 1)));
        } catch {
            // Fallback cleanly
        }
    }
    return `M${monthOfYear}`;
}

/**
 * Builds an SVG path string (`M x,y L x,y ...`) that breaks cleanly across null gaps.
 */
function buildSegmentedPath(
    coords: Array<{x: number; y: number | null}>,
): string {
    const segments: string[] = [];
    let drawing = false;
    for (const pt of coords) {
        if (pt.y === null || !Number.isFinite(pt.y)) {
            drawing = false;
            continue;
        }
        segments.push(`${drawing ? "L" : "M"} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
        drawing = true;
    }
    return segments.join(" ");
}

function selectAxisTickIndices(total: number, maxTicks = 7): number[] {
    if (total <= 0) return [];
    if (total <= maxTicks) {
        return Array.from({length: total}, (_, idx) => idx);
    }
    const stride = Math.ceil((total - 1) / (maxTicks - 1));
    const indices: number[] = [];
    for (let i = 0; i < total; i += stride) {
        indices.push(i);
    }
    if (indices[indices.length - 1] !== total - 1) {
        indices.push(total - 1);
    }
    return indices;
}

function diamondPoints(cx: number, cy: number, radius: number): string {
    return `${cx.toFixed(1)},${(cy - radius).toFixed(1)} ${(cx + radius).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + radius).toFixed(1)} ${(cx - radius).toFixed(1)},${cy.toFixed(1)}`;
}

export default function SeasonalYoyAnalysisCard({
    analysis,
    laneLabel,
}: SeasonalYoyAnalysisCardProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const intlLocale = getIntlLocale(language);

    const idPrefix = useId();
    const tabBaselineId = `${idPrefix}-tab-baseline`;
    const tabFanoId = `${idPrefix}-tab-fano`;
    const tableCaptionId = `${idPrefix}-yoy-table-caption`;

    const [activeTab, setActiveTab] = useState<0 | 1>(0);
    const [focusedBaselineIdx, setFocusedBaselineIdx] = useState<number | null>(null);
    const [focusedFanoIdx, setFocusedFanoIdx] = useState<number | null>(null);

    const sortedMonthly = useMemo<LaneSeasonalMonthPoint[]>(() => {
        const raw = analysis?.monthlySeries ?? [];
        return [...raw].sort((a, b) => {
            if (a.year !== b.year) return a.year - b.year;
            if (a.monthOfYear !== b.monthOfYear) return a.monthOfYear - b.monthOfYear;
            return a.month.localeCompare(b.month);
        });
    }, [analysis?.monthlySeries]);

    const sortedYoyRows = useMemo<LaneSeasonalYoyComparison[]>(() => {
        const raw = analysis?.yoyMonthComparisons ?? [];
        return [...raw].sort((a, b) => a.monthOfYear - b.monthOfYear);
    }, [analysis?.yoyMonthComparisons]);

    const baselineChart = useMemo(() => {
        if (sortedMonthly.length === 0) {
            return null;
        }
        const vals: number[] = [];
        let hasPeerSeries = false;
        for (const pt of sortedMonthly) {
            if (isFiniteNum(pt.quietGammaBgMedian)) vals.push(pt.quietGammaBgMedian);
            if (isFiniteNum(pt.peakGammaBgMedian)) vals.push(pt.peakGammaBgMedian);
            if (isFiniteNum(pt.sitePeerGammaMedian)) {
                vals.push(pt.sitePeerGammaMedian);
                hasPeerSeries = true;
            }
        }
        if (vals.length === 0) {
            return null;
        }

        const svgW = 680;
        const svgH = 228;
        const padL = 58;
        const padR = 20;
        const padT = 16;
        const padB = 34;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;

        const rawMin = Math.min(...vals);
        const rawMax = Math.max(...vals);
        const padY = Math.max(2, (rawMax - rawMin) * 0.14);
        const minY = Math.max(0, rawMin - padY);
        const maxY = rawMax + padY;
        const ySpan = Math.max(1e-6, maxY - minY);

        const xForIdx = (idx: number) =>
            sortedMonthly.length === 1
                ? padL + plotW / 2
                : padL + (idx / (sortedMonthly.length - 1)) * plotW;
        const yForVal = (val: number) => padT + plotH - ((val - minY) / ySpan) * plotH;

        const quietPath = buildSegmentedPath(
            sortedMonthly.map((pt, idx) => ({
                x: xForIdx(idx),
                y: isFiniteNum(pt.quietGammaBgMedian) ? yForVal(pt.quietGammaBgMedian) : null,
            })),
        );
        const peakPath = buildSegmentedPath(
            sortedMonthly.map((pt, idx) => ({
                x: xForIdx(idx),
                y: isFiniteNum(pt.peakGammaBgMedian) ? yForVal(pt.peakGammaBgMedian) : null,
            })),
        );
        const peerPath = hasPeerSeries
            ? buildSegmentedPath(
                sortedMonthly.map((pt, idx) => ({
                    x: xForIdx(idx),
                    y: isFiniteNum(pt.sitePeerGammaMedian) ? yForVal(pt.sitePeerGammaMedian) : null,
                })),
            )
            : "";

        const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = minY + frac * ySpan;
            return {val, y: yForVal(val)};
        });

        const xTickIndices = selectAxisTickIndices(sortedMonthly.length, 7);

        return {
            svgW,
            svgH,
            padL,
            padR,
            padT,
            padB,
            plotW,
            plotH,
            hasPeerSeries,
            xForIdx,
            yForVal,
            quietPath,
            peakPath,
            peerPath,
            yTicks,
            xTickIndices,
        };
    }, [sortedMonthly]);

    const fanoChart = useMemo(() => {
        if (sortedMonthly.length === 0) {
            return null;
        }
        const vals: number[] = [];
        for (const pt of sortedMonthly) {
            if (isFiniteNum(pt.peakGammaFanoMedian)) vals.push(pt.peakGammaFanoMedian);
            if (isFiniteNum(pt.quietGammaFanoMedian)) vals.push(pt.quietGammaFanoMedian);
        }
        if (vals.length === 0) {
            return null;
        }

        const svgW = 680;
        const svgH = 220;
        const padL = 54;
        const padR = 20;
        const padT = 18;
        const padB = 34;
        const plotW = svgW - padL - padR;
        const plotH = svgH - padT - padB;

        const rawMin = Math.min(0.8, ...vals);
        const rawMax = Math.max(1.8, ...vals);
        const minY = Math.max(0, Math.floor((rawMin - 0.1) * 5) / 5);
        const maxY = Math.ceil((rawMax + 0.15) * 5) / 5;
        const ySpan = Math.max(0.4, maxY - minY);

        const xForIdx = (idx: number) =>
            sortedMonthly.length === 1
                ? padL + plotW / 2
                : padL + (idx / (sortedMonthly.length - 1)) * plotW;
        const yForVal = (val: number) => padT + plotH - ((val - minY) / ySpan) * plotH;

        const peakPath = buildSegmentedPath(
            sortedMonthly.map((pt, idx) => ({
                x: xForIdx(idx),
                y: isFiniteNum(pt.peakGammaFanoMedian) ? yForVal(pt.peakGammaFanoMedian) : null,
            })),
        );
        const quietPath = buildSegmentedPath(
            sortedMonthly.map((pt, idx) => ({
                x: xForIdx(idx),
                y: isFiniteNum(pt.quietGammaFanoMedian) ? yForVal(pt.quietGammaFanoMedian) : null,
            })),
        );

        const yTickSet = new Set<number>([
            Number(minY.toFixed(2)),
            IDEAL_POISSON_FANO,
            ADVISORY_FANO_FLOOR,
            Number(maxY.toFixed(2)),
        ]);
        const midTick = Number(((minY + maxY) / 2).toFixed(1));
        if (Math.abs(midTick - IDEAL_POISSON_FANO) >= 0.25 && Math.abs(midTick - ADVISORY_FANO_FLOOR) >= 0.25) {
            yTickSet.add(midTick);
        }
        const yTicks = Array.from(yTickSet)
            .filter((v) => v >= minY && v <= maxY)
            .sort((a, b) => a - b)
            .map((val) => ({val, y: yForVal(val)}));

        const xTickIndices = selectAxisTickIndices(sortedMonthly.length, 7);

        return {
            svgW,
            svgH,
            padL,
            padR,
            padT,
            padB,
            plotW,
            plotH,
            xForIdx,
            yForVal,
            peakPath,
            quietPath,
            yTicks,
            xTickIndices,
            idealY: yForVal(IDEAL_POISSON_FANO),
            advisoryY: yForVal(ADVISORY_FANO_FLOOR),
        };
    }, [sortedMonthly]);

    if (!analysis) {
        return null;
    }

    // ISA-101 high-contrast light/dark palette tokens
    const quietStroke = isDark ? "#4fc3f7" : "#1565c0";
    const peakStroke = isDark ? "#ffb74d" : "#d84315";
    const peerStroke = isDark ? "#b0bec5" : "#546e7a";
    const idealRefStroke = isDark ? "#81c784" : "#2e7d32";
    const advisoryRefStroke = isDark ? "#ffb74d" : "#e65100";
    const gridStroke = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.09)";
    const axisTextFill = theme.palette.text.secondary;
    const surfaceBg = theme.palette.background.paper;
    const headerBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.04)";
    const kpiSurfaceBg = isDark ? "rgba(255,255,255,0.03)" : "rgba(15,23,42,0.02)";

    const peerModeLabel = analysis.peerMode === "SELF_BASELINE"
        ? t("diagPeerModeSelfBaseline")
        : t("diagPeerModeSiteMedian");

    // KPI derived statuses (muted ISA-101 neutrals unless genuinely elevated)
    const amplitudeVal = isFiniteNum(analysis.latestAnnualAmplitudePct) ? analysis.latestAnnualAmplitudePct : null;
    const ampDeltaVal = isFiniteNum(analysis.yoyAmplitudeDeltaPct) ? analysis.yoyAmplitudeDeltaPct : null;
    const ampElevated = (amplitudeVal !== null && amplitudeVal >= 20)
        || (ampDeltaVal !== null && ampDeltaVal >= 6)
        || (isFiniteNum(analysis.peerAmplitudeRatio) && analysis.peerAmplitudeRatio >= 1.8);

    const driftVal = isFiniteNum(analysis.yoyPeerNormalizedDriftPct)
        ? analysis.yoyPeerNormalizedDriftPct
        : isFiniteNum(analysis.yoyQuietBaselineDriftPct)
            ? analysis.yoyQuietBaselineDriftPct
            : null;
    const driftElevated = driftVal !== null && Math.abs(driftVal) >= 10;

    const thermalVal = isFiniteNum(analysis.latestPeakToQuietDeltaPct) ? analysis.latestPeakToQuietDeltaPct : null;
    const priorThermalVal = isFiniteNum(analysis.priorPeakToQuietDeltaPct) ? analysis.priorPeakToQuietDeltaPct : null;
    const thermalDeltaPp = thermalVal !== null && priorThermalVal !== null ? thermalVal - priorThermalVal : null;
    const thermalElevated = (thermalVal !== null && Math.abs(thermalVal) >= 15)
        || (thermalDeltaPp !== null && Math.abs(thermalDeltaPp) >= 5);

    const peakFanoVal = isFiniteNum(analysis.latestPeakFanoMedian) ? analysis.latestPeakFanoMedian : null;
    const priorPeakFanoVal = isFiniteNum(analysis.priorPeakFanoMedian) ? analysis.priorPeakFanoMedian : null;
    const yoyFanoDeltaVal = isFiniteNum(analysis.yoyPeakFanoDelta) ? analysis.yoyPeakFanoDelta : null;
    const fanoElevated = (peakFanoVal !== null && peakFanoVal >= ADVISORY_FANO_FLOOR)
        || (yoyFanoDeltaVal !== null && yoyFanoDeltaVal >= 0.25);

    const cardCssVars = {
        "--seasonal-accent-color": theme.palette.primary.main,
        "--seasonal-focus-color": theme.palette.primary.main,
        "--seasonal-border-color": theme.palette.divider,
        "--seasonal-surface-bg": surfaceBg,
        "--seasonal-header-bg": headerBg,
        "--seasonal-text-primary": theme.palette.text.primary,
        "--seasonal-text-secondary": theme.palette.text.secondary,
    } as React.CSSProperties;

    const tableLabelVars = {
        "--label-2": JSON.stringify(t("diagSeasonalColLatestVsPrior")),
        "--label-3": JSON.stringify(t("diagSeasonalColYoyDrift")),
        "--label-4": JSON.stringify(t("diagSeasonalColPeerNorm")),
        "--label-5": JSON.stringify(t("diagSeasonalColPeakFanoDelta")),
        "--label-6": JSON.stringify(t("diagSeasonalColThermalDelta")),
    } as React.CSSProperties;

    const renderTrendIcon = (delta: number | null) => {
        if (delta === null || Math.abs(delta) < 0.05) {
            return <TrendingFlatRounded fontSize="inherit" aria-hidden="true"/>;
        }
        return delta > 0
            ? <TrendingUpRounded fontSize="inherit" aria-hidden="true"/>
            : <TrendingDownRounded fontSize="inherit" aria-hidden="true"/>;
    };

    const renderKpiTile = ({
        testId,
        title,
        valueText,
        elevated,
        headerExtra,
        secondary,
        tertiary,
    }: {
        testId: string;
        title: string;
        valueText: string;
        elevated: boolean;
        headerExtra?: React.ReactNode;
        secondary: React.ReactNode;
        tertiary?: React.ReactNode;
    }) => (
        <Box
            className="oscar-seasonal-kpi-tile"
            data-testid={testId}
            sx={{
                p: 1.25,
                borderRadius: 1.5,
                border: "1px solid",
                borderColor: elevated ? "warning.main" : "divider",
                borderLeftWidth: elevated ? 4 : 1,
                bgcolor: kpiSurfaceBg,
                display: "flex",
                flexDirection: "column",
                gap: 0.4,
                minWidth: 0,
            }}
        >
            <Stack
                direction="row"
                spacing={0.5}
                sx={{
                    alignItems: "center",
                    justifyContent: "space-between"
                }}>
                <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{
                        alignItems: "center",
                        minWidth: 0
                    }}>
                    {elevated ? (
                        <WarningAmberRounded sx={{fontSize: 15, color: "warning.main", flexShrink: 0}} aria-hidden="true"/>
                    ) : (
                        <CheckCircleOutlineRounded sx={{fontSize: 15, color: "text.secondary", flexShrink: 0}} aria-hidden="true"/>
                    )}
                    <Typography
                        variant="caption"
                        sx={{
                            color: "text.secondary",
                            fontWeight: 600,
                            lineHeight: 1.25
                        }}>
                        {title}
                    </Typography>
                </Stack>
                {headerExtra}
            </Stack>

            <Typography
                variant="h6"
                component="p"
                sx={{
                    fontWeight: 700,
                    lineHeight: 1.2,
                    fontVariantNumeric: "tabular-nums",
                    color: elevated ? "warning.main" : "text.primary",
                    m: 0
                }}>
                {valueText}
            </Typography>

            <Typography
                variant="caption"
                sx={{
                    color: "text.secondary",
                    lineHeight: 1.35
                }}>
                {secondary}
            </Typography>

            {tertiary && (
                <Typography
                    variant="caption"
                    sx={{
                        color: "text.secondary",
                        lineHeight: 1.3
                    }}>
                    {tertiary}
                </Typography>
            )}
        </Box>
    );

    const seasonalPct = Math.min(100, Math.max(0, Math.round((analysis.monthsAvailable / SEASONAL_MONTH_TARGET) * 100)));
    const yoyPct = Math.min(100, Math.max(0, Math.round((analysis.monthsAvailable / YOY_MONTH_TARGET) * 100)));

    return (
        <Paper
            variant="outlined"
            data-testid="seasonal-yoy-analysis-card"
            style={cardCssVars}
            sx={{p: 1.5}}
        >
            <Stack spacing={1.5}>
                {/* Header Row */}
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: {xs: "flex-start", sm: "center"},
                        justifyContent: "space-between",
                        flexWrap: "wrap"
                    }}>
                    <Stack direction="row" spacing={1} sx={{
                        alignItems: "center"
                    }}>
                        <CalendarMonthRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Box>
                            <Typography variant="subtitle2" component="h3" sx={{
                                fontWeight: 700
                            }}>
                                {t("diagSeasonalTitle")}
                            </Typography>
                            <Typography variant="caption" data-testid="seasonal-window-subtitle" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagSeasonalWindowSubtitle", {
                                    tz: analysis.timeZoneId || "UTC",
                                    quiet: analysis.quietWindowLocal || "02:00-05:00",
                                    peak: analysis.peakWindowLocal || "12:00-16:00",
                                })}
                            </Typography>
                        </Box>
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Chip
                            size="small"
                            variant="outlined"
                            label={peerModeLabel}
                            data-testid="seasonal-peer-mode-chip"
                        />
                        <Chip
                            size="small"
                            variant="outlined"
                            color={analysis.sufficientForYoy ? "success" : "default"}
                            label={t("diagSeasonalCoverageChip", {
                                months: analysis.monthsAvailable,
                                years: analysis.yearsSpanned,
                            })}
                            data-testid="seasonal-coverage-chip"
                            sx={{fontWeight: 600, fontVariantNumeric: "tabular-nums"}}
                        />
                    </Stack>
                </Stack>

                {/* Graceful < 9 Months Progress Notice (or 9-11 mo YoY ramp notice) */}
                {!analysis.sufficientForSeasonal ? (
                    <Alert
                        severity="info"
                        variant="outlined"
                        data-testid="seasonal-yoy-progress-notice"
                        sx={{py: 0.75, "& .MuiAlert-message": {width: "100%"}}}
                    >
                        <Stack spacing={0.75}>
                            <Typography variant="caption" sx={{
                                color: "text.primary"
                            }}>
                                {t("diagSeasonalProgressNotice", {
                                    months: analysis.monthsAvailable,
                                    seasonalTarget: SEASONAL_MONTH_TARGET,
                                    yoyTarget: YOY_MONTH_TARGET,
                                })}
                            </Typography>
                            <Stack direction="row" spacing={1} sx={{
                                alignItems: "center"
                            }}>
                                <Box sx={{flex: 1}}>
                                    <LinearProgress
                                        variant="determinate"
                                        value={seasonalPct}
                                        aria-label={t("diagSeasonalProgressBarAria", {
                                            months: analysis.monthsAvailable,
                                            target: SEASONAL_MONTH_TARGET,
                                        })}
                                        sx={{height: 6, borderRadius: 3}}
                                    />
                                </Box>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontVariantNumeric: "tabular-nums",
                                        whiteSpace: "nowrap",
                                        fontWeight: 600
                                    }}>
                                    {`${analysis.monthsAvailable}/${SEASONAL_MONTH_TARGET} · ${analysis.monthsAvailable}/${YOY_MONTH_TARGET}`}
                                </Typography>
                            </Stack>
                        </Stack>
                    </Alert>
                ) : !analysis.sufficientForYoy ? (
                    <Alert
                        severity="info"
                        variant="outlined"
                        data-testid="seasonal-yoy-yoy-progress-notice"
                        sx={{py: 0.5, "& .MuiAlert-message": {width: "100%"}}}
                    >
                        <Stack spacing={0.5}>
                            <Typography variant="caption" sx={{
                                color: "text.primary"
                            }}>
                                {t("diagSeasonalYoyPendingNotice", {
                                    months: analysis.monthsAvailable,
                                    yoyTarget: YOY_MONTH_TARGET,
                                })}
                            </Typography>
                            <LinearProgress
                                variant="determinate"
                                value={yoyPct}
                                aria-label={t("diagSeasonalProgressBarAria", {
                                    months: analysis.monthsAvailable,
                                    target: YOY_MONTH_TARGET,
                                })}
                                sx={{height: 5, borderRadius: 3}}
                            />
                        </Stack>
                    </Alert>
                ) : null}

                {/* 4 KPI Summary Tiles */}
                <Box
                    sx={{
                        display: "grid",
                        gap: 1.25,
                        gridTemplateColumns: {
                            xs: "1fr",
                            sm: "repeat(2, minmax(0, 1fr))",
                            lg: "repeat(4, minmax(0, 1fr))",
                        },
                    }}
                >
                    {/* Tile 1: Annual Seasonal Swing */}
                    {renderKpiTile({
                        testId: "seasonal-kpi-amplitude",
                        title: t("diagSeasonalKpiAmplitudeTitle"),
                        valueText: amplitudeVal !== null ? `${amplitudeVal.toFixed(1)}%` : "—",
                        elevated: ampElevated,
                        headerExtra: ampDeltaVal !== null ? (
                            <Chip
                                size="small"
                                variant="outlined"
                                color={ampDeltaVal >= 6 ? "warning" : "default"}
                                icon={renderTrendIcon(ampDeltaVal)}
                                label={t("diagSeasonalKpiYoyDeltaPp", {delta: formatSigned(ampDeltaVal, 1)})}
                                sx={{
                                    height: 20,
                                    fontSize: "0.68rem",
                                    fontWeight: 600,
                                    fontVariantNumeric: "tabular-nums",
                                    "& .MuiChip-label": {px: 0.6},
                                }}
                            />
                        ) : undefined,
                        secondary: analysis.peerMode === "SITE_MEDIAN" && isFiniteNum(analysis.peerAmplitudeRatio)
                            ? [
                                t("diagSeasonalKpiPeerRatio", {ratio: analysis.peerAmplitudeRatio.toFixed(1)}),
                                isFiniteNum(analysis.sitePeerAnnualAmplitudePct)
                                    ? t("diagSeasonalKpiPeerAmp", {pct: analysis.sitePeerAnnualAmplitudePct.toFixed(1)})
                                    : null,
                            ].filter(Boolean).join(" · ")
                            : isFiniteNum(analysis.priorAnnualAmplitudePct)
                                ? t("diagSeasonalKpiPriorPct", {pct: analysis.priorAnnualAmplitudePct.toFixed(1)})
                                : t("diagSeasonalKpiPendingSeasonal"),
                        tertiary: analysis.peerMode === "SITE_MEDIAN"
                            && isFiniteNum(analysis.peerAmplitudeRatio)
                            && isFiniteNum(analysis.priorAnnualAmplitudePct)
                            ? t("diagSeasonalKpiPriorPct", {pct: analysis.priorAnnualAmplitudePct.toFixed(1)})
                            : undefined,
                    })}

                    {/* Tile 2: Same-Month YoY Drift */}
                    {renderKpiTile({
                        testId: "seasonal-kpi-yoy-drift",
                        title: t("diagSeasonalKpiYoyDriftTitle"),
                        valueText: driftVal !== null ? formatSignedPct(driftVal, 1) : "—",
                        elevated: driftElevated,
                        secondary: driftVal !== null
                            ? [
                                isFiniteNum(analysis.yoyPeerNormalizedDriftPct)
                                    ? t("diagSeasonalKpiDriftPeerNormalized")
                                    : t("diagSeasonalKpiDriftQuietPreDawn"),
                                analysis.matchedYoyMonthCount > 0
                                    ? t("diagSeasonalKpiMatchedMonths", {count: analysis.matchedYoyMonthCount})
                                    : null,
                            ].filter(Boolean).join(" · ")
                            : t("diagSeasonalKpiPendingYoy"),
                        tertiary: isFiniteNum(analysis.yoyPeerNormalizedDriftPct)
                            && isFiniteNum(analysis.yoyQuietBaselineDriftPct)
                            ? t("diagSeasonalKpiRawQuietDrift", {pct: formatSignedPct(analysis.yoyQuietBaselineDriftPct, 1)})
                            : undefined,
                    })}

                    {/* Tile 3: Afternoon vs. Pre-Dawn Thermal Shift */}
                    {renderKpiTile({
                        testId: "seasonal-kpi-thermal-shift",
                        title: t("diagSeasonalKpiThermalShiftTitle"),
                        valueText: thermalVal !== null ? formatSignedPct(thermalVal, 1) : "—",
                        elevated: thermalElevated,
                        headerExtra: thermalDeltaPp !== null ? (
                            <Chip
                                size="small"
                                variant="outlined"
                                color={Math.abs(thermalDeltaPp) >= 5 ? "warning" : "default"}
                                icon={renderTrendIcon(thermalDeltaPp)}
                                label={t("diagSeasonalKpiThermalDeltaPp", {delta: formatSigned(thermalDeltaPp, 1)})}
                                sx={{
                                    height: 20,
                                    fontSize: "0.68rem",
                                    fontWeight: 600,
                                    fontVariantNumeric: "tabular-nums",
                                    "& .MuiChip-label": {px: 0.6},
                                }}
                            />
                        ) : undefined,
                        secondary: priorThermalVal !== null
                            ? t("diagSeasonalKpiPriorSignedPct", {pct: formatSignedPct(priorThermalVal, 1)})
                            : t("diagSeasonalKpiThermalWindowHint", {
                                peak: analysis.peakWindowLocal || "12:00-16:00",
                                quiet: analysis.quietWindowLocal || "02:00-05:00",
                            }),
                    })}

                    {/* Tile 4: YoY Peak Within-Hour Fano */}
                    {renderKpiTile({
                        testId: "seasonal-kpi-peak-fano",
                        title: t("diagSeasonalKpiPeakFanoTitle"),
                        valueText: peakFanoVal !== null ? peakFanoVal.toFixed(2) : "—",
                        elevated: fanoElevated,
                        headerExtra: (
                            <Tooltip
                                title={t("diagSeasonalFanoTooltip")}
                                arrow
                                enterTouchDelay={0}
                            >
                                <IconButton
                                    size="small"
                                    aria-label={t("diagSeasonalFanoTooltipAria")}
                                    data-testid="seasonal-fano-info-btn"
                                    sx={{minWidth: 26, minHeight: 26, p: 0.25}}
                                >
                                    <InfoOutlined sx={{fontSize: 16}} aria-hidden="true"/>
                                </IconButton>
                            </Tooltip>
                        ),
                        secondary: priorPeakFanoVal !== null && yoyFanoDeltaVal !== null
                            ? t("diagSeasonalKpiPriorFanoWithDelta", {
                                prior: priorPeakFanoVal.toFixed(2),
                                delta: formatSigned(yoyFanoDeltaVal, 2),
                            })
                            : yoyFanoDeltaVal !== null
                                ? t("diagSeasonalKpiYoyFanoDeltaOnly", {delta: formatSigned(yoyFanoDeltaVal, 2)})
                                : isFiniteNum(analysis.latestQuietFanoMedian)
                                    ? t("diagSeasonalKpiQuietFanoContext", {val: analysis.latestQuietFanoMedian.toFixed(2)})
                                    : t("diagSeasonalKpiPendingYoy"),
                        tertiary: priorPeakFanoVal !== null && isFiniteNum(analysis.latestQuietFanoMedian)
                            ? t("diagSeasonalKpiQuietFanoContext", {val: analysis.latestQuietFanoMedian.toFixed(2)})
                            : undefined,
                    })}
                </Box>

                {/* 2-Tab Interactive View */}
                <Box>
                    <OverflowTabs<0 | 1>
                        items={[
                            {
                                id: tabBaselineId,
                                value: 0,
                                label: t("diagSeasonalTabBaseline"),
                                testId: "seasonal-tab-baseline",
                            },
                            {
                                id: tabFanoId,
                                value: 1,
                                label: t("diagSeasonalTabFano"),
                                testId: "seasonal-tab-fano",
                            },
                        ]}
                        value={activeTab}
                        onChange={(nextVal) => setActiveTab(nextVal)}
                        ariaLabel={t("diagSeasonalTabsAria")}
                        className="oscar-seasonal-tabs"
                        moreButtonTestId="seasonal-tabs-more-btn"
                        moreMenuTestId="seasonal-tabs-more-menu"
                        moreItemTestIdPrefix="seasonal-more-item"
                        size="compact"
                        recheckKey={language}
                    />

                    {/* Tab Panel 1: Baseline & Thermal */}
                    <div
                        role="tabpanel"
                        id={`${idPrefix}-panel-baseline`}
                        aria-labelledby={tabBaselineId}
                        hidden={activeTab !== 0}
                    >
                        <Box sx={{pt: 1.5}}>
                            {baselineChart ? (
                                <figure style={{margin: 0}}>
                                    <Stack spacing={1}>
                                        {/* Legend */}
                                        <Stack
                                            direction="row"
                                            spacing={1.75}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Stack direction="row" spacing={0.6} sx={{
                                                alignItems: "center"
                                            }}>
                                                <Box component="span" aria-hidden="true" sx={{width: 14, height: 3, borderRadius: 1, bgcolor: quietStroke}}/>
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagSeasonalLegendQuietGamma")}
                                                </Typography>
                                            </Stack>
                                            <Stack direction="row" spacing={0.6} sx={{
                                                alignItems: "center"
                                            }}>
                                                <Box component="span" aria-hidden="true" sx={{width: 14, height: 3, borderRadius: 1, bgcolor: peakStroke}}/>
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagSeasonalLegendPeakGamma")}
                                                </Typography>
                                            </Stack>
                                            {baselineChart.hasPeerSeries && (
                                                <Stack direction="row" spacing={0.6} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box
                                                        component="span"
                                                        aria-hidden="true"
                                                        sx={{
                                                            width: 14,
                                                            borderBottom: "2px dashed",
                                                            borderColor: peerStroke,
                                                        }}
                                                    />
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {t("diagSeasonalLegendSitePeer")}
                                                    </Typography>
                                                </Stack>
                                            )}
                                        </Stack>

                                        {/* Baseline & Thermal SVG Chart */}
                                        <Box sx={{width: "100%", minHeight: baselineChart.svgH, overflowX: "auto"}}>
                                            <svg
                                                viewBox={`0 0 ${baselineChart.svgW} ${baselineChart.svgH}`}
                                                width="100%"
                                                height={baselineChart.svgH}
                                                role="img"
                                                aria-label={t("diagSeasonalBaselineChartAria", {lane: laneLabel})}
                                                data-testid="seasonal-baseline-chart"
                                                style={{width: "100%", height: baselineChart.svgH, minWidth: 440, display: "block"}}
                                            >
                                                <title>{t("diagSeasonalBaselineChartAria", {lane: laneLabel})}</title>

                                                {/* Horizontal gridlines & Y ticks */}
                                                {baselineChart.yTicks.map((tick, idx) => (
                                                    <g key={idx}>
                                                        <line
                                                            x1={baselineChart.padL}
                                                            x2={baselineChart.padL + baselineChart.plotW}
                                                            y1={tick.y}
                                                            y2={tick.y}
                                                            stroke={gridStroke}
                                                            strokeWidth={1}
                                                        />
                                                        <text
                                                            x={baselineChart.padL - 8}
                                                            y={tick.y + 3.5}
                                                            textAnchor="end"
                                                            fontSize={10}
                                                            fill={axisTextFill}
                                                            style={{fontVariantNumeric: "tabular-nums"}}
                                                        >
                                                            {tick.val >= 100 ? Math.round(tick.val) : tick.val.toFixed(1)}
                                                        </text>
                                                    </g>
                                                ))}

                                                {/* Y-axis label */}
                                                <text
                                                    x={13}
                                                    y={baselineChart.padT + baselineChart.plotH / 2}
                                                    textAnchor="middle"
                                                    fontSize={10}
                                                    fill={axisTextFill}
                                                    transform={`rotate(-90 13 ${baselineChart.padT + baselineChart.plotH / 2})`}
                                                >
                                                    {t("diagSeasonalBaselineYAxis")}
                                                </text>

                                                {/* X-axis ticks & labels */}
                                                {baselineChart.xTickIndices.map((idx) => {
                                                    const pt = sortedMonthly[idx];
                                                    const x = baselineChart.xForIdx(idx);
                                                    return (
                                                        <g key={pt.month}>
                                                            <line
                                                                x1={x}
                                                                y1={baselineChart.padT}
                                                                x2={x}
                                                                y2={baselineChart.padT + baselineChart.plotH}
                                                                stroke={gridStroke}
                                                                strokeWidth={1}
                                                            />
                                                            <text
                                                                x={x}
                                                                y={baselineChart.svgH - 10}
                                                                textAnchor={
                                                                    idx === 0 && sortedMonthly.length > 1
                                                                        ? "start"
                                                                        : idx === sortedMonthly.length - 1 && sortedMonthly.length > 1
                                                                            ? "end"
                                                                            : "middle"
                                                                }
                                                                fontSize={10}
                                                                fill={axisTextFill}
                                                            >
                                                                {formatYearMonthShort(pt.month, pt.year, pt.monthOfYear, intlLocale)}
                                                            </text>
                                                        </g>
                                                    );
                                                })}

                                                {/* Optional Site Peer Median dashed line */}
                                                {baselineChart.peerPath && (
                                                    <path
                                                        d={baselineChart.peerPath}
                                                        fill="none"
                                                        stroke={peerStroke}
                                                        strokeWidth={1.75}
                                                        strokeDasharray="6 4"
                                                        data-testid="seasonal-baseline-peer-line"
                                                    />
                                                )}

                                                {/* Quiet pre-dawn curve */}
                                                {baselineChart.quietPath && (
                                                    <path
                                                        d={baselineChart.quietPath}
                                                        fill="none"
                                                        stroke={quietStroke}
                                                        strokeWidth={2.4}
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        data-testid="seasonal-baseline-quiet-line"
                                                    />
                                                )}

                                                {/* Peak afternoon curve */}
                                                {baselineChart.peakPath && (
                                                    <path
                                                        d={baselineChart.peakPath}
                                                        fill="none"
                                                        stroke={peakStroke}
                                                        strokeWidth={2.4}
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        data-testid="seasonal-baseline-peak-line"
                                                    />
                                                )}

                                                {/* Interactive Month Points with Hover/Focus Tooltips */}
                                                {sortedMonthly.map((pt, idx) => {
                                                    const cx = baselineChart.xForIdx(idx);
                                                    const qy = isFiniteNum(pt.quietGammaBgMedian)
                                                        ? baselineChart.yForVal(pt.quietGammaBgMedian)
                                                        : null;
                                                    const py = isFiniteNum(pt.peakGammaBgMedian)
                                                        ? baselineChart.yForVal(pt.peakGammaBgMedian)
                                                        : null;
                                                    const monthLabel = formatYearMonthLong(pt.month, pt.year, pt.monthOfYear, intlLocale);
                                                    const quietText = isFiniteNum(pt.quietGammaBgMedian)
                                                        ? pt.quietGammaBgMedian.toFixed(1)
                                                        : "—";
                                                    const peakText = isFiniteNum(pt.peakGammaBgMedian)
                                                        ? pt.peakGammaBgMedian.toFixed(1)
                                                        : "—";
                                                    const deltaText = isFiniteNum(pt.peakToQuietDeltaPct)
                                                        ? formatSignedPct(pt.peakToQuietDeltaPct, 1)
                                                        : "—";
                                                    const tip = isFiniteNum(pt.sitePeerGammaMedian)
                                                        ? t("diagSeasonalBaselineTooltipWithPeer", {
                                                            month: monthLabel,
                                                            quiet: quietText,
                                                            peak: peakText,
                                                            peer: pt.sitePeerGammaMedian.toFixed(1),
                                                            delta: deltaText,
                                                            hours: Math.round(pt.cleanHours),
                                                        })
                                                        : t("diagSeasonalBaselineTooltip", {
                                                            month: monthLabel,
                                                            quiet: quietText,
                                                            peak: peakText,
                                                            delta: deltaText,
                                                            hours: Math.round(pt.cleanHours),
                                                        });
                                                    const isActive = focusedBaselineIdx === idx;
                                                    const anchorY = qy ?? py ?? (baselineChart.padT + baselineChart.plotH / 2);

                                                    return (
                                                        <Tooltip key={pt.month} title={tip} arrow>
                                                            <g
                                                                tabIndex={0}
                                                                role="img"
                                                                aria-label={tip}
                                                                className="oscar-seasonal-svg-point"
                                                                data-testid={`seasonal-baseline-point-${pt.month}`}
                                                                onMouseEnter={() => setFocusedBaselineIdx(idx)}
                                                                onMouseLeave={() => setFocusedBaselineIdx(null)}
                                                                onFocus={() => setFocusedBaselineIdx(idx)}
                                                                onBlur={() => setFocusedBaselineIdx(null)}
                                                            >
                                                                {isActive && (
                                                                    <line
                                                                        x1={cx}
                                                                        x2={cx}
                                                                        y1={baselineChart.padT}
                                                                        y2={baselineChart.padT + baselineChart.plotH}
                                                                        stroke={axisTextFill}
                                                                        strokeOpacity={0.35}
                                                                        strokeDasharray="3 3"
                                                                        strokeWidth={1}
                                                                    />
                                                                )}
                                                                <rect
                                                                    x={cx - 10}
                                                                    y={baselineChart.padT}
                                                                    width={20}
                                                                    height={baselineChart.plotH}
                                                                    fill="transparent"
                                                                />
                                                                {qy !== null && (
                                                                    <circle
                                                                        cx={cx}
                                                                        cy={qy}
                                                                        r={isActive ? 5 : 3.4}
                                                                        fill={quietStroke}
                                                                        stroke={surfaceBg}
                                                                        strokeWidth={1.4}
                                                                    />
                                                                )}
                                                                {py !== null && (
                                                                    <polygon
                                                                        points={diamondPoints(cx, py, isActive ? 5.8 : 4.2)}
                                                                        fill={peakStroke}
                                                                        stroke={surfaceBg}
                                                                        strokeWidth={1.3}
                                                                    />
                                                                )}
                                                                {qy === null && py === null && (
                                                                    <circle cx={cx} cy={anchorY} r={3} fill={peerStroke}/>
                                                                )}
                                                            </g>
                                                        </Tooltip>
                                                    );
                                                })}
                                            </svg>
                                        </Box>

                                        <Typography
                                            component="figcaption"
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary"
                                            }}
                                        >
                                            {t("diagSeasonalBaselineFigcaption")}
                                        </Typography>
                                    </Stack>
                                </figure>
                            ) : (
                                <Alert severity="info" variant="outlined">
                                    {t("diagSeasonalNoMonthlySeries")}
                                </Alert>
                            )}
                        </Box>
                    </div>

                    {/* Tab Panel 2: YoY Fano & Same-Month Comparison Table */}
                    <div
                        role="tabpanel"
                        id={`${idPrefix}-panel-fano`}
                        aria-labelledby={tabFanoId}
                        hidden={activeTab !== 1}
                    >
                        <Box sx={{pt: 1.5}}>
                            <Stack spacing={1.75}>
                                {fanoChart ? (
                                    <figure style={{margin: 0}}>
                                        <Stack spacing={1}>
                                            {/* Fano Legend */}
                                            <Stack
                                                direction="row"
                                                spacing={1.75}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Stack direction="row" spacing={0.6} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box component="span" aria-hidden="true" sx={{width: 14, height: 3, borderRadius: 1, bgcolor: peakStroke}}/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {t("diagSeasonalLegendPeakFano")}
                                                    </Typography>
                                                </Stack>
                                                <Stack direction="row" spacing={0.6} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box component="span" aria-hidden="true" sx={{width: 14, height: 3, borderRadius: 1, bgcolor: quietStroke}}/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {t("diagSeasonalLegendQuietFano")}
                                                    </Typography>
                                                </Stack>
                                                <Stack direction="row" spacing={0.6} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box
                                                        component="span"
                                                        aria-hidden="true"
                                                        sx={{width: 14, borderBottom: "2px dashed", borderColor: idealRefStroke}}
                                                    />
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {`1.0 ${t("diagSeasonalFanoIdealLabel")}`}
                                                    </Typography>
                                                </Stack>
                                                <Stack direction="row" spacing={0.6} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <Box
                                                        component="span"
                                                        aria-hidden="true"
                                                        sx={{width: 14, borderBottom: "2px dashed", borderColor: advisoryRefStroke}}
                                                    />
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {`1.6 ${t("diagSeasonalFanoAdvisoryLabel")}`}
                                                    </Typography>
                                                </Stack>
                                            </Stack>

                                            {/* Fano SVG Chart */}
                                            <Box sx={{width: "100%", minHeight: fanoChart.svgH, overflowX: "auto"}}>
                                                <svg
                                                    viewBox={`0 0 ${fanoChart.svgW} ${fanoChart.svgH}`}
                                                    width="100%"
                                                    height={fanoChart.svgH}
                                                    role="img"
                                                    aria-label={t("diagSeasonalFanoChartAria", {lane: laneLabel})}
                                                    data-testid="seasonal-fano-chart"
                                                    style={{width: "100%", height: fanoChart.svgH, minWidth: 440, display: "block"}}
                                                >
                                                    <title>{t("diagSeasonalFanoChartAria", {lane: laneLabel})}</title>

                                                    {/* Horizontal gridlines & Y ticks */}
                                                    {fanoChart.yTicks.map((tick, idx) => (
                                                        <g key={idx}>
                                                            <line
                                                                x1={fanoChart.padL}
                                                                x2={fanoChart.padL + fanoChart.plotW}
                                                                y1={tick.y}
                                                                y2={tick.y}
                                                                stroke={gridStroke}
                                                                strokeWidth={1}
                                                            />
                                                            <text
                                                                x={fanoChart.padL - 8}
                                                                y={tick.y + 3.5}
                                                                textAnchor="end"
                                                                fontSize={10}
                                                                fill={axisTextFill}
                                                                style={{fontVariantNumeric: "tabular-nums"}}
                                                            >
                                                                {tick.val.toFixed(1)}
                                                            </text>
                                                        </g>
                                                    ))}

                                                    {/* Y-axis label */}
                                                    <text
                                                        x={13}
                                                        y={fanoChart.padT + fanoChart.plotH / 2}
                                                        textAnchor="middle"
                                                        fontSize={10}
                                                        fill={axisTextFill}
                                                        transform={`rotate(-90 13 ${fanoChart.padT + fanoChart.plotH / 2})`}
                                                    >
                                                        {t("diagSeasonalFanoYAxis")}
                                                    </text>

                                                    {/* Ideal Poisson 1.0 reference line */}
                                                    <g data-testid="seasonal-fano-ref-ideal">
                                                        <line
                                                            x1={fanoChart.padL}
                                                            x2={fanoChart.padL + fanoChart.plotW}
                                                            y1={fanoChart.idealY}
                                                            y2={fanoChart.idealY}
                                                            stroke={idealRefStroke}
                                                            strokeDasharray="5 4"
                                                            strokeWidth={1.5}
                                                        />
                                                        <text
                                                            x={fanoChart.padL + fanoChart.plotW - 4}
                                                            y={fanoChart.idealY - 4}
                                                            textAnchor="end"
                                                            fontSize={9.5}
                                                            fontWeight={600}
                                                            fill={idealRefStroke}
                                                        >
                                                            {`1.0 · ${t("diagSeasonalFanoIdealLabel")}`}
                                                        </text>
                                                    </g>

                                                    {/* Advisory floor 1.6 reference line */}
                                                    <g data-testid="seasonal-fano-ref-advisory">
                                                        <line
                                                            x1={fanoChart.padL}
                                                            x2={fanoChart.padL + fanoChart.plotW}
                                                            y1={fanoChart.advisoryY}
                                                            y2={fanoChart.advisoryY}
                                                            stroke={advisoryRefStroke}
                                                            strokeDasharray="5 4"
                                                            strokeWidth={1.5}
                                                        />
                                                        <text
                                                            x={fanoChart.padL + fanoChart.plotW - 4}
                                                            y={fanoChart.advisoryY - 4}
                                                            textAnchor="end"
                                                            fontSize={9.5}
                                                            fontWeight={600}
                                                            fill={advisoryRefStroke}
                                                        >
                                                            {`1.6 · ${t("diagSeasonalFanoAdvisoryLabel")}`}
                                                        </text>
                                                    </g>

                                                    {/* X-axis ticks */}
                                                    {fanoChart.xTickIndices.map((idx) => {
                                                        const pt = sortedMonthly[idx];
                                                        const x = fanoChart.xForIdx(idx);
                                                        return (
                                                            <g key={pt.month}>
                                                                <line
                                                                    x1={x}
                                                                    y1={fanoChart.padT}
                                                                    x2={x}
                                                                    y2={fanoChart.padT + fanoChart.plotH}
                                                                    stroke={gridStroke}
                                                                    strokeWidth={1}
                                                                />
                                                                <text
                                                                    x={x}
                                                                    y={fanoChart.svgH - 10}
                                                                    textAnchor={
                                                                        idx === 0 && sortedMonthly.length > 1
                                                                            ? "start"
                                                                            : idx === sortedMonthly.length - 1 && sortedMonthly.length > 1
                                                                                ? "end"
                                                                                : "middle"
                                                                    }
                                                                    fontSize={10}
                                                                    fill={axisTextFill}
                                                                >
                                                                    {formatYearMonthShort(pt.month, pt.year, pt.monthOfYear, intlLocale)}
                                                                </text>
                                                            </g>
                                                        );
                                                    })}

                                                    {/* Quiet Fano curve */}
                                                    {fanoChart.quietPath && (
                                                        <path
                                                            d={fanoChart.quietPath}
                                                            fill="none"
                                                            stroke={quietStroke}
                                                            strokeWidth={2.2}
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            data-testid="seasonal-fano-quiet-line"
                                                        />
                                                    )}

                                                    {/* Peak Fano curve */}
                                                    {fanoChart.peakPath && (
                                                        <path
                                                            d={fanoChart.peakPath}
                                                            fill="none"
                                                            stroke={peakStroke}
                                                            strokeWidth={2.4}
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            data-testid="seasonal-fano-peak-line"
                                                        />
                                                    )}

                                                    {/* Interactive Fano points */}
                                                    {sortedMonthly.map((pt, idx) => {
                                                        const cx = fanoChart.xForIdx(idx);
                                                        const py = isFiniteNum(pt.peakGammaFanoMedian)
                                                            ? fanoChart.yForVal(pt.peakGammaFanoMedian)
                                                            : null;
                                                        const qy = isFiniteNum(pt.quietGammaFanoMedian)
                                                            ? fanoChart.yForVal(pt.quietGammaFanoMedian)
                                                            : null;
                                                        if (py === null && qy === null) {
                                                            return null;
                                                        }
                                                        const monthLabel = formatYearMonthLong(pt.month, pt.year, pt.monthOfYear, intlLocale);
                                                        const tip = t("diagSeasonalFanoTooltipPoint", {
                                                            month: monthLabel,
                                                            peak: isFiniteNum(pt.peakGammaFanoMedian) ? pt.peakGammaFanoMedian.toFixed(2) : "—",
                                                            quiet: isFiniteNum(pt.quietGammaFanoMedian) ? pt.quietGammaFanoMedian.toFixed(2) : "—",
                                                            overall: isFiniteNum(pt.gammaFanoMedian) ? pt.gammaFanoMedian.toFixed(2) : "—",
                                                            hours: Math.round(pt.cleanHours),
                                                        });
                                                        const isActive = focusedFanoIdx === idx;

                                                        return (
                                                            <Tooltip key={pt.month} title={tip} arrow>
                                                                <g
                                                                    tabIndex={0}
                                                                    role="img"
                                                                    aria-label={tip}
                                                                    className="oscar-seasonal-svg-point"
                                                                    data-testid={`seasonal-fano-point-${pt.month}`}
                                                                    onMouseEnter={() => setFocusedFanoIdx(idx)}
                                                                    onMouseLeave={() => setFocusedFanoIdx(null)}
                                                                    onFocus={() => setFocusedFanoIdx(idx)}
                                                                    onBlur={() => setFocusedFanoIdx(null)}
                                                                >
                                                                    {isActive && (
                                                                        <line
                                                                            x1={cx}
                                                                            x2={cx}
                                                                            y1={fanoChart.padT}
                                                                            y2={fanoChart.padT + fanoChart.plotH}
                                                                            stroke={axisTextFill}
                                                                            strokeOpacity={0.35}
                                                                            strokeDasharray="3 3"
                                                                            strokeWidth={1}
                                                                        />
                                                                    )}
                                                                    <rect
                                                                        x={cx - 10}
                                                                        y={fanoChart.padT}
                                                                        width={20}
                                                                        height={fanoChart.plotH}
                                                                        fill="transparent"
                                                                    />
                                                                    {qy !== null && (
                                                                        <circle
                                                                            cx={cx}
                                                                            cy={qy}
                                                                            r={isActive ? 5 : 3.4}
                                                                            fill={quietStroke}
                                                                            stroke={surfaceBg}
                                                                            strokeWidth={1.4}
                                                                        />
                                                                    )}
                                                                    {py !== null && (
                                                                        <polygon
                                                                            points={diamondPoints(cx, py, isActive ? 5.8 : 4.2)}
                                                                            fill={peakStroke}
                                                                            stroke={surfaceBg}
                                                                            strokeWidth={1.3}
                                                                        />
                                                                    )}
                                                                </g>
                                                            </Tooltip>
                                                        );
                                                    })}
                                                </svg>
                                            </Box>

                                            <Typography
                                                component="figcaption"
                                                variant="caption"
                                                sx={{
                                                    color: "text.secondary"
                                                }}
                                            >
                                                {t("diagSeasonalFanoFigcaption")}
                                            </Typography>
                                        </Stack>
                                    </figure>
                                ) : (
                                    <Alert severity="info" variant="outlined">
                                        {t("diagSeasonalNoFanoSeries")}
                                    </Alert>
                                )}

                                {/* Same-Month YoY Comparison Table */}
                                {sortedYoyRows.length > 0 ? (
                                    <div
                                        tabIndex={0}
                                        role="region"
                                        aria-labelledby={tableCaptionId}
                                        className="oscar-seasonal-table-wrapper"
                                        data-testid="seasonal-yoy-table"
                                    >
                                        <table
                                            className="oscar-seasonal-table"
                                            style={tableLabelVars}
                                        >
                                            <caption id={tableCaptionId}>
                                                {t("diagSeasonalYoyTableCaption", {count: sortedYoyRows.length})}
                                            </caption>
                                            <thead>
                                                <tr>
                                                    <th scope="col">{t("diagSeasonalColMonth")}</th>
                                                    <th scope="col">{t("diagSeasonalColLatestVsPrior")}</th>
                                                    <th scope="col">{t("diagSeasonalColYoyDrift")}</th>
                                                    <th scope="col">{t("diagSeasonalColPeerNorm")}</th>
                                                    <th scope="col">{t("diagSeasonalColPeakFanoDelta")}</th>
                                                    <th scope="col">{t("diagSeasonalColThermalDelta")}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sortedYoyRows.map((row) => {
                                                    const monthShort = formatMonthOfYearShort(row.monthOfYear, intlLocale);
                                                    const hasQuietPair = isFiniteNum(row.priorQuietGamma) && isFiniteNum(row.latestQuietGamma);
                                                    const hasFanoPair = isFiniteNum(row.priorPeakFano) && isFiniteNum(row.latestPeakFano);
                                                    const hasThermalPair = isFiniteNum(row.latestPeakToQuietDeltaPct) && isFiniteNum(row.priorPeakToQuietDeltaPct);
                                                    const rowThermalDelta = hasThermalPair
                                                        ? (row.latestPeakToQuietDeltaPct as number) - (row.priorPeakToQuietDeltaPct as number)
                                                        : null;
                                                    const rowDriftHigh = isFiniteNum(row.yoyBaselineDriftPct) && Math.abs(row.yoyBaselineDriftPct) >= 10;
                                                    const rowPeerHigh = isFiniteNum(row.peerNormalizedDriftPct) && Math.abs(row.peerNormalizedDriftPct) >= 10;
                                                    const rowFanoHigh = isFiniteNum(row.yoyPeakFanoDelta) && row.yoyPeakFanoDelta >= 0.25;

                                                    return (
                                                        <tr key={`${row.monthOfYear}-${row.latestMonth}`}>
                                                            <th scope="row">{monthShort}</th>
                                                            <td>
                                                                <Box component="span" sx={{fontWeight: 600}}>
                                                                    {`${row.latestMonth} / ${row.priorMonth}`}
                                                                </Box>
                                                                {hasQuietPair && (
                                                                    <Typography
                                                                        variant="caption"
                                                                        sx={{
                                                                            color: "text.secondary",
                                                                            display: "block"
                                                                        }}>
                                                                        {`${(row.priorQuietGamma as number).toFixed(1)} → ${(row.latestQuietGamma as number).toFixed(1)} cps`}
                                                                    </Typography>
                                                                )}
                                                            </td>
                                                            <td>
                                                                <Box
                                                                    component="span"
                                                                    sx={{
                                                                        fontWeight: rowDriftHigh ? 700 : 500,
                                                                        color: rowDriftHigh ? "warning.main" : "text.primary",
                                                                    }}
                                                                >
                                                                    {isFiniteNum(row.yoyBaselineDriftPct)
                                                                        ? formatSignedPct(row.yoyBaselineDriftPct, 1)
                                                                        : "—"}
                                                                </Box>
                                                            </td>
                                                            <td>
                                                                <Box
                                                                    component="span"
                                                                    sx={{
                                                                        fontWeight: rowPeerHigh ? 700 : 500,
                                                                        color: rowPeerHigh ? "warning.main" : "text.primary",
                                                                    }}
                                                                >
                                                                    {isFiniteNum(row.peerNormalizedDriftPct)
                                                                        ? formatSignedPct(row.peerNormalizedDriftPct, 1)
                                                                        : "—"}
                                                                </Box>
                                                            </td>
                                                            <td>
                                                                <Box
                                                                    component="span"
                                                                    sx={{
                                                                        fontWeight: rowFanoHigh ? 700 : 500,
                                                                        color: rowFanoHigh ? "warning.main" : "text.primary",
                                                                    }}
                                                                >
                                                                    {isFiniteNum(row.yoyPeakFanoDelta)
                                                                        ? formatSigned(row.yoyPeakFanoDelta, 2)
                                                                        : "—"}
                                                                </Box>
                                                                {hasFanoPair && (
                                                                    <Typography
                                                                        variant="caption"
                                                                        sx={{
                                                                            color: "text.secondary",
                                                                            display: "block"
                                                                        }}>
                                                                        {`${(row.priorPeakFano as number).toFixed(2)} → ${(row.latestPeakFano as number).toFixed(2)}`}
                                                                    </Typography>
                                                                )}
                                                            </td>
                                                            <td>
                                                                <Box component="span" sx={{fontWeight: 500}}>
                                                                    {rowThermalDelta !== null
                                                                        ? `${formatSigned(rowThermalDelta, 1)} pp`
                                                                        : isFiniteNum(row.latestPeakToQuietDeltaPct)
                                                                            ? formatSignedPct(row.latestPeakToQuietDeltaPct, 1)
                                                                            : "—"}
                                                                </Box>
                                                                {hasThermalPair && (
                                                                    <Typography
                                                                        variant="caption"
                                                                        sx={{
                                                                            color: "text.secondary",
                                                                            display: "block"
                                                                        }}>
                                                                        {`${formatSignedPct(row.priorPeakToQuietDeltaPct as number, 1)} → ${formatSignedPct(row.latestPeakToQuietDeltaPct as number, 1)}`}
                                                                    </Typography>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <Alert
                                        severity="info"
                                        variant="outlined"
                                        data-testid="seasonal-yoy-table-empty"
                                    >
                                        {t("diagSeasonalYoyTableEmpty")}
                                    </Alert>
                                )}
                            </Stack>
                        </Box>
                    </div>
                </Box>
            </Stack>
        </Paper>
    );
}
