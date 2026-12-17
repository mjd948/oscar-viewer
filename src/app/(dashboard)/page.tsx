"use client";

import {Alert, Button, Grid, Paper, Stack, Typography} from "@mui/material";
import MarkEmailReadOutlined from "@mui/icons-material/MarkEmailReadOutlined";
import MarkEmailUnreadOutlined from "@mui/icons-material/MarkEmailUnreadOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import VisibilityOffOutlined from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import LaneStatus from "../_components/dashboard/LaneStatus";
import CollapsedLaneExceptionStrip from "../_components/dashboard/CollapsedLaneExceptionStrip";
import {setCurrentLane} from "@/lib/state/LaneViewSlice";

import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {useSelector} from "react-redux";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {scheduleIdleHlsPrefetch} from "@/lib/media/HlsModuleLoader";
import {RootState} from "@/lib/state/Store";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {
    requestDashboardAcknowledgeAll,
    selectActiveLiveAlarms,
    selectDashboardUnreadAlarmCount,
    selectDashboardUnreadCountCapped,
    selectDashboardUnreadOnly,
    toggleDashboardUnreadOnly,
} from "@/lib/state/EventDataSlice";
import {
    selectContinuousAlarmAudio,
    selectVisualUnreadAlert,
} from "@/lib/state/OSCARClientSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import EventTable from "@/app/_components/event-table/EventTable";
import {
    findRealtimeDataSourceForStream,
    LaneDSColl,
    LaneMapEntry,
} from "@/lib/data/oscar/LaneCollection";
import {
    isGammaDataStream,
    isMobileDetectorLane,
    isNeutronDataStream,
    isOccupancyDataStream,
} from "@/lib/data/oscar/Utilities";
import {useGlobalAlarmStreamMonitor} from "@/app/hooks/useGlobalAlarmStreamMonitor";
import {
    type DashboardWidgetId,
    type DashboardWidgetVisibility,
    DEFAULT_DASHBOARD_WIDGET_VISIBILITY,
    getStoredDashboardWidgetVisibility,
    setStoredDashboardWidgetVisibility,
} from "@/app/utils/ChartUtils";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import dynamic from "next/dynamic";
import { useBreakpoint } from "../providers";
import SuspenseLoad from "@/app/_components/SuspenseLoad";

