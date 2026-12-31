"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext, useMemo, useState} from "react";
import {
    Box,
    Link as MuiLink,
    Paper,
    Stack,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import GridViewRounded from "@mui/icons-material/GridViewRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import type {
    FleetHealthMatrix,
    FleetMatrixDailyState,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    classifyDiagnosticTarget,
    formatTargetLabel,
} from "@/lib/data/oscar/diagnosticsI18n";

export interface FleetHealthMatrixHeatmapProps {
    matrix: FleetHealthMatrix | null | undefined;
    /** Optional callback to jump straight to Maintenance Issues filtered to a lane. */
    onSelectLaneIssues?: (laneName: string) => void;
}

const STATE_SYMBOLS: Record<FleetMatrixDailyState, string> = {
    OK: "·",
    ADVISORY: "i",
    MAINTENANCE: "!",
    CRITICAL: "×",
    OFFLINE: "–",
    UNKNOWN: "",
};

function getStateColors(state: FleetMatrixDailyState, isDark: boolean): {bg: string; fg: string; border: string} {
    switch (state) {
        case "OK":
            return isDark
                ? {bg: "#1b5e20", fg: "#c8e6c9", border: "#2e7d32"}
                : {bg: "#c8e6c9", fg: "#1b5e20", border: "#81c784"};
        case "ADVISORY":
            return isDark
                ? {bg: "#01579b", fg: "#b3e5fc", border: "#0288d1"}
                : {bg: "#bbdefb", fg: "#0d47a1", border: "#64b5f6"};
        case "MAINTENANCE":
            return isDark
                ? {bg: "#e65100", fg: "#ffe0b2", border: "#fb8c00"}
                : {bg: "#ffe0b2", fg: "#bf360c", border: "#ffb74d"};
        case "CRITICAL":
            return isDark
                ? {bg: "#b71c1c", fg: "#ffcdd2", border: "#ef5350"}
                : {bg: "#ffcdd2", fg: "#b71c1c", border: "#e57373"};
        case "OFFLINE":
            return isDark
                ? {bg: "#455a64", fg: "#eceff1", border: "#78909c"}
                : {bg: "#cfd8dc", fg: "#263238", border: "#90a4ae"};
        default:
            return isDark
                ? {bg: "rgba(255,255,255,0.06)", fg: "rgba(255,255,255,0.5)", border: "rgba(255,255,255,0.12)"}
                : {bg: "rgba(0,0,0,0.04)", fg: "rgba(0,0,0,0.45)", border: "rgba(0,0,0,0.12)"};
    }
}

