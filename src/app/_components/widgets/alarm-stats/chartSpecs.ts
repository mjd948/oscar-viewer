/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {Theme} from "@mui/material";
import {alpha} from "@mui/material/styles";
import {AlarmStatsWidgetConfig, LaneCompareMetric} from "@/lib/layout/PageConfigTypes";
import {AlarmStatsSnapshot, ADJ_DEFAULT_BINS} from "@/lib/data/oscar/stats/alarmStatsTypes";
import {formatDuration} from "@/lib/data/oscar/stats/formatDuration";
import {getOscarChartPalette} from "@/app/utils/chartTheme";
import {buildLaneColorMap, MAX_LANE_SERIES, OTHER_COLOR} from "./categoricalPalette";

export type Translate = (key: string) => string;

/**
 * Pre-formatted category x-axis labels derived from uniform wall-clock bucket starts,
 * avoiding a separate Chart.js date-adapter dependency.
 */
function bucketLabel(t: number, bucketMs: number): string {
    const d = new Date(t);
    const locale = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    if (bucketMs >= 24 * 60 * 60 * 1000) {
        return new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric'}).format(d);
    }
    if (bucketMs >= 60 * 60 * 1000) {
        return new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric', hour: 'numeric'}).format(d);
    }
    return new Intl.DateTimeFormat(locale, {hour: '2-digit', minute: '2-digit'}).format(d);
}

/** Compact duration label for histogram bin edges ("30s", "5m", "1h"). */
function shortDuration(seconds: number): string {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    const h = seconds / 3600;
    return `${Number.isInteger(h) ? h : h.toFixed(1)}h`;
}

/**
 * Formats a numeric duration axis tick without collapsing sub-second or sub-minute
 * steps into duplicate labels (e.g., avoids repeating "1s, 1s, 0s" on short-duration axes).
 */
export function formatDurationAxisTick(
    seconds: number,
    scaleTicks?: ReadonlyArray<{value?: number}>,
): string {
    if (!Number.isFinite(seconds)) return '';
    if (seconds <= 0) return '0s';

    let minStep = Infinity;
    if (Array.isArray(scaleTicks) && scaleTicks.length >= 2) {
        for (let i = 1; i < scaleTicks.length; i++) {
            const prev = Number(scaleTicks[i - 1]?.value);
            const curr = Number(scaleTicks[i]?.value);
            const diff = Math.abs(curr - prev);
            if (Number.isFinite(diff) && diff > 1e-9 && diff < minStep) {
                minStep = diff;
            }
        }
    }

    if (seconds < 60) {
        if (Math.abs(seconds - Math.round(seconds)) < 1e-6) {
            return `${Math.round(seconds)}s`;
        }
        const decimals = minStep < 0.1 ? 2 : 1;
        return `${Number(seconds.toFixed(decimals))}s`;
    }
    if (seconds < 3600) {
        const wholeMinutes = Math.floor(seconds / 60);
        const remSec = Math.round(seconds % 60);
        if (minStep < 60 && remSec > 0 && remSec < 60) {
            return `${wholeMinutes}m ${remSec}s`;
        }
        return `${Math.round(seconds / 60)}m`;
    }
    const h = seconds / 3600;
    return `${Number.isInteger(h) ? h : Number(h.toFixed(1))}h`;
}

function buildDurationTickCallback() {
    return (v: any, index?: number, ticks?: Array<{value?: number}>) => {
        const num = Number(v);
        const label = formatDurationAxisTick(num, ticks);
        if (typeof index === 'number' && index > 0 && Array.isArray(ticks)) {
            const prevLabel = formatDurationAxisTick(Number(ticks[index - 1]?.value), ticks);
            if (label === prevLabel) return '';
        }
        return label;
    };
}

function binLabel(bins: number[], index: number): string {
    const lo = index === 0 ? 0 : bins[index - 1];
    const hi = bins[index];
    if (!Number.isFinite(hi)) return `> ${shortDuration(lo)}`;
    if (lo === 0) return `< ${shortDuration(hi)}`;
    return `${shortDuration(lo)}–${shortDuration(hi)}`;
}

