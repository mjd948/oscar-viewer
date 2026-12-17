"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useContext, useEffect, useMemo} from "react";
import {useSelector} from "react-redux";
import {Alert, Box, Button, IconButton, Stack, Typography} from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useAppDispatch} from "@/lib/state/Hooks";
import {RootState} from "@/lib/state/Store";
import {INode} from "@/lib/data/osh/Node";
import {
    type ActiveLiveAlarm,
    type AlarmBannerEvent,
    dismissAlarmBannerEvent,
    dismissAllLiveAlarms,
    type LiveAlarmType,
    selectAlarmBannerEvents,
    setSelectedEvent,
} from "@/lib/state/EventDataSlice";
import {useAdjudicationSync} from "@/app/_components/event-table/useAdjudicationSync";
import {selectAlarmBannerEnabled} from "@/lib/state/OSCARClientSlice";
import {setEventPreview, setSelectedRowId} from "@/lib/state/EventPreviewSlice";
import {buildEventDetailsHref} from "@/lib/data/oscar/EventLookup";
import {setAlarmBannerInteractionPaused} from "@/app/hooks/useGlobalAlarmStreamMonitor";
import "./GlobalActiveAlarmBanner.css";

export const MAX_VISIBLE_ALARM_BANNER_PILLS = 5;

export interface GlobalActiveAlarmBannerProps {
    /** Optional navigation handler (e.g. Next.js router.push). */
    onNavigate?: (href: string) => void;
    /** Optional controlled completed alarm events for focused tests. */
    eventsOverride?: AlarmBannerEvent[];
    /** Backward-compatible controlled alarms list (only event-ready alarms render). */
    alarmsOverride?: ActiveLiveAlarm[];
}

function localizedAlarmType(type: LiveAlarmType, t: (key: string) => string): string {
    switch (type) {
        case "Neutron":
            return t("alarmTypeNeutron");
        case "Gamma & Neutron":
            return t("alarmTypeGammaNeutron");
        default:
            return t("alarmTypeGamma");
    }
}

function buildEventHref(
    scopedHref: (path: string) => string,
    eventId?: string | null,
    nodeId?: string | null,
): string {
    const normalized = eventId?.trim();
    if (!normalized) {
        return scopedHref("/event-details");
    }
    try {
        return scopedHref(buildEventDetailsHref(normalized, nodeId));
    } catch {
        return scopedHref("/event-details");
    }
}

function coerceAlarmsOverride(alarms: ActiveLiveAlarm[]): AlarmBannerEvent[] {
    const ready: AlarmBannerEvent[] = [];
    for (const alarm of alarms) {
        const resolvedId = alarm.eventId?.trim() || alarm.eventData?.occupancyObsId?.trim() || null;
        if (!alarm.eventData && !resolvedId) {
            continue;
        }
        ready.push({
            id: resolvedId || `${alarm.laneName}#${alarm.eventData?.id ?? alarm.detectedAt}`,
            laneName: alarm.laneName,
            alarmType: alarm.alarmType,
            eventData: alarm.eventData as any,
            eventId: resolvedId,
            nodeId: alarm.nodeId ?? null,
            eventReadyAt: alarm.eventReadyAt ?? alarm.lastSeenAlarmAt ?? alarm.detectedAt,
        });
    }
    return ready;
}

/**
 * High-visibility, non-blocking global alarm banner rendered across OSCAR routes
 * strictly after a non-downgraded alarm occupancy event has been created.
 *
 * Displays individual temporary clickable pills for simultaneous alarms so operators
 * can jump straight into `/event-details` for any specific alarm, dismiss single pills,
 * or disable the banner completely in Alert / Notification settings.
 */
