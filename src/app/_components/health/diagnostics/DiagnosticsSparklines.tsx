"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {Box, Stack, Typography, useTheme} from "@mui/material";
import {
    type IndicatorSparkline,
    sanitizeTargetForTestId,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {computeSparklinePoints} from "./diagnosticsShared";

export function MiniSummarySparkline({sparkline}: {sparkline: IndicatorSparkline}) {
    const theme = useTheme();
    const width = 76;
    const height = 22;
    const computed = computeSparklinePoints(sparkline, width, height, 3, 3);
    if (!computed) {
        return null;
    }
    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden="true"
            style={{display: "block", flexShrink: 0}}
        >
            {computed.medianPoints && (
                <polyline
                    fill="none"
                    stroke={theme.palette.text.secondary}
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                    points={computed.medianPoints}
                />
            )}
            {computed.lanePoints && (
                <polyline
                    fill="none"
                    stroke={theme.palette.warning.main}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={computed.lanePoints}
                />
            )}
        </svg>
    );
}

export function IndicatorComparisonSparkline({
    sparkline,
    targetLabel,
    laneLegend,
    medianLegend,
    ariaLabel,
}: {
    sparkline: IndicatorSparkline;
    targetLabel: string;
    laneLegend: string;
    medianLegend: string;
    ariaLabel: string;
}) {
    const theme = useTheme();
    const width = 220;
    const height = 56;
    const computed = computeSparklinePoints(sparkline, width, height, 6, 6);
    if (!computed) {
        return null;
    }

    const laneStroke = theme.palette.warning.main;
    const medianStroke = theme.palette.text.secondary;

    return (
        <Box sx={{flexShrink: 0}}>
            <svg
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={ariaLabel}
                data-testid={`dtc-sparkline-${sanitizeTargetForTestId(targetLabel)}`}
                style={{display: "block"}}
            >
                <title>{ariaLabel}</title>
                {computed.medianPoints && (
                    <polyline
                        fill="none"
                        stroke={medianStroke}
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                        points={computed.medianPoints}
                    />
                )}
                {computed.lanePoints && (
                    <polyline
                        fill="none"
                        stroke={laneStroke}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={computed.lanePoints}
                    />
                )}
            </svg>
            <Stack
                direction="row"
                spacing={1.25}
                sx={{
                    alignItems: "center",
                    justifyContent: "flex-end",
                    mt: 0.25,
                }}>
                <Stack direction="row" spacing={0.5} sx={{
                    alignItems: "center",
                }}>
                    <Box component="span" sx={{width: 12, height: 2, bgcolor: laneStroke, display: "inline-block"}}/>
                    <Typography variant="caption" sx={{
                        color: "text.secondary",
                    }}>{laneLegend}</Typography>
                </Stack>
                {computed.medianPoints && (
                    <Stack direction="row" spacing={0.5} sx={{
                        alignItems: "center",
                    }}>
                        <Box
                            component="span"
                            sx={{
                                width: 12,
                                borderBottom: "2px dashed",
                                borderColor: medianStroke,
                                display: "inline-block",
                            }}
                        />
                        <Typography variant="caption" sx={{
                            color: "text.secondary",
                        }}>{medianLegend}</Typography>
                    </Stack>
                )}
            </Stack>
        </Box>
    );
}