function chromeFor(theme: Theme) {
    const chartPalette = getOscarChartPalette(theme.palette.mode);
    return {
        tick: chartPalette.mutedText,
        grid: chartPalette.grid,
        legend: chartPalette.text,
        border: chartPalette.border,
        tooltipBg: chartPalette.tooltipBg,
        tooltipTitle: chartPalette.tooltipTitle,
        tooltipBody: chartPalette.tooltipBody,
        tooltipBorder: chartPalette.tooltipBorder,
        occupancy: theme.palette.info.main,
        alarm: theme.palette.error.main,
        rate: theme.palette.warning.main,
        neutral: theme.palette.primary.main,
    };
}

function baseOptions(theme: Theme) {
    const c = chromeFor(theme);
    return {
        animation: false as const,
        responsive: true,
        maintainAspectRatio: false,
        color: c.legend,
        interaction: {mode: 'index' as const, intersect: false},
        plugins: {
            legend: {display: true, position: 'bottom' as const, labels: {color: c.legend, boxWidth: 12}},
            tooltip: {
                enabled: true,
                backgroundColor: c.tooltipBg,
                titleColor: c.tooltipTitle,
                bodyColor: c.tooltipBody,
                borderColor: c.tooltipBorder,
                borderWidth: 1,
            },
        },
    };
}

function axis(theme: Theme, extra: any = {}) {
    const c = chromeFor(theme);
    const {ticks, grid, title, ...rest} = extra;
    return {
        ...rest,
        ticks: {color: c.tick, ...(ticks ?? {})},
        grid: {color: c.grid, ...(grid ?? {})},
        border: {color: c.border},
        ...(title ? {title: {display: true, color: c.legend, ...title}} : {}),
    };
}

export function buildRateTrendSpec(
    snapshot: AlarmStatsSnapshot,
    config: AlarmStatsWidgetConfig,
    theme: Theme,
    t: Translate,
): any {
    const c = chromeFor(theme);
    const showOcc = config.showOccupancies ?? true;
    const showAlarms = config.showAlarms ?? true;
    const fill = (config.trendStyle ?? 'area') === 'area';

    const labels = snapshot.buckets.map((b) => bucketLabel(b.t, snapshot.bucketMs));

    const datasets: any[] = [];
    if (showOcc) {
        datasets.push({
            type: 'line',
            label: t('occupancies'),
            data: snapshot.buckets.map((b) => b.occupancies),
            borderColor: c.occupancy,
            backgroundColor: alpha(c.occupancy, 0.25),
            fill,
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.25,
        });
    }
    if (showAlarms) {
        datasets.push({
            type: 'line',
            label: t('alarms'),
            data: snapshot.buckets.map((b) => b.alarms),
            borderColor: c.alarm,
            backgroundColor: alpha(c.alarm, 0.25),
            fill,
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.25,
        });
    }
    return {
        type: 'bar',
        data: {labels, datasets},
        options: {
            ...baseOptions(theme),
            scales: {
                x: axis(theme, {ticks: {maxTicksLimit: 8, maxRotation: 0, autoSkip: true}}),
                y: axis(theme, {beginAtZero: true, title: {text: t('count')}}),
            },
        },
    };
}

