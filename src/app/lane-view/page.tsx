"use client";

import {Alert, Button, Chip, Grid, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography} from "@mui/material";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import TimelineRoundedIcon from "@mui/icons-material/TimelineRounded";
import Link from "next/link";
import BackButton from "../_components/BackButton";
import LaneWebRelayDialog from "@/app/_components/webrelay/LaneWebRelayDialog";
import {
    fetchLaneWebRelayStatusSafe,
    type LaneWebRelayStatusEntry,
} from "@/lib/data/oscar/WebRelayApi";
import {type DiagnosticIndicator} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatDtcTitle} from "@/lib/data/oscar/diagnosticsI18n";
import LaneStatus from "../_components/lane-view/LaneStatus";
import Media from "../_components/lane-view/Media";
import {
    findRealtimeDataSourceForStream,
    LaneDSColl,
    LaneMapEntry,
} from "@/lib/data/oscar/LaneCollection";
import EventTable from "@/app/_components/event-table/EventTable";
import {useSelector} from "react-redux";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {RootState} from "@/lib/state/Store";
import React, {useCallback, useContext, useEffect, useRef, useState} from "react";
import {
    isDailyFileDataStream,
    isGammaDataStream,
    isKromekD5Lane,
    isMobileDetectorLane,
    isNeutronDataStream,
    isPhoneDetectorLane,
    isTamperDataStream,
    isThresholdDataStream
} from "@/lib/data/oscar/Utilities";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useAppDispatch} from "@/lib/state/Hooks";
import {selectLastToggleState, setCurrentLane, setToggleState} from "@/lib/state/LaneViewSlice";
import ConSysApi from "osh-js/source/core/datasource/consysapi/ConSysApi.datasource";
import StatusTable from "../_components/lane-view/StatusTable";
import {useLanguage} from "@/app/contexts/LanguageContext";
import RS350BackpackView from "../_components/lane-view/RS350BackpackView";
import KromekD5LaneView, {PhoneDetectorLaneView} from "../_components/lane-view/MobileDetectorView";
import DailyFileMessage from "@/app/_components/lane-view/DailyFileMessage";
import LaneLongTermHealthSection from "@/app/_components/lane-view/LaneLongTermHealthSection";


