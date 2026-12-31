"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext, useEffect, useId, useMemo, useState} from "react";
import {
    Box,
    Button,
    Chip,
    Divider,
    Link as MuiLink,
    List,
    ListItem,
    ListItemText,
    Paper,
    Popover,
    Stack,
    Tooltip,
    Typography,
} from "@mui/material";
import BuildRounded from "@mui/icons-material/BuildRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import GppMaybeRounded from "@mui/icons-material/GppMaybeRounded";
import MonitorHeartRounded from "@mui/icons-material/MonitorHeartRounded";
import NotificationsActiveRounded from "@mui/icons-material/NotificationsActiveRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import SensorsOffRounded from "@mui/icons-material/SensorsOffRounded";
import VideocamOffRounded from "@mui/icons-material/VideocamOffRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import type {ActiveLiveAlarm} from "@/lib/state/EventDataSlice";
import {
    type AffectedSummaryItem,
    type ExceptionStripSummary,
    fetchSubsystemDiagnosticsSafe,
    sanitizeTargetForTestId,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    classifyDiagnosticTarget,
    formatDiagnosticTimestamp,
    formatDtcTitle,
    formatTargetLabel,
} from "@/lib/data/oscar/diagnosticsI18n";
import "@/app/_components/GlobalActiveAlarmBanner.css";

type PillCategory = "cameras" | "rpms" | "tampers" | "maintenance";

export interface CollapsedLaneExceptionStripProps {
    onExpand: () => void;
    /** Optional preloaded exception summary (skips network polling when provided). */
    exceptionStrip?: ExceptionStripSummary | null;
    /** Optional total lane count hint shown next to the Lane Status label. */
    laneCount?: number;
    /** Optional active live radiation alarms surfaced ahead of subsystem exception pills. */
    activeLiveAlarms?: ActiveLiveAlarm[];
    /** Optional callback invoked before navigating to a lane link (e.g. to sync Redux currentLane). */
    onSelectLane?: (laneName: string) => void;
    /** Controls whether internal polling is enabled when `exceptionStrip` prop is omitted. */
    fetchEnabled?: boolean;
}

export interface ExpandedLaneExceptionSummaryProps {
    /** Optional preloaded exception summary (skips network polling when provided). */
    exceptionStrip?: ExceptionStripSummary | null;
    /** Optional total lane count hint shown next to the Lane Status heading. */
    laneCount?: number;
    /** Optional active live radiation alarms surfaced ahead of subsystem exception pills. */
    activeLiveAlarms?: ActiveLiveAlarm[];
    /** Optional callback invoked before navigating to a lane link. */
    onSelectLane?: (laneName: string) => void;
    /** Controls whether internal polling is enabled when `exceptionStrip` prop is omitted. */
    fetchEnabled?: boolean;
}

const POLL_INTERVAL_MS = 30_000;

function matchesCategory(item: AffectedSummaryItem, category: PillCategory): boolean {
    const normalizedType = String(item.type ?? "").toUpperCase();
    switch (category) {
        case "cameras":
            return normalizedType === "CAMERA_DOWN";
        case "rpms":
            return normalizedType === "RPM_OFFLINE";
        case "tampers":
            return normalizedType === "TAMPER_ACTIVE";
        case "maintenance":
            return normalizedType === "MAINTENANCE_DTC"
                || (normalizedType !== "CAMERA_DOWN"
                    && normalizedType !== "RPM_OFFLINE"
                    && normalizedType !== "TAMPER_ACTIVE");
    }
}

