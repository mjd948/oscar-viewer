/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type { PaletteMode } from "@mui/material";

export interface OscarChartPalette {
    mode: PaletteMode;
    text: string;
    mutedText: string;
    grid: string;
    border: string;
    tooltipBg: string;
    tooltipTitle: string;
    tooltipBody: string;
    tooltipBorder: string;
}

export function getOscarChartPalette(mode: PaletteMode): OscarChartPalette {
    if (mode === "dark") {
        return {
            mode: "dark",
            text: "#e2e8f0",
            mutedText: "#cbd5e1",
            grid: "rgba(255, 255, 255, 0.14)",
            border: "rgba(255, 255, 255, 0.24)",
            tooltipBg: "rgba(15, 23, 42, 0.94)",
            tooltipTitle: "#f8fafc",
            tooltipBody: "#e2e8f0",
            tooltipBorder: "rgba(148, 163, 184, 0.35)",
        };
    }
    return {
        mode: "light",
        text: "#334155",
        mutedText: "#475569",
        grid: "rgba(15, 23, 42, 0.10)",
        border: "rgba(15, 23, 42, 0.18)",
        tooltipBg: "rgba(15, 23, 42, 0.92)",
        tooltipTitle: "#f8fafc",
        tooltipBody: "#e2e8f0",
        tooltipBorder: "rgba(15, 23, 42, 0.20)",
    };
}

/**
 * Applies theme-aware colors (title, legend, tooltips, and every scale's ticks,
 * title, grid, and border) to a Chart.js options object in-place without
 * cloning/spreading nested Chart.js v4 option proxies.
 */
export function applyChartThemeToOptions<T extends Record<string, any>>(
    options: T,
    mode: PaletteMode,
    extraScaleKeys?: string[],
): T {
    const palette = getOscarChartPalette(mode);
    const opts: Record<string, any> = options ?? {};
    opts.color = palette.text;
    opts.borderColor = palette.border;

    if (!opts.plugins || typeof opts.plugins !== "object") {
        opts.plugins = {};
    }
    if (opts.plugins.title && typeof opts.plugins.title === "object") {
        opts.plugins.title.color = palette.text;
    }
    if (!opts.plugins.legend || typeof opts.plugins.legend !== "object") {
        opts.plugins.legend = {};
    }
    if (!opts.plugins.legend.labels || typeof opts.plugins.legend.labels !== "object") {
        opts.plugins.legend.labels = {};
    }
    opts.plugins.legend.labels.color = palette.text;

    if (!opts.plugins.tooltip || typeof opts.plugins.tooltip !== "object") {
        opts.plugins.tooltip = {};
    }
    opts.plugins.tooltip.backgroundColor = palette.tooltipBg;
    opts.plugins.tooltip.titleColor = palette.tooltipTitle;
    opts.plugins.tooltip.bodyColor = palette.tooltipBody;
    opts.plugins.tooltip.borderColor = palette.tooltipBorder;
    opts.plugins.tooltip.borderWidth = 1;

    const scaleKeys = new Set<string>(
        opts.scales && typeof opts.scales === "object" ? Object.keys(opts.scales) : [],
    );
    if (extraScaleKeys) {
        for (const key of extraScaleKeys) {
            if (key) scaleKeys.add(key);
        }
    }

    if (scaleKeys.size > 0) {
        if (!opts.scales || typeof opts.scales !== "object") {
            opts.scales = {};
        }
        for (const scaleKey of scaleKeys) {
            if (!opts.scales[scaleKey] || typeof opts.scales[scaleKey] !== "object") {
                opts.scales[scaleKey] = {};
            }
            const scale = opts.scales[scaleKey];
            if (!scale.ticks || typeof scale.ticks !== "object") {
                scale.ticks = {};
            }
            scale.ticks.color = palette.mutedText;
            if (!scale.grid || typeof scale.grid !== "object") {
                scale.grid = {};
            }
            scale.grid.color = palette.grid;
            if (!scale.border || typeof scale.border !== "object") {
                scale.border = {};
            }
            scale.border.color = palette.border;
            if (scale.title && typeof scale.title === "object") {
                scale.title.color = palette.text;
            }
        }
    }

    return opts as T;
}

/**
 * Synchronizes a live Chart.js instance (or OSH ChartJsView exposing `.chart`)
 * with the active MUI palette mode and redraws immediately without tearing down
 * active data streams.
 */
export function syncChartInstanceTheme(
    chartOrView: any,
    mode: PaletteMode,
): void {
    const chart = chartOrView?.chart ?? chartOrView;
    const rawOptions = chart?.config?.options ?? chart?.options;
    if (!rawOptions || typeof rawOptions !== "object") return;
    const liveScaleKeys =
        chart?.scales && typeof chart.scales === "object"
            ? Object.keys(chart.scales)
            : undefined;
    applyChartThemeToOptions(rawOptions, mode, liveScaleKeys);
    try {
        chart.update("none");
    } catch {
        try {
            chart.update();
        } catch {
            // Ignore unmounted/destroyed canvas races
        }
    }
}
