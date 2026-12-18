"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {Alert, Box, Chip, Paper, Stack, Typography} from "@mui/material";
import BuildRounded from "@mui/icons-material/BuildRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import DnsRounded from "@mui/icons-material/DnsRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {HostHealthSnapshot} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface HostHardwareHealthCardProps {
    snapshot: HostHealthSnapshot | null | undefined;
}

const BYTES_KIB = 1024;
const BYTES_MIB = 1024 ** 2;
const BYTES_GIB = 1024 ** 3;
const FLAT_DIR_WARNING_ENTRIES = 100_000;
const DOCKER_BACKEND_RSS_WARNING_BYTES = BYTES_GIB;
const WSL_VHDX_PRESSURE_WARNING_BYTES = 200 * BYTES_GIB;
const WSL_VHDX_ABSOLUTE_WARNING_BYTES = 500 * BYTES_GIB;
const WSL_VHDX_PRESSURE_DISK_PCT = 75;
const WSL_VHDX_RECLAIMABLE_SLACK_GUIDANCE_BYTES = 20 * BYTES_GIB;
const WSL_GUEST_PATCH_STALE_DAYS = 90;

function isWindowsWslNativeRuntime(raw: string | null | undefined): boolean {
    if (!raw || typeof raw !== "string") {
        return false;
    }
    const normalized = raw.trim().toLowerCase();
    return normalized === "wsl-native" || normalized === "windows-wsl-native" || normalized === "oscar-linux";
}

function computePatchAgeDays(raw: string | null | undefined): number | null {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    const parsed = new Date(raw.trim());
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }
    const diffMs = Date.now() - parsed.getTime();
    return diffMs <= 0 ? 0 : Math.floor(diffMs / 86_400_000);
}

function formatHostBytesCompact(bytes: number, intlLocale: string): string {
    const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
    if (safe >= BYTES_GIB) {
        const val = (safe / BYTES_GIB).toLocaleString(intlLocale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        });
        return `${val} GiB`;
    }
    if (safe >= BYTES_MIB) {
        const val = Math.round(safe / BYTES_MIB).toLocaleString(intlLocale);
        return `${val} MiB`;
    }
    if (safe >= BYTES_KIB) {
        const val = Math.round(safe / BYTES_KIB).toLocaleString(intlLocale);
        return `${val} KiB`;
    }
    return `${Math.round(safe).toLocaleString(intlLocale)} B`;
}

function formatHostCountCompact(count: number, intlLocale: string): string {
    const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
    if (safe >= 10_000) {
        try {
            return new Intl.NumberFormat(intlLocale, {
                notation: "compact",
                maximumFractionDigits: 1,
            }).format(safe);
        } catch {
            // Fall through to standard formatting
        }
    }
    return safe.toLocaleString(intlLocale);
}

function formatHostTimestamp(raw: string | null | undefined, intlLocale: string): string | null {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? raw : parsed.toLocaleString(intlLocale);
}

function formatContainerRuntimeLabel(
    raw: string,
    t: (key: string, params?: Record<string, string | number>) => string,
): string {
    const normalized = raw.trim().toLowerCase();
    if (normalized === "wsl-native" || normalized === "windows-wsl-native" || normalized === "oscar-linux") {
        return t("diagHostRuntimeWslNative");
    }
    if (normalized === "docker-desktop" || normalized === "windows-docker-desktop") {
        return t("diagHostRuntimeDockerDesktop");
    }
    if (
        normalized === "linux-dockerd"
        || normalized === "docker-ce"
        || normalized === "linux-docker-ce"
        || normalized === "docker"
    ) {
        return t("diagHostRuntimeLinuxDockerCe");
    }
    return raw.trim();
}

interface HostHealthMetricItem {
    key: string;
    label: string;
    value: string;
    detail?: string | null;
    alert?: boolean;
    tone?: "default" | "success" | "warning";
    testId?: string;
}

