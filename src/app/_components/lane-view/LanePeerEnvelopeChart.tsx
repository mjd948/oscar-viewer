"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useMemo, useState} from "react";
import {
    Box,
    Chip,
    FormControlLabel,
    Paper,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
    useTheme,
} from "@mui/material";
import BuildRounded from "@mui/icons-material/BuildRounded";
import TimelineRounded from "@mui/icons-material/TimelineRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {DETECTOR_COLORS} from "@/app/utils/ChartUtils";
import type {
    LaneTrendBucket,
    ServiceAnnotation,
    SitePeerRibbonBucket,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface LanePeerEnvelopeChartProps {
    laneLabel: string;
    peerMode: string;
    laneSeries: LaneTrendBucket[];
    sitePeerRibbon: SitePeerRibbonBucket[];
    serviceAnnotations: ServiceAnnotation[];
}

export default function LanePeerEnvelopeChart({
    laneLabel,
    peerMode,
    laneSeries,
    sitePeerRibbon,
    serviceAnnotations,
}: LanePeerEnvelopeChartProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const isDark = theme.palette.mode === "dark";
    const intlLocale = getIntlLocale(language);

    const [metric, setMetric] = useState<"gamma" | "neutron">("gamma");
    const [showPerChannel, setShowPerChannel] = useState(false);

    const hasNeutron = useMemo(
        () => laneSeries.some((b) => typeof b.neutronBgMean === "number" && Number.isFinite(b.neutronBgMean)),
        [laneSeries],
    );

    const maxChannels = useMemo(() => {
        let max = 0;
        for (const bucket of laneSeries) {
            const arr = metric === "gamma" ? bucket.gammaChannelMeans : bucket.neutronChannelMeans;
            if (Array.isArray(arr) && arr.length > max) {
                max = arr.length;
            }
        }
        return Math.min(max, 8);
    }, [laneSeries, metric]);

    const chartModel = useMemo(() => {
        const parsedLane = laneSeries
            .map((bucket) => ({
                ts: Date.parse(bucket.bucketHourUtc),
                rawTs: bucket.bucketHourUtc,
                val: metric === "gamma" ? bucket.gammaBgMean : bucket.neutronBgMean,
                channels: metric === "gamma" ? bucket.gammaChannelMeans : bucket.neutronChannelMeans,
            }))
            .filter((item) => Number.isFinite(item.ts))
            .sort((a, b) => a.ts - b.ts);

        const parsedRibbon = (metric === "gamma" ? sitePeerRibbon : [])
            .map((r) => ({
                ts: Date.parse(r.bucketHourUtc),
                p25: r.p25,
                p50: r.p50,
                p75: r.p75,
            }))
            .filter(
                (r) =>
                    Number.isFinite(r.ts)
                    && Number.isFinite(r.p25)
                    && Number.isFinite(r.p50)
                    && Number.isFinite(r.p75),
            )
            .sort((a, b) => a.ts - b.ts);

        if (parsedLane.length === 0) {
            return null;
        }

        const allTs = [
            ...parsedLane.map((p) => p.ts),
            ...parsedRibbon.map((r) => r.ts),
        ];
        const minTs = Math.min(...allTs);
        const maxTs = Math.max(...allTs);
        const tsSpan = Math.max(3_600_000, maxTs - minTs);

        const allVals: number[] = [];
        for (const p of parsedLane) {
            if (typeof p.val === "number" && Number.isFinite(p.val)) {
                allVals.push(p.val);
            }
            if (showPerChannel && Array.isArray(p.channels)) {
                for (const ch of p.channels) {
                    if (typeof ch === "number" && Number.isFinite(ch)) {
                        allVals.push(ch);
                    }
                }
            }
        }
        for (const r of parsedRibbon) {
            allVals.push(r.p25, r.p50, r.p75);
        }

        if (allVals.length === 0) {
            return null;
        }

        const rawMinY = Math.min(...allVals);
        const rawMaxY = Math.max(...allVals);
        const padY = Math.max(1, (rawMaxY - rawMinY) * 0.12);
        const minY = Math.max(0, rawMinY - padY);
        const maxY = rawMaxY + padY;
        const ySpan = Math.max(1e-6, maxY - minY);

        const width = 760;
        const height = 220;
        const margin = {top: 14, right: 16, bottom: 28, left: 52};
        const plotW = width - margin.left - margin.right;
        const plotH = height - margin.top - margin.bottom;

        const xFor = (ts: number) => margin.left + ((ts - minTs) / tsSpan) * plotW;
        const yFor = (val: number) => margin.top + plotH - ((val - minY) / ySpan) * plotH;

        const lanePoints = parsedLane
            .filter((p): p is typeof p & {val: number} => typeof p.val === "number" && Number.isFinite(p.val))
            .map((p) => `${xFor(p.ts).toFixed(1)},${yFor(p.val).toFixed(1)}`)
            .join(" ");

        const ribbonPolygon = parsedRibbon.length >= 2
            ? [
                ...parsedRibbon.map((r) => `${xFor(r.ts).toFixed(1)},${yFor(r.p75).toFixed(1)}`),
                ...parsedRibbon
                    .slice()
                    .reverse()
                    .map((r) => `${xFor(r.ts).toFixed(1)},${yFor(r.p25).toFixed(1)}`),
            ].join(" ")
            : "";

        const medianPoints = parsedRibbon.length >= 2
            ? parsedRibbon.map((r) => `${xFor(r.ts).toFixed(1)},${yFor(r.p50).toFixed(1)}`).join(" ")
            : "";

        const channelPolylines: Array<{idx: number; label: string; color: string; points: string}> = [];
        if (showPerChannel && maxChannels > 0) {
            const prefix = metric === "gamma" ? "g" : "n";
            for (let c = 0; c < maxChannels; c++) {
                const pts = parsedLane
                    .map((p) => {
                        const v = p.channels?.[c];
                        return typeof v === "number" && Number.isFinite(v)
                            ? `${xFor(p.ts).toFixed(1)},${yFor(v).toFixed(1)}`
                            : null;
                    })
                    .filter((item): item is string => item !== null)
                    .join(" ");
                if (pts) {
                    channelPolylines.push({
                        idx: c,
                        label: `${prefix}${c + 1}`,
                        color: DETECTOR_COLORS[c % DETECTOR_COLORS.length],
                        points: pts,
                    });
                }
            }
        }

        const annotationMarkers = (serviceAnnotations ?? [])
            .map((ann) => ({
                ann,
                ts: Date.parse(ann.serviceTimeUtc),
            }))
            .filter((item) => Number.isFinite(item.ts) && item.ts >= minTs - 86_400_000 && item.ts <= maxTs + 86_400_000)
            .map((item) => ({
                ...item,
                x: Math.min(margin.left + plotW, Math.max(margin.left, xFor(item.ts))),
            }));

        const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = minY + frac * ySpan;
            return {val, y: yFor(val)};
        });

        const xTickFracs = [0, 0.33, 0.66, 1];
        const xTicks = xTickFracs.map((frac) => {
            const ts = minTs + frac * tsSpan;
            return {
                x: xFor(ts),
                label: new Date(ts).toLocaleDateString(intlLocale, {month: "short", day: "numeric"}),
            };
        });

        return {
            width,
            height,
            margin,
            plotW,
            plotH,
            lanePoints,
            ribbonPolygon,
            medianPoints,
            channelPolylines,
            annotationMarkers,
            yTicks,
            xTicks,
        };
    }, [intlLocale, laneSeries, maxChannels, metric, serviceAnnotations, showPerChannel, sitePeerRibbon]);

    if (!chartModel) {
        return null;
    }

    const ribbonFill = isDark ? "rgba(33, 150, 243, 0.22)" : "rgba(25, 118, 210, 0.14)";
    const medianStroke = theme.palette.info.main;
    const laneStroke = metric === "gamma" ? theme.palette.error.main : theme.palette.primary.main;
    const gridStroke = theme.palette.divider;
    const axisColor = theme.palette.text.secondary;
    const markerStroke = theme.palette.secondary.main;

    const peerModeLabel = peerMode === "SELF_BASELINE"
        ? t("diagPeerModeSelfBaseline")
        : t("diagPeerModeSiteMedian");

    return (
        <Paper variant="outlined" data-testid="lane-peer-envelope-chart" sx={{p: 1.5}}>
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
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <TimelineRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Typography variant="subtitle2" component="h3" sx={{
                            fontWeight: 700
                        }}>
                            {t("diagPeerEnvelopeTitle")}
                        </Typography>
                        <Chip size="small" variant="outlined" label={peerModeLabel}/>
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {maxChannels > 0 && (
                            <FormControlLabel
                                control={
                                    <Switch
                                        size="small"
                                        checked={showPerChannel}
                                        onChange={(_e, checked) => setShowPerChannel(checked)}
                                        slotProps={{
                                            input: {"aria-label": t("diagShowPerChannelToggle")}
                                        }}
                                    />
                                }
                                label={
                                    <Typography variant="caption" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {metric === "gamma"
                                            ? t("diagShowPerChannelGamma")
                                            : t("diagShowPerChannelNeutron")}
                                    </Typography>
                                }
                                data-testid="lane-peer-channel-toggle"
                                sx={{mr: 0}}
                            />
                        )}

                        {hasNeutron && (
                            <ToggleButtonGroup
                                size="small"
                                exclusive
                                value={metric}
                                aria-label={t("diagBaselineMetricToggleAria")}
                                onChange={(_e, val) => {
                                    if (val === "gamma" || val === "neutron") {
                                        setMetric(val);
                                    }
                                }}
                            >
                                <ToggleButton value="gamma" sx={{py: 0.25, px: 1, textTransform: "none"}}>
                                    {t("gamma")}
                                </ToggleButton>
                                <ToggleButton value="neutron" sx={{py: 0.25, px: 1, textTransform: "none"}}>
                                    {t("neutron")}
                                </ToggleButton>
                            </ToggleButtonGroup>
                        )}
                    </Stack>
                </Stack>

                <Box sx={{width: "100%", minHeight: 220, overflowX: "auto"}}>
                    <svg
                        viewBox={`0 0 ${chartModel.width} ${chartModel.height}`}
                        width="100%"
                        height="220"
                        role="img"
                        aria-label={t("diagPeerEnvelopeAria", {lane: laneLabel})}
                        style={{display: "block", minWidth: 460}}
                    >
                        <title>{t("diagPeerEnvelopeAria", {lane: laneLabel})}</title>

                        {/* Horizontal grid lines & Y axis labels */}
                        {chartModel.yTicks.map((tick, idx) => (
                            <g key={idx}>
                                <line
                                    x1={chartModel.margin.left}
                                    x2={chartModel.margin.left + chartModel.plotW}
                                    y1={tick.y}
                                    y2={tick.y}
                                    stroke={gridStroke}
                                    strokeWidth="1"
                                />
                                <text
                                    x={chartModel.margin.left - 8}
                                    y={tick.y + 4}
                                    textAnchor="end"
                                    fontSize="11"
                                    fill={axisColor}
                                >
                                    {tick.val >= 10 ? Math.round(tick.val) : tick.val.toFixed(1)}
                                </text>
                            </g>
                        ))}

                        {/* Site peer p25-p75 ribbon */}
                        {chartModel.ribbonPolygon && (
                            <polygon
                                points={chartModel.ribbonPolygon}
                                fill={ribbonFill}
                                data-testid="lane-peer-envelope-ribbon"
                            />
                        )}

                        {/* Site peer p50 median line */}
                        {chartModel.medianPoints && (
                            <polyline
                                fill="none"
                                stroke={medianStroke}
                                strokeWidth="1.6"
                                strokeDasharray="5 4"
                                points={chartModel.medianPoints}
                            />
                        )}

                        {/* Service annotation vertical dashed markers */}
                        {chartModel.annotationMarkers.map(({ann, x}) => (
                            <g key={ann.annotationId} data-testid="service-annotation-marker">
                                <title>{`${ann.category}: ${ann.summary} (${ann.serviceTimeUtc})`}</title>
                                <line
                                    x1={x}
                                    x2={x}
                                    y1={chartModel.margin.top}
                                    y2={chartModel.margin.top + chartModel.plotH}
                                    stroke={markerStroke}
                                    strokeWidth="1.8"
                                    strokeDasharray="4 3"
                                />
                                <circle
                                    cx={x}
                                    cy={chartModel.margin.top + 5}
                                    r="4"
                                    fill={markerStroke}
                                />
                            </g>
                        ))}

                        {/* Lane primary hourly curve */}
                        {!showPerChannel && chartModel.lanePoints && (
                            <polyline
                                fill="none"
                                stroke={laneStroke}
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={chartModel.lanePoints}
                            />
                        )}

                        {/* Optional per-channel g1..g4 / n1..n4 curves */}
                        {showPerChannel && chartModel.channelPolylines.map((ch) => (
                            <polyline
                                key={ch.label}
                                fill="none"
                                stroke={ch.color}
                                strokeWidth="1.9"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={ch.points}
                                data-testid={`lane-peer-channel-${ch.label}`}
                            />
                        ))}

                        {/* X axis labels */}
                        {chartModel.xTicks.map((tick, idx) => (
                            <text
                                key={idx}
                                x={tick.x}
                                y={chartModel.height - 6}
                                textAnchor={idx === 0 ? "start" : idx === chartModel.xTicks.length - 1 ? "end" : "middle"}
                                fontSize="11"
                                fill={axisColor}
                            >
                                {tick.label}
                            </text>
                        ))}
                    </svg>
                </Box>

                {/* Legend */}
                <Stack
                    direction="row"
                    spacing={1.5}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap",
                        minHeight: 24,
                    }}>
                    {!showPerChannel ? (
                        <Stack direction="row" spacing={0.5} sx={{
                            alignItems: "center"
                        }}>
                            <Box component="span" sx={{width: 14, height: 3, bgcolor: laneStroke, borderRadius: 1}}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {laneLabel} ({metric === "gamma" ? t("gamma") : t("neutron")} CPS)
                            </Typography>
                        </Stack>
                    ) : (
                        chartModel.channelPolylines.map((ch) => (
                            <Stack key={ch.label} direction="row" spacing={0.5} sx={{
                                alignItems: "center"
                            }}>
                                <Box component="span" sx={{width: 12, height: 3, bgcolor: ch.color, borderRadius: 1}}/>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>{ch.label}</Typography>
                            </Stack>
                        ))
                    )}

                    {chartModel.ribbonPolygon && (
                        <Stack direction="row" spacing={0.5} sx={{
                            alignItems: "center"
                        }}>
                            <Box
                                component="span"
                                sx={{
                                    width: 14,
                                    height: 10,
                                    bgcolor: ribbonFill,
                                    border: "1px dashed",
                                    borderColor: medianStroke,
                                }}
                            />
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagPeerRibbonLegend")}
                            </Typography>
                        </Stack>
                    )}

                    {chartModel.annotationMarkers.length > 0 && (
                        <Stack direction="row" spacing={0.5} sx={{
                            alignItems: "center"
                        }}>
                            <BuildRounded sx={{fontSize: 13, color: markerStroke}} aria-hidden="true"/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagServiceMarkersCount", {count: chartModel.annotationMarkers.length})}
                            </Typography>
                        </Stack>
                    )}
                </Stack>

                {/* Service annotation details list */}
                {chartModel.annotationMarkers.length > 0 && (
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        {chartModel.annotationMarkers.map(({ann}) => (
                            <Chip
                                key={`chip-${ann.annotationId}`}
                                size="small"
                                variant="outlined"
                                color="secondary"
                                icon={<BuildRounded fontSize="small" aria-hidden="true"/>}
                                label={`${ann.serviceTimeUtc.slice(0, 10)} · ${ann.category}: ${ann.summary}`}
                            />
                        ))}
                    </Stack>
                )}
            </Stack>
        </Paper>
    );
}