export default function FleetHealthMatrixHeatmap({
    matrix,
    onSelectLaneIssues,
}: FleetHealthMatrixHeatmapProps) {
    const {t} = useLanguage();
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);

    const [daySpan, setDaySpan] = useState<14 | 30>(14);

    const days = matrix?.days ?? [];
    const rows = matrix?.rows ?? [];

    const visibleDays = useMemo(() => {
        if (days.length <= daySpan) {
            return days;
        }
        return days.slice(days.length - daySpan);
    }, [days, daySpan]);

    const offset = Math.max(0, days.length - visibleDays.length);

    const rowBreakdown = useMemo(() => {
        let lanes = 0;
        let mobile = 0;
        let hosts = 0;
        for (const row of rows) {
            const dest = classifyDiagnosticTarget({
                targetUid: row.targetUid,
                targetLabel: row.label,
                domain: row.domain,
                equipmentFamily: row.equipmentFamily,
            });
            if (dest === "lane") lanes += 1;
            else if (dest === "fleet") mobile += 1;
            else if (dest === "infrastructure") hosts += 1;
            else lanes += 1;
        }
        return {lanes, mobile, hosts};
    }, [rows]);

    const matrixSubtitle = useMemo(() => {
        if (rowBreakdown.mobile === 0 && rowBreakdown.hosts === 0) {
            return t("diagFleetMatrixSubtitle", {lanes: rowBreakdown.lanes, days: visibleDays.length});
        }
        const parts: string[] = [];
        if (rowBreakdown.lanes > 0) {
            parts.push(t("healthPostureFleetLanes", {count: rowBreakdown.lanes}));
        }
        if (rowBreakdown.mobile > 0) {
            parts.push(t("healthPostureFleetMobile", {count: rowBreakdown.mobile}));
        }
        if (rowBreakdown.hosts > 0) {
            parts.push(t("healthPostureFleetHost", {count: rowBreakdown.hosts}));
        }
        return t("diagFleetMatrixSubtitleBreakdown", {
            summary: parts.join(" · "),
            days: visibleDays.length,
        });
    }, [rowBreakdown, t, visibleDays.length]);

    if (rows.length === 0 || visibleDays.length === 0) {
        return null;
    }

    const stateLabel = (state: FleetMatrixDailyState): string => {
        switch (state) {
            case "OK":
                return t("diagStateNominal");
            case "ADVISORY":
                return t("diagSeverityAdvisory");
            case "MAINTENANCE":
                return t("diagSeverityMaintenance");
            case "CRITICAL":
                return t("diagSeverityCritical");
            case "OFFLINE":
                return t("offline");
            default:
                return t("unknown");
        }
    };

    const buildLaneHref = (label: string) => {
        const base = scopedHref("/lane-view");
        const separator = base.includes("?") ? "&" : "?";
        return `${base}${separator}name=${encodeURIComponent(label)}`;
    };

    const legendStates: FleetMatrixDailyState[] = ["OK", "ADVISORY", "MAINTENANCE", "CRITICAL", "OFFLINE"];

    return (
        <Paper variant="outlined" data-testid="fleet-health-matrix" sx={{p: 1.75}}>
            <Stack spacing={1.25}>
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
                        <GridViewRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Box>
                            <Typography variant="subtitle1" component="h3" sx={{
                                fontWeight: 700
                            }}>
                                {t("diagFleetMatrixTitle")}
                            </Typography>
                            <Typography
                                variant="caption"
                                data-testid="fleet-health-matrix-subtitle"
                                sx={{
                                    color: "text.secondary"
                                }}>
                                {matrixSubtitle}
                            </Typography>
                        </Box>
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            {legendStates.map((st) => {
                                const colors = getStateColors(st, isDark);
                                return (
                                    <Stack key={st} direction="row" spacing={0.5} sx={{
                                        alignItems: "center"
                                    }}>
                                        <Box
                                            component="span"
                                            aria-hidden="true"
                                            sx={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                justifyContent: "center",
                                                width: 14,
                                                height: 14,
                                                borderRadius: 0.5,
                                                bgcolor: colors.bg,
                                                color: colors.fg,
                                                border: "1px solid",
                                                borderColor: colors.border,
                                                fontSize: "0.65rem",
                                                fontWeight: 700,
                                                lineHeight: 1,
                                            }}
                                        >
                                            {STATE_SYMBOLS[st]}
                                        </Box>
                                        <Typography variant="caption" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {stateLabel(st)}
                                        </Typography>
                                    </Stack>
                                );
                            })}
                        </Stack>

                        {days.length > 14 && (
                            <ToggleButtonGroup
                                size="small"
                                exclusive
                                value={daySpan}
                                aria-label={t("diagFleetMatrixSpanLabel")}
                                onChange={(_e, val) => {
                                    if (val === 14 || val === 30) {
                                        setDaySpan(val);
                                    }
                                }}
                            >
                                <ToggleButton value={14} sx={{py: 0.25, px: 1, textTransform: "none"}}>
                                    14d
                                </ToggleButton>
                                <ToggleButton value={30} sx={{py: 0.25, px: 1, textTransform: "none"}}>
                                    30d
                                </ToggleButton>
                            </ToggleButtonGroup>
                        )}
                    </Stack>
                </Stack>

                <Box sx={{overflowX: "auto", maxInlineSize: "100%"}}>
                    <Box
                        component="table"
                        aria-label={t("diagFleetMatrixTitle")}
                        sx={{
                            borderCollapse: "separate",
                            borderSpacing: "3px",
                            width: "100%",
                            minWidth: Math.max(460, 140 + visibleDays.length * 22),
                        }}
                    >
                        <thead>
                            <tr>
                                <Box
                                    component="th"
                                    scope="col"
                                    sx={{
                                        textAlign: "left",
                                        fontSize: "0.75rem",
                                        fontWeight: 600,
                                        color: "text.secondary",
                                        pr: 1,
                                        whiteSpace: "nowrap",
                                        width: 140,
                                    }}
                                >
                                    {t("lane")}
                                </Box>
                                {visibleDays.map((day, idx) => {
                                    const showLabel = idx === 0
                                        || idx === visibleDays.length - 1
                                        || idx % Math.max(1, Math.floor(visibleDays.length / 5)) === 0;
                                    const shortDay = day.length >= 10 ? day.slice(5) : day;
                                    return (
                                        <Box
                                            key={day}
                                            component="th"
                                            scope="col"
                                            sx={{
                                                fontSize: "0.65rem",
                                                fontWeight: 500,
                                                color: "text.secondary",
                                                textAlign: "center",
                                                p: 0,
                                                whiteSpace: "nowrap",
                                            }}
                                            title={day}
                                        >
                                            {showLabel ? shortDay : ""}
                                        </Box>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => {
                                const rowStates = row.dailyStates.slice(offset, offset + visibleDays.length);
                                const rowDisplayLabel = formatTargetLabel(row.targetUid, row.label, t);
                                const rowDest = classifyDiagnosticTarget({
                                    targetUid: row.targetUid,
                                    targetLabel: row.label,
                                    domain: row.domain,
                                    equipmentFamily: row.equipmentFamily,
                                });
                                const rowHref = rowDest === "lane"
                                    ? buildLaneHref(row.label)
                                    : rowDest === "infrastructure"
                                        ? scopedHref("/health?tab=infrastructure")
                                        : null;
                                return (
                                    <tr key={row.targetUid}>
                                        <Box
                                            component="th"
                                            scope="row"
                                            sx={{
                                                textAlign: "left",
                                                fontSize: "0.8rem",
                                                fontWeight: 600,
                                                pr: 1,
                                                whiteSpace: "nowrap",
                                            }}
                                        >
                                            {rowHref ? (
                                                <MuiLink
                                                    href={rowHref}
                                                    underline="hover"
                                                    color="inherit"
                                                >
                                                    {rowDisplayLabel}
                                                </MuiLink>
                                            ) : (
                                                rowDisplayLabel
                                            )}
                                        </Box>
                                        {visibleDays.map((day, dayIdx) => {
                                            const cellState = (rowStates[dayIdx] ?? "UNKNOWN") as FleetMatrixDailyState;
                                            const colors = getStateColors(cellState, isDark);
                                            const isClickableIssueCell = Boolean(
                                                onSelectLaneIssues
                                                && (cellState === "ADVISORY" || cellState === "MAINTENANCE" || cellState === "CRITICAL"),
                                            );
                                            const tip = isClickableIssueCell
                                                ? `${rowDisplayLabel} · ${day} · ${stateLabel(cellState)} — ${t("diagFleetMatrixOpenLaneIssues", {lane: rowDisplayLabel})}`
                                                : `${rowDisplayLabel} · ${day} · ${stateLabel(cellState)}`;
                                            return (
                                                <Box component="td" key={`${row.targetUid}-${day}`} sx={{p: 0}}>
                                                    <Tooltip title={tip} arrow>
                                                        {isClickableIssueCell ? (
                                                            <Box
                                                                component="button"
                                                                type="button"
                                                                aria-label={tip}
                                                                data-testid={`fleet-matrix-cell-${row.label}-${day}`}
                                                                onClick={() => onSelectLaneIssues?.(row.label)}
                                                                sx={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                    width: "100%",
                                                                    height: 18,
                                                                    minWidth: 16,
                                                                    p: 0,
                                                                    cursor: "pointer",
                                                                    borderRadius: 0.5,
                                                                    bgcolor: colors.bg,
                                                                    color: colors.fg,
                                                                    border: "1px solid",
                                                                    borderColor: colors.border,
                                                                    fontSize: "0.68rem",
                                                                    fontWeight: 700,
                                                                    lineHeight: 1,
                                                                    userSelect: "none",
                                                                    "&:focus-visible": {
                                                                        outline: "2px solid",
                                                                        outlineColor: "primary.main",
                                                                        outlineOffset: "1px",
                                                                    },
                                                                    "@media (forced-colors: active)": {
                                                                        border: "1px solid CanvasText",
                                                                    },
                                                                }}
                                                            >
                                                                {STATE_SYMBOLS[cellState]}
                                                            </Box>
                                                        ) : (
                                                            <Box
                                                                role="img"
                                                                aria-label={tip}
                                                                sx={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                    height: 18,
                                                                    minWidth: 16,
                                                                    borderRadius: 0.5,
                                                                    bgcolor: colors.bg,
                                                                    color: colors.fg,
                                                                    border: "1px solid",
                                                                    borderColor: colors.border,
                                                                    fontSize: "0.68rem",
                                                                    fontWeight: 700,
                                                                    lineHeight: 1,
                                                                    userSelect: "none",
                                                                    "@media (forced-colors: active)": {
                                                                        border: "1px solid CanvasText",
                                                                    },
                                                                }}
                                                            >
                                                                {STATE_SYMBOLS[cellState]}
                                                            </Box>
                                                        )}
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
        </Paper>
    );
}
