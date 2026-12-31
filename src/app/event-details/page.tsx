"use client";

import {Alert, Button, Grid, Paper, Stack, Typography} from "@mui/material";
import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import Link from "next/link";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import BackButton from "../_components/BackButton";
import DataRow from "../_components/event-details/DataRow";
import MiscTable from "../_components/event-details/MiscTable";
import {useSelector} from "react-redux";
import ConSysApi from "osh-js/source/core/datasource/consysapi/ConSysApi.datasource";
import {
    selectEventPreview,
    setEventPreview,
    setEventPreviewData,
    setLatestGB,
    setSelectedRowId,
} from "@/lib/state/EventPreviewSlice";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import PictureAsPdfRounded from "@mui/icons-material/PictureAsPdfRounded";
import {useReactToPrint} from "react-to-print";
import EventMedia from "../_components/event-preview/EventMedia";
import {getEventPreviewIdentityKey} from "../_components/event-preview/EventPreview";
import {useLanguage} from "@/app/contexts/LanguageContext";
import AdjudicationDetail from "../_components/adjudication/AdjudicationDetail";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {mergeAdjudicationLogs} from "../_components/adjudication/AdjudicationLog";
import SuspenseLoad from "@/app/_components/SuspenseLoad";
import AlarmQrExportButton from "@/app/_components/alarm-transfer/AlarmQrExportButton";
import ShareOccupancyButton from "@/app/_components/event-details/ShareOccupancyButton";
import DailyFileTable from "@/app/_components/event-preview/DailyFileTable";
import {useSharedOccupancy} from "@/app/hooks/useSharedOccupancy";
import {RootState} from "@/lib/state/Store";
import {isThresholdDataStream} from "@/lib/data/oscar/Utilities";
import {getObservations} from "@/app/utils/ChartUtils";
import {useRouter, useSearchParams} from "next/navigation";
import {useAppDispatch} from "@/lib/state/Hooks";
import {setSelectedEvent} from "@/lib/state/EventDataSlice";
import {setEventData} from "@/lib/state/EventDetailsSlice";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {
    buildEventDetailsHref,
    EventLookupError,
    lookupEventByObservationId,
    normalizeEventObservationId,
    resolveEventObservationId,
} from "@/lib/data/oscar/EventLookup";
import {hasFilteredEventLogReturnState} from "@/lib/data/oscar/SavedEventQueries";

type LookupState = "idle" | "loading" | "ready" | "not-found" | "ambiguous" | "unavailable";
type LiveIdentityState = "idle" | "resolving" | "failed";

const LIVE_IDENTITY_LOOKUP_ATTEMPTS = 5;
const LIVE_IDENTITY_RETRY_DELAY_MS = 1000;
const LIVE_IDENTITY_REQUEST_TIMEOUT_MS = 2500;

function waitForLiveIdentityRetry(signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const timeoutId = window.setTimeout(() => {
            signal.removeEventListener("abort", handleAbort);
            resolve();
        }, LIVE_IDENTITY_RETRY_DELAY_MS);
        const handleAbort = () => {
            window.clearTimeout(timeoutId);
            reject(new DOMException("The event identity lookup was cancelled.", "AbortError"));
        };
        signal.addEventListener("abort", handleAbort, {once: true});
    });
}


