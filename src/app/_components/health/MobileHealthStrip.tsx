"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext} from "react";
import {
    Box,
    Chip,
    Grid,
    Link as MuiLink,
    Paper,
    Stack,
    Typography,
    useTheme,
} from "@mui/material";
import BatteryChargingFullRounded from "@mui/icons-material/BatteryChargingFullRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ErrorRounded from "@mui/icons-material/ErrorRounded";
import GpsFixedRounded from "@mui/icons-material/GpsFixedRounded";
import InfoRounded from "@mui/icons-material/InfoRounded";
import SmartphoneRounded from "@mui/icons-material/SmartphoneRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import type {MobileUnitHealthSummary} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface MobileHealthStripProps {
    units: MobileUnitHealthSummary[];
}

function RuntimeSparkline({
    values,
    label,
    strokeColor,
}: {
    values: number[];
    label: string;
    strokeColor: string;
}) {
    if (values.length < 2) {
        return null;
    }
    const width = 120;
    const height = 30;
    const pad = 3;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(1, max - min);

    const points = values
        .map((v, idx) => {
            const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
            const y = height - pad - ((v - min) / span) * (height - pad * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ");

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={label}
            style={{display: "block", overflow: "visible"}}
        >
            <title>{label}</title>
            <polyline
                fill="none"
                stroke={strokeColor}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
            />
        </svg>
    );
}

function formatFirmwareSuffix(raw: string | null | undefined): string {
    const trimmed = raw?.trim() ?? "";
    if (!trimmed || /^(unknown|n\/a|none|null|-)$/i.test(trimmed)) {
        return "";
    }
    return /^v\d/i.test(trimmed) ? ` · ${trimmed}` : ` · v${trimmed}`;
}

export default function MobileHealthStrip({units}: MobileHealthStripProps) {
    const {t} = useLanguage();
    const theme = useTheme();
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);

    if (!units || units.length === 0) {
        return null;
    }

    const buildLaneHref = (label: string) => {
        const base = scopedHref("/lane-view");
        const separator = base.includes("?") ? "&" : "?";
        return `${base}${separator}name=${encodeURIComponent(label)}`;
    };

    const statusBadge = (status: string) => {
        const upper = String(status).toUpperCase();
        if (upper === "CRITICAL") {
            return {color: "error" as const, icon: <ErrorRounded fontSize="small" aria-hidden="true"/>, label: t("diagSeverityCritical")};
        }
        if (upper === "MAINTENANCE") {
            return {color: "warning" as const, icon: <WarningAmberRounded fontSize="small" aria-hidden="true"/>, label: t("diagSeverityMaintenance")};
        }
        if (upper === "ADVISORY") {
            return {color: "info" as const, icon: <InfoRounded fontSize="small" aria-hidden="true"/>, label: t("diagSeverityAdvisory")};
        }
        return {color: "success" as const, icon: <CheckCircleRounded fontSize="small" aria-hidden="true"/>, label: t("diagStateNominal")};
    };

    return (
        <Paper variant="outlined" data-testid="mobile-health-strip" sx={{p: 1.75}}>
            <Stack spacing={1.25}>
                <Stack direction="row" spacing={1} sx={{
                    alignItems: "center"
                }}>
                    <SmartphoneRounded fontSize="small" color="primary" aria-hidden="true"/>
                    <Typography variant="subtitle1" component="h3" sx={{
                        fontWeight: 700
                    }}>
                        {t("diagMobileHealthTitle")}
                    </Typography>
                    <Chip size="small" variant="outlined" label={units.length}/>
                </Stack>

                <Grid container spacing={1.5}>
                    {units.map((unit) => {
                        const badge = statusBadge(unit.status);
                        const runtimeStr = typeof unit.estimatedFullRuntimeMin === "number"
                            ? `${Math.round(unit.estimatedFullRuntimeMin)} ${t("upsRuntimeMinutesShort")}`
                            : "—";
                        const decayStr = typeof unit.batteryDecayMinPer30d === "number"
                            ? `${unit.batteryDecayMinPer30d >= 0 ? "+" : ""}${unit.batteryDecayMinPer30d.toFixed(1)} ${t("diagMinPer30d")}`
                            : null;
                        const stabStr = typeof unit.coldStartStabP50Sec === "number" || typeof unit.coldStartStabP95Sec === "number"
                            ? `${unit.coldStartStabP50Sec != null ? `${Math.round(unit.coldStartStabP50Sec)}s` : "—"} / ${unit.coldStartStabP95Sec != null ? `${Math.round(unit.coldStartStabP95Sec)}s` : "—"}`
                            : "—";
                        const k40Str = typeof unit.k40PeakDriftPct === "number"
                            ? `${unit.k40PeakDriftPct >= 0 ? "+" : ""}${unit.k40PeakDriftPct.toFixed(2)}%`
                            : "—";
                        const fwhmStr = typeof unit.energyResolutionFwhmPct === "number"
                            ? `${unit.energyResolutionFwhmPct.toFixed(1)}%`
                            : "—";
                        const rtcStr = typeof unit.rtcClockSkewMaxSec === "number"
                            ? `${unit.rtcClockSkewMaxSec.toFixed(1)}s`
                            : "—";
                        const gpsStr = typeof unit.gpsFixLossPct === "number"
                            ? `${unit.gpsFixLossPct.toFixed(1)}%`
                            : "—";
                        const strokeColor = badge.color === "error"
                            ? theme.palette.error.main
                            : badge.color === "warning"
                                ? theme.palette.warning.main
                                : theme.palette.primary.main;

                        return (
                            <Grid
                                key={unit.deviceUid}
                                size={{
                                    xs: 12,
                                    md: 6,
                                    lg: 4
                                }}>
                                <Paper
                                    variant="outlined"
                                    data-testid={`mobile-health-card-${unit.label}`}
                                    sx={{
                                        p: 1.5,
                                        height: "100%",
                                        borderColor: badge.color === "success" ? "divider" : `${badge.color}.main`,
                                    }}
                                >
                                    <Stack spacing={1}>
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{
                                                justifyContent: "space-between",
                                                alignItems: "flex-start"
                                            }}>
                                            <Box sx={{minInlineSize: 0}}>
                                                <MuiLink
                                                    href={buildLaneHref(unit.label)}
                                                    underline="hover"
                                                    color="inherit"
                                                    variant="subtitle2"
                                                    sx={{
                                                        fontWeight: 700
                                                    }}
                                                >
                                                    {unit.label}
                                                </MuiLink>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {unit.deviceModel}
                                                    {formatFirmwareSuffix(unit.firmwareVersion)}
                                                </Typography>
                                            </Box>
                                            <Chip
                                                size="small"
                                                color={badge.color}
                                                variant={badge.color === "success" ? "outlined" : "filled"}
                                                icon={badge.icon}
                                                label={badge.label}
                                                sx={{fontWeight: 600}}
                                            />
                                        </Stack>

                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{
                                                justifyContent: "space-between",
                                                alignItems: "center"
                                            }}>
                                            <Box>
                                                <Stack direction="row" spacing={0.5} sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <BatteryChargingFullRounded fontSize="small" color="action" aria-hidden="true"/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {t("diagMobileBatteryRuntime")}
                                                    </Typography>
                                                </Stack>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 700
                                                }}>
                                                    {runtimeStr}
                                                    {decayStr && (
                                                        <Typography
                                                            component="span"
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                ml: 0.75
                                                            }}>
                                                            ({decayStr})
                                                        </Typography>
                                                    )}
                                                </Typography>
                                            </Box>
                                            {Array.isArray(unit.runtimeSparkline) && unit.runtimeSparkline.length >= 2 && (
                                                <RuntimeSparkline
                                                    values={unit.runtimeSparkline}
                                                    label={t("diagMobileRuntimeSparklineAria", {label: unit.label})}
                                                    strokeColor={strokeColor}
                                                />
                                            )}
                                        </Stack>

                                        <Box
                                            component="dl"
                                            sx={{
                                                display: "grid",
                                                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                                gap: 0.75,
                                                m: 0,
                                                pt: 0.75,
                                                borderTop: "1px solid",
                                                borderColor: "divider",
                                            }}
                                        >
                                            <Box>
                                                <Typography component="dt" variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagMobileStabilizationP50P95")}
                                                </Typography>
                                                <Typography
                                                    component="dd"
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: 600,
                                                        m: 0
                                                    }}>
                                                    {stabStr}
                                                </Typography>
                                            </Box>
                                            <Box>
                                                <Typography component="dt" variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagMobileK40Fwhm")}
                                                </Typography>
                                                <Typography
                                                    component="dd"
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: 600,
                                                        m: 0
                                                    }}>
                                                    {`${k40Str} · ${fwhmStr}`}
                                                </Typography>
                                            </Box>
                                            <Box>
                                                <Typography component="dt" variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagMobileRtcSkew")}
                                                </Typography>
                                                <Typography
                                                    component="dd"
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: 600,
                                                        m: 0
                                                    }}>
                                                    {rtcStr}
                                                </Typography>
                                            </Box>
                                            <Box>
                                                <Stack direction="row" spacing={0.5} component="dt" sx={{
                                                    alignItems: "center"
                                                }}>
                                                    <GpsFixedRounded sx={{fontSize: 13}} color="action" aria-hidden="true"/>
                                                    <Typography variant="caption" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {t("diagMobileGpsLoss")}
                                                    </Typography>
                                                </Stack>
                                                <Typography
                                                    component="dd"
                                                    variant="body2"
                                                    sx={{
                                                        fontWeight: 600,
                                                        m: 0
                                                    }}>
                                                    {gpsStr}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    </Stack>
                                </Paper>
                            </Grid>
                        );
                    })}
                </Grid>
            </Stack>
        </Paper>
    );
}