export function buildAlarmRateSpec(snapshot: AlarmStatsSnapshot, theme: Theme, t: Translate): any {
    const c = chromeFor(theme);
    return {
        type: 'line',
        data: {
            labels: snapshot.buckets.map((b) => bucketLabel(b.t, snapshot.bucketMs)),
            datasets: [{
                label: t('alarmRatePct'),
                data: snapshot.buckets.map((b) => (b.occupancies > 0 ? (b.alarms / b.occupancies) * 100 : null)),
                borderColor: c.rate,
                backgroundColor: alpha(c.rate, 0.2),
                borderWidth: 2,
                pointRadius: 0,
                spanGaps: true,
                tension: 0.25,
                fill: true,
            }],
        },
        options: {
            ...baseOptions(theme),
            plugins: {...baseOptions(theme).plugins, legend: {display: false}},
            scales: {
                x: axis(theme, {ticks: {maxTicksLimit: 8, maxRotation: 0, autoSkip: true}}),
                y: axis(theme, {
                    beginAtZero: true,
                    title: {text: t('alarmRatePct')},
                    ticks: {callback: (v: any) => `${v}%`},
                }),
            },
        },
    };
}

export function buildAdjHistogramSpec(snapshot: AlarmStatsSnapshot, theme: Theme, t: Translate): any {
    const c = chromeFor(theme);
    const bins = ADJ_DEFAULT_BINS;
    const counts = new Array(bins.length).fill(0);

    for (const seconds of snapshot.adjSamplesSec) {
        const idx = bins.findIndex((upper) => seconds < upper);
        counts[idx >= 0 ? idx : bins.length - 1]++;
    }

    return {
        type: 'bar',
        data: {
            labels: bins.map((_, i) => binLabel(bins, i)),
            datasets: [{
                label: t('adjudications'),
                data: counts,
                backgroundColor: alpha(c.neutral, 0.6),
                borderColor: c.neutral,
                borderWidth: 1,
            }],
        },
        options: {
            ...baseOptions(theme),
            plugins: {...baseOptions(theme).plugins, legend: {display: false}},
            scales: {
                x: axis(theme, {
                    ticks: {autoSkip: false, maxRotation: 45, minRotation: 0},
                    title: {text: t('timeToAdjudicate')},
                }),
                y: axis(theme, {beginAtZero: true, title: {text: t('adjudications')}}),
            },
        },
    };
}

export function buildAdjTrendSpec(snapshot: AlarmStatsSnapshot, theme: Theme, t: Translate): any {
    const c = chromeFor(theme);
    return {
        type: 'line',
        data: {
            labels: snapshot.buckets.map((b) => bucketLabel(b.t, snapshot.bucketMs)),
            datasets: [{
                label: t('meanAdjTime'),
                data: snapshot.buckets.map((b) => (b.adjSecondsCount > 0 ? b.adjSecondsSum / b.adjSecondsCount : null)),
                borderColor: c.rate,
                backgroundColor: alpha(c.rate, 0.2),
                borderWidth: 2,
                pointRadius: 0,
                spanGaps: true,
                tension: 0.25,
                fill: true,
            }],
        },
        options: {
            ...baseOptions(theme),
            scales: {
                x: axis(theme, {ticks: {maxTicksLimit: 8, maxRotation: 0, autoSkip: true}}),
                y: axis(theme, {
                    beginAtZero: true,
                    ticks: {
                        maxTicksLimit: 6,
                        callback: buildDurationTickCallback(),
                    },
                }),
            },
        },
    };
}

export function laneMetricValue(row: {
    occupancies: number;
    alarms: number;
    adjudicated: number;
    adjSecondsSum: number;
    adjSecondsCount: number;
}, metric: LaneCompareMetric): number {
    switch (metric) {
        case 'occupancies':
            return row.occupancies;
        case 'alarms':
            return row.alarms;
        case 'alarmRate':
            return row.occupancies > 0 ? (row.alarms / row.occupancies) * 100 : 0;
        case 'adjudicatedPct':
            return row.occupancies > 0 ? (row.adjudicated / row.occupancies) * 100 : 0;
        case 'meanAdjTime':
            return row.adjSecondsCount > 0 ? row.adjSecondsSum / row.adjSecondsCount : 0;
        default:
            return 0;
    }
}

const PERCENT_METRICS: LaneCompareMetric[] = ['alarmRate', 'adjudicatedPct'];