export default function LaneViewPage() {
    const dispatch = useAppDispatch();
    const { t } = useLanguage();

    const savedToggleState = useSelector(selectLastToggleState)
    const laneMap = useSelector((state: RootState) => selectLaneMap(state))
    const {laneMapRef, laneMapRevision = 0, laneMapReady, readyLaneNames, scopedHref} = useContext(DataSourceContext);

    const currentLane = useSelector((state: RootState) => state.laneView.currentLane);
    const laneReady = Boolean(currentLane && readyLaneNames.has(currentLane));
    const activeLaneEntry = currentLane && laneReady
        ? (laneMap?.get(currentLane) ?? laneMapRef?.current?.get(currentLane))
        : undefined;

    const [entry, setEntry] = useState<LaneMapEntry>();
    const boundLaneEntryRef = useRef<LaneMapEntry | undefined>(undefined);
    const [gammaDS, setGammaDS] =  useState<typeof ConSysApi>();
    const [neutronDS, setNeutronDS] =  useState<typeof ConSysApi>();
    const [thresholdDS, setThresholdDS] = useState<typeof ConSysApi>();
    const [tamperDS, setTamperDS] =  useState<typeof ConSysApi>();

    const [dataSourcesByLane, setDataSourcesByLane] = useState<LaneDSColl>(null);
    const [toggleView, setToggleView] = useState(savedToggleState);
    const [isAdmin, setIsAdmin] = useState(false);
    const [laneWebRelay, setLaneWebRelay] = useState<LaneWebRelayStatusEntry | undefined>(undefined);
    const [webRelayDialogOpen, setWebRelayDialogOpen] = useState(false);
    const [activeHealthIssues, setActiveHealthIssues] = useState<DiagnosticIndicator[]>([]);
    const [healthExpandRequestToken, setHealthExpandRequestToken] = useState(0);

    useEffect(() => {
        setActiveHealthIssues([]);
    }, [currentLane]);

    const handleActiveIssueSummary = useCallback((issues: DiagnosticIndicator[]) => {
        setActiveHealthIssues(issues);
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") {
            return;
        }
        const params = new URLSearchParams(window.location.search);
        const requestedName = params.get("name")?.trim();
        if (requestedName) {
            if (requestedName !== currentLane) {
                dispatch(setCurrentLane(requestedName));
            }
            return;
        }
        if (currentLane) {
            return;
        }
        const liveRefEntries = Array.from(laneMapRef.current?.entries?.() ?? []);
        const allEntries = liveRefEntries.length > 0 ? liveRefEntries : Array.from(laneMap?.entries?.() ?? []);
        if (allEntries.length === 0) {
            return;
        }
        const activeKeys = allEntries.filter(([, entry]) => !entry?.isRetired).map(([name]) => name);
        const fallbackKeys = activeKeys.length > 0 ? activeKeys : allEntries.map(([name]) => name);
        const preferred =
            fallbackKeys.find((name) => name === "DemoLane01") ??
            fallbackKeys.find((name) => readyLaneNames.has(name)) ??
            fallbackKeys[0];
        if (preferred) {
            dispatch(setCurrentLane(preferred));
        }
    }, [currentLane, dispatch, laneMap, laneMapReady, laneMapRef, readyLaneNames]);

    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        void fetchLaneWebRelayStatusSafe({signal: controller.signal}).then((payload) => {
            if (!active || !payload) return;
            setIsAdmin(Boolean(payload.isAdmin));
            const found = (payload.lanes ?? []).find(
                (item) => item.laneName === currentLane || item.laneUid === currentLane
            );
            setLaneWebRelay(found);
        });
        return () => {
            active = false;
            controller.abort();
        };
    }, [currentLane]);


    const toggleButtons = [
        <ToggleButton value={"occupancy"} key={"occupancy"} disabled={toggleView == 'occupancy'}>{t('occupancyTable')}</ToggleButton>,
        <ToggleButton value={"fault"} key={"fault"} disabled={toggleView == 'fault'}>{t('faultTable')}</ToggleButton>
    ];

    const handleToggle = (event: React.MouseEvent<HTMLElement>, newView: string) =>{
        setToggleView(newView);
        dispatch(setToggleState(newView))
    }

    const collectDataSources = useCallback(async() => {

        if (!laneReady || !currentLane) {
            boundLaneEntryRef.current = undefined;
            setEntry(undefined);
            setGammaDS(undefined);
            setNeutronDS(undefined);
            setThresholdDS(undefined);
            setTamperDS(undefined);
            setDataSourcesByLane(null);
            return;
        }

        const lane = activeLaneEntry ?? laneMapRef?.current?.get(currentLane);

        if (!lane) {
            console.warn("Lane not found for currentLane:", currentLane);
            boundLaneEntryRef.current = undefined;
            setEntry(undefined);
            setGammaDS(undefined);
            setNeutronDS(undefined);
            setThresholdDS(undefined);
            setTamperDS(undefined);
            setDataSourcesByLane(null);
            return;
        }

        // Preserve active chart and status subscriptions when an unrelated lane
        // or node updates laneMapRevision while this lane's entry is unchanged.
        if (boundLaneEntryRef.current === lane) {
            return;
        }
        boundLaneEntryRef.current = lane;

        const laneDsCollection = new LaneDSColl();
        setEntry(lane);

        let nextGammaDS: typeof ConSysApi | undefined;
        let nextNeutronDS: typeof ConSysApi | undefined;
        let nextThresholdDS: typeof ConSysApi | undefined;
        let nextTamperDS: typeof ConSysApi | undefined;

        for (const ds of lane.datastreams) {
            // Discovery does not guarantee that datastreams and datasource
            // arrays arrive in the same order. Bind them by resource ID so a
            // chart cannot silently subscribe to an unrelated stream.
            const rtDS = findRealtimeDataSourceForStream(lane, ds);
            if (!rtDS) {
                console.warn(`Missing RT data for datastream ${ds.properties.id} in lane ${currentLane}`);
                continue;
            }

            if (isGammaDataStream(ds)) {
                rtDS.properties.mqttOpts.shared = true
                laneDsCollection.addDS('gammaRT', rtDS);
                nextGammaDS = rtDS;
            }
            if (isNeutronDataStream(ds)) {
                rtDS.properties.mqttOpts.shared = true
                laneDsCollection.addDS('neutronRT', rtDS);
                nextNeutronDS = rtDS;
            }
            if (isTamperDataStream(ds)) {
                rtDS.properties.mqttOpts.shared = true
                laneDsCollection.addDS('tamperRT', rtDS);
                nextTamperDS = rtDS;
            }
            if (isThresholdDataStream(ds)) {
                rtDS.properties.mqttOpts.shared = true
                laneDsCollection?.addDS('gammaTrshldRT', rtDS);
                nextThresholdDS = rtDS;
            }
            if (isDailyFileDataStream(ds)) {
                rtDS.properties.mqttOpts.shared = true
                laneDsCollection?.addDS('dailyFileRT', rtDS);
            }
        }

        setGammaDS(nextGammaDS);
        setNeutronDS(nextNeutronDS);
        setThresholdDS(nextThresholdDS);
        setTamperDS(nextTamperDS);
        setDataSourcesByLane(laneDsCollection);

    }, [activeLaneEntry, currentLane, laneMapRef, laneMapRevision, laneReady]);

    useEffect(() => {
        void collectDataSources();
    }, [collectDataSources]);

    const isMobileLane = Boolean(entry && isMobileDetectorLane(entry));
    const isD5Lane = Boolean(entry && isKromekD5Lane(entry));
    const isPhoneLane = Boolean(entry && isPhoneDetectorLane(entry));

    return (
        <Grid container spacing={2} sx={{
            width: "100%"
        }}>

            {/* HEADER */}
            <Grid container spacing={2} size={12} sx={{
                alignItems: "center"
            }}>
                <Grid>
                    <BackButton/>
                </Grid>
                <Grid size="grow">
                    <Typography variant="h4" data-testid="lane-view-heading">
                        {currentLane
                            ? t('laneIdValue', {lane: currentLane})
                            : laneMapReady
                                ? t('laneIdValue', {lane: '—'})
                                : t('loading')}
                    </Typography>
                </Grid>
                {!isMobileLane && laneWebRelay?.enabled && (
                    <Grid>
                        <Chip
                            size="small"
                            variant="outlined"
                            color={laneWebRelay.primaryOnline ? "success" : "error"}
                            label={`${t("webrelayChipPrimary")} (${laneWebRelay.mode}) · ${
                                laneWebRelay.primaryOnline ? t("online") : t("offline")
                            }`}
                            data-testid="lane-view-webrelay-chip"
                        />
                    </Grid>
                )}
                {!isMobileLane && isAdmin && currentLane && (
                    <Grid>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<CampaignRoundedIcon/>}
                            onClick={() => setWebRelayDialogOpen(true)}
                            data-testid="lane-view-webrelay-btn"
                        >
                            {t("webrelayHeaderButton")}
                        </Button>
                    </Grid>
                )}
            </Grid>

            {laneMapReady && currentLane && !entry ? (
                <Grid size={12}>
                    <Alert severity="error">{t('eventLaneUnavailable', {lane: currentLane})}</Alert>
                </Grid>
            ) : entry?.isRS350Backpack ? (
                <RS350BackpackView entry={entry} currentLane={currentLane} laneMap={laneMap}/>
            ) : isD5Lane && entry ? (
                <>
                    {dataSourcesByLane && dataSourcesByLane.dailyFileRT.length > 0 && (
                        <Grid size={12}>
                            <DailyFileMessage dataSourcesByLane={dataSourcesByLane}/>
                        </Grid>
                    )}
                    <KromekD5LaneView entry={entry} currentLane={currentLane} laneMap={laneMap}/>
                </>
            ) : isPhoneLane && entry ? (
                <>
                    {dataSourcesByLane && dataSourcesByLane.dailyFileRT.length > 0 && (
                        <Grid size={12}>
                            <DailyFileMessage dataSourcesByLane={dataSourcesByLane}/>
                        </Grid>
                    )}
                    <PhoneDetectorLaneView
                        entry={entry}
                        currentLane={currentLane}
                        laneMap={laneMap}
                        gammaDS={gammaDS}
                        neutronDS={neutronDS}
                    />
                </>
            ) : (
                <>
                    <Grid size={12}>
                        {dataSourcesByLane &&
                            <LaneStatus dataSourcesByLane={dataSourcesByLane}/>
                        }
                    </Grid>

                    <Grid size={12}>
                        {dataSourcesByLane &&
                            <DailyFileMessage dataSourcesByLane={dataSourcesByLane}/>
                        }
                    </Grid>

                    <Grid size={12}>
                        <Media
                            datasources={{
                                gamma: gammaDS,
                                neutron: neutronDS,
                                threshold: thresholdDS,
                            }}
                            currentLane={currentLane}
                        />
                    </Grid>

                    {activeHealthIssues.length > 0 && currentLane && (
                        <Grid size={12}>
                            <Alert
                                severity={activeHealthIssues.some((ind) => ind.severity === "CRITICAL") ? "error" : "warning"}
                                variant="outlined"
                                data-testid="lane-check-engine-banner"
                                sx={{py: 0.5, alignItems: "center"}}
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
                                            size="small"
                                            variant="outlined"
                                            color="inherit"
                                            startIcon={<TimelineRoundedIcon fontSize="small" aria-hidden="true"/>}
                                            onClick={() => setHealthExpandRequestToken((n) => n + 1)}
                                            data-testid="lane-check-engine-view-trends-btn"
                                            sx={{textTransform: "none", fontWeight: 600, whiteSpace: "nowrap"}}
                                        >
                                            {t("diagLaneCheckEngineViewTrends")}
                                        </Button>
                                        <Button
                                            component={Link}
                                            href={scopedHref ? scopedHref("/health?tab=issues") : "/health?tab=issues"}
                                            size="small"
                                            variant="text"
                                            color="inherit"
                                            endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true"/>}
                                            data-testid="lane-check-engine-health-link"
                                            sx={{textTransform: "none", fontWeight: 600, whiteSpace: "nowrap"}}
                                        >
                                            {t("diagLaneCheckEngineOpenHealth")}
                                        </Button>
                                    </Stack>
                                }
                            >
                                <Typography variant="body2" sx={{
                                    fontWeight: 600
                                }}>
                                    {(() => {
                                        const shown = activeHealthIssues
                                            .slice(0, 2)
                                            .map((ind) => formatDtcTitle(ind.dtcCode, t))
                                            .join(" · ");
                                        const overflow = activeHealthIssues.length > 2
                                            ? ` ${t("diagLaneCheckEngineMoreSuffix", {count: activeHealthIssues.length - 2})}`
                                            : "";
                                        return t("diagLaneCheckEngineSingle", {
                                            lane: currentLane,
                                            issues: `${shown}${overflow}`,
                                        });
                                    })()}
                                </Typography>
                            </Alert>
                        </Grid>
                    )}

                    <Grid size={12}>
                        <Paper variant='outlined' sx={{ width: "100%", height: "100%", padding: 0}}>
                            <Grid container sx={{ width: "100%"}}>
                                <Grid sx={{ display: "flex", justifyContent: "center", padding: 2 }} size={12}>
                                    <ToggleButtonGroup
                                        size="small"
                                        orientation="horizontal"
                                        onChange={handleToggle}
                                        exclusive
                                        value={toggleView}
                                        sx={{
                                            boxShadow: 1,
                                            '& .MuiToggleButton-root': {
                                                margin: 0.5,
                                                padding: "5px",
                                            },
                                        }}
                                    >
                                        {toggleButtons}
                                    </ToggleButtonGroup>
                                </Grid>
                                <Grid
                                    sx={{ width: "100%", height: 800, display: toggleView === 'occupancy' ? 'block' : 'none' }}>
                                    <EventTable tableMode={'lanelog'} laneMap={laneMap} viewLane viewAdjudicated currentLane={currentLane}/>
                                </Grid>
                                <Grid
                                    sx={{ width: "100%", height: 800, display: toggleView === 'fault' ? 'block' : 'none' }}>
                                    {entry && (
                                        <StatusTable currentLane={currentLane} entry={entry} />
                                    )}
                                </Grid>
                            </Grid>
                        </Paper>
                    </Grid>

                    {currentLane && (
                        <Grid size={12}>
                            <LaneLongTermHealthSection
                                laneUid={entry?.laneSystem?.properties?.properties?.uid ?? currentLane}
                                laneLabel={currentLane}
                                onActiveIssueSummary={handleActiveIssueSummary}
                                expandRequestToken={healthExpandRequestToken}
                            />
                        </Grid>
                    )}
                </>
            )}
            {isAdmin && (
                <LaneWebRelayDialog
                    open={webRelayDialogOpen}
                    initialLaneNameOrUid={currentLane}
                    onClose={() => setWebRelayDialogOpen(false)}
                    onUpdated={(nextLanes) => {
                        const found = nextLanes.find(
                            (item) => item.laneName === currentLane || item.laneUid === currentLane
                        );
                        setLaneWebRelay(found);
                    }}
                />
            )}
        </Grid>
    );
}
