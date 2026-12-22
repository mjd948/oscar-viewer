"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useMemo} from "react";
import {Box, Chip, Paper, Stack, Typography, useTheme} from "@mui/material";
import GraphicEqRounded from "@mui/icons-material/GraphicEqRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import type {FaultBarcodeTick} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface EventBurstBarcodeProps {
    ticks: FaultBarcodeTick[];
    windowStartUtc?: string | null;
    windowEndUtc?: string | null;
    laneLabel: string;
}

export default function EventBurstBarcode({
    ticks,
    windowStartUtc,
    windowEndUtc,
    laneLabel,
}: EventBurstBarcodeProps) {
    const {t} = useLanguage();
    const theme = useTheme();

    const parsed = useMemo(() => {
        const valid = (ticks ?? [])
            .map((tick) => ({
                tick,
                ts: Date.parse(tick.timestampUtc),
            }))
            .filter((item) => Number.isFinite(item.ts))
            .sort((a, b) => a.ts - b.ts);

        const explicitStart = windowStartUtc ? Date.parse(windowStartUtc) : NaN;
        const explicitEnd = windowEndUtc ? Date.parse(windowEndUtc) : NaN;

        const minTs = Number.isFinite(explicitStart)
            ? explicitStart
            : (valid.length > 0 ? valid[0].ts : Date.now() - 86_400_000);
        const maxTs = Number.isFinite(explicitEnd)
            ? explicitEnd
            : (valid.length > 0 ? valid[valid.length - 1].ts : Date.now());
        const span = Math.max(3_600_000, maxTs - minTs);

        const countsByCategory = new Map<string, number>();
        for (const item of valid) {
            const cat = String(item.tick.category || "OTHER").toUpperCase();
            countsByCategory.set(cat, (countsByCategory.get(cat) ?? 0) + 1);
        }

        return {valid, minTs, maxTs, span, countsByCategory};
    }, [ticks, windowEndUtc, windowStartUtc]);

    const colorForTick = (tick: FaultBarcodeTick): string => {
        const sev = String(tick.severity || "").toUpperCase();
        const cat = String(tick.category || "").toUpperCase();
        if (sev === "CRITICAL" || cat === "RPM_OFFLINE") {
            return theme.palette.error.main;
        }
        if (cat === "TAMPER" || cat === "CAMERA_DOWN" || sev === "MAINTENANCE") {
            return theme.palette.warning.main;
        }
        return theme.palette.info.main;
    };

    const categoryLabel = (category: string): string => {
        switch (category.toUpperCase()) {
            case "GAMMA_HIGH":
                return t("gammaHigh");
            case "TAMPER":
                return t("tamper");
            case "RPM_OFFLINE":
                return t("diagTickRpmOffline");
            case "CAMERA_DOWN":
                return t("diagTickCameraDown");
            case "GHOST_OCC":
                return t("diagTickGhostOcc");
            default:
                return category;
        }
    };

    const width = 760;
    const height = 42;
    const padX = 10;
    const innerW = width - padX * 2;

    return (
        <Paper variant="outlined" data-testid="event-burst-barcode" sx={{p: 1.5}}>
            <Stack spacing={1}>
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
                        <GraphicEqRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Typography variant="subtitle2" component="h3" sx={{
                            fontWeight: 700
                        }}>
                            {t("diagEventBurstBarcodeTitle")}
                        </Typography>
                        <Chip size="small" variant="outlined" label={parsed.valid.length}/>
                    </Stack>

                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        {Array.from(parsed.countsByCategory.entries()).map(([cat, count]) => (
                            <Chip
                                key={cat}
                                size="small"
                                variant="outlined"
                                label={`${categoryLabel(cat)}: ${count}`}
                            />
                        ))}
                    </Stack>
                </Stack>

                <Box sx={{minHeight: 42, display: "flex", alignItems: "center"}}>
                    {parsed.valid.length === 0 ? (
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {t("diagEventBurstEmpty")}
                        </Typography>
                    ) : (
                        <Box sx={{width: "100%", overflowX: "auto"}}>
                            <svg
                                viewBox={`0 0 ${width} ${height}`}
                                width="100%"
                                height="42"
                                role="img"
                                aria-label={t("diagEventBurstAria", {lane: laneLabel, count: parsed.valid.length})}
                                style={{display: "block", minWidth: 420}}
                            >
                                <title>{t("diagEventBurstAria", {lane: laneLabel, count: parsed.valid.length})}</title>
                                <rect
                                    x={padX}
                                    y={8}
                                    width={innerW}
                                    height={26}
                                    rx={4}
                                    fill={theme.palette.action.hover}
                                    stroke={theme.palette.divider}
                                    strokeWidth="1"
                                />
                                {parsed.valid.map(({tick, ts}, idx) => {
                                    const frac = Math.min(1, Math.max(0, (ts - parsed.minTs) / parsed.span));
                                    const x = padX + frac * innerW;
                                    const stroke = colorForTick(tick);
                                    return (
                                        <line
                                            key={`${tick.timestampUtc}-${tick.category}-${idx}`}
                                            x1={x}
                                            x2={x}
                                            y1={10}
                                            y2={32}
                                            stroke={stroke}
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                            data-testid="event-burst-tick"
                                        >
                                            <title>{`${categoryLabel(tick.category)} · ${tick.timestampUtc}`}</title>
                                        </line>
                                    );
                                })}
                            </svg>
                        </Box>
                    )}
                </Box>
            </Stack>
        </Paper>
    );
}
