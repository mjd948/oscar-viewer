"use client";

import React, {useContext} from "react";
import {Alert, Box, Button, Chip, Paper, Stack, Typography} from "@mui/material";
import BatteryAlertRounded from "@mui/icons-material/BatteryAlertRounded";
import BatteryChargingFullRounded from "@mui/icons-material/BatteryChargingFullRounded";
import BoltRounded from "@mui/icons-material/BoltRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import PowerOffRounded from "@mui/icons-material/PowerOffRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    formatUpsRuntime,
    isUpsAlertState,
    isUpsCriticalState,
    type UpsPowerStatus,
} from "@/lib/data/oscar/UpsStatusApi";

export interface UpsStatusPanelProps {
    status: UpsPowerStatus | null;
}

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

export function getUpsStatusLabel(status: UpsPowerStatus, t: TranslateFn): string {
    switch (status.status) {
        case "ONLINE":
            return t("upsStatusOnline");
        case "ON_BATTERY":
            return t("upsStatusOnBattery");
        case "LOW_BATTERY":
            return t("upsStatusLowBattery");
        case "SHUTTING_DOWN":
            return t("upsStatusShuttingDown");
        case "COMMS_LOST":
            return t("upsStatusCommsLost");
        case "STALE":
            return t("upsStatusStale");
        default:
            return t("upsStatusUnconfigured");
    }
}

export function getUpsOperatorMessage(status: UpsPowerStatus, t: TranslateFn): string {
    const custom = status.message?.trim();
    if (custom) {
        return custom;
    }
    if (status.status === "SHUTTING_DOWN" || status.shutdownInProgress) {
        return t("upsDefaultMessageShuttingDown");
    }
    if (status.status === "LOW_BATTERY") {
        return t("upsDefaultMessageLowBattery");
    }
    if (status.overload) {
        return t("upsDefaultMessageOverload");
    }
    if (status.status === "ON_BATTERY") {
        return t("upsDefaultMessageOnBattery");
    }
    if (status.status === "COMMS_LOST") {
        return t("upsDefaultMessageCommsLost");
    }
    if (status.status === "STALE") {
        return t("upsDefaultMessageStale");
    }
    if (status.replaceBattery) {
        return t("upsDefaultMessageReplaceBattery");
    }
    return t("upsDefaultMessageOnline");
}

function formatHeartbeatTimestamp(raw: string | null | undefined, intlLocale: string): string | null {
    if (!raw) {
        return null;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
        return raw;
    }
    return parsed.toLocaleString(intlLocale);
}

/**
 * Compact UPS power & battery status strip rendered on /health strictly when a host
 * UPS monitoring agent is configured. Unconfigured and unavailable states render null.
 */