function useLaneExceptionStripData(
    controlledStrip: ExceptionStripSummary | null | undefined,
    fetchEnabled: boolean,
) {
    const dataSourceCtx = useContext(DataSourceContext);
    const activeViewKey = dataSourceCtx?.activeViewKey ?? null;
    const [fetchedStrip, setFetchedStrip] = useState<ExceptionStripSummary | null>(null);
    const isControlled = controlledStrip !== undefined;

    useEffect(() => {
        if (isControlled || !fetchEnabled) {
            return;
        }
        let active = true;
        let inFlight: AbortController | null = null;

        const load = async () => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            inFlight?.abort();
            const controller = new AbortController();
            inFlight = controller;
            const payload = await fetchSubsystemDiagnosticsSafe({
                domain: "ALL",
                view: activeViewKey,
                includeDismissed: false,
                windowDays: 30,
                signal: controller.signal,
                priority: "low",
            });
            if (active && !controller.signal.aborted) {
                const rawStrip = payload?.exceptionStrip ?? null;
                if (rawStrip && Array.isArray(payload?.indicators) && payload.indicators.length > 0) {
                    const indByKey = new Map(
                        payload.indicators.map((ind) => [`${ind.targetUid}|${ind.dtcCode}`, ind]),
                    );
                    const enrichedSummary = (rawStrip.affectedSummary ?? []).map((item) => {
                        const match = item.dtcCode ? indByKey.get(`${item.targetUid}|${item.dtcCode}`) : undefined;
                        if (!match) return item;
                        return {
                            ...item,
                            domain: item.domain ?? match.domain,
                            subsystemType: item.subsystemType ?? match.subsystemType,
                            equipmentFamily: item.equipmentFamily ?? match.equipmentFamily,
                            drilldownLinks: item.drilldownLinks ?? match.drilldownLinks,
                        };
                    });
                    setFetchedStrip({...rawStrip, affectedSummary: enrichedSummary});
                } else {
                    setFetchedStrip(rawStrip);
                }
            }
        };

        void load();
        const timer = window.setInterval(() => {
            void load();
        }, POLL_INTERVAL_MS);

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                void load();
            }
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", handleVisibility);
        }

        return () => {
            active = false;
            inFlight?.abort();
            window.clearInterval(timer);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", handleVisibility);
            }
        };
    }, [activeViewKey, fetchEnabled, isControlled]);

    return isControlled ? controlledStrip : fetchedStrip;
}

