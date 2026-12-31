"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research Inc.
 * All Rights Reserved
 */

import React from "react";
import {Alert, Box, Chip, Paper, Stack, Typography} from "@mui/material";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import StorageRounded from "@mui/icons-material/StorageRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {
    StorageMaintenanceSnapshot,
    StorageMaintenanceStatus,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface StorageMaintenanceHealthCardProps {
    snapshot: StorageMaintenanceSnapshot | null | undefined;
}

const BYTES_MIB = 1024 ** 2;
const BYTES_GIB = 1024 ** 3;

function formatCompactBytes(bytes: number | null | undefined, intlLocale: string): string {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) {
        return "—";
    }
    if (bytes >= BYTES_GIB) {
        return `${(bytes / BYTES_GIB).toLocaleString(intlLocale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        })} GiB`;
    }
    return `${Math.round(bytes / BYTES_MIB).toLocaleString(intlLocale)} MiB`;
}

function formatTs(raw: string | null | undefined, intlLocale: string): string | null {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleString(intlLocale);
}

function statusChipColor(status: StorageMaintenanceStatus): "success" | "warning" | "error" {
    if (status === "DEGRADED") return "error";
    if (status === "WARNING") return "warning";
    return "success";
}

function statusLabel(
    status: StorageMaintenanceStatus,
    t: (key: string, params?: Record<string, string | number>) => string,
): string {
    if (status === "DEGRADED") return t("storageMaintStatusDegraded");
    if (status === "WARNING") return t("storageMaintStatusWarning");
    return t("storageMaintStatusHealthy");
}

function statusIcon(status: StorageMaintenanceStatus) {
    if (status === "DEGRADED") return <ErrorOutlineRounded fontSize="small" aria-hidden="true"/>;
    if (status === "WARNING") return <WarningAmberRounded fontSize="small" aria-hidden="true"/>;
    return <CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>;
}