export default function UpsStatusPanel({status}: UpsStatusPanelProps) {
    const {language, t} = useLanguage();

    if (!status || !status.configured) {
        return null;
    }

    const intlLocale = getIntlLocale(language);
    const isAlert = isUpsAlertState(status);
    const isCritical = isUpsCriticalState(status);
    const chipColor: "success" | "warning" | "error" = isCritical
        ? "error"
        : isAlert
            ? "warning"
            : "success";
    const borderColor = isCritical
        ? "error.main"
        : isAlert
            ? "warning.main"
            : "divider";
    const accentBg = isCritical
        ? "rgba(211, 47, 47, 0.06)"
        : isAlert
            ? "rgba(237, 108, 2, 0.06)"
            : "background.paper";

    const runtimeLabels = {
        hoursShort: t("upsRuntimeHoursShort"),
        minutesShort: t("upsRuntimeMinutesShort"),
        secondsShort: t("upsRuntimeSecondsShort"),
    };
    const runtimeText = formatUpsRuntime(status.batteryRuntimeSeconds, runtimeLabels);
    const stateLabel = getUpsStatusLabel(status, t);
    const operatorMessage = getUpsOperatorMessage(status, t);

    const StatusIcon = isCritical
        ? PowerOffRounded
        : isAlert
            ? BatteryAlertRounded
            : BatteryChargingFullRounded;

    const thresholdParts: string[] = [];
    if (typeof status.shutdownPolicy?.minBatteryPct === "number" && Number.isFinite(status.shutdownPolicy.minBatteryPct)) {
        thresholdParts.push(`≤ ${Math.round(status.shutdownPolicy.minBatteryPct)}%`);
    }
    const minRuntimeFormatted = formatUpsRuntime(status.shutdownPolicy?.minRuntimeSeconds, runtimeLabels);
    if (minRuntimeFormatted) {
        thresholdParts.push(`≤ ${minRuntimeFormatted}`);
    }

    const heartbeatText = formatHeartbeatTimestamp(status.updatedAt ?? status.checkedAt, intlLocale);

    const detailEntries: Array<{label: string; value: string}> = [];
    if (status.model) {
        detailEntries.push({label: t("upsDetailModel"), value: status.model});
    }
    if (status.upsName) {
        detailEntries.push({label: t("upsDetailName"), value: status.upsName});
    }
    if (status.driver) {
        detailEntries.push({label: t("upsDetailDriver"), value: status.driver});
    }
    if (typeof status.inputVoltage === "number" && Number.isFinite(status.inputVoltage)) {
        detailEntries.push({label: t("upsDetailInputVoltage"), value: `${status.inputVoltage.toFixed(1)} V`});
    }
    if (status.shutdownPolicy) {
        detailEntries.push({
            label: t("upsDetailAutoShutdown"),
            value: status.shutdownPolicy.autoShutdownEnabled
                ? t("upsDetailAutoShutdownEnabled")
                : t("upsDetailAutoShutdownDisabled"),
        });
        if (thresholdParts.length > 0) {
            detailEntries.push({
                label: t("upsDetailShutdownThresholds"),
                value: thresholdParts.join(" · "),
            });
        }
        if (typeof status.shutdownPolicy.powerOffHost === "boolean") {
            detailEntries.push({
                label: t("upsDetailPowerOffHost"),
                value: status.shutdownPolicy.powerOffHost
                    ? t("upsDetailAutoShutdownEnabled")
                    : t("upsDetailAutoShutdownDisabled"),
            });
        }
    }
    if (heartbeatText) {
        detailEntries.push({label: t("upsDetailLastHeartbeat"), value: heartbeatText});
    }

    return (
        <Paper
            variant="outlined"
            data-testid="ups-status-panel"
            sx={{
                p: 1.5,
                borderColor,
                borderInlineStartWidth: isAlert ? 4 : 1,
                bgcolor: accentBg,
            }}
        >
            <Stack spacing={1}>
                <Stack
                    direction={{xs: "column", md: "row"}}
                    spacing={1.25}
                    role={isAlert ? "alert" : undefined}
                    aria-live={isAlert ? "assertive" : undefined}
                    data-testid="ups-status-primary"
                    sx={{
                        alignItems: {xs: "flex-start", md: "center"},
                        justifyContent: "space-between"
                    }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <StatusIcon
                            aria-hidden="true"
                            fontSize="small"
                            color={chipColor}
                        />
                        <Typography variant="body2" component="span" sx={{
                            fontWeight: 700
                        }}>
                            {t("upsPowerBackup")}
                        </Typography>
                        <Chip
                            size="small"
                            color={chipColor}
                            variant={isAlert ? "filled" : "outlined"}
                            label={stateLabel}
                            data-testid="ups-status-chip"
                            sx={{fontWeight: 700}}
                        />
                        {status.overload && (
                            <Chip
                                size="small"
                                color="error"
                                variant="filled"
                                icon={<BoltRounded aria-hidden="true"/>}
                                label={t("upsFlagOverload")}
                                data-testid="ups-overload-chip"
                            />
                        )}
                        {status.replaceBattery && (
                            <Chip
                                size="small"
                                color="warning"
                                variant="outlined"
                                label={t("upsFlagReplaceBattery")}
                                data-testid="ups-replace-battery-chip"
                            />
                        )}
                        {typeof status.batteryChargePct === "number" && Number.isFinite(status.batteryChargePct) && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={t("upsBatteryCharge", {pct: Math.round(status.batteryChargePct)})}
                                data-testid="ups-battery-pct-chip"
                            />
                        )}
                        {runtimeText && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={t("upsEstimatedRuntime", {runtime: runtimeText})}
                                data-testid="ups-runtime-chip"
                            />
                        )}
                        {typeof status.loadPct === "number" && Number.isFinite(status.loadPct) && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={t("upsLoadPct", {pct: Math.round(status.loadPct)})}
                                data-testid="ups-load-pct-chip"
                            />
                        )}
                    </Stack>
                    <Typography
                        variant="body2"
                        color={isCritical ? "error.main" : "text.secondary"}
                        data-testid="ups-status-message"
                        sx={{
                            fontWeight: isAlert ? 600 : 400
                        }}
                    >
                        {operatorMessage}
                    </Typography>
                </Stack>

                {detailEntries.length > 0 && (
                    <Box
                        component="details"
                        data-testid="ups-status-details"
                        sx={{
                            pt: 0.25,
                            "& > summary": {
                                cursor: "pointer",
                                userSelect: "none",
                                fontSize: "0.8125rem",
                                color: "text.secondary",
                                minBlockSize: "24px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 0.5,
                                borderRadius: 0.5,
                                "&:focus-visible": {
                                    outline: "2px solid",
                                    outlineColor: "primary.main",
                                    outlineOffset: "2px",
                                },
                            },
                        }}
                    >
                        <summary>{t("upsDetailsSummary")}</summary>
                        <Box
                            component="dl"
                            sx={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                                gap: 1.25,
                                mt: 1,
                                mb: 0,
                                pt: 1,
                                borderTop: "1px solid",
                                borderColor: "divider",
                            }}
                        >
                            {detailEntries.map((entry) => (
                                <Box key={entry.label} sx={{minInlineSize: 0}}>
                                    <Typography
                                        component="dt"
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block"
                                        }}>
                                        {entry.label}
                                    </Typography>
                                    <Typography
                                        component="dd"
                                        variant="body2"
                                        sx={{m: 0, fontWeight: 500, overflowWrap: "anywhere"}}
                                    >
                                        {entry.value}
                                    </Typography>
                                </Box>
                            ))}
                        </Box>
                    </Box>
                )}
            </Stack>
        </Paper>
    );
}