function LaneExceptionStripCore({
    variant,
    onExpand,
    exceptionStrip: controlledStrip,
    laneCount,
    activeLiveAlarms = [],
    onSelectLane,
    fetchEnabled = true,
}: {
    variant: "collapsed" | "expanded";
    onExpand?: () => void;
    exceptionStrip?: ExceptionStripSummary | null;
    laneCount?: number;
    activeLiveAlarms?: ActiveLiveAlarm[];
    onSelectLane?: (laneName: string) => void;
    fetchEnabled?: boolean;
}) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);
    const popoverId = useId();

    const strip = useLaneExceptionStripData(controlledStrip, fetchEnabled);
    const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
    const [activeCategory, setActiveCategory] = useState<PillCategory | null>(null);

    const camerasDown = strip?.camerasDown ?? 0;
    const rpmsOffline = strip?.rpmsOffline ?? 0;
    const tampersActive = strip?.tampersActive ?? 0;
    const activeMaintenanceCount = strip?.activeMaintenanceCount ?? 0;
    const criticalMaintenanceCount = strip?.criticalMaintenanceCount ?? 0;
    const hasActiveLiveAlarms = activeLiveAlarms.length > 0;
    const hasAnyIssue = hasActiveLiveAlarms || camerasDown > 0 || rpmsOffline > 0 || tampersActive > 0 || activeMaintenanceCount > 0;

    const popoverItems = useMemo(() => {
        if (!activeCategory || !strip?.affectedSummary) {
            return [];
        }
        return strip.affectedSummary.filter((item) => matchesCategory(item, activeCategory));
    }, [activeCategory, strip]);

    const openPopover = (category: PillCategory, event: React.MouseEvent<HTMLButtonElement>) => {
        setAnchorEl(event.currentTarget);
        setActiveCategory(category);
    };

    const closePopover = () => {
        setAnchorEl(null);
        setActiveCategory(null);
    };

    const popoverTitle = useMemo(() => {
        switch (activeCategory) {
            case "cameras":
                return t("diagExceptionCamerasDownTitle");
            case "rpms":
                return t("diagExceptionRpmsOfflineTitle");
            case "tampers":
                return t("diagExceptionTampersActiveTitle");
            case "maintenance":
                return t("diagExceptionMaintenanceTitle");
            default:
                return t("diagSubsystemHealthTitle");
        }
    }, [activeCategory, t]);

    const healthHref = scopedHref("/health?tab=issues");

    const buildLaneHref = (label: string) => {
        const base = scopedHref("/lane-view");
        const separator = base.includes("?") ? "&" : "?";
        return `${base}${separator}name=${encodeURIComponent(label)}`;
    };

    const pillButtonSx = {
        textTransform: "none",
        fontWeight: 600,
        borderRadius: "999px",
        px: 1.25,
        py: 0.25,
        minBlockSize: "28px",
        lineHeight: 1.3,
        whiteSpace: "nowrap",
        "@media (pointer: coarse)": {
            minBlockSize: "44px",
            px: 1.5,
        },
        "&:focus-visible": {
            outline: "2px solid",
            outlineColor: "primary.main",
            outlineOffset: "2px",
        },
        "@media (forced-colors: active)": {
            border: "1px solid ButtonText",
        },
    } as const;

    // WCAG 2.1 AA (>= 4.5:1) filled pill surfaces across both light and dark modes.
    // MUI v5 dark palette.error.main (#f44336) with #ffffff text is only 3.68:1, and
    // light palette.warning.main (#ed6c02) with #ffffff text is 3.17:1.
    const errorPillButtonSx = {
        ...pillButtonSx,
        backgroundColor: "#c62828",
        color: "#ffffff",
        "&:hover": {
            backgroundColor: "#b71c1c",
        },
    } as const;

    const warningPillButtonSx = (theme: {palette: {mode: string}}) => ({
        ...pillButtonSx,
        ...(theme.palette.mode === "dark"
            ? {
                backgroundColor: "#ffa726",
                color: "#121212",
                "&:hover": {
                    backgroundColor: "#ffb74d",
                },
            }
            : {
                backgroundColor: "#9a3412",
                color: "#ffffff",
                "&:hover": {
                    backgroundColor: "#7c2d12",
                },
            }),
    });

    const popoverOpen = Boolean(anchorEl && activeCategory);

    const pillsContent = (
        <>
            {typeof laneCount === "number" && laneCount > 0 && (
                <Typography variant="caption" component="span" sx={{
                    color: "text.secondary"
                }}>
                    {t("diagLaneCountCompact", {count: laneCount})}
                </Typography>
            )}

            {activeLiveAlarms.map((alarm) => (
                <Button
                    key={`live-alarm-${alarm.laneName}`}
                    component="a"
                    href={buildLaneHref(alarm.laneName)}
                    size="small"
                    variant="contained"
                    color="error"
                    className="oscar-lane-alarm-pulsing"
                    startIcon={<NotificationsActiveRounded fontSize="small" aria-hidden="true"/>}
                    onClick={() => onSelectLane?.(alarm.laneName)}
                    data-testid={`exception-pill-active-alarm-${alarm.laneName}`}
                    sx={errorPillButtonSx}
                >
                    {`${t("alarmBadgeShort")}: ${alarm.laneName}`}
                </Button>
            ))}

            {strip && !hasAnyIssue && (
                <Chip
                    size="small"
                    color="success"
                    variant="outlined"
                    icon={<CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>}
                    label={t("diagAllSubsystemsNominal")}
                    data-testid="exception-pill-nominal"
                    sx={{
                        fontWeight: 500,
                        opacity: 0.9,
                        "@media (forced-colors: active)": {
                            borderColor: "CanvasText",
                        },
                    }}
                />
            )}

            {camerasDown > 0 && (
                <Button
                    type="button"
                    size="small"
                    variant="contained"
                    color="error"
                    startIcon={<VideocamOffRounded fontSize="small" aria-hidden="true"/>}
                    aria-haspopup="dialog"
                    aria-expanded={popoverOpen && activeCategory === "cameras"}
                    aria-controls={popoverOpen && activeCategory === "cameras" ? popoverId : undefined}
                    onClick={(e) => openPopover("cameras", e)}
                    data-testid="exception-pill-cameras"
                    sx={errorPillButtonSx}
                >
                    {t("diagExceptionCamerasPill", {count: camerasDown})}
                </Button>
            )}

            {rpmsOffline > 0 && (
                <Button
                    type="button"
                    size="small"
                    variant="contained"
                    color="error"
                    startIcon={<SensorsOffRounded fontSize="small" aria-hidden="true"/>}
                    aria-haspopup="dialog"
                    aria-expanded={popoverOpen && activeCategory === "rpms"}
                    aria-controls={popoverOpen && activeCategory === "rpms" ? popoverId : undefined}
                    onClick={(e) => openPopover("rpms", e)}
                    data-testid="exception-pill-rpms"
                    sx={errorPillButtonSx}
                >
                    {t("diagExceptionRpmsPill", {count: rpmsOffline})}
                </Button>
            )}

            {tampersActive > 0 && (
                <Button
                    type="button"
                    size="small"
                    variant="contained"
                    color="warning"
                    startIcon={<GppMaybeRounded fontSize="small" aria-hidden="true"/>}
                    aria-haspopup="dialog"
                    aria-expanded={popoverOpen && activeCategory === "tampers"}
                    aria-controls={popoverOpen && activeCategory === "tampers" ? popoverId : undefined}
                    onClick={(e) => openPopover("tampers", e)}
                    data-testid="exception-pill-tampers"
                    sx={warningPillButtonSx}
                >
                    {t("diagExceptionTampersPill", {count: tampersActive})}
                </Button>
            )}

            {activeMaintenanceCount > 0 && (
                <Button
                    type="button"
                    size="small"
                    variant="contained"
                    color={criticalMaintenanceCount > 0 ? "error" : "warning"}
                    startIcon={<BuildRounded fontSize="small" aria-hidden="true"/>}
                    aria-haspopup="dialog"
                    aria-expanded={popoverOpen && activeCategory === "maintenance"}
                    aria-controls={popoverOpen && activeCategory === "maintenance" ? popoverId : undefined}
                    onClick={(e) => openPopover("maintenance", e)}
                    data-testid="exception-pill-maintenance"
                    sx={criticalMaintenanceCount > 0 ? errorPillButtonSx : warningPillButtonSx}
                >
                    {t("diagExceptionMaintenancePill", {count: activeMaintenanceCount})}
                </Button>
            )}
        </>
    );

    const popoverElement = (
        <Popover
            id={popoverId}
            open={popoverOpen}
            anchorEl={anchorEl}
            onClose={closePopover}
            anchorOrigin={{vertical: "bottom", horizontal: "left"}}
            transformOrigin={{vertical: "top", horizontal: "left"}}
            slotProps={{
                paper: {
                    sx: {
                        p: 1.5,
                        minWidth: 280,
                        maxWidth: 420,
                    },
                    role: "dialog",
                    "aria-label": popoverTitle,
                },
            }}
            data-testid="collapsed-lane-exception-popover"
        >
            <Stack spacing={1}>
                <Typography variant="subtitle2" sx={{
                    fontWeight: 700
                }}>
                    {popoverTitle}
                </Typography>
                <Divider/>
                {popoverItems.length > 0 ? (
                    <List dense disablePadding sx={{maxHeight: 260, overflowY: "auto"}}>
                        {popoverItems.map((item, idx) => {
                            const displayLabel = formatTargetLabel(item.targetUid, item.label, t);
                            const issueTitle = item.dtcCode ? formatDtcTitle(item.dtcCode, t) : null;
                            const formattedSince = item.since
                                ? formatDiagnosticTimestamp(item.since, intlLocale)
                                : null;
                            const dest = classifyDiagnosticTarget({
                                targetUid: item.targetUid,
                                targetLabel: item.label,
                                domain: item.domain,
                                subsystemType: item.subsystemType,
                                equipmentFamily: item.equipmentFamily,
                                dtcCode: item.dtcCode,
                                drilldownLinks: item.drilldownLinks,
                            });
                            const targetSlug = sanitizeTargetForTestId(item.label || item.targetUid);
                            const linkHref = dest === "lane"
                                ? (item.drilldownLinks?.laneView
                                    ? scopedHref(item.drilldownLinks.laneView)
                                    : buildLaneHref(item.label))
                                : dest === "infrastructure"
                                    ? scopedHref("/health?tab=infrastructure")
                                    : dest === "fleet"
                                        ? scopedHref("/health?tab=fleet")
                                        : scopedHref("/health?tab=issues");
                            const linkText = dest === "lane"
                                ? t("laneView")
                                : dest === "infrastructure"
                                    ? t("diagLinkHostAndPower")
                                    : dest === "fleet"
                                        ? t("diagLinkFleetAndMobile")
                                        : t("diagLinkMaintenanceIssues");
                            const linkTestId = dest === "lane"
                                ? `exception-popover-lane-link-${item.label}`
                                : dest === "infrastructure"
                                    ? `exception-popover-infra-link-${targetSlug}`
                                    : dest === "fleet"
                                        ? `exception-popover-fleet-link-${targetSlug}`
                                        : `exception-popover-issues-link-${targetSlug}`;
                            return (
                                <ListItem
                                    key={`${item.targetUid}-${item.dtcCode ?? item.type}-${idx}`}
                                    disableGutters
                                    sx={{alignItems: "flex-start", gap: 1.25}}
                                >
                                    <ListItemText
                                        sx={{minInlineSize: 0}}
                                        primary={
                                            <Stack
                                                direction="row"
                                                spacing={0.75}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Typography variant="body2" component="span" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {displayLabel}
                                                </Typography>
                                                {item.dtcCode && issueTitle && (
                                                    <Tooltip title={item.dtcCode} arrow>
                                                        <Chip
                                                            size="small"
                                                            variant="outlined"
                                                            color={item.severity === "CRITICAL" ? "error" : "warning"}
                                                            label={issueTitle}
                                                            data-dtc-code={item.dtcCode}
                                                            sx={{height: 22, fontSize: "0.72rem", maxWidth: "100%"}}
                                                        />
                                                    </Tooltip>
                                                )}
                                            </Stack>
                                        }
                                        secondary={formattedSince ? t("diagSinceLabel", {time: formattedSince}) : undefined}
                                    />
                                    <MuiLink
                                        href={linkHref}
                                        underline="hover"
                                        variant="caption"
                                        onClick={() => {
                                            if (dest === "lane") {
                                                onSelectLane?.(item.label);
                                            }
                                            closePopover();
                                        }}
                                        data-testid={linkTestId}
                                        sx={{
                                            fontWeight: 600,
                                            whiteSpace: "nowrap",
                                            flexShrink: 0,
                                            pt: 0.5
                                        }}>
                                        {linkText}
                                    </MuiLink>
                                </ListItem>
                            );
                        })}
                    </List>
                ) : (
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {t("diagExceptionSeeHealthConsole")}
                    </Typography>
                )}
                <Divider/>
                <Box sx={{display: "flex", justifyContent: "flex-end"}}>
                    <Button
                        component="a"
                        href={healthHref}
                        size="small"
                        variant="text"
                        endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                        onClick={closePopover}
                        data-testid="exception-popover-health-link"
                        sx={{textTransform: "none"}}
                    >
                        {t("diagOpenHealthConsole")}
                    </Button>
                </Box>
            </Stack>
        </Popover>
    );

    if (variant === "expanded") {
        return (
            <Stack
                direction="row"
                spacing={0.75}
                useFlexGap
                data-testid="expanded-lane-exception-summary"
                sx={{alignItems: "center", flexWrap: "wrap", minInlineSize: 0}}
            >
                {pillsContent}
                {popoverElement}
            </Stack>
        );
    }

    return (
        <Paper
            variant="outlined"
            data-testid="collapsed-lane-exception-strip"
            sx={{
                px: 1.5,
                py: 0.75,
                borderColor: hasActiveLiveAlarms ? "error.main" : hasAnyIssue ? "warning.main" : "divider",
                borderInlineStartWidth: hasAnyIssue ? 4 : 1,
            }}
        >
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
                    <MonitorHeartRounded fontSize="small" color="action" aria-hidden="true"/>
                    <Typography variant="subtitle2" component="span" sx={{
                        fontWeight: 700
                    }}>
                        {t("laneStatus")}
                    </Typography>
                    {pillsContent}
                </Stack>

                <Stack direction="row" spacing={1} sx={{
                    alignItems: "center"
                }}>
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        endIcon={<ExpandMoreRounded fontSize="small" aria-hidden="true"/>}
                        onClick={onExpand}
                        data-testid="collapsed-lane-expand-btn"
                        sx={{
                            textTransform: "none",
                            whiteSpace: "nowrap",
                            minBlockSize: "28px",
                            "@media (pointer: coarse)": {
                                minBlockSize: "44px",
                            },
                            "&:focus-visible": {
                                outline: "2px solid",
                                outlineColor: "primary.main",
                                outlineOffset: "2px",
                            },
                        }}
                    >
                        {t("diagExpandLaneStatus")}
                    </Button>
                </Stack>
            </Stack>

            {popoverElement}
        </Paper>
    );
}

export function ExpandedLaneExceptionSummary(props: ExpandedLaneExceptionSummaryProps) {
    return <LaneExceptionStripCore variant="expanded" {...props} />;
}

export default function CollapsedLaneExceptionStrip(props: CollapsedLaneExceptionStripProps) {
    return <LaneExceptionStripCore variant="collapsed" {...props} />;
}
