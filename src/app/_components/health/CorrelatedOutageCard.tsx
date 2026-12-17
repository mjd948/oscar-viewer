"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext} from "react";
import {Box, Chip, Paper, Stack, Typography} from "@mui/material";
import HubRounded from "@mui/icons-material/HubRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import type {CorrelatedOutageGroup} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    formatCorrelatedOutageSummary,
    formatDiagnosticTimestamp,
} from "@/lib/data/oscar/diagnosticsI18n";

export interface CorrelatedOutageCardProps {
    groups: CorrelatedOutageGroup[];
}

export default function CorrelatedOutageCard({groups}: CorrelatedOutageCardProps) {
    const {language, t} = useLanguage();
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);
    const intlLocale = getIntlLocale(language);

    if (!groups || groups.length === 0) {
        return null;
    }

    const buildLaneHref = (label: string) => {
        const base = scopedHref("/lane-view");
        const separator = base.includes("?") ? "&" : "?";
        return `${base}${separator}name=${encodeURIComponent(label)}`;
    };

    return (
        <Stack spacing={1.25}>
            {groups.map((group) => (
                <Paper
                    key={group.groupId}
                    variant="outlined"
                    data-testid="correlated-outage-card"
                    sx={{
                        p: 1.75,
                        borderColor: "error.main",
                        borderInlineStartWidth: 4,
                        bgcolor: (theme) =>
                            theme.palette.mode === "dark"
                                ? "rgba(244, 67, 54, 0.12)"
                                : "rgba(211, 47, 47, 0.055)",
                    }}
                >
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
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <HubRounded color="error" fontSize="small" aria-hidden="true"/>
                                <Typography variant="subtitle2" component="h3" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("diagCorrelatedOutageTitle", {
                                        count: group.affectedLaneLabels.length || group.affectedLaneUids.length,
                                    })}
                                </Typography>
                                <Chip
                                    size="small"
                                    color="error"
                                    variant="filled"
                                    label={t("diagDurationSeconds", {seconds: group.durationSeconds})}
                                    sx={{fontWeight: 700}}
                                />
                            </Stack>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {formatDiagnosticTimestamp(group.occurredAt, intlLocale)}
                            </Typography>
                        </Stack>

                        <Typography variant="body2">
                            {formatCorrelatedOutageSummary(group, t, language)}
                        </Typography>

                        {group.affectedLaneLabels.length > 0 && (
                            <Box sx={{display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center"}}>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontWeight: 600
                                    }}>
                                    {t("diagAffectedLanesLabel")}:
                                </Typography>
                                {group.affectedLaneLabels.map((laneLabel) => (
                                    <Chip
                                        key={`${group.groupId}-${laneLabel}`}
                                        component="a"
                                        href={buildLaneHref(laneLabel)}
                                        clickable
                                        size="small"
                                        variant="outlined"
                                        color="error"
                                        label={laneLabel}
                                        sx={{
                                            fontWeight: 600,
                                            "&:focus-visible": {
                                                outline: "2px solid",
                                                outlineColor: "primary.main",
                                                outlineOffset: "2px",
                                            },
                                        }}
                                    />
                                ))}
                            </Box>
                        )}
                    </Stack>
                </Paper>
            ))}
        </Stack>
    );
}