/**
 * Compact, single-row global top alert banner rendered inside <main> strictly during
 * active UPS power-loss, shutdown, overload, battery-fault, or comms-lost/stale states.
 * Renders null when unconfigured or healthy ONLINE so operators see zero clutter.
 */
export function UpsGlobalAlertBanner({status}: UpsStatusPanelProps) {
    const {t} = useLanguage();
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);

    if (!status || !isUpsAlertState(status)) {
        return null;
    }

    const isCritical = isUpsCriticalState(status);
    const stateLabel = getUpsStatusLabel(status, t);
    const runtimeText = formatUpsRuntime(status.batteryRuntimeSeconds, {
        hoursShort: t("upsRuntimeHoursShort"),
        minutesShort: t("upsRuntimeMinutesShort"),
        secondsShort: t("upsRuntimeSecondsShort"),
    });
    const operatorMessage = getUpsOperatorMessage(status, t);
    const powerDetailsHref = scopedHref("/health?tab=infrastructure");

    const metricParts: string[] = [];
    if (typeof status.batteryChargePct === "number" && Number.isFinite(status.batteryChargePct)) {
        metricParts.push(t("upsBatteryCharge", {pct: Math.round(status.batteryChargePct)}));
    }
    if (runtimeText) {
        metricParts.push(t("upsEstimatedRuntime", {runtime: runtimeText}));
    }

    return (
        <Alert
            severity={isCritical ? "error" : "warning"}
            variant="filled"
            role="alert"
            aria-live="assertive"
            icon={
                isCritical
                    ? <PowerOffRounded aria-hidden="true" fontSize="small"/>
                    : <BatteryAlertRounded aria-hidden="true" fontSize="small"/>
            }
            action={
                <Button
                    component="a"
                    href={powerDetailsHref}
                    color="inherit"
                    size="small"
                    variant="outlined"
                    endIcon={<OpenInNewRounded aria-hidden="true" fontSize="small"/>}
                    data-testid="ups-global-alert-health-link"
                    sx={{
                        textTransform: "none",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        borderColor: "rgba(255, 255, 255, 0.65)",
                        minBlockSize: "28px",
                        "@media (pointer: coarse)": {
                            minBlockSize: "44px",
                        },
                    }}
                >
                    {t("upsGlobalAlertOpenHealth")}
                </Button>
            }
            data-testid="ups-global-alert-banner"
            sx={{
                mb: 2,
                py: 0.5,
                alignItems: "center",
                displayPrint: "none",
                "& .MuiAlert-icon": {
                    py: 0.25,
                },
                "& .MuiAlert-message": {
                    py: 0.25,
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    columnGap: 1,
                    rowGap: 0.25,
                    minInlineSize: 0,
                },
                "& .MuiAlert-action": {
                    pt: 0,
                    alignItems: "center",
                },
            }}
        >
            <Typography variant="body2" component="span" sx={{
                fontWeight: 700
            }}>
                {t("upsGlobalAlertPrefix", {state: stateLabel})}
            </Typography>
            {metricParts.length > 0 && (
                <Typography variant="body2" component="span" data-testid="ups-global-alert-metrics" sx={{
                    fontWeight: 600
                }}>
                    {`· ${metricParts.join(" · ")}`}
                </Typography>
            )}
            <Typography variant="body2" component="span" data-testid="ups-global-alert-message">
                {`— ${operatorMessage}`}
            </Typography>
        </Alert>
    );
}
