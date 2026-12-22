"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {Box, Chip, Paper, Stack, Typography} from "@mui/material";
import BuildCircleRounded from "@mui/icons-material/BuildCircleRounded";
import {
    type DiagnosticAckAction,
    type DiagnosticIndicator,
    sanitizeTargetForTestId,
    type ServiceAnnotation,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatDiagnosticTimestamp, formatTargetLabel} from "@/lib/data/oscar/diagnosticsI18n";
import PostMaintenanceVerificationPanel from "../PostMaintenanceVerificationBadge";
import {type DiagnosticsTranslateFn, formatServiceCategoryLabel} from "./diagnosticsShared";

export interface DiagnosticsServiceHistorySectionProps {
    visibleServiceAnnotations: ServiceAnnotation[];
    indicatorById: Map<string, DiagnosticIndicator>;
    canAcknowledge: boolean;
    intlLocale: string;
    t: DiagnosticsTranslateFn;
    onOpenAckDialog: (
        indicator: DiagnosticIndicator,
        overrideAction?: DiagnosticAckAction,
        overrideNote?: string,
    ) => void;
}

export function DiagnosticsServiceHistorySection({
    visibleServiceAnnotations,
    indicatorById,
    canAcknowledge,
    intlLocale,
    t,
    onOpenAckDialog,
}: DiagnosticsServiceHistorySectionProps) {
    if (visibleServiceAnnotations.length === 0) {
        return null;
    }

    return (
        <Paper
            variant="outlined"
            sx={{p: 1.5, borderRadius: 1.5}}
            data-testid="service-annotations-verification-section"
        >
            <Stack spacing={1.25}>
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                    }}>
                    <Stack direction="row" spacing={0.75} sx={{
                        alignItems: "center",
                    }}>
                        <BuildCircleRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Typography variant="subtitle2" component="h3" sx={{
                            fontWeight: 700,
                        }}>
                            {t("diagServiceHistoryTitle")}
                        </Typography>
                        <Chip
                            size="small"
                            variant="outlined"
                            label={String(visibleServiceAnnotations.length)}
                            sx={{height: 20, fontSize: "0.72rem", fontWeight: 700}}
                        />
                    </Stack>
                    <Typography variant="caption" sx={{
                        color: "text.secondary",
                    }}>
                        {t("diagServiceHistorySubtitle")}
                    </Typography>
                </Stack>

                <Stack spacing={1.25}>
                    {visibleServiceAnnotations.map((ann) => {
                        const linkedIndicators = (ann.linkedIndicatorIds ?? [])
                            .map((id) => indicatorById.get(id))
                            .filter((item): item is DiagnosticIndicator => Boolean(item));
                        const reopenCandidate = linkedIndicators.find(
                            (item) => item.state === "RESOLVED" || item.state === "DEFERRED_MAINTENANCE",
                        );
                        return (
                            <Box
                                key={ann.annotationId}
                                data-testid={`service-annotation-row-${sanitizeTargetForTestId(ann.annotationId)}`}
                                sx={{
                                    p: 1.25,
                                    borderRadius: 1.25,
                                    border: "1px solid",
                                    borderColor: "divider",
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
                                            flexWrap: "wrap",
                                        }}>
                                        <Stack
                                            direction="row"
                                            spacing={0.75}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap",
                                            }}>
                                            <Chip
                                                size="small"
                                                variant="outlined"
                                                color="primary"
                                                label={formatServiceCategoryLabel(ann.category, t)}
                                                sx={{fontWeight: 600}}
                                            />
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700,
                                            }}>
                                                {formatTargetLabel(ann.targetUid, ann.targetLabel, t)}
                                            </Typography>
                                            <Typography variant="caption" sx={{
                                                color: "text.secondary",
                                            }}>
                                                {formatDiagnosticTimestamp(ann.serviceTimeUtc, intlLocale)}
                                            </Typography>
                                            {ann.author && (
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary",
                                                }}>
                                                    {`· ${ann.author}`}
                                                </Typography>
                                            )}
                                        </Stack>
                                    </Stack>
                                    <Typography variant="body2" sx={{
                                        color: "text.primary",
                                    }}>
                                        {ann.summary}
                                    </Typography>
                                    {ann.verification && (
                                        <PostMaintenanceVerificationPanel
                                            verification={ann.verification}
                                            canReopen={Boolean(canAcknowledge && reopenCandidate)}
                                            onReopen={
                                                reopenCandidate
                                                    ? () => onOpenAckDialog(
                                                        reopenCandidate,
                                                        "REOPEN",
                                                        ann.verification?.summary || undefined,
                                                    )
                                                    : undefined
                                            }
                                        />
                                    )}
                                </Stack>
                            </Box>
                        );
                    })}
                </Stack>
            </Stack>
        </Paper>
    );
}