export function buildLaneComparisonSpec(
    snapshot: AlarmStatsSnapshot,
    config: AlarmStatsWidgetConfig,
    theme: Theme,
    t: Translate,
): any {
    const c = chromeFor(theme);
    const metric = config.laneCompareMetric ?? 'alarmRate';
    const topN = config.laneCompareTopN ?? 15;
    const isPercent = PERCENT_METRICS.includes(metric);
    const isDuration = metric === 'meanAdjTime';

    const rows = [...snapshot.byLane]
        .map((r) => ({label: r.laneId, value: laneMetricValue(r, metric)}))
        .sort((a, b) => b.value - a.value)
        .slice(0, Math.max(1, topN));

    const tickCallback = isPercent
        ? (v: any) => `${Number(v).toFixed(0)}%`
        : isDuration
            ? buildDurationTickCallback()
            : undefined;

    return {
        type: 'bar',
        data: {
            labels: rows.map((r) => r.label),
            datasets: [{
                label: t(`laneMetric_${metric}`),
                data: rows.map((r) => r.value),
                backgroundColor: alpha(metric === 'occupancies' ? c.occupancy : c.alarm, 0.6),
                borderColor: metric === 'occupancies' ? c.occupancy : c.alarm,
                borderWidth: 1,
            }],
        },
        options: {
            ...baseOptions(theme),
            indexAxis: 'y' as const,
            plugins: {
                ...baseOptions(theme).plugins,
                legend: {display: false},
                tooltip: {
                    callbacks: {
                        label: (ctx: any) => (isDuration
                            ? formatDuration(ctx.parsed.x)
                            : isPercent
                                ? `${Number(ctx.parsed.x).toFixed(1)}%`
                                : String(ctx.parsed.x)),
                    },
                },
            },
            scales: {
                x: axis(theme, {beginAtZero: true, ticks: tickCallback ? {callback: tickCallback} : {}}),
                y: axis(theme, {grid: {display: false}}),
            },
        },
    };
}

