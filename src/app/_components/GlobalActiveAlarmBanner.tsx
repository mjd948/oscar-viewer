"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext} from "react";
import {useSelector} from "react-redux";
import {Alert, Button, Stack, Typography} from "@mui/material";
import {CloseRounded, OpenInNewRounded} from "@mui/icons-material";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useAppDispatch} from "@/lib/state/Hooks";
import {RootState} from "@/lib/state/Store";
import {
    type ActiveLiveAlarm,
    dismissAllLiveAlarms,
    dismissLiveAlarm,
    type LiveAlarmType,
    selectActiveLiveAlarms,
    setSelectedEvent,
} from "@/lib/state/EventDataSlice";
import {setEventPreview, setSelectedRowId} from "@/lib/state/EventPreviewSlice";
import {setCurrentLane} from "@/lib/state/LaneViewSlice";
import {buildEventDetailsHref} from "@/lib/data/oscar/EventLookup";
import "./GlobalActiveAlarmBanner.css";

export interface GlobalActiveAlarmBannerProps {
    /** Optional navigation handler (e.g. Next.js router.push). */
    onNavigate?: (href: string) => void;
    /** Optional controlled alarms list for focused tests. */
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

function buildLaneViewHref(scopedHref: (path: string) => string, laneName: string): string {
    const base = scopedHref("/lane-view");
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}name=${encodeURIComponent(laneName)}`;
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

/**
 * High-visibility, non-blocking global active radiation alarm banner rendered across
 * every OSCAR route while one or more lanes report an active live alarm.
 *
 * Two-stage primary CTA:
 * - Stage 1 (alarm in progress): links directly to live lane monitoring (`/lane-view`).
 * - Stage 2 (occupancy alarm event available): switches automatically to direct alarm
 *   inspection (`/event-details`), seeding Redux state for instant rendering even before
 *   the persisted ConSys observation ID finishes resolving.
 */
export default function GlobalActiveAlarmBanner({
    onNavigate,
    alarmsOverride,
}: GlobalActiveAlarmBannerProps) {
    const {t} = useLanguage();
    const dispatch = useAppDispatch();
    const dataSourceCtx = useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);
    const storeAlarms = useSelector((state: RootState) =>
        state?.eventLogSlice ? selectActiveLiveAlarms(state) : [],
    );

    const alarms = alarmsOverride ?? storeAlarms;
    if (!alarms || alarms.length === 0) {
        return null;
    }

    const primary = alarms[0];
    const resolvedEventId = primary.eventId?.trim() || primary.eventData?.occupancyObsId?.trim() || null;
    const isEventReady = Boolean(resolvedEventId || primary.eventData);
    const primaryLaneHref = buildLaneViewHref(scopedHref, primary.laneName);
    const primaryEventHref = buildEventHref(scopedHref, resolvedEventId, primary.nodeId);

    const headline = alarms.length === 1
        ? t("globalAlarmSingle", {
            type: localizedAlarmType(primary.alarmType, t),
            lane: primary.laneName,
        })
        : (() => {
            const shownNames = alarms.slice(0, 3).map((a) => a.laneName).join(", ");
            const overflow = alarms.length > 3
                ? ` ${t("globalAlarmMoreSuffix", {count: alarms.length - 3})}`
                : "";
            return t("globalAlarmMultiple", {
                count: alarms.length,
                lanes: `${shownNames}${overflow}`,
            });
        })();

    const handleOpenLane = (event: React.MouseEvent<HTMLAnchorElement>, laneName: string, href: string) => {
        dispatch(setCurrentLane(laneName));
        dispatch(dismissLiveAlarm(laneName));
        if (onNavigate) {
            event.preventDefault();
            onNavigate(href);
        }
    };

    const handleOpenEvent = (
        event: React.MouseEvent<HTMLAnchorElement>,
        alarm: ActiveLiveAlarm,
        href: string,
    ) => {
        if (alarm.eventData) {
            dispatch(setEventPreview({isOpen: false, eventData: alarm.eventData}));
            dispatch(setSelectedRowId(alarm.eventData.id));
            dispatch(setSelectedEvent(alarm.eventData));
        }
        dispatch(dismissLiveAlarm(alarm.laneName));
        if (onNavigate) {
            event.preventDefault();
            onNavigate(href);
        }
    };

    const handleDismissAll = () => {
        dispatch(dismissAllLiveAlarms());
    };

    const primaryButtonSx = {
        textTransform: "none",
        fontWeight: 700,
        whiteSpace: "nowrap",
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
    } as const;

    return (
        <Alert
            severity="error"
            variant="filled"
            role="alert"
            aria-live="assertive"
            icon={<span className="oscar-alarm-pulse-beacon" aria-hidden="true"/>}
            data-testid="global-active-alarm-banner"
            action={
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    {isEventReady ? (
                        <Button
                            component="a"
                            href={primaryEventHref}
                            color="inherit"
                            size="small"
                            variant="outlined"
                            endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                            onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
                                handleOpenEvent(event, primary, primaryEventHref)
                            }
                            data-testid="global-alarm-open-event-btn"
                            sx={primaryButtonSx}
                        >
                            {t("globalAlarmOpenEvent", {lane: primary.laneName})}
                        </Button>
                    ) : (
                        <Button
                            component="a"
                            href={primaryLaneHref}
                            color="inherit"
                            size="small"
                            variant="outlined"
                            endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                            onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
                                handleOpenLane(event, primary.laneName, primaryLaneHref)
                            }
                            data-testid="global-alarm-open-lane-btn"
                            sx={primaryButtonSx}
                        >
                            {t("globalAlarmOpenLane", {lane: primary.laneName})}
                        </Button>
                    )}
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
                        {t("globalAlarmDismiss")}
                    </Button>
                </Stack>
            }
            sx={{
                mb: 2,
                py: 0.5,
                alignItems: "center",
                displayPrint: "none",
                border: "1px solid rgba(255, 255, 255, 0.35)",
                "@media (forced-colors: active)": {
                    border: "2px solid Highlight",
                },
                "& .MuiAlert-icon": {
                    py: 0.25,
                    alignItems: "center",
                },
                "& .MuiAlert-message": {
                    py: 0.25,
                    minInlineSize: 0,
                },
                "& .MuiAlert-action": {
                    pt: 0,
                    alignItems: "center",
                },
            }}
        >
            <Typography variant="body2" component="span" fontWeight={700}>
                {headline}
            </Typography>
        </Alert>
    );
}
