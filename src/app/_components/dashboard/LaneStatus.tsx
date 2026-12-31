"use client";

import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    IconButton,
    Stack,
    Tooltip,
    Typography,
} from "@mui/material";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import VisibilityOffOutlined from "@mui/icons-material/VisibilityOffOutlined";
import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useSelector} from "react-redux";
import {EventType} from "osh-js/source/core/event/EventType";
import ControlStream from "osh-js/source/core/consysapi/controlstream/ControlStream";

import LaneStatusItem from "./LaneStatusItem";
import {ExpandedLaneExceptionSummary} from "./CollapsedLaneExceptionStrip";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {generateManualTamperCommandJSON, sendCommand} from "@/lib/data/oscar/OSCARCommands";
import {
    acquireSharedConnection,
    LaneDSColl,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {isTamperControlStream} from "@/lib/data/oscar/Utilities";
import {deriveLaneHealthRows, useLaneHealth, useLaneHealthClock} from "@/lib/data/oscar/useLaneHealth";
import {selectActiveLiveAlarmMap, selectActiveLiveAlarms, setAlarmTrigger} from "@/lib/state/EventDataSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import {setCurrentLane} from "@/lib/state/LaneViewSlice";
import {RootState} from "@/lib/state/Store";

export default function LaneStatus({
    dataSourcesByLane,
    onHide,
    expanded = false,
    subscribeAlarmStream = true,
    laneNames,
    hideTitle = false,
}: {
    dataSourcesByLane?: Map<string, LaneDSColl>;
    onHide?: () => void;
    expanded?: boolean;
    subscribeAlarmStream?: boolean;
    /** Optional subset of lane names for custom dashboard widgets. */
    laneNames?: string[];
    /** Suppresses the internal section heading when hosted inside a titled widget frame. */
    hideTitle?: boolean;
}) {
    const [tamperLaneToClear, setTamperLaneToClear] = useState<string | null>(null);
    const [isClearingTamper, setIsClearingTamper] = useState(false);
    const [clearTamperError, setClearTamperError] = useState<string | null>(null);
    const dispatch = useAppDispatch();
    const router = useRouter();
    const {t} = useLanguage();
    const webRelayLabels = useMemo(
        () => ({
            primary: t("webrelayChipPrimary"),
            ancillary: t("webrelayChipAncillary"),
        }),
        [t],
    );
    const {lanes, isLoading, thresholdMinutes, refreshLaneHealth} = useLaneHealth({webRelayLabels});
    const healthClock = useLaneHealthClock(lanes, thresholdMinutes);

    const {laneMapRef, scopedHref} = useContext(DataSourceContext);
    const activeLiveAlarmMap = useSelector((state: RootState) => selectActiveLiveAlarmMap(state));
    const activeLiveAlarms = useSelector((state: RootState) => selectActiveLiveAlarms(state));
    const gridScrollRef = useRef<HTMLDivElement | null>(null);
    const [showScrollCue, setShowScrollCue] = useState(false);

    const laneRows = useMemo(() => {
        const rows = deriveLaneHealthRows(lanes, healthClock, thresholdMinutes);
        if (!laneNames) return rows;
        const keep = new Set(laneNames);
        return rows.filter((row) => keep.has(row.laneName));
    }, [healthClock, laneNames, lanes, thresholdMinutes]);

    const updateScrollCue = useCallback(() => {
        const el = gridScrollRef.current;
        if (!el) {
            setShowScrollCue(false);
            return;
        }
        const overflows = el.scrollHeight > el.clientHeight + 6;
        const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
        setShowScrollCue(overflows && !nearBottom);
    }, []);

    useEffect(() => {
        updateScrollCue();
        const el = gridScrollRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => updateScrollCue());
        observer.observe(el);
        return () => observer.disconnect();
    }, [expanded, hideTitle, laneRows.length, updateScrollCue]);

    // The batched health snapshot supplies all visual state. Keep only the
    // gamma/neutron realtime listeners required for the existing alarm sound.
    useEffect(() => {
        if (!subscribeAlarmStream || !dataSourcesByLane) return;

        let active = true;
        const subscriptions: Array<{
            source: any;
            handler: (message: any) => void;
            lease: SharedConnectionLease;
        }> = [];
        const uniqueSources = new Set<any>();

        dataSourcesByLane.forEach((collection) => {
            [...collection.gammaRT, ...collection.neutronRT].forEach((source) => {
                if (!source || uniqueSources.has(source))
                    return;
                uniqueSources.add(source);
                const handler = (message: any) => {
                    if (active && message?.values?.[0]?.data?.alarmState === "Alarm")
                        dispatch(setAlarmTrigger(true));
                };
                source.subscribe(handler, [EventType.DATA]);
                const lease = acquireSharedConnection(source);
                subscriptions.push({source, handler, lease});
                void lease.ready.catch((error) => {
                    if (active)
                        console.warn("Unable to connect dashboard alarm notification stream", error);
                });
            });
        });

        return () => {
            active = false;
            subscriptions.forEach(({source, handler, lease}) => {
                removeRealtimeEventSubscription(source, handler);
                void lease.release().catch((error) => {
                    console.warn("Unable to disconnect dashboard alarm notification stream", error);
                });
            });
        };
    }, [dataSourcesByLane, dispatch, subscribeAlarmStream]);

    const handleLaneView = (laneName: string) => {
        dispatch(setCurrentLane(laneName));
        const base = scopedHref("/lane-view");
        const sep = base.includes("?") ? "&" : "?";
        router.push(`${base}${sep}name=${encodeURIComponent(laneName)}`);
    };

    const handleOpenClearTamper = (event: React.MouseEvent<HTMLButtonElement>, laneName: string) => {
        event.stopPropagation();
        setClearTamperError(null);
        setTamperLaneToClear(laneName);
    };

    const handleCloseClearTamper = () => {
        if (isClearingTamper)
            return;
        setTamperLaneToClear(null);
        setClearTamperError(null);
    };

    const handleConfirmClearTamper = async () => {
        if (!tamperLaneToClear)
            return;

        setIsClearingTamper(true);
        setClearTamperError(null);

        try {
            const laneEntry = laneMapRef.current.get(tamperLaneToClear);
            if (!laneEntry)
                throw new Error(t("unableToFindLane", {lane: tamperLaneToClear}));

            let tamperControl = laneEntry.controlStreams.find(
                (stream: typeof ControlStream) => isTamperControlStream(stream));

            if (!tamperControl) {
                const laneSystemIds = new Set(laneEntry.systems.map(
                    (system: any) => system.properties.id));
                const nodeControlStreams = (await laneEntry.parentNode.fetchNodeControlStreams()) ?? [];
                tamperControl = nodeControlStreams.find((stream: typeof ControlStream) =>
                    laneSystemIds.has(stream.properties["system@id"]) && isTamperControlStream(stream));
            }

            if (!tamperControl)
                throw new Error(t("noManualTamperControl", {lane: tamperLaneToClear}));

            const response = await sendCommand(
                laneEntry.parentNode,
                tamperControl.properties.id,
                generateManualTamperCommandJSON(false),
            );

            if (!response.ok)
                throw new Error(t("clearTamperCommandFailed", {status: response.status}));

            setTamperLaneToClear(null);
            void refreshLaneHealth();
        } catch (error) {
            console.error("Failed to clear tamper", error);
            setClearTamperError(error instanceof Error ? error.message : t("failedToClearTamper"));
        } finally {
            setIsClearingTamper(false);
        }
    };

    return (
        <Stack
            spacing={1}
            sx={{
                justifyContent: "start",
                p: 1
            }}>
            {!hideTitle && <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                }}>
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{alignItems: "center", flexWrap: "wrap", minInlineSize: 0}}
                >
                    <Typography variant="h6">{t("laneStatus")}</Typography>
                    <ExpandedLaneExceptionSummary
                        laneCount={laneRows.length}
                        activeLiveAlarms={activeLiveAlarms}
                        onSelectLane={(laneName) => dispatch(setCurrentLane(laneName))}
                    />
                </Stack>
                {onHide && (
                    <Tooltip title={t("hideWidget")}>
                        <IconButton
                            size="small"
                            onClick={onHide}
                            aria-label={`${t("hideWidget")}: ${t("laneStatus")}`}
                            data-testid="hide-lane-status-widget"
                        >
                            <VisibilityOffOutlined fontSize="small" />
                        </IconButton>
                    </Tooltip>
                )}
            </Stack>}
            <Box sx={{position: "relative", minInlineSize: 0}}>
                <Box
                    ref={gridScrollRef}
                    onScroll={updateScrollCue}
                    sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                        gap: 1,
                        overflowY: "auto",
                        maxHeight: hideTitle ? "none" : expanded ? "calc(100vh - 220px)" : 275,
                        pb: showScrollCue ? 3.5 : 0,
                        flexGrow: 1,
                    }}
                >
                    {isLoading && laneRows.length === 0 ? (
                        <Typography sx={{
                            color: "text.secondary"
                        }}>{t("loading")}</Typography>
                    ) : laneRows.map((lane) => (
                        <LaneStatusItem
                            key={lane.laneName}
                            health={lane}
                            activeAlarm={activeLiveAlarmMap[lane.laneName] ?? null}
                            onSelect={() => handleLaneView(lane.laneName)}
                            onClearTamper={(event) => handleOpenClearTamper(event, lane.laneName)}
                        />
                    ))}
                </Box>
                {showScrollCue && (
                    <Box
                        data-testid="lane-status-scroll-cue"
                        sx={(theme) => ({
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: 36,
                            display: "flex",
                            alignItems: "flex-end",
                            justifyContent: "center",
                            pb: 0.25,
                            pointerEvents: "none",
                            background: `linear-gradient(to bottom, transparent, ${theme.palette.background.paper} 78%)`,
                        })}
                    >
                        <Typography
                            variant="caption"
                            sx={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 0.25,
                                px: 1,
                                py: 0.15,
                                borderRadius: "999px",
                                bgcolor: "background.paper",
                                border: "1px solid",
                                borderColor: "divider",
                                color: "text.secondary",
                                fontWeight: 600,
                                fontSize: "0.7rem",
                            }}
                        >
                            <KeyboardArrowDownRoundedIcon sx={{fontSize: 14}} aria-hidden="true"/>
                            {t("laneStatusScrollCue", {count: laneRows.length})}
                        </Typography>
                    </Box>
                )}
            </Box>
            <Dialog
                open={tamperLaneToClear !== null}
                onClose={handleCloseClearTamper}
                aria-labelledby="clear-tamper-dialog-title"
            >
                <DialogTitle id="clear-tamper-dialog-title">{t("clearTamperQuestion")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {t("confirmClearTamper", {lane: tamperLaneToClear ?? ""})}
                    </DialogContentText>
                    {clearTamperError && <Alert severity="error" sx={{mt: 2}}>{clearTamperError}</Alert>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseClearTamper} disabled={isClearingTamper}>{t("cancel")}</Button>
                    <Button
                        onClick={handleConfirmClearTamper}
                        disabled={isClearingTamper}
                        color="error"
                        variant="contained"
                    >
                        {isClearingTamper ? t("clearing") : t("clearTamper")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}