export function buildLaneStackSpec(
    snapshot: AlarmStatsSnapshot,
    config: AlarmStatsWidgetConfig,
    theme: Theme,
    t: Translate,
): any {
    const metric = config.laneStackMetric ?? 'alarms';
    const topN = Math.min(Math.max(1, config.laneStackTopN ?? MAX_LANE_SERIES), MAX_LANE_SERIES);
    const surface = theme.palette.background.paper;

    const seriesOf = (s: { occupancies: number[]; alarms: number[] }) =>
        (metric === 'occupancies' ? s.occupancies : s.alarms);

    const colorMap = buildLaneColorMap(
        snapshot.laneSeries.map((s) => s.laneId),
        theme.palette.mode === 'dark' ? 'dark' : 'light',
    );

    const ranked = [...snapshot.laneSeries]
        .map((s) => ({s, total: seriesOf(s).reduce((a, b) => a + b, 0)}))
        .filter((r) => r.total > 0)
        .sort((a, b) => b.total - a.total);

    const shown = ranked.slice(0, topN);
    const rest = ranked.slice(topN);

    const datasets: any[] = shown.map(({s}) => ({
        label: s.laneId,
        data: seriesOf(s),
        backgroundColor: colorMap.get(s.laneId),
        borderColor: surface,
        borderWidth: {top: 2, right: 0, bottom: 0, left: 0},
        stack: 'lanes',
    }));

    if (rest.length > 0) {
        const merged = new Array(snapshot.buckets.length).fill(0);
        for (const {s} of rest) {
            const vals = seriesOf(s);
            for (let i = 0; i < merged.length; i++) merged[i] += vals[i] ?? 0;
        }
        datasets.push({
            label: `${t('otherLanes')} (${rest.length})`,
            data: merged,
            backgroundColor: OTHER_COLOR,
            borderColor: surface,
            borderWidth: {top: 2, right: 0, bottom: 0, left: 0},
            stack: 'lanes',
        });
    }

    return {
        type: 'bar',
        data: {labels: snapshot.buckets.map((b) => bucketLabel(b.t, snapshot.bucketMs)), datasets},
        options: {
            ...baseOptions(theme),
            scales: {
                x: axis(theme, {stacked: true, ticks: {maxTicksLimit: 8, maxRotation: 0, autoSkip: true}}),
                y: axis(theme, {
                    stacked: true,
                    beginAtZero: true,
                    title: {text: metric === 'occupancies' ? t('occupancies') : t('alarms')},
                }),
            },
        },
    };
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function buildTimeProfileSpec(
    snapshot: AlarmStatsSnapshot,
    config: AlarmStatsWidgetConfig,
    theme: Theme,
    t: Translate,
): any {
    const c = chromeFor(theme);
    const axisMode = config.profileAxis ?? 'hourOfDay';
    const normalize = config.profileNormalize ?? true;
    const surface = theme.palette.background.paper;
    const locale = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';

    const binCount = axisMode === 'hourOfDay' ? 24 : 7;
    const occ = new Array(binCount).fill(0);
    const alm = new Array(binCount).fill(0);
    const bucketsIn = new Array(binCount).fill(0);

    for (const b of snapshot.buckets) {
        const d = new Date(b.t);
        const idx = axisMode === 'hourOfDay' ? d.getHours() : WEEKDAY_ORDER.indexOf(d.getDay());
        if (idx < 0) continue;
        occ[idx] += b.occupancies;
        alm[idx] += b.alarms;
        bucketsIn[idx]++;
    }

    const msPerOccurrence = axisMode === 'hourOfDay' ? 3_600_000 : 86_400_000;
    const bucketsPerOccurrence = Math.max(1, msPerOccurrence / snapshot.bucketMs);
    const scale = (v: number, i: number): number | null => {
        if (bucketsIn[i] === 0) return null;
        if (!normalize) return v;
        return v / (bucketsIn[i] / bucketsPerOccurrence);
    };

    const labels = axisMode === 'hourOfDay'
        ? Array.from({length: 24}, (_, h) =>
            new Intl.DateTimeFormat(locale, {hour: 'numeric'}).format(new Date(2026, 0, 1, h)))
        : WEEKDAY_ORDER.map((wd) =>
            new Intl.DateTimeFormat(locale, {weekday: 'short'}).format(new Date(2026, 0, 4 + wd)));

    const round = (v: number | null) => (v == null ? null : (normalize ? Math.round(v * 10) / 10 : v));
    const occData = occ.map((v, i) => round(scale(v, i)));
    const almData = alm.map((v, i) => round(scale(v, i)));
    const hasUncovered = occData.some((v) => v === null);

    return {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    label: t('occupancies'),
                    data: occData,
                    backgroundColor: c.occupancy,
                    borderColor: surface,
                    borderWidth: {top: 0, right: 2, bottom: 0, left: 2},
                },
                {
                    label: t('alarms'),
                    data: almData,
                    backgroundColor: c.alarm,
                    borderColor: surface,
                    borderWidth: {top: 0, right: 2, bottom: 0, left: 2},
                },
            ],
        },
        options: {
            ...baseOptions(theme),
            plugins: {
                ...baseOptions(theme).plugins,
                ...(hasUncovered ? {
                    subtitle: {
                        display: true,
                        text: t('profileNoCoverage'),
                        color: c.tick,
                        font: {size: 11},
                        padding: {top: 2, bottom: 6},
                    },
                } : {}),
            },
            scales: {
                x: axis(theme, {
                    ticks: {autoSkip: true, maxRotation: 0},
                    title: {text: axisMode === 'hourOfDay' ? t('hourOfDay') : t('dayOfWeek')},
                }),
                y: axis(theme, {
                    beginAtZero: true,
                    title: {
                        text: normalize
                            ? (axisMode === 'hourOfDay' ? t('avgPerHour') : t('avgPerDay'))
                            : t('count'),
                    },
                }),
            },
        },
    };
}

export {bucketLabel, binLabel};