export default function StorageMaintenanceHealthCard({snapshot}: StorageMaintenanceHealthCardProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);

    if (!snapshot) {
        return null;
    }
    const anyAvailable =
        snapshot.compaction?.available
        || snapshot.storagePressure?.available
        || snapshot.retainedMedia?.available;
    if (!anyAvailable) {
        return null;
    }

    const overall = snapshot.overallStatus ?? "OK";
    const rows: Array<{
        key: string;
        testId: string;
        title: string;
        status: StorageMaintenanceStatus;
        available: boolean;
        metrics: string[];
        errorSummary?: string | null;
        extraAlert?: string | null;
    }> = [];

    if (snapshot.compaction?.available) {
        const c = snapshot.compaction;
        const metrics: string[] = [];
        if (typeof c.pendingUncompactedEventFiles === "number") {
            metrics.push(t("storageMaintPendingFiles", {
                count: c.pendingUncompactedEventFiles.toLocaleString(intlLocale),
            }));
        }
        const okTs = formatTs(c.lastSuccessAt, intlLocale);
        if (okTs) {
            metrics.push(t("storageMaintLastSuccess", {time: okTs}));
        }
        if (c.consecutiveFailures > 0) {
            metrics.push(t("storageMaintConsecutiveFailures", {
                count: c.consecutiveFailures,
                threshold: snapshot.failureThreshold ?? 3,
            }));
        }
        const extraAlert = c.deferredLowDisk
            ? t("storageMaintLowDiskDeferral", {
                free: formatCompactBytes(c.lastObservedFreeBytes, intlLocale),
                required: formatCompactBytes(c.requiredHeadroomBytes, intlLocale),
            })
            : null;
        rows.push({
            key: "compaction",
            testId: "storage-maint-row-compaction",
            title: t("storageMaintCompactionTitle"),
            status: c.status,
            available: true,
            metrics,
            errorSummary: c.lastErrorSummary,
            extraAlert,
        });
    }

    if (snapshot.storagePressure?.available) {
        const p = snapshot.storagePressure;
        const rawPct = typeof p.usagePercent === "number" && Number.isFinite(p.usagePercent) ? p.usagePercent : 0;
        const formattedPct = Number.isInteger(rawPct) ? rawPct.toFixed(1) : rawPct.toFixed(1);
        const metrics: string[] = [
            t("storageMaintPressureTier", {tier: p.tier, pct: formattedPct}),
        ];
        if (p.skippedEntryErrors > 0) {
            metrics.push(t("storageMaintSkippedEntries", {
                count: p.skippedEntryErrors.toLocaleString(intlLocale),
            }));
        }
        if (p.consecutiveFailures > 0) {
            metrics.push(t("storageMaintConsecutiveFailures", {
                count: p.consecutiveFailures,
                threshold: snapshot.failureThreshold ?? 3,
            }));
        }
        const okTs = formatTs(p.lastSuccessAt, intlLocale);
        if (okTs) {
            metrics.push(t("storageMaintLastSuccess", {time: okTs}));
        }
        rows.push({
            key: "storagePressure",
            testId: "storage-maint-row-pressure",
            title: t("storageMaintPressureTitle"),
            status: p.status,
            available: true,
            metrics,
            errorSummary: p.lastErrorSummary,
        });
    }

    if (snapshot.retainedMedia?.available) {
        const m = snapshot.retainedMedia;
        const metrics: string[] = [];
        if (m.selfHealedDuplicateShards > 0) {
            metrics.push(t("storageMaintSelfHealedShards", {
                count: m.selfHealedDuplicateShards.toLocaleString(intlLocale),
            }));
        }
        if (m.consecutiveFailures > 0) {
            metrics.push(t("storageMaintConsecutiveFailures", {
                count: m.consecutiveFailures,
                threshold: snapshot.failureThreshold ?? 3,
            }));
        }
        const okTs = formatTs(m.lastSuccessAt, intlLocale);
        if (okTs) {
            metrics.push(t("storageMaintLastSuccess", {time: okTs}));
        }
        rows.push({
            key: "retainedMedia",
            testId: "storage-maint-row-retained-media",
            title: t("storageMaintRetainedMediaTitle"),
            status: m.status,
            available: true,
            metrics,
            errorSummary: m.lastErrorSummary,
        });
    }

    return (
        <Paper variant="outlined" sx={{p: 2, borderRadius: 2}} data-testid="storage-maintenance-health-card">
            <Stack spacing={1.5}>
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    sx={{alignItems: {xs: "flex-start", sm: "center"}, justifyContent: "space-between"}}
                >
                    <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
                        <StorageRounded
                            fontSize="small"
                            color={overall === "DEGRADED" ? "error" : overall === "WARNING" ? "warning" : "primary"}
                            aria-hidden="true"
                        />
                        <Box>
                            <Typography variant="subtitle1" component="h3" sx={{fontWeight: 700}}>
                                {t("storageMaintCardTitle")}
                            </Typography>
                            <Typography variant="caption" sx={{color: "text.secondary"}}>
                                {t("storageMaintCardSubtitle")}
                            </Typography>
                        </Box>
                    </Stack>
                    <Chip
                        size="small"
                        icon={statusIcon(overall)}
                        color={statusChipColor(overall)}
                        variant={overall === "OK" ? "outlined" : "filled"}
                        label={statusLabel(overall, t)}
                        data-testid="storage-maint-overall-chip"
                        sx={{fontWeight: 600}}
                    />
                </Stack>

                {overall === "DEGRADED" && (
                    <Alert severity="warning" data-testid="storage-maint-card-alert">
                        {t("storageMaintDegradedGuidance")}
                    </Alert>
                )}

                <Stack spacing={1}>
                    {rows.map((row) => (
                        <Paper
                            key={row.key}
                            variant="outlined"
                            data-testid={row.testId}
                            sx={{
                                p: 1.25,
                                borderRadius: 1.5,
                                borderColor: row.status === "DEGRADED"
                                    ? "error.main"
                                    : row.status === "WARNING"
                                        ? "warning.main"
                                        : "divider",
                            }}
                        >
                            <Stack spacing={0.5}>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{alignItems: "center", justifyContent: "space-between", flexWrap: "wrap"}}
                                >
                                    <Typography variant="body2" sx={{fontWeight: 700}}>
                                        {row.title}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        icon={statusIcon(row.status)}
                                        color={statusChipColor(row.status)}
                                        variant={row.status === "OK" ? "outlined" : "filled"}
                                        label={statusLabel(row.status, t)}
                                        sx={{height: 22, fontSize: "0.72rem", fontWeight: 600}}
                                    />
                                </Stack>
                                {row.metrics.length > 0 && (
                                    <Typography variant="caption" sx={{color: "text.secondary"}}>
                                        {row.metrics.join(" · ")}
                                    </Typography>
                                )}
                                {row.extraAlert && (
                                    <Typography variant="caption" color="warning.main" sx={{fontWeight: 600}}>
                                        {row.extraAlert}
                                    </Typography>
                                )}
                                {row.errorSummary && row.status !== "OK" && (
                                    <Typography
                                        variant="caption"
                                        color="error.main"
                                        data-testid={`${row.testId}-error`}
                                        sx={{fontFamily: "monospace", wordBreak: "break-word"}}
                                    >
                                        {row.errorSummary}
                                    </Typography>
                                )}
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            </Stack>
        </Paper>
    );
}
