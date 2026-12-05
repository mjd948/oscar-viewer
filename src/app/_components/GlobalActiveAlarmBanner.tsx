"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useContext} from "react";
import {useSelector} from "react-redux";
import {Alert, Button, Stack, Typography} from "@mui/material";
import {CloseRounded, ListAltRounded, OpenInNewRounded} from "@mui/icons-material";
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
} from "@/lib/state/EventDataSlice";
import {setCurrentLane} from "@/lib/state/LaneViewSlice";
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

/**
 * High-visibility, non-blocking global active radiation alarm banner rendered across
 * every OSCAR route while one or more lanes report an active live alarm.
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
    const primaryHref = buildLaneViewHref(scopedHref, primary.laneName);
    const queueHref = scopedHref("/");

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

    const handleOpenQueue = (event: React.MouseEvent<HTMLAnchorElement>, href: string) => {
        dispatch(dismissAllLiveAlarms());
        if (onNavigate) {
            event.preventDefault();
            onNavigate(href);
        }
    };

    const handleDismissAll = () => {
        dispatch(dismissAllLiveAlarms());
    };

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
                    <Button
                        component="a"
                        href={primaryHref}
                        color="inherit"
                        size="small"
                        variant="outlined"
                        endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                        onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
                            handleOpenLane(event, primary.laneName, primaryHref)
                        }
                        data-testid="global-alarm-open-lane-btn"
                        sx={{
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
                        }}
                    >
                        {t("globalAlarmOpenLane", {lane: primary.laneName})}
                    </Button>
                    <Button
                        component="a"
                        href={queueHref}
                        color="inherit"
                        size="small"
                        variant="outlined"
                        startIcon={<ListAltRounded fontSize="small" aria-hidden="true"/>}
                        onClick={(event: React.MouseEvent<HTMLAnchorElement>) =>
                            handleOpenQueue(event, queueHref)
                        }
                        data-testid="global-alarm-open-queue-btn"
                        sx={{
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
                        }}
                    >
                        {t("globalAlarmOpenQueue")}
                    </Button>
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