export default function DashboardPage() {
    const { isDesktop } = useBreakpoint();
    const { language, t } = useLanguage();
    const locale = getIntlLocale(language);
    const dispatch = useAppDispatch();

    const dataSourceCtx = useContext(DataSourceContext);
    const discoverySettled = dataSourceCtx ? dataSourceCtx.laneMapReady : true;
    const laneMap = useSelector((state: RootState) => selectLaneMap(state));
    const activeLiveAlarms = useSelector((state: RootState) => selectActiveLiveAlarms(state));
    const unreadAlarmCount = useSelector((state: RootState) => selectDashboardUnreadAlarmCount(state));
    const unreadCountCapped = useSelector((state: RootState) => selectDashboardUnreadCountCapped(state));
    const unreadOnly = useSelector((state: RootState) => selectDashboardUnreadOnly(state));
    const visualUnreadAlert = useSelector((state: RootState) => selectVisualUnreadAlert(state));
    const continuousAlarmAudio = useSelector((state: RootState) => selectContinuousAlarmAudio(state));
    const [dataSourcesByLane, setDataSourcesByLane] = useState<Map<string, LaneDSColl>>(new Map<string, LaneDSColl>());
    const laneCollectionsRef = useRef<Map<string, {lane: LaneMapEntry, collection: LaneDSColl}>>(new Map());
    const [widgetVisibility, setWidgetVisibility] = useState<DashboardWidgetVisibility>(
        () => getStoredDashboardWidgetVisibility(),
    );

    const updateWidgetVisibility = useCallback((next: DashboardWidgetVisibility) => {
        setWidgetVisibility(next);
        setStoredDashboardWidgetVisibility(next);
    }, []);

    const toggleWidget = useCallback((widgetId: DashboardWidgetId) => {
        setWidgetVisibility((prev) => {
            const next = {
                ...prev,
                [widgetId]: !prev[widgetId],
            };
            setStoredDashboardWidgetVisibility(next);
            return next;
        });
    }, []);

    const resetWidgets = useCallback(() => {
        updateWidgetVisibility({...DEFAULT_DASHBOARD_WIDGET_VISIBILITY});
    }, [updateWidgetVisibility]);

    const showUnreadBanner = (visualUnreadAlert || continuousAlarmAudio) && unreadAlarmCount > 0;
    const formattedUnreadCount = unreadCountCapped
        ? `${unreadAlarmCount.toLocaleString(locale)}+`
        : unreadAlarmCount.toLocaleString(locale);

    const handleBannerAcknowledgeAll = useCallback(() => {
        if (!widgetVisibility.eventTable) {
            updateWidgetVisibility({...widgetVisibility, eventTable: true});
        }
        dispatch(requestDashboardAcknowledgeAll());
    }, [dispatch, updateWidgetVisibility, widgetVisibility]);

    const handleBannerToggleUnreadOnly = useCallback(() => {
        if (!unreadOnly && !widgetVisibility.eventTable) {
            updateWidgetVisibility({...widgetVisibility, eventTable: true});
        }
        dispatch(toggleDashboardUnreadOnly());
    }, [dispatch, unreadOnly, updateWidgetVisibility, widgetVisibility]);

    const datasourceSetup = useCallback(() => {
        const laneDSMap = new Map<string, LaneDSColl>();
        const nextLaneCollections = new Map<string, {lane: LaneMapEntry, collection: LaneDSColl}>();

        for (const [laneid, lane] of laneMap.entries()) {
            if (lane.isRetired) {
                continue;
            }
            const cached = laneCollectionsRef.current.get(laneid);
            const laneDSColl = cached?.lane === lane ? cached.collection : new LaneDSColl();

            laneDSMap.set(laneid, laneDSColl);
            nextLaneCollections.set(laneid, {lane, collection: laneDSColl});

            if (!cached || cached.lane !== lane) {
                const mobileLane = isMobileDetectorLane(lane);
                lane.datastreams.forEach((ds) => {
                    const rtDS = findRealtimeDataSourceForStream(lane, ds);

                    if (!rtDS) {
                        console.warn(`Missing RT data for datastream ${ds.properties.id} in lane ${laneid}`);
                        return;
                    }

                    rtDS.properties.startTime = new Date().toISOString();
                    rtDS.properties.endTime = "2055-01-01T08:13:25.845Z";

                    if(isGammaDataStream(ds))
                        laneDSColl.addDS('gammaRT', rtDS);

                    if(isNeutronDataStream(ds))
                        laneDSColl.addDS('neutronRT', rtDS);

                    if (mobileLane && isOccupancyDataStream(ds))
                        laneDSColl.addDS('occRT', rtDS);
                });
            }
        }
        laneCollectionsRef.current = nextLaneCollections;
        setDataSourcesByLane(laneDSMap);

    }, [laneMap]);

    useEffect(() => {
        datasourceSetup();
    }, [datasourceSetup]);

    useEffect(() => {
        if (!discoverySettled)
            return;
        return scheduleIdleHlsPrefetch();
    }, [discoverySettled]);

    // Ensure audible radiation alarms trigger even when DashboardPage is mounted standalone in tests;
    // deduplicated automatically when GlobalAlarmStreamMonitor is already active in Navbar.
    useGlobalAlarmStreamMonitor();

    const QuickView = useMemo(() => dynamic(
        () => import('@/app/_components/dashboard/QuickView'),
        {
            loading: () => <SuspenseLoad />,
            ssr: false
        }
    ), []);

    const activeLaneCount = useMemo(() => {
        let count = 0;
        laneMap.forEach((lane) => {
            if (!lane.isRetired) count += 1;
        });
        return count;
    }, [laneMap]);

    const showLeftColumn = widgetVisibility.laneStatus || widgetVisibility.eventTable;
    const showRightColumn = isDesktop && widgetVisibility.quickView;
    const hasNonDefaultVisibility =
        widgetVisibility.laneStatus !== DEFAULT_DASHBOARD_WIDGET_VISIBILITY.laneStatus
        || widgetVisibility.eventTable !== DEFAULT_DASHBOARD_WIDGET_VISIBILITY.eventTable
        || (isDesktop && widgetVisibility.quickView !== DEFAULT_DASHBOARD_WIDGET_VISIBILITY.quickView);

    const widgetOptions: Array<{id: DashboardWidgetId; label: string; visibleOnViewport: boolean}> = [
        {id: 'laneStatus', label: t('showLaneStatusWidget'), visibleOnViewport: true},
        {id: 'eventTable', label: t('showEventsWidget'), visibleOnViewport: true},
        {id: 'quickView', label: t('showMapPreviewWidget'), visibleOnViewport: isDesktop},
    ];

    return (
        <Grid container spacing={2} sx={{ minInlineSize: 0, height: "auto" }}>
            {showUnreadBanner && (
                <Grid sx={{ minInlineSize: 0 }} size={12}>
                    <Alert
                        severity="warning"
                        data-testid="dashboard-unread-alert-banner"
                        sx={{ alignItems: "center", py: 0.5 }}
                        action={
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <Button
                                    type="button"
                                    color="inherit"
                                    size="small"
                                    variant="outlined"
                                    aria-pressed={unreadOnly}
                                    startIcon={<MarkEmailUnreadOutlined fontSize="small" aria-hidden="true" />}
                                    onClick={handleBannerToggleUnreadOnly}
                                    data-testid="dashboard-banner-unread-only"
                                    sx={{
                                        textTransform: "none",
                                        whiteSpace: "nowrap",
                                        minInlineSize: "24px",
                                        minBlockSize: "24px",
                                        "@media (pointer: coarse)": { minBlockSize: "44px", minInlineSize: "44px" },
                                        "&[aria-pressed='true']": {
                                            bgcolor: "warning.dark",
                                            color: "warning.contrastText",
                                            borderColor: "warning.dark",
                                            boxShadow: "inset 0 0 0 1px currentColor",
                                            fontWeight: 700,
                                            "@media (forced-colors: active)": {
                                                bgcolor: "Highlight",
                                                color: "HighlightText",
                                                borderColor: "Highlight",
                                            },
                                        },
                                    }}
                                >
                                    {t("unreadOnly")}
                                </Button>
                                <Button
                                    type="button"
                                    color="inherit"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<MarkEmailReadOutlined fontSize="small" aria-hidden="true" />}
                                    onClick={handleBannerAcknowledgeAll}
                                    data-testid="dashboard-banner-acknowledge-all"
                                    sx={{
                                        textTransform: "none",
                                        whiteSpace: "nowrap",
                                        minInlineSize: "24px",
                                        minBlockSize: "24px",
                                        "@media (pointer: coarse)": { minBlockSize: "44px", minInlineSize: "44px" },
                                    }}
                                >
                                    {t("acknowledgeAll")}
                                </Button>
                            </Stack>
                        }
                    >
                        {t("unreadAlarmsBanner", { count: formattedUnreadCount })}
                    </Alert>
                </Grid>
            )}
            <Grid sx={{ minInlineSize: 0 }} size={12}>
                <Paper
                    variant="outlined"
                    sx={{ px: 1.5, py: 0.75 }}
                    data-testid="dashboard-widget-customization-bar"
                >
                    <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: { xs: "flex-start", sm: "center" },
                            justifyContent: "space-between",
                            flexWrap: "wrap"
                        }}>
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <TuneOutlined fontSize="small" color="action" />
                            <Typography
                                variant="body2"
                                sx={{
                                    fontWeight: 600,
                                    color: "text.secondary"
                                }}>
                                {t("customizeDashboard")}
                            </Typography>
                        </Stack>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            {widgetOptions
                                .filter((option) => option.visibleOnViewport)
                                .map((option) => {
                                    const active = widgetVisibility[option.id];
                                    return (
                                        <Button
                                            key={option.id}
                                            size="small"
                                            variant={active ? "contained" : "outlined"}
                                            color={active ? "primary" : "inherit"}
                                            aria-pressed={active}
                                            startIcon={
                                                active
                                                    ? <VisibilityOutlined fontSize="small" />
                                                    : <VisibilityOffOutlined fontSize="small" />
                                            }
                                            onClick={() => toggleWidget(option.id)}
                                            data-testid={`dashboard-widget-toggle-${option.id}`}
                                            sx={{ textTransform: "none" }}
                                        >
                                            {option.label}
                                        </Button>
                                    );
                                })}
                            {hasNonDefaultVisibility && (
                                <Button
                                    size="small"
                                    variant="text"
                                    startIcon={<RestartAltOutlined fontSize="small" />}
                                    onClick={resetWidgets}
                                    data-testid="dashboard-widget-reset"
                                    sx={{ textTransform: "none" }}
                                >
                                    {t("resetDashboardWidgets")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                </Paper>
            </Grid>

            {showLeftColumn && (
                <Grid
                    container
                    data-testid="dashboard-left-column"
                    sx={{ gap: 2, minInlineSize: 0, height: "100%" }}
                    size={{
                        xs: 12,
                        lg: showRightColumn ? 8 : 12
                    }}>
                    {widgetVisibility.laneStatus ? (
                        <Grid
                            sx={{ minInlineSize: 0 }}
                            data-testid="dashboard-widget-laneStatus"
                            size={12}>
                            <Paper variant="outlined" sx={{ height: "auto", minHeight: 275 }}>
                                <LaneStatus
                                    dataSourcesByLane={dataSourcesByLane}
                                    subscribeAlarmStream={false}
                                    expanded={!widgetVisibility.eventTable}
                                    onHide={() => toggleWidget("laneStatus")}
                                />
                            </Paper>
                        </Grid>
                    ) : (
                        <Grid sx={{ minInlineSize: 0 }} size={12}>
                            <CollapsedLaneExceptionStrip
                                laneCount={activeLaneCount}
                                activeLiveAlarms={activeLiveAlarms}
                                onExpand={() => toggleWidget("laneStatus")}
                                onSelectLane={(laneName) => dispatch(setCurrentLane(laneName))}
                            />
                        </Grid>
                    )}
                    {widgetVisibility.eventTable && (
                        <Grid
                            sx={{ minInlineSize: 0 }}
                            data-testid="dashboard-widget-eventTable"
                            size={12}>
                            <Paper variant="outlined" sx={{ padding: 0 }}>
                                <EventTable tableMode={"alarmtable"} laneMap={laneMap} />
                            </Paper>
                        </Grid>
                    )}
                </Grid>
            )}

            {showRightColumn && (
                <Grid
                    data-testid="dashboard-widget-quickView"
                    sx={{ minInlineSize: 0 }}
                    size={{
                        xs: 12,
                        lg: showLeftColumn ? 4 : 12
                    }}>
                    <Paper variant="outlined" sx={{ padding: 1, height: "100%" }}>
                        <QuickView />
                    </Paper>
                </Grid>
            )}

            {!showLeftColumn && !showRightColumn && (
                <Grid data-testid="dashboard-widgets-empty" size={12}>
                    <Paper variant="outlined" sx={{ p: 3, textAlign: "center" }}>
                        <Stack spacing={1.5} sx={{
                            alignItems: "center"
                        }}>
                            <Typography variant="body1" sx={{
                                color: "text.secondary"
                            }}>
                                {t("allDashboardWidgetsHidden")}
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<RestartAltOutlined fontSize="small" />}
                                onClick={resetWidgets}
                                data-testid="dashboard-empty-reset"
                            >
                                {t("resetDashboardWidgets")}
                            </Button>
                        </Stack>
                    </Paper>
                </Grid>
            )}
        </Grid>
    );
}