export default function GlobalActiveAlarmBanner({
    onNavigate,
    eventsOverride,
    alarmsOverride,
}: GlobalActiveAlarmBannerProps) {
    const {t} = useLanguage();
    const dispatch = useAppDispatch();
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);
    const alarmBannerEnabled = useSelector((state: RootState) => selectAlarmBannerEnabled(state));
    const storeEvents = useSelector((state: RootState) =>
        state?.eventLogSlice ? selectAlarmBannerEvents(state) : [],
    );
    const configuredNodes = useSelector((state: RootState) =>
        (state?.oshSlice?.nodes ?? []) as INode[],
    );

    const hasOverride = eventsOverride !== undefined || alarmsOverride !== undefined;
    const events: AlarmBannerEvent[] = eventsOverride !== undefined
        ? eventsOverride
        : alarmsOverride !== undefined
            ? coerceAlarmsOverride(alarmsOverride)
            : storeEvents;

    const handleBannerAdjudicationsReceived = useCallback((occupancyObsIds: Set<string>) => {
        for (const obsId of occupancyObsIds) {
            dispatch(dismissAlarmBannerEvent(obsId));
        }
    }, [dispatch]);
    const handleBannerNoopReconcile = useCallback(() => {}, []);
    const bannerSyncNodes = useMemo(
        () => (Array.isArray(configuredNodes) ? configuredNodes : []),
        [configuredNodes],
    );

    useAdjudicationSync({
        enabled: !hasOverride && alarmBannerEnabled && storeEvents.length > 0 && bannerSyncNodes.length > 0,
        nodes: bannerSyncNodes,
        onAdjudicationsReceived: handleBannerAdjudicationsReceived,
        onFullReconcileNeeded: handleBannerNoopReconcile,
    });

    useEffect(() => {
        return () => {
            setAlarmBannerInteractionPaused(false);
        };
    }, []);

    if (!hasOverride && !alarmBannerEnabled) {
        return null;
    }

    if (!events || events.length === 0) {
        return null;
    }

    const visibleEvents = events.slice(0, MAX_VISIBLE_ALARM_BANNER_PILLS);
    const overflowCount = Math.max(0, events.length - visibleEvents.length);
    const eventLogHref = scopedHref("/event-log");

    const headline = events.length === 1
        ? t("globalAlarmReadySingle")
        : t("globalAlarmReadyMultiple", {count: events.length});

    const handleOpenEvent = (
        event: React.MouseEvent<HTMLAnchorElement>,
        alarm: AlarmBannerEvent,
        href: string,
    ) => {
        if (alarm.eventData) {
            dispatch(setEventPreview({isOpen: false, eventData: alarm.eventData}));
            dispatch(setSelectedRowId(alarm.eventData.id));
            dispatch(setSelectedEvent(alarm.eventData));
        }
        dispatch(dismissAlarmBannerEvent(alarm.id));
        setAlarmBannerInteractionPaused(false);
        if (onNavigate) {
            event.preventDefault();
            onNavigate(href);
        }
    };

    const handleOpenOverflow = (event: React.MouseEvent<HTMLAnchorElement>) => {
        setAlarmBannerInteractionPaused(false);
        if (onNavigate) {
            event.preventDefault();
            onNavigate(eventLogHref);
        }
    };

    const handleDismissPill = (alarmId: string) => {
        dispatch(dismissAlarmBannerEvent(alarmId));
    };

    const handleDismissAll = () => {
        setAlarmBannerInteractionPaused(false);
        dispatch(dismissAllLiveAlarms());
    };

    const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
        const nextFocused = event.relatedTarget as Node | null;
        if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
            setAlarmBannerInteractionPaused(false);
        }
    };

    return (
        <Alert
            severity="error"
            variant="filled"
            role="alert"
            aria-live="assertive"
            icon={<span className="oscar-alarm-pulse-beacon" aria-hidden="true"/>}
            data-testid="global-active-alarm-banner"
            onMouseEnter={() => setAlarmBannerInteractionPaused(true)}
            onMouseLeave={() => setAlarmBannerInteractionPaused(false)}
            onFocus={() => setAlarmBannerInteractionPaused(true)}
            onBlur={handleBlur}
            action={
                <Button
                    type="button"
                    color="inherit"
                    size="small"
                    variant="text"
                    startIcon={<CloseRounded fontSize="small" aria-hidden="true"/>}
                    onClick={handleDismissAll}
                    data-testid="global-alarm-dismiss-btn"
                    sx={{
                        textTransform: "none",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        minBlockSize: "28px",
                        minInlineSize: "28px",
                        "@media (pointer: coarse)": {
                            minBlockSize: "44px",
                            minInlineSize: "44px",
                        },
                        "&:focus-visible": {
                            outline: "2px solid #ffffff",
                            outlineOffset: "2px",
                        },
                    }}
                >
                    {events.length > 1 ? t("globalAlarmDismissAll") : t("globalAlarmDismiss")}
                </Button>
            }
            sx={{
                mb: 2,
                py: 0.75,
                alignItems: "center",
                displayPrint: "none",
                border: "1px solid rgba(255, 255, 255, 0.35)",
                "@media (forced-colors: active)": {
                    border: "2px solid Highlight",
                },
                "& .MuiAlert-icon": {
                    py: 0.25,
                    alignSelf: "center",
                },
                "& .MuiAlert-message": {
                    py: 0.25,
                    flex: "1 1 auto",
                    minInlineSize: 0,
                },
                "& .MuiAlert-action": {
                    pt: 0,
                    alignItems: "center",
                    marginInlineStart: "auto",
                    paddingInlineStart: 1,
                },
            }}
        >
            <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{
                    alignItems: "center",
                    flexWrap: "wrap"
                }}>
                <Typography
                    variant="body2"
                    component="span"
                    sx={{fontWeight: 700, letterSpacing: "0.01em", whiteSpace: "nowrap"}}
                >
                    {headline}
                </Typography>
                <Box
                    component="ul"
                    role="list"
                    className="oscar-alarm-pill-list"
                    data-testid="global-alarm-pill-list"
                >
                    {visibleEvents.map((alarm, index) => {
                        const resolvedEventId = alarm.eventId?.trim()
                            || alarm.eventData?.occupancyObsId?.trim()
                            || null;
                        const eventHref = buildEventHref(scopedHref, resolvedEventId, alarm.nodeId);
                        const typeLabel = localizedAlarmType(alarm.alarmType, t);
                        const pillText = t("globalAlarmPillLabel", {
                            lane: alarm.laneName,
                            type: typeLabel,
                        });
                        const isNeutron = alarm.alarmType === "Neutron" || alarm.alarmType === "Gamma & Neutron";
                        return (
                            <Box
                                component="li"
                                key={alarm.id}
                                className={isNeutron ? "oscar-alarm-pill oscar-alarm-pill--neutron" : "oscar-alarm-pill"}
                                data-testid={`global-alarm-pill-${alarm.id}`}
                                data-lane={alarm.laneName}
                                data-alarm-type={alarm.alarmType}
                            >
                                <Button
                                    component="a"
                                    href={eventHref}
                                    color="inherit"
                                    size="small"
                                    variant="text"
                                    endIcon={<OpenInNewRounded sx={{fontSize: "0.95rem"}} aria-hidden="true"/>}
                                    onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
                                        handleOpenEvent(event, alarm, eventHref)
                                    }
                                    data-testid={index === 0 ? "global-alarm-open-event-btn" : `global-alarm-open-event-${index}`}
                                    sx={{
                                        textTransform: "none",
                                        fontWeight: 700,
                                        whiteSpace: "nowrap",
                                        color: "inherit",
                                        borderRadius: 0,
                                        paddingInlineStart: 1.25,
                                        paddingInlineEnd: 0.75,
                                        paddingBlock: 0.25,
                                        minBlockSize: "28px",
                                        minInlineSize: "28px",
                                        "@media (pointer: coarse)": {
                                            minBlockSize: "44px",
                                            minInlineSize: "44px",
                                        },
                                        "&:hover": {
                                            bgcolor: "rgba(255, 255, 255, 0.16)",
                                        },
                                        "&:focus-visible": {
                                            outline: "2px solid #ffffff",
                                            outlineOffset: "-2px",
                                        },
                                    }}
                                >
                                    {pillText}
                                </Button>
                                <IconButton
                                    type="button"
                                    size="small"
                                    color="inherit"
                                    aria-label={t("globalAlarmDismissPill", {
                                        lane: alarm.laneName,
                                        type: typeLabel,
                                    })}
                                    onClick={() => handleDismissPill(alarm.id)}
                                    data-testid={`global-alarm-dismiss-pill-${alarm.id}`}
                                    sx={{
                                        borderRadius: 0,
                                        borderInlineStart: "1px solid rgba(255, 255, 255, 0.35)",
                                        paddingInline: 0.6,
                                        paddingBlock: 0.25,
                                        minBlockSize: "28px",
                                        minInlineSize: "28px",
                                        "@media (pointer: coarse)": {
                                            minBlockSize: "44px",
                                            minInlineSize: "44px",
                                        },
                                        "&:hover": {
                                            bgcolor: "rgba(255, 255, 255, 0.2)",
                                        },
                                        "&:focus-visible": {
                                            outline: "2px solid #ffffff",
                                            outlineOffset: "-2px",
                                        },
                                    }}
                                >
                                    <CloseRounded sx={{fontSize: "0.95rem"}} aria-hidden="true"/>
                                </IconButton>
                            </Box>
                        );
                    })}
                    {overflowCount > 0 && (
                        <Box component="li" className="oscar-alarm-pill-overflow">
                            <Button
                                component="a"
                                href={eventLogHref}
                                color="inherit"
                                size="small"
                                variant="outlined"
                                onClick={handleOpenOverflow}
                                data-testid="global-alarm-overflow-btn"
                                sx={{
                                    textTransform: "none",
                                    fontWeight: 700,
                                    whiteSpace: "nowrap",
                                    borderRadius: "999px",
                                    borderColor: "rgba(255, 255, 255, 0.72)",
                                    minBlockSize: "28px",
                                    minInlineSize: "28px",
                                    "@media (pointer: coarse)": {
                                        minBlockSize: "44px",
                                        minInlineSize: "44px",
                                    },
                                    "&:hover": {
                                        borderColor: "#ffffff",
                                        bgcolor: "rgba(255, 255, 255, 0.14)",
                                    },
                                    "&:focus-visible": {
                                        outline: "2px solid #ffffff",
                                        outlineOffset: "2px",
                                    },
                                }}
                            >
                                {t("globalAlarmOverflowLabel", {count: overflowCount})}
                            </Button>
                        </Box>
                    )}
                </Box>
            </Stack>
        </Alert>
    );
}