export default function HostHardwareHealthCard({snapshot}: HostHardwareHealthCardProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);

    if (!snapshot || (!snapshot.configured && !snapshot.available)) {
        return null;
    }

    const metrics: HostHealthMetricItem[] = [];

    if (typeof snapshot.nvmeWearPctUsed === "number") {
        const sparePart = typeof snapshot.nvmeAvailableSparePct === "number"
            ? ` (${t("diagHostSparePct", {pct: Math.round(snapshot.nvmeAvailableSparePct)})})`
            : "";
        metrics.push({
            key: "nvmeWear",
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
            key: "cpuThermal",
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
            key: "diskForecast",
            label: t("diagHostDiskForecast"),
            value: `${usedPart}${daysPart}`,
            alert: typeof snapshot.projectedDaysTo85PctDisk === "number" && snapshot.projectedDaysTo85PctDisk <= 30,
        });
    }

    const hasInodeCounts =
        typeof snapshot.inodeUsedCount === "number"
        && typeof snapshot.inodeTotalCount === "number"
        && snapshot.inodeTotalCount > 0;
    if (typeof snapshot.inodeUsedPct === "number" || hasInodeCounts) {
        const effectivePct = typeof snapshot.inodeUsedPct === "number"
            ? snapshot.inodeUsedPct
            : ((snapshot.inodeUsedCount! / snapshot.inodeTotalCount!) * 100);
        const countPart = hasInodeCounts
            ? ` (${formatHostCountCompact(snapshot.inodeUsedCount!, intlLocale)} / ${formatHostCountCompact(snapshot.inodeTotalCount!, intlLocale)})`
            : "";
        metrics.push({
            key: "inodes",
            testId: "host-health-metric-inodes",
            label: t("diagHostInodeUsage"),
            value: `${effectivePct.toFixed(1)}%${countPart}`,
            alert: effectivePct >= 80,
        });
    }

    if (typeof snapshot.maxFlatDirEntries === "number") {
        metrics.push({
            key: "flatDir",
            testId: "host-health-metric-flat-dir",
            label: t("diagHostFlatDirEntries"),
            value: t("diagHostFlatDirEntriesValue", {
                count: Math.round(snapshot.maxFlatDirEntries).toLocaleString(intlLocale),
            }),
            alert: snapshot.maxFlatDirEntries >= FLAT_DIR_WARNING_ENTRIES,
        });
    }

    if (typeof snapshot.hoursSinceVerifiedBackup === "number") {
        metrics.push({
            key: "backupAge",
            label: t("diagHostBackupAge"),
            value: `${snapshot.hoursSinceVerifiedBackup.toFixed(1)} ${t("upsRuntimeHoursShort")}`,
            alert: snapshot.hoursSinceVerifiedBackup > 48,
        });
    }

    const showBackupVerification =
        snapshot.backupEnabled === true || snapshot.backupVerifyPassed != null;
    if (showBackupVerification) {
        const statusText = snapshot.backupVerifyPassed === true
            ? t("diagHostBackupVerifyPassed")
            : snapshot.backupVerifyPassed === false
                ? t("diagHostBackupVerifyFailed")
                : t("diagHostBackupVerifyPending");
        const verifiedAtLabel = formatHostTimestamp(snapshot.backupLastVerifiedAt, intlLocale);
        const verifyMsg = typeof snapshot.backupVerifyMessage === "string"
            && snapshot.backupVerifyMessage.trim().length > 0
            ? snapshot.backupVerifyMessage.trim()
            : null;
        metrics.push({
            key: "backupVerify",
            testId: "host-health-metric-backup-verify",
            label: t("diagHostBackupVerify"),
            value: verifiedAtLabel ? `${statusText} · ${verifiedAtLabel}` : statusText,
            detail: verifyMsg,
            alert: snapshot.backupVerifyPassed === false,
            tone: snapshot.backupVerifyPassed === true
                ? "success"
                : snapshot.backupVerifyPassed === false
                    ? "warning"
                    : "default",
        });
    }

    if (typeof snapshot.nicLinkSpeedMbps === "number") {
        metrics.push({
            key: "nicSpeed",
            label: t("diagHostNicSpeed"),
            value: `${snapshot.nicLinkSpeedMbps} Mbps`,
            alert: snapshot.nicLinkSpeedMbps > 0 && snapshot.nicLinkSpeedMbps < 1000,
        });
    }

    if (typeof snapshot.ntpMaxOffsetMs === "number") {
        metrics.push({
            key: "ntpOffset",
            label: t("diagHostNtpOffset"),
            value: `${snapshot.ntpMaxOffsetMs.toFixed(1)} ms`,
            alert: Math.abs(snapshot.ntpMaxOffsetMs) > 500,
        });
    }

    if (typeof snapshot.tlsCertDaysRemaining === "number") {
        metrics.push({
            key: "tlsDays",
            label: t("diagHostTlsDays"),
            value: `${Math.round(snapshot.tlsCertDaysRemaining)} d`,
            alert: snapshot.tlsCertDaysRemaining <= 30,
        });
    }

    if (typeof snapshot.hostWatchdogActive === "boolean") {
        metrics.push({
            key: "watchdog",
            testId: "host-health-metric-watchdog",
            label: t("diagHostWatchdog"),
            value: snapshot.hostWatchdogActive
                ? t("diagHostWatchdogActive")
                : t("diagHostWatchdogInactive"),
            tone: snapshot.hostWatchdogActive ? "success" : "default",
        });
    }

    if (typeof snapshot.containerRuntime === "string" && snapshot.containerRuntime.trim().length > 0) {
        metrics.push({
            key: "containerRuntime",
            testId: "host-health-metric-runtime",
            label: t("diagHostContainerRuntime"),
            value: formatContainerRuntimeLabel(snapshot.containerRuntime, t),
        });
    }

    // Windows WSL 2 / Docker Desktop telemetry — rendered strictly when non-null so Linux hosts stay uncluttered
    if (typeof snapshot.wslVhdxBytes === "number" || typeof snapshot.wslVhdxSparse === "boolean") {
        const sizePart = typeof snapshot.wslVhdxBytes === "number"
            ? formatHostBytesCompact(snapshot.wslVhdxBytes, intlLocale)
            : null;
        const sparsePart = typeof snapshot.wslVhdxSparse === "boolean"
            ? (snapshot.wslVhdxSparse ? t("diagHostVhdxSparseYes") : t("diagHostVhdxSparseNo"))
            : null;
        const combined = [sizePart, sparsePart].filter(Boolean).join(" · ");
        const ext4UsedPart = typeof snapshot.wslVhdxExt4UsedBytes === "number"
            ? t("diagHostVhdxExt4Used", {
                size: formatHostBytesCompact(snapshot.wslVhdxExt4UsedBytes, intlLocale),
            })
            : null;
        const computedSlackBytes = typeof snapshot.wslVhdxSlackBytes === "number"
            ? snapshot.wslVhdxSlackBytes
            : (typeof snapshot.wslVhdxBytes === "number" && typeof snapshot.wslVhdxExt4UsedBytes === "number"
                ? Math.max(0, snapshot.wslVhdxBytes - snapshot.wslVhdxExt4UsedBytes)
                : null);
        const slackPart = typeof computedSlackBytes === "number"
            ? t("diagHostVhdxSlack", {
                size: formatHostBytesCompact(computedSlackBytes, intlLocale),
            })
            : null;
        const detail = [ext4UsedPart, slackPart].filter(Boolean).join(" · ") || undefined;
        const vhdxAlert = typeof snapshot.wslVhdxBytes === "number" && (
            (snapshot.wslVhdxBytes >= WSL_VHDX_PRESSURE_WARNING_BYTES
                && typeof snapshot.diskUsedPct === "number"
                && snapshot.diskUsedPct >= WSL_VHDX_PRESSURE_DISK_PCT)
            || snapshot.wslVhdxBytes >= WSL_VHDX_ABSOLUTE_WARNING_BYTES
        );
        metrics.push({
            key: "wslVhdx",
            testId: "host-health-metric-wsl-vhdx",
            label: t("diagHostWslVhdx"),
            value: combined || "—",
            detail,
            alert: vhdxAlert,
            tone: vhdxAlert ? "warning" : "default",
        });
    }

    if (typeof snapshot.vmmemWslBytes === "number") {
        metrics.push({
            key: "vmmemWsl",
            testId: "host-health-metric-vmmem-wsl",
            label: t("diagHostVmmemWsl"),
            value: formatHostBytesCompact(snapshot.vmmemWslBytes, intlLocale),
        });
    }

    if (typeof snapshot.dockerBackendRssBytes === "number") {
        metrics.push({
            key: "dockerBackendRss",
            testId: "host-health-metric-docker-backend-rss",
            label: t("diagHostDockerBackendRss"),
            value: formatHostBytesCompact(snapshot.dockerBackendRssBytes, intlLocale),
            alert: snapshot.dockerBackendRssBytes >= DOCKER_BACKEND_RSS_WARNING_BYTES,
        });
    }

    const isWslNativeHost = isWindowsWslNativeRuntime(snapshot.containerRuntime);
    const guestRebootDue = snapshot.wslGuestRebootRequired === true;
    const guestPendingSecCount =
        typeof snapshot.wslGuestPendingSecurityUpdates === "number" && snapshot.wslGuestPendingSecurityUpdates > 0
            ? Math.round(snapshot.wslGuestPendingSecurityUpdates)
            : 0;
    const guestPatchAgeDays = computePatchAgeDays(snapshot.wslGuestLastPatchedAt);
    const guestPatchStale =
        isWslNativeHost && guestPatchAgeDays !== null && guestPatchAgeDays >= WSL_GUEST_PATCH_STALE_DAYS;
    const hasGuestStatusSignal =
        typeof snapshot.wslGuestRebootRequired === "boolean"
        || typeof snapshot.wslGuestPendingSecurityUpdates === "number"
        || (typeof snapshot.wslGuestLastPatchedAt === "string" && snapshot.wslGuestLastPatchedAt.trim().length > 0);

    if (hasGuestStatusSignal) {
        const guestStatusValue = guestRebootDue
            ? t("diagHostWslGuestStatusReboot")
            : guestPendingSecCount > 0
                ? t("diagHostWslGuestStatusUpdates", {count: guestPendingSecCount})
                : guestPatchStale
                    ? t("diagHostWslGuestStatusStale", {days: guestPatchAgeDays ?? WSL_GUEST_PATCH_STALE_DAYS})
                    : t("diagHostWslGuestStatusOk");
        const lastPatchedLabel = formatHostTimestamp(snapshot.wslGuestLastPatchedAt, intlLocale);
        metrics.push({
            key: "wslGuestMaintenance",
            testId: "host-health-metric-wsl-guest-maintenance",
            label: t("diagHostWslGuestStatus"),
            value: guestStatusValue,
            detail: lastPatchedLabel
                ? t("diagHostWslGuestLastPatched", {time: lastPatchedLabel})
                : undefined,
            alert: guestRebootDue || guestPendingSecCount > 0 || guestPatchStale,
            tone: guestRebootDue || guestPendingSecCount > 0 || guestPatchStale ? "warning" : "success",
        });
    }

    const effectiveSlackBytes = typeof snapshot.wslVhdxSlackBytes === "number"
        ? snapshot.wslVhdxSlackBytes
        : (typeof snapshot.wslVhdxBytes === "number" && typeof snapshot.wslVhdxExt4UsedBytes === "number"
            ? Math.max(0, snapshot.wslVhdxBytes - snapshot.wslVhdxExt4UsedBytes)
            : null);
    const vhdxSlackCompactionDue = isWslNativeHost && (
        (typeof effectiveSlackBytes === "number" && effectiveSlackBytes >= WSL_VHDX_RECLAIMABLE_SLACK_GUIDANCE_BYTES
            && typeof snapshot.diskUsedPct === "number" && snapshot.diskUsedPct >= WSL_VHDX_PRESSURE_DISK_PCT)
        || (typeof snapshot.wslVhdxBytes === "number" && (
            (snapshot.wslVhdxBytes >= WSL_VHDX_PRESSURE_WARNING_BYTES
                && typeof snapshot.diskUsedPct === "number"
                && snapshot.diskUsedPct >= WSL_VHDX_PRESSURE_DISK_PCT)
            || snapshot.wslVhdxBytes >= WSL_VHDX_ABSOLUTE_WARNING_BYTES
        ))
    );

    const wslMaintenanceReasons: string[] = [];
    if (isWslNativeHost) {
        if (guestRebootDue) {
            wslMaintenanceReasons.push(t("diagWinMaintReasonReboot"));
        }
        if (guestPendingSecCount > 0) {
            wslMaintenanceReasons.push(t("diagWinMaintReasonUpdates", {count: guestPendingSecCount}));
        }
        if (guestPatchStale && guestPatchAgeDays !== null) {
            wslMaintenanceReasons.push(t("diagWinMaintReasonStalePatch", {days: guestPatchAgeDays}));
        }
        if (vhdxSlackCompactionDue) {
            wslMaintenanceReasons.push(
                typeof effectiveSlackBytes === "number" && effectiveSlackBytes > 0
                    ? t("diagWinMaintReasonVhdxSlack", {size: formatHostBytesCompact(effectiveSlackBytes, intlLocale)})
                    : t("diagWinMaintReasonVhdxGeneral"),
            );
        }
    }
    const showWindowsMaintenanceGuidance = isWslNativeHost && wslMaintenanceReasons.length > 0;

    // Bare-metal Ubuntu / Linux host OS & /boot health telemetry (v4.5.17+)
    const isLinuxHost = typeof snapshot.containerRuntime === "string"
        && (snapshot.containerRuntime.toLowerCase() === "linux-dockerd"
            || snapshot.containerRuntime.toLowerCase() === "linux");
    const HOST_BOOT_WARN_BYTES = 350 * 1024 * 1024;
    const LINUX_PATCH_STALE_DAYS = 90;
    const LINUX_LTS_EOL_WARN_DAYS = 180;
    const hostBootLow =
        (typeof snapshot.hostBootFreeBytes === "number" && snapshot.hostBootFreeBytes < HOST_BOOT_WARN_BYTES)
        || (typeof snapshot.hostBootUsedPct === "number" && snapshot.hostBootUsedPct >= 85);
    if (typeof snapshot.hostBootFreeBytes === "number" || typeof snapshot.hostBootUsedPct === "number") {
        const freeLabel = typeof snapshot.hostBootFreeBytes === "number"
            ? formatHostBytesCompact(snapshot.hostBootFreeBytes, intlLocale)
            : null;
        const pctLabel = typeof snapshot.hostBootUsedPct === "number"
            ? `${snapshot.hostBootUsedPct.toFixed(1)}%`
            : null;
        metrics.push({
            key: "hostBootSpace",
            testId: "host-health-metric-boot-space",
            label: t("diagHostBootSpace"),
            value: freeLabel ?? pctLabel ?? "—",
            detail: freeLabel && pctLabel
                ? t("diagHostBootUsedDetail", { pct: pctLabel })
                : undefined,
            alert: hostBootLow,
            tone: hostBootLow ? "warning" : "success",
        });
    }

    const hostOsRebootDue = snapshot.hostOsRebootRequired === true;
    const hostOsPendingSecCount =
        typeof snapshot.hostOsPendingSecurityUpdates === "number" && snapshot.hostOsPendingSecurityUpdates > 0
            ? Math.round(snapshot.hostOsPendingSecurityUpdates)
            : 0;
    const hostOsPatchAgeDays = computePatchAgeDays(snapshot.hostOsLastPatchedAt);
    const hostOsCacheAgeDays =
        typeof snapshot.hostOsAptCacheAgeDays === "number" && snapshot.hostOsAptCacheAgeDays >= 0
            ? Math.round(snapshot.hostOsAptCacheAgeDays)
            : null;
    const hostOsPatchStale = isLinuxHost && (
        (hostOsPatchAgeDays !== null && hostOsPatchAgeDays >= LINUX_PATCH_STALE_DAYS)
        || (hostOsCacheAgeDays !== null && hostOsCacheAgeDays >= LINUX_PATCH_STALE_DAYS)
    );
    const hostOsLtsEolDays = React.useMemo(() => {
        if (typeof snapshot.hostOsLtsEolDate !== "string" || !snapshot.hostOsLtsEolDate.trim()) return null;
        const parsed = Date.parse(`${snapshot.hostOsLtsEolDate.trim()}T00:00:00Z`);
        if (!Number.isFinite(parsed)) return null;
        return Math.floor((parsed - Date.now()) / 86_400_000);
    }, [snapshot.hostOsLtsEolDate]);
    const hostOsLtsEolSoon = hostOsLtsEolDays !== null && hostOsLtsEolDays <= LINUX_LTS_EOL_WARN_DAYS;
    const hasLinuxOsStatusSignal =
        typeof snapshot.hostOsRebootRequired === "boolean"
        || typeof snapshot.hostOsPendingSecurityUpdates === "number"
        || (typeof snapshot.hostOsLastPatchedAt === "string" && snapshot.hostOsLastPatchedAt.trim().length > 0);
    if (hasLinuxOsStatusSignal) {
        const osStatusValue = hostOsRebootDue
            ? t("diagHostLinuxOsStatusReboot")
            : hostOsPendingSecCount > 0
                ? t("diagHostLinuxOsStatusUpdates", { count: hostOsPendingSecCount })
                : hostOsLtsEolSoon
                    ? t("diagHostLinuxOsStatusEol", { date: snapshot.hostOsLtsEolDate ?? "" })
                    : hostOsPatchStale
                        ? t("diagHostLinuxOsStatusStale", {
                            days: Math.max(hostOsPatchAgeDays ?? 0, hostOsCacheAgeDays ?? 0),
                        })
                        : t("diagHostLinuxOsStatusOk");
        const lastPatchedLabel = formatHostTimestamp(snapshot.hostOsLastPatchedAt, intlLocale);
        const osAlert = hostOsRebootDue || hostOsPendingSecCount > 0 || hostOsPatchStale || hostOsLtsEolSoon;
        metrics.push({
            key: "linuxHostOsMaintenance",
            testId: "host-health-metric-linux-os-maintenance",
            label: t("diagHostLinuxOsStatus"),
            value: osStatusValue,
            detail: lastPatchedLabel
                ? t("diagHostLinuxOsLastPatched", { time: lastPatchedLabel })
                : undefined,
            alert: osAlert,
            tone: osAlert ? "warning" : "success",
        });
    }

    const linuxMaintenanceReasons: string[] = [];
    if (isLinuxHost) {
        if (hostBootLow) {
            linuxMaintenanceReasons.push(t("diagLinuxMaintReasonBoot"));
        }
        if (hostOsRebootDue) {
            linuxMaintenanceReasons.push(t("diagLinuxMaintReasonReboot"));
        }
        if (hostOsPendingSecCount > 0) {
            linuxMaintenanceReasons.push(t("diagLinuxMaintReasonUpdates", { count: hostOsPendingSecCount }));
        }
        if (hostOsPatchStale) {
            linuxMaintenanceReasons.push(t("diagLinuxMaintReasonStale", {
                days: Math.max(hostOsPatchAgeDays ?? 0, hostOsCacheAgeDays ?? 0),
            }));
        }
        if (hostOsLtsEolSoon && snapshot.hostOsLtsEolDate) {
            linuxMaintenanceReasons.push(t("diagLinuxMaintReasonEol", { date: snapshot.hostOsLtsEolDate }));
        }
    }
    const showLinuxMaintenanceGuidance = isLinuxHost && linuxMaintenanceReasons.length > 0;

    if (metrics.length === 0 && !snapshot.stale) {
        return null;
    }

    const updatedLabel = formatHostTimestamp(snapshot.updatedAt, intlLocale);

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
                        <DnsRounded fontSize="small" color={anyAlert ? "warning" : "primary"} aria-hidden="true"/>
                        <Typography variant="subtitle2" component="h3" sx={{
                            fontWeight: 700
                        }}>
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
                        {showBackupVerification && (
                            <Chip
                                size="small"
                                data-testid="host-health-backup-verify-badge"
                                color={
                                    snapshot.backupVerifyPassed === true
                                        ? "success"
                                        : snapshot.backupVerifyPassed === false
                                            ? "warning"
                                            : "default"
                                }
                                variant={snapshot.backupVerifyPassed === false ? "filled" : "outlined"}
                                icon={
                                    snapshot.backupVerifyPassed === true
                                        ? <CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>
                                        : snapshot.backupVerifyPassed === false
                                            ? <WarningAmberRounded fontSize="small" aria-hidden="true"/>
                                            : undefined
                                }
                                label={
                                    snapshot.backupVerifyPassed === true
                                        ? t("diagHostBackupBadgeVerified")
                                        : snapshot.backupVerifyPassed === false
                                            ? t("diagHostBackupBadgeFailed")
                                            : t("diagHostBackupBadgePending")
                                }
                            />
                        )}
                    </Stack>
                    {updatedLabel && (
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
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
                        {metrics.map((metric) => {
                            const valueColor = metric.alert || metric.tone === "warning"
                                ? "warning.main"
                                : metric.tone === "success"
                                    ? "success.main"
                                    : "text.primary";
                            return (
                                <Box
                                    key={metric.key}
                                    data-testid={metric.testId}
                                    sx={{
                                        px: 1.25,
                                        py: 0.75,
                                        borderRadius: 1,
                                        border: "1px solid",
                                        borderColor: metric.alert ? "warning.main" : "divider",
                                    }}
                                >
                                    <Typography
                                        component="dt"
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block"
                                        }}>
                                        {metric.label}
                                    </Typography>
                                    <Typography
                                        component="dd"
                                        variant="body2"
                                        color={valueColor}
                                        sx={{
                                            fontWeight: 700,
                                            m: 0,
                                            overflowWrap: "anywhere"
                                        }}>
                                        {metric.value}
                                    </Typography>
                                    {metric.detail && (
                                        <Typography
                                            variant="caption"
                                            color={metric.alert ? "warning.main" : "text.secondary"}
                                            sx={{
                                                display: "block",
                                                mt: 0.25,
                                                overflowWrap: "anywhere"
                                            }}>
                                            {metric.detail}
                                        </Typography>
                                    )}
                                </Box>
                            );
                        })}
                    </Box>
                )}

                {showWindowsMaintenanceGuidance && (
                    <Alert
                        severity="warning"
                        icon={<BuildRounded fontSize="small" aria-hidden="true"/>}
                        data-testid="windows-host-maintenance-guidance-card"
                        sx={{mt: 0.5}}
                    >
                        <Stack spacing={1}>
                            <Typography variant="subtitle2" sx={{
                                fontWeight: 700
                            }}>
                                {t("diagWinMaintTitle")}
                            </Typography>
                            <Typography variant="body2">
                                {t("diagWinMaintIntro")}
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                {wslMaintenanceReasons.map((reason, idx) => (
                                    <Chip
                                        key={idx}
                                        size="small"
                                        color="warning"
                                        variant="outlined"
                                        label={reason}
                                        data-testid={`windows-host-maintenance-reason-${idx}`}
                                    />
                                ))}
                            </Stack>
                            <Box
                                component="ol"
                                sx={{
                                    m: 0,
                                    ps: 2.5,
                                    fontSize: "0.84rem",
                                    "& li": {mb: 0.4},
                                }}
                            >
                                <li>{t("diagWinMaintStep1")}</li>
                                <li>{t("diagWinMaintStep2")}</li>
                                <li>{t("diagWinMaintStep3")}</li>
                                <li>{t("diagWinMaintStep4")}</li>
                            </Box>
                        </Stack>
                    </Alert>
                )}

                {showLinuxMaintenanceGuidance && (
                    <Alert
                        severity="warning"
                        icon={<BuildRounded fontSize="small" aria-hidden="true"/>}
                        data-testid="linux-host-maintenance-guidance-card"
                        sx={{mt: 0.5}}
                    >
                        <Stack spacing={1}>
                            <Typography variant="subtitle2" sx={{
                                fontWeight: 700
                            }}>
                                {t("diagLinuxMaintTitle")}
                            </Typography>
                            <Typography variant="body2">
                                {t("diagLinuxMaintIntro")}
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                {linuxMaintenanceReasons.map((reason, idx) => (
                                    <Chip
                                        key={idx}
                                        size="small"
                                        color="warning"
                                        variant="outlined"
                                        label={reason}
                                        data-testid={`linux-host-maintenance-reason-${idx}`}
                                    />
                                ))}
                            </Stack>
                            <Box
                                component="ol"
                                sx={{
                                    m: 0,
                                    ps: 2.5,
                                    fontSize: "0.84rem",
                                    "& li": {mb: 0.4},
                                }}
                            >
                                <li>{t("diagLinuxMaintStep1")}</li>
                                <li>{t("diagLinuxMaintStep2")}</li>
                                <li>{t("diagLinuxMaintStep3")}</li>
                            </Box>
                        </Stack>
                    </Alert>
                )}
            </Stack>
        </Paper>
    );
}