export default function EventDetailsPage() {

    const eventPreview = useSelector(selectEventPreview);
    const dispatch = useAppDispatch();
    const router = useRouter();
    const searchParams = useSearchParams();
    const nodes = useSelector((state: RootState) => state.oshSlice.nodes);
    const {laneMapRef, laneMapReady, readyLaneNames, activeViewKey, scopedHref} = useContext(DataSourceContext);
    const sharedRequested = searchParams.has("id");
    const shared = useSharedOccupancy(
        searchParams.get("id"),
        searchParams.get("node"),
        nodes,
        laneMapRef.current,
        laneMapReady,
    );
    const eventIdValues = searchParams.getAll("eventId");
    const nodeIdValues = searchParams.getAll("nodeId");
    const lookupRequested = !sharedRequested && eventIdValues.length > 0;
    const lookupQueryMalformed = eventIdValues.length !== 1 || nodeIdValues.length > 1;
    const requestedEventId = eventIdValues.length === 1 ? eventIdValues[0] : "";
    const requestedNodeId = nodeIdValues.length === 1 ? nodeIdValues[0] : null;
    const fromFiltered = searchParams.get("fromFiltered") === "1"
        && hasFilteredEventLogReturnState(activeViewKey);
    const [resolvedEvent, setResolvedEvent] = useState<EventTableData | null>(null);
    const [submittedEventPatch, setSubmittedEventPatch] = useState<{identityKey: string; event: EventTableData} | null>(null);
    const [lookupState, setLookupState] = useState<LookupState>(lookupRequested ? "loading" : "idle");
    const [liveIdentityState, setLiveIdentityState] = useState<LiveIdentityState>("idle");
    const [liveIdentityRetryKey, setLiveIdentityRetryKey] = useState(0);
    const resolvedIdentityRef = useRef<{eventId: string; nodeId: string} | null>(null);
    const eventPreviewDataRef = useRef<EventTableData | null>(eventPreview.eventData ?? null);
    eventPreviewDataRef.current = eventPreview.eventData ?? null;
    const baseEventData = sharedRequested
        ? shared.event
        : lookupRequested
            ? resolvedEvent
            : eventPreview.eventData;
    const baseEventMediaIdentityKey = getEventPreviewIdentityKey(baseEventData);
    const eventData = submittedEventPatch && baseEventMediaIdentityKey && submittedEventPatch.identityKey === baseEventMediaIdentityKey
        ? submittedEventPatch.event
        : baseEventData;
    const eventMediaIdentityKey = getEventPreviewIdentityKey(eventData);
    const laneReady = Boolean(eventData?.laneId && readyLaneNames.has(eventData.laneId));
    const laneEntry = eventData?.laneId ? laneMapRef.current?.get(eventData.laneId) : undefined;
    const [datasourcesReady, setDatasourcesReady] = useState<boolean>(false);
    const [loadedEventKey, setLoadedEventKey] = useState<string>("");
    const [dataSourceError, setDataSourceError] = useState(false);

    const [gammaDatasources, setGammaDatasources] = useState<typeof ConSysApi[]>([]);
    const [neutronDatasources, setNeutronDatasources] = useState<typeof ConSysApi[]>([]);
    const [thresholdDatasources, setThresholdDatasources] = useState<typeof ConSysApi[]>([]);

    const [loggedAdjudications, setLoggedAdjudications] = useState<AdjudicationData[]>([]);
    const [adjudicationsLoading, setAdjudicationsLoading] = useState<boolean>(false);
    const currentEventDataRef = useRef<EventTableData | null>(eventData ?? null);
    currentEventDataRef.current = eventData ?? null;
    const adjudicationFormRef = useRef<HTMLDivElement | null>(null);

    const contentRef = useRef<HTMLDivElement>(null);
    const docTitle = eventData ? `eventdetails-${eventData.laneId}-${eventData.occupancyObsId}-${eventData.startTime}-${eventData.endTime}` : 'eventdetails';
    let exportIdentityReady = false;
    try {
        exportIdentityReady = Boolean(eventData?.occupancyObsId)
            && normalizeEventObservationId(eventData?.occupancyObsId) === eventData?.occupancyObsId;
    } catch (error) {
        exportIdentityReady = false;
    }

    const { t } = useLanguage();
    const retryLiveIdentity = useCallback(() => {
        setLiveIdentityState("resolving");
        setLiveIdentityRetryKey(previous => previous + 1);
    }, []);

    useEffect(() => {
        setLoggedAdjudications([]);
        setAdjudicationsLoading(Boolean(currentEventDataRef.current?.adjudicatedIds?.length));
    }, [eventMediaIdentityKey]);

    const handleAdjudicationSubmitted = useCallback(
        (updatedEvent: EventTableData, submittedAdjudication: AdjudicationData) => {
            const identityKey = getEventPreviewIdentityKey(updatedEvent);
            if (identityKey) {
                setSubmittedEventPatch({identityKey, event: updatedEvent});
            }
            if (lookupRequested) {
                setResolvedEvent(updatedEvent);
            }
            setLoggedAdjudications((previous) => mergeAdjudicationLogs(previous, [submittedAdjudication]));
            setAdjudicationsLoading(false);
            dispatch(setEventPreviewData(updatedEvent));
            dispatch(setSelectedEvent(updatedEvent));
            dispatch(setEventData(updatedEvent));
        },
        [dispatch, lookupRequested],
    );

    const handleLoggedAdjudicationsChange = useCallback((entries: AdjudicationData[]) => {
        setLoggedAdjudications(entries);
    }, []);

    useEffect(() => {
        if (!lookupRequested) {
            resolvedIdentityRef.current = null;
            setResolvedEvent(null);
            setLookupState("idle");
            return;
        }

        if (lookupQueryMalformed) {
            resolvedIdentityRef.current = null;
            setResolvedEvent(null);
            setLookupState("not-found");
            return;
        }

        let normalizedEventId: string;
        try {
            normalizedEventId = normalizeEventObservationId(requestedEventId);
        } catch (error) {
            resolvedIdentityRef.current = null;
            setResolvedEvent(null);
            setLookupState("not-found");
            return;
        }

        if (!laneMapReady) {
            setLookupState("loading");
            return;
        }

        const previouslyResolved = resolvedIdentityRef.current;
        if (previouslyResolved?.eventId === normalizedEventId
            && (!requestedNodeId || previouslyResolved.nodeId === requestedNodeId)) {
            setLookupState("ready");
            return;
        }

        const previewCandidate = eventPreviewDataRef.current;
        if (previewCandidate?.occupancyObsId === normalizedEventId && previewCandidate.laneId) {
            const candidateLane = laneMapRef.current?.get(previewCandidate.laneId);
            if (candidateLane && (!requestedNodeId || candidateLane.parentNode.id === requestedNodeId)) {
                const resolvedNodeId = candidateLane.parentNode.id;
                resolvedIdentityRef.current = {eventId: normalizedEventId, nodeId: resolvedNodeId};
                setResolvedEvent(previewCandidate);
                setLookupState("ready");
                dispatch(setSelectedRowId(previewCandidate.id));
                dispatch(setSelectedEvent(previewCandidate));
                dispatch(setEventData(previewCandidate));
                if (requestedEventId !== normalizedEventId || requestedNodeId !== resolvedNodeId) {
                    router.replace(scopedHref(buildEventDetailsHref(normalizedEventId, resolvedNodeId, fromFiltered)));
                }
                return;
            }
        }

        const controller = new AbortController();
        setResolvedEvent(null);
        setLookupState("loading");

        lookupEventByObservationId(
            laneMapRef.current,
            normalizedEventId,
            requestedNodeId,
            fetch,
            controller.signal,
        ).then(result => {
            if (controller.signal.aborted) return;

            resolvedIdentityRef.current = {eventId: normalizedEventId, nodeId: result.nodeId};
            setResolvedEvent(result.event);
            setLookupState("ready");
            dispatch(setEventPreview({isOpen: true, eventData: result.event}));
            dispatch(setSelectedRowId(result.event.id));
            dispatch(setSelectedEvent(result.event));
            dispatch(setEventData(result.event));

            if (requestedEventId !== normalizedEventId || requestedNodeId !== result.nodeId) {
                router.replace(scopedHref(buildEventDetailsHref(normalizedEventId, result.nodeId, fromFiltered)));
            }
        }).catch(error => {
            if (controller.signal.aborted) return;
            console.error("Unable to resolve event by occupancy observation ID", error);
            setResolvedEvent(null);
            resolvedIdentityRef.current = null;
            setLookupState(error instanceof EventLookupError
                ? error.code === "ambiguous"
                    ? "ambiguous"
                    : error.code === "invalid" || error.code === "not-found"
                        ? "not-found"
                        : "unavailable"
                : "unavailable");
        });

        return () => controller.abort();
    }, [
        dispatch,
        laneMapReady,
        laneMapRef,
        lookupQueryMalformed,
        lookupRequested,
        requestedEventId,
        requestedNodeId,
        router,
        scopedHref,
        fromFiltered,
    ]);

    useEffect(() => {
        if (lookupRequested || !eventData || eventData.occupancyObsId) {
            setLiveIdentityState("idle");
            return;
        }
        if (!laneMapReady || !laneEntry) return;

        const controller = new AbortController();
        setLiveIdentityState("resolving");

        const resolveLiveIdentity = async () => {
            for (let attempt = 0; attempt < LIVE_IDENTITY_LOOKUP_ATTEMPTS; attempt += 1) {
                try {
                    const occupancyObsId = await resolveEventObservationId(
                        eventData,
                        laneEntry,
                        fetch,
                        controller.signal,
                        LIVE_IDENTITY_REQUEST_TIMEOUT_MS,
                    );
                    if (controller.signal.aborted) return;

                    // Redux state must receive a new reference. Mutating the realtime
                    // row in place would not reliably rerender the export controls.
                    const identifiedEvent = Object.assign(
                        Object.create(Object.getPrototypeOf(eventData)),
                        eventData,
                        {occupancyObsId},
                    ) as EventTableData;
                    const nodeId = laneEntry.parentNode.id;

                    dispatch(setEventPreview({isOpen: true, eventData: identifiedEvent}));
                    dispatch(setSelectedRowId(identifiedEvent.id));
                    dispatch(setSelectedEvent(identifiedEvent));
                    dispatch(setEventData(identifiedEvent));

                    // Seed the query-based state before replacing the URL so the
                    // canonical route does not need to repeat the direct lookup.
                    resolvedIdentityRef.current = {eventId: occupancyObsId, nodeId};
                    setResolvedEvent(identifiedEvent);
                    setLookupState("ready");
                    setLiveIdentityState("idle");
                    router.replace(scopedHref(buildEventDetailsHref(occupancyObsId, nodeId, fromFiltered)));
                    return;
                } catch (error) {
                    if (controller.signal.aborted) return;
                    const canRetry = error instanceof EventLookupError
                        && (error.code === "not-found" || error.code === "unavailable")
                        && attempt + 1 < LIVE_IDENTITY_LOOKUP_ATTEMPTS;
                    if (!canRetry) {
                        console.error("Unable to resolve the live event observation ID", error);
                        setLiveIdentityState("failed");
                        return;
                    }
                    try {
                        await waitForLiveIdentityRetry(controller.signal);
                    } catch (waitError) {
                        if (!controller.signal.aborted)
                            console.error("Unable to retry the live event observation ID lookup", waitError);
                        return;
                    }
                }
            }
        };

        resolveLiveIdentity();
        return () => controller.abort();
    }, [
        dispatch,
        eventData,
        laneEntry,
        laneMapReady,
        liveIdentityRetryKey,
        lookupRequested,
        router,
        scopedHref,
        fromFiltered,
    ]);

    useEffect(() => {
        if (!sharedRequested && !lookupRequested) return;
        const activeEvent = currentEventDataRef.current;
        let active = true;
        dispatch(setLatestGB(null));
        const threshold = laneEntry?.datastreams.find((stream: any) => isThresholdDataStream(stream)
            && (!activeEvent?.rpmSystemId || stream.properties["system@id"] === activeEvent.rpmSystemId));
        if (threshold?.searchObservations && activeEvent) {
            getObservations(activeEvent.startTime, activeEvent.endTime, threshold).then(value => {
                if (active) dispatch(setLatestGB(value ?? null));
            }).catch(error => console.error("Failed to load occupancy background:", error));
        }
        return () => { active = false; };
    }, [eventMediaIdentityKey, laneEntry, lookupRequested, sharedRequested, dispatch]);

    useEffect(() => {
        setDatasourcesReady(false);
        setDataSourceError(false);
        setLoadedEventKey("");
        setGammaDatasources([]);
        setNeutronDatasources([]);
        setThresholdDatasources([]);
        let cancelled = false;
        const activeEvent = currentEventDataRef.current;
        if (!eventMediaIdentityKey || !activeEvent || !laneEntry || !laneReady) return;
        const collect = async () => {
            try {
                const datasources = await laneEntry.getDatastreamsForEventDetail(activeEvent.startTime, activeEvent.endTime);
                if (cancelled) return;

                const updatedGamma = datasources.get("gamma") || [];
                const updatedNeutron = datasources.get("neutron") || [];
                const updatedThreshold = datasources.get("gammaTrshld") || [];

                setGammaDatasources(updatedGamma);
                setNeutronDatasources(updatedNeutron);
                setThresholdDatasources(updatedThreshold);
                setLoadedEventKey(eventMediaIdentityKey);

                setDatasourcesReady(true);
            } catch (error) {
                if (cancelled) return;
                console.error("Failed to load event detail data sources:", error);
                setDataSourceError(true);
            }
        };
        void collect();
        return () => { cancelled = true; };
    }, [eventMediaIdentityKey, laneEntry, laneReady]);


    useEffect(() => {
        if (!datasourcesReady)
            return;

        const sources = [
            ...gammaDatasources,
            ...neutronDatasources,
            ...thresholdDatasources,
        ];
        sources.forEach((source) => {
            void Promise.resolve().then(() => source.connect()).catch((error) => {
                console.error("Unable to connect event detail datasource", error);
            });
        });

        return () => {
            sources.forEach((source) => {
                void Promise.resolve().then(() => source.disconnect()).catch((error) => {
                    console.error("Unable to disconnect event detail datasource", error);
                });
            });
        };
    }, [datasourcesReady, gammaDatasources, neutronDatasources, thresholdDatasources]);

    const reactToPrintFn = useReactToPrint({
        contentRef: contentRef,
        documentTitle: docTitle,
        onAfterPrint: () => console.log('Successfully saved as a PDF.')
    });

    return (
        <Grid container spacing={2} sx={{ width: "100%", height: "auto" }} ref={contentRef}>
            <Grid
                container
                sx={{ gap: 2 }}
                size={{
                    xs: 12,
                    lg: 12
                }}>

                {/* HEADER */}
                <Grid container spacing={2} size={12} sx={{
                    justifyContent: "space-between"
                }}>
                    <Grid container spacing={2} size="grow" sx={{
                        alignItems: "center"
                    }}>
                        <Grid sx={{ displayPrint: 'none' }}>
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <BackButton/>
                                {fromFiltered && (
                                    <>
                                        <Button
                                            component={Link}
                                            href={scopedHref("/event-log?restore=1")}
                                            variant="contained"
                                            color="primary"
                                            size="small"
                                            startIcon={<FilterAltOutlinedIcon fontSize="small" aria-hidden="true" />}
                                            data-testid="back-to-filtered-events-btn"
                                        >
                                            {t('backToFilteredEvents')}
                                        </Button>
                                        <Button
                                            component={Link}
                                            href={scopedHref("/event-log")}
                                            variant="outlined"
                                            size="small"
                                            startIcon={<ListAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                            data-testid="open-unfiltered-events-btn"
                                        >
                                            {t('allEventsUnfiltered')}
                                        </Button>
                                    </>
                                )}
                            </Stack>
                        </Grid>
                        <Grid>
                            <Typography variant="h4" sx={{ textWrap: 'balance' }}>
                                { t('eventDetails') }
                            </Typography>
                        </Grid>
                    </Grid>
                    {eventData && <Grid
                        sx={{ displayPrint: 'none' }}
                        size={{
                            xs: 12,
                            sm: "auto"
                        }}>
                        <Stack direction={{xs: "column", sm: "row"}} spacing={1} useFlexGap sx={{flexWrap: "wrap"}}>
                            {laneEntry && (
                                <Button
                                    type="button"
                                    variant="outlined"
                                    color="primary"
                                    endIcon={<ArrowDownwardRoundedIcon fontSize="small" aria-hidden="true"/>}
                                    data-testid="event-details-jump-adjudicate-btn"
                                    onClick={() => {
                                        adjudicationFormRef.current?.scrollIntoView({
                                            behavior: "smooth",
                                            block: "start",
                                        });
                                    }}
                                >
                                    {t("jumpToAdjudicate")}
                                </Button>
                            )}
                            {laneEntry && <ShareOccupancyButton key={`${eventData.id}:share`} event={eventData} lane={laneEntry}/>}
                            {laneEntry && <AlarmQrExportButton event={eventData} lane={laneEntry}/>}
                            <Button
                                variant="outlined"
                                startIcon={<PictureAsPdfRounded/>}
                                data-testid="event-pdf-export-button"
                                disabled={!exportIdentityReady}
                                onClick={() => {
                                    reactToPrintFn()
                                }}
                            >
                                {t('exportAsPdf')}
                            </Button>
                        </Stack>
                    </Grid>}
                </Grid>

                {sharedRequested && shared.loading ? (
                    <Grid size={12}><SuspenseLoad /></Grid>
                ) : sharedRequested && shared.error ? (
                    <Grid size={12}>
                        <Alert severity="error" action={<Button onClick={shared.retry}>{t("retry")}</Button>}>
                            {t(shared.error)}
                        </Alert>
                    </Grid>
                ) : lookupRequested && (lookupState === "idle" || lookupState === "loading") ? (
                    <Grid size={12}>
                        <Alert severity="info" data-testid="event-lookup-loading">
                            {t("eventLookupLoading", {
                                uuid: requestedEventId.trim().slice(0, 128) || t("unknown"),
                            })}
                        </Alert>
                    </Grid>
                ) : lookupRequested && lookupState === "not-found" ? (
                    <Grid size={12}>
                        <Alert severity="warning" data-testid="event-lookup-not-found">
                            {t("eventLookupNotFound", {
                                uuid: requestedEventId.trim().slice(0, 128) || t("unknown"),
                            })}
                        </Alert>
                    </Grid>
                ) : lookupRequested && lookupState === "ambiguous" ? (
                    <Grid size={12}>
                        <Alert severity="warning" data-testid="event-lookup-ambiguous">
                            {t("eventLookupAmbiguous", {
                                uuid: requestedEventId.trim().slice(0, 128) || t("unknown"),
                            })}
                        </Alert>
                    </Grid>
                ) : lookupRequested && lookupState === "unavailable" ? (
                    <Grid size={12}>
                        <Alert severity="error" data-testid="event-lookup-unavailable">
                            {t("eventLookupUnavailable", {
                                uuid: requestedEventId.trim().slice(0, 128) || t("unknown"),
                            })}
                        </Alert>
                    </Grid>
                ) : !eventData ? (
                    <Grid size={12}>
                        <Alert severity="warning">{t('eventDetailsUnavailable')}</Alert>
                    </Grid>
                ) : !laneReady && !laneMapReady ? (
                    <Grid size={12}><SuspenseLoad /></Grid>
                ) : !laneEntry ? (
                    <Grid size={12}>
                        <Alert severity="error">{t('eventLaneUnavailable', {lane: eventData.laneId})}</Alert>
                    </Grid>
                ) : (
                    <>
                        {/* EVENT PREVIEW */}
                        <Grid size={12}>
                            <Paper variant='outlined' sx={{ '@media print': { breakInside: 'avoid' } }}>
                                <DataRow
                                    eventData={eventData}
                                    nodeId={laneEntry.parentNode.id}
                                    identityResolutionState={eventData.occupancyObsId
                                        ? undefined
                                        : liveIdentityState === "failed" ? "failed" : "resolving"}
                                    onRetryIdentity={retryLiveIdentity}
                                    loggedAdjudications={loggedAdjudications}
                                    adjudicationsLoading={adjudicationsLoading}
                                />
                            </Paper>
                        </Grid>

                        {/* EVENT MEDIA */}
                        <Grid sx={{ '@media print': { breakInside: 'avoid' } }} size={12}>
                            {dataSourceError ? (
                                <Alert severity="error">{t('eventDataLoadFailed')}</Alert>
                            ) : datasourcesReady && loadedEventKey === eventMediaIdentityKey ? (
                                <EventMedia
                                    key={getEventPreviewIdentityKey(eventData) || String(eventData.id)}
                                    selectedNode={laneEntry.parentNode}
                                    datasources={{
                                        gamma: gammaDatasources[0],
                                        neutron: neutronDatasources[0],
                                        threshold: thresholdDatasources[0],
                                    }}
                                    mode="details"
                                    eventData={eventData}
                                    laneMap={laneMapRef.current}
                                />
                            ) : <SuspenseLoad />}
                        </Grid>

                        {/* MISC TABLE */}
                        <Grid container spacing={2} size={12}>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 6
                                }}>
                                <Paper variant='outlined' sx={{ height: '100%', '@media print': { height: 'auto', breakInside: 'avoid' } }}>
                                    <MiscTable key={eventData.id} eventData={eventData} currentTime={eventData.startTime}/>
                                </Paper>
                            </Grid>

                            <Grid
                                size={{
                                    xs: 12,
                                    md: 6
                                }}>
                                <Paper variant='outlined' sx={{ height: '100%', '@media print': { height: 'auto', breakInside: 'avoid' } }}>
                                    <DailyFileTable event={eventData}/>
                                </Paper>
                            </Grid>
                        </Grid>

                        {/* ADJUDICATION */}
                        <Grid size={12}>
                            <AdjudicationDetail
                                key={eventData.occupancyObsId || eventData.id}
                                event={eventData}
                                onLoggedAdjudicationsChange={handleLoggedAdjudicationsChange}
                                onLoggedAdjudicationsLoadingChange={setAdjudicationsLoading}
                                onAdjudicationSubmitted={handleAdjudicationSubmitted}
                                adjudicationFormRef={adjudicationFormRef}
                            />
                        </Grid>
                    </>
                )}
            </Grid>
        </Grid>
    );
}
