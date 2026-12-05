"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {Box, Chip, Paper, Stack, Typography} from "@mui/material";
import {
    DnsRounded,
    WarningAmberRounded,
} from "@mui/icons-material";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {HostHealthSnapshot} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface HostHardwareHealthCardProps {
    snapshot: HostHealthSnapshot | null | undefined;
}

export default function HostHardwareHealthCard({snapshot}: HostHardwareHealthCardProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);

    if (!snapshot || (!snapshot.configured && !snapshot.available)) {
        return null;
    }

    const metrics: Array<{label: string; value: string; alert?: boolean}> = [];

    if (typeof snapshot.nvmeWearPctUsed === "number") {
        const sparePart = typeof snapshot.nvmeAvailableSparePct === "number"
            ? ` (${t("diagHostSparePct", {pct: Math.round(snapshot.nvmeAvailableSparePct)})})`
            : "";
        metrics.push({
            label: t("diagHostNvmeWear"),
            value: `${Math.round(snapshot.nvmeWearPctUsed)}%${sparePart}`,
            alert: snapshot.nvmeWearPctUsed >= 80
                || (typeof snapshot.nvmeAvailableSparePct === "number" && snapshot.nvmeAvailableSparePct <= 15)
                || (typeof snapshot.nvmeMediaErrors === "number" && snapshot.nvmeMediaErrors > 0),
        });
    }

    if (typeof snapshot.cpuTempCMax === "number" || (typeof snapshot.cpuThermalThrottleDelta === "number" && snapshot.cpuThermalThrottleDelta > 0)) {
        const tempPart = typeof snapshot.cpuTempCMax === "number" ? `${Math.round(snapshot.cpuTempCMax)} °C` : "—";
        const throttlePart = typeof snapshot.cpuThermalThrottleDelta === "number" && snapshot.cpuThermalThrottleDelta > 0
            ? ` · ${t("diagHostThrottles", {count: snapshot.cpuThermalThrottleDelta})}`
            : "";
        metrics.push({
            label: t("diagHostCpuThermal"),
            value: `${tempPart}${throttlePart}`,
            alert: typeof snapshot.cpuThermalThrottleDelta === "number" && snapshot.cpuThermalThrottleDelta > 0,
        });
    }

    if (typeof snapshot.diskUsedPct === "number" || typeof snapshot.projectedDaysTo85PctDisk === "number") {
        const usedPart = typeof snapshot.diskUsedPct === "number" ? `${snapshot.diskUsedPct.toFixed(1)}%` : "—";
        const daysPart = typeof snapshot.projectedDaysTo85PctDisk === "number"
            ? ` · ${t("diagHostDaysTo85", {days: Math.round(snapshot.projectedDaysTo85PctDisk)})}`
            : "";
        metrics.push({
            label: t("diagHostDiskForecast"),
            value: `${usedPart}${daysPart}`,
            alert: typeof snapshot.projectedDaysTo85PctDisk === "number" && snapshot.projectedDaysTo85PctDisk <= 30,
        });
    }

    if (typeof snapshot.hoursSinceVerifiedBackup === "number") {
        metrics.push({
            label: t("diagHostBackupAge"),
            value: `${snapshot.hoursSinceVerifiedBackup.toFixed(1)} ${t("upsRuntimeHoursShort")}`,
            alert: snapshot.hoursSinceVerifiedBackup > 48,
        });
    }

    if (typeof snapshot.nicLinkSpeedMbps === "number") {
        metrics.push({
            label: t("diagHostNicSpeed"),
            value: `${snapshot.nicLinkSpeedMbps} Mbps`,
            alert: snapshot.nicLinkSpeedMbps > 0 && snapshot.nicLinkSpeedMbps < 1000,
        });
    }

    if (typeof snapshot.ntpMaxOffsetMs === "number") {
        metrics.push({
            label: t("diagHostNtpOffset"),
            value: `${snapshot.ntpMaxOffsetMs.toFixed(1)} ms`,
            alert: Math.abs(snapshot.ntpMaxOffsetMs) > 500,
        });
    }

    if (typeof snapshot.tlsCertDaysRemaining === "number") {
        metrics.push({
            label: t("diagHostTlsDays"),
            value: `${Math.round(snapshot.tlsCertDaysRemaining)} d`,
            alert: snapshot.tlsCertDaysRemaining <= 30,
        });
    }

    if (metrics.length === 0 && !snapshot.stale) {
        return null;
    }

    const updatedLabel = snapshot.updatedAt
        ? (() => {
            const parsed = new Date(snapshot.updatedAt);
            return Number.isNaN(parsed.getTime()) ? snapshot.updatedAt : parsed.toLocaleString(intlLocale);
        })()
        : null;

    const anyAlert = snapshot.stale || metrics.some((m) => m.alert);

    return (
        <Paper
            variant="outlined"
            data-testid="host-hardware-health-card"
            sx={{
                p: 1.5,
                borderColor: anyAlert ? "warning.main" : "divider",
                borderInlineStartWidth: anyAlert ? 4 : 1,
            }}
        >
            <Stack spacing={1}>
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    alignItems={{xs: "flex-start", sm: "center"}}
                    justifyContent="space-between"
                    useFlexGap
                    flexWrap="wrap"
                >
                    <Stack direction="row" spacing={1} alignItems="center">
                        <DnsRounded fontSize="small" color={anyAlert ? "warning" : "primary"} aria-hidden="true"/>
                        <Typography variant="subtitle2" component="h3" fontWeight={700}>
                            {t("diagHostHardwareTitle")}
                        </Typography>
                        {snapshot.stale && (
                            <Chip
                                size="small"
                                color="warning"
                                icon={<WarningAmberRounded fontSize="small" aria-hidden="true"/>}
                                label={t("upsStatusStale")}
                            />
                        )}
                    </Stack>
                    {updatedLabel && (
                        <Typography variant="caption" color="text.secondary">
                            {t("diagLastUpdatedAt", {time: updatedLabel})}
                        </Typography>
                    )}
                </Stack>

                {metrics.length > 0 && (
                    <Box
                        component="dl"
                        sx={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
                            gap: 1.25,
                            m: 0,
                        }}
                    >
                        {metrics.map((metric) => (
                            <Box
                                key={metric.label}
                                sx={{
                                    px: 1.25,
                                    py: 0.75,
                                    borderRadius: 1,
                                    border: "1px solid",
                                    borderColor: metric.alert ? "warning.main" : "divider",
                                }}
                            >
                                <Typography component="dt" variant="caption" color="text.secondary" display="block">
                                    {metric.label}
                                </Typography>
                                <Typography
                                    component="dd"
                                    variant="body2"
                                    fontWeight={700}
                                    color={metric.alert ? "warning.main" : "text.primary"}
                                    sx={{m: 0}}
                                >
                                    {metric.value}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                )}
            </Stack>
        </Paper>
    );
}
