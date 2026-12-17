import {Box, Button, Chip, Grid, IconButton, Paper, Stack, Typography} from "@mui/material";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import React, {useCallback, useContext, useEffect, useMemo, useState} from "react";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
} from "@/lib/data/oscar/LaneCollection";
import {N42_REPORT_DEF} from "@/lib/data/Constants";
import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import {EventType} from "osh-js/source/core/event/EventType";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import N42ChartPlayback from "@/app/_components/n42/N42ChartPlayback";
import {randomUUID} from "osh-js/source/core/utils/Utils";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    CanonicalIsotopeKey,
    N42AlarmReportItem,
    selectDeviceReportIsotopes,
    UpSetSourceCategory,
} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {
    extractN42FileBasename,
    fetchBucketN42Reports,
    fetchHistoricalN42FromNode,
    type N42FileData,
    type N42NodeLike,
    type N42Report,
} from "@/lib/data/oscar/adjudication/N42HistoricalLoader";
import {isServiceUnavailableStatusOrError} from "@/lib/data/osh/OshJsGuards";

export type {N42Report};

const FILENAME = "fileName";
const OCCUPANCY_OBS_ID = "occupancyObsId";
const FOREGROUND_REPORTS = "foregroundReports";
const BACKGROUND_REPORTS = "backgroundReports";
const ALARM_REPORTS = "alarmReports";

function resolveFallbackNode(
    currLaneEntry: LaneMapEntry | undefined,
    explicitNode: N42NodeLike | null | undefined,
    laneMap: Map<string, LaneMapEntry> | undefined,
    eventNodeId: string | undefined,
): N42NodeLike | null {
    if (currLaneEntry?.parentNode) return currLaneEntry.parentNode;
    if (explicitNode) return explicitNode;
    if (!laneMap || laneMap.size === 0) return null;

    const uniqueNodes = new Map<string, N42NodeLike>();
    for (const entry of laneMap.values()) {
        const parent = entry?.parentNode;
        if (!parent) continue;
        if (eventNodeId && (parent.id === eventNodeId || parent.name === eventNodeId)) {
            return parent;
        }
        const key = parent.id || `${parent.address}:${parent.port}`;
        if (!uniqueNodes.has(key)) {
            uniqueNodes.set(key, parent);
        }
    }
    return uniqueNodes.size === 1 ? Array.from(uniqueNodes.values())[0] : null;
}

export default function N42Detail(props: {
    event: EventTableData;
    occupancyObsIdOverride?: string;
    refreshNonce?: number;
    node?: N42NodeLike | null;
    attachmentPaths?: readonly string[];
    fetchImpl?: typeof fetch;
    onApplyDeviceIsotopes?: (isotopes: CanonicalIsotopeKey[], category: UpSetSourceCategory | null) => void;
    onDeviceIsotopesChange?: (isotopes: CanonicalIsotopeKey[], category: UpSetSourceCategory | null) => void;
}) {
    const {t} = useLanguage();
    const dataSourceContext = useContext(DataSourceContext);
    const laneMapRef = dataSourceContext?.laneMapRef;
    const [fileDataMap, setFileDataMap] = useState<Map<string, N42FileData>>(new Map());
    const [currentPage, setCurrentPage] = useState(0);

    const targetOccupancyObsId = props.occupancyObsIdOverride || props.event?.occupancyObsId;
    const currentLaneId = props.event?.laneId;
    const attachmentPathsKey = useMemo(
        () => (props.attachmentPaths ?? []).filter(Boolean).join("\u0000"),
        [props.attachmentPaths],
    );
    const stableAttachmentPaths = useMemo(
        () => (attachmentPathsKey ? attachmentPathsKey.split("\u0000") : []),
        [attachmentPathsKey],
    );

    useEffect(() => {
        setFileDataMap(new Map());
        setCurrentPage(0);
    }, [targetOccupancyObsId, currentLaneId]);

    const fetchN42 = useCallback(async (signal?: AbortSignal) => {
        if (!targetOccupancyObsId && stableAttachmentPaths.length === 0) {
            return;
        }

        const currLaneEntry: LaneMapEntry | undefined = currentLaneId
            ? laneMapRef?.current?.get(currentLaneId)
            : undefined;
        const n42Stream = currLaneEntry?.findDataStreamByObsProperty?.(N42_REPORT_DEF);
        const fallbackNode = resolveFallbackNode(
            currLaneEntry,
            props.node,
            laneMapRef?.current,
            props.event?.parentNode,
        );

        const matched = new Map<string, N42FileData>();
        const MAX_SCAN_PAGES = 25;
        const PAGE_BATCH_SIZE = 100;

        const startMs = Date.parse(props.event?.startTime ?? "");
        const endMs = Date.parse(props.event?.endTime ?? "");
        const hasEventBounds = Number.isFinite(startMs) && Number.isFinite(endMs);
        const windowStartIso = hasEventBounds
            ? new Date(Math.max(0, Math.min(startMs, endMs) - 5 * 60_000)).toISOString()
            : null;
        const windowEndMs = hasEventBounds ? Math.max(startMs, endMs) + 30 * 60_000 : NaN;
        const windowEndIso = hasEventBounds ? new Date(windowEndMs).toISOString() : null;
        const upperBoundIso = hasEventBounds
            ? new Date(Math.max(windowEndMs, Date.now() + 5 * 60_000)).toISOString()
            : null;

        if (n42Stream && targetOccupancyObsId) {
            const collectMatches = async (filter: typeof ObservationFilter | undefined) => {
                const query = await n42Stream.searchObservations(filter, PAGE_BATCH_SIZE);
                let pagesRead = 0;

                while (query.hasNext() && pagesRead < MAX_SCAN_PAGES) {
                    if (signal?.aborted) return;
                    pagesRead += 1;
                    const obsCollection = await query.nextPage();

                    for (const obs of obsCollection) {
                        const data = obs.result;
                        if (!data) continue;

                        if (data[OCCUPANCY_OBS_ID] !== targetOccupancyObsId) continue;

                        const foreground: N42Report[] = data[FOREGROUND_REPORTS] ?? [];
                        const background: N42Report[] = data[BACKGROUND_REPORTS] ?? [];
                        const alarms: N42AlarmReportItem[] = data[ALARM_REPORTS] ?? [];
                        if (foreground.length === 0 && background.length === 0 && alarms.length === 0) continue;

                        const msgFileName: string | undefined = data[FILENAME];
                        const key = msgFileName && msgFileName.length > 0 ? msgFileName : randomUUID();

                        matched.set(key, {
                            fileName: msgFileName ?? "",
                            foregroundReports: foreground,
                            backgroundReports: background,
                            alarmReports: alarms,
                        });
                    }
                }
            };

            const exactCql = `${OCCUPANCY_OBS_ID}='${String(targetOccupancyObsId).replace(/'/g, "''")}'`;
            const encodedExactCql = encodeURIComponent(exactCql);

            // Bound by phenomenonTime (preserved by osh-js DataStream.searchObservations) and push
            // exact occupancyObsId matching to ConSys so N42 lookups prune hot/cold storage partitions
            // and cover both inline emissions and later secondary-inspection N42 uploads in one query.
            try {
                if (windowStartIso && upperBoundIso) {
                    await collectMatches(new ObservationFilter({
                        phenomenonTime: `${windowStartIso}/${upperBoundIso}`,
                        filter: encodedExactCql,
                    }));
                } else {
                    await collectMatches(new ObservationFilter({
                        filter: encodedExactCql,
                    }));
                }
            } catch (error) {
                if (!isServiceUnavailableStatusOrError(error)) {
                    console.warn("Filtered N42 query failed; falling back to bounded phenomenonTime window", error);
                    if (windowStartIso && windowEndIso) {
                        try {
                            await collectMatches(new ObservationFilter({
                                phenomenonTime: `${windowStartIso}/${windowEndIso}`,
                            }));
                        } catch {
                            // Fall through to historical/bucket fallback below
                        }
                    }
                }
            }
        } else if (fallbackNode && targetOccupancyObsId) {
            // Stopped (`autoStart: false`) or retired historical lane: active lane discovery does not
            // expose an N42 datastream, so resolve historical N42 datastreams directly via ConSys REST.
            const historicalMatches = await fetchHistoricalN42FromNode({
                node: fallbackNode,
                laneName: currentLaneId,
                laneSystemId: currLaneEntry?.laneSystem?.properties?.id ?? props.event?.laneSystemId ?? null,
                targetOccupancyObsId,
                windowStartIso,
                windowEndIso,
                upperBoundIso,
                fetchImpl: props.fetchImpl,
                signal,
            });
            historicalMatches.forEach((val, key) => matched.set(key, val));
        }

        if (signal?.aborted) return;

        // If uploaded `.n42` adjudication bucket files exist (e.g., secondary-inspection uploads on a
        // retired/stopped historical lane without a running N42Output module), parse them directly.
        if (stableAttachmentPaths.length > 0) {
            const existingNames = new Set<string>();
            matched.forEach((entry, key) => {
                const candidate = extractN42FileBasename(entry.fileName || key);
                if (candidate) existingNames.add(candidate.toLowerCase());
            });
            const bucketMatches = await fetchBucketN42Reports({
                node: fallbackNode,
                attachmentPaths: stableAttachmentPaths,
                existingFileNames: existingNames,
                fetchImpl: props.fetchImpl,
                signal,
            });
            bucketMatches.forEach((val, key) => matched.set(key, val));
        }

        if (signal?.aborted) return;

        if (matched.size > 0) {
            setFileDataMap(prev => {
                const next = new Map(prev);
                matched.forEach((val, key) => next.set(key, val));
                return next;
            });
        }
    }, [
        targetOccupancyObsId,
        currentLaneId,
        laneMapRef,
        props.node,
        props.event?.parentNode,
        props.event?.laneSystemId,
        props.event?.startTime,
        props.event?.endTime,
        props.fetchImpl,
        stableAttachmentPaths,
    ]);

    useEffect(() => {
        if (!props.event || (!targetOccupancyObsId && stableAttachmentPaths.length === 0)) {
            return;
        }
        const controller = new AbortController();
        void fetchN42(controller.signal);
        return () => controller.abort();
    }, [props.event, targetOccupancyObsId, stableAttachmentPaths.length, props.refreshNonce, fetchN42]);

    useEffect(() => {
        if (!targetOccupancyObsId || !currentLaneId) {
            return;
        }

        const currLaneEntry: LaneMapEntry | undefined = laneMapRef?.current?.get(currentLaneId);
        if (!currLaneEntry) {
            return;
        }

        const n42Stream = currLaneEntry.findDataStreamByObsProperty?.(N42_REPORT_DEF);
        if (!n42Stream) {
            return;
        }

        const n42Source = findRealtimeDataSourceForStream(currLaneEntry, n42Stream);
        if (!n42Source) {
            return;
        }

        const handleObservations = (msg: any) => {
            const data = msg.values?.[0]?.data;
            if (!data) return;

            if (data[OCCUPANCY_OBS_ID] !== targetOccupancyObsId) return;

            const foreground: N42Report[] = data[FOREGROUND_REPORTS] ?? [];
            const background: N42Report[] = data[BACKGROUND_REPORTS] ?? [];
            const alarms: N42AlarmReportItem[] = data[ALARM_REPORTS] ?? [];
            if (foreground.length === 0 && background.length === 0 && alarms.length === 0) return;

            const msgFileName: string | undefined = data[FILENAME];
            const key = msgFileName && msgFileName.length > 0 ? msgFileName : randomUUID();

            setFileDataMap(prev => {
                const next = new Map(prev);
                next.set(key, {
                    fileName: msgFileName ?? "",
                    foregroundReports: foreground,
                    backgroundReports: background,
                    alarmReports: alarms,
                });
                return next;
            });
        };

        n42Source.subscribe(handleObservations, [EventType.DATA]);
        const lease = acquireSharedConnection(n42Source);
        void lease.ready.catch((err) => {
            console.error("Error connecting n42 source:", err);
        });

        return () => {
            removeRealtimeEventSubscription(n42Source, handleObservations);
            void lease.release().catch((error) => {
                console.error("Error disconnecting n42 source:", error);
            });
        };
    }, [targetOccupancyObsId, currentLaneId, laneMapRef]);

    const fileEntries = useMemo(() => Array.from(fileDataMap.values()), [fileDataMap]);

    const combinedAlarmReports = useMemo(
        () => fileEntries.flatMap((entry) => entry.alarmReports ?? []),
        [fileEntries],
    );
    const allDeviceSelection = useMemo(
        () => selectDeviceReportIsotopes(combinedAlarmReports),
        [combinedAlarmReports],
    );

    useEffect(() => {
        if (!props.onDeviceIsotopesChange) return;
        props.onDeviceIsotopesChange(allDeviceSelection.canonicalIsotopes, allDeviceSelection.dominantCategory);
    }, [allDeviceSelection.canonicalIsotopes, allDeviceSelection.dominantCategory, props.onDeviceIsotopesChange]);

    if (fileEntries.length === 0) {
        return null;
    }

    const safePage = Math.min(currentPage, fileEntries.length - 1);
    const activeFile = fileEntries[safePage];
    const activeDeviceSelection = selectDeviceReportIsotopes(activeFile.alarmReports);
    const effectiveDeviceSelection = activeDeviceSelection.canonicalIsotopes.length > 0
        ? activeDeviceSelection
        : allDeviceSelection;

    const handlePrevPage = () => {
        setCurrentPage(prev => (prev > 0 ? prev - 1 : 0));
    };

    const handleNextPage = () => {
        setCurrentPage(prev => (prev < fileEntries.length - 1 ? prev + 1 : prev));
    };

    return (
        <Grid container spacing={2} sx={{width: '100%'}} data-testid="n42-report-section">
            <Grid size={12}>
                <Box sx={{display: 'flex', justifyContent: 'center', alignItems: 'center'}}>
                    <IconButton aria-label={t('previousReport')} onClick={handlePrevPage} disabled={safePage === 0}>
                        <NavigateBeforeIcon/>
                    </IconButton>
                    <Box sx={{textAlign: 'center'}}>
                        <Typography variant="h5">{t('n42Report')}</Typography>
                        <Typography variant="subtitle1" data-testid="n42-active-filename">{activeFile.fileName}</Typography>
                        {fileEntries.length > 1 && (
                            <Typography variant="caption">
                                {safePage + 1} / {fileEntries.length}
                            </Typography>
                        )}
                    </Box>
                    <IconButton aria-label={t('nextReport')} onClick={handleNextPage} disabled={safePage >= fileEntries.length - 1}>
                        <NavigateNextIcon/>
                    </IconButton>
                </Box>
            </Grid>

            {(activeFile.alarmReports.length > 0 || effectiveDeviceSelection.matches.length > 0) && (
                <Grid size={12}>
                    <Paper
                        variant="outlined"
                        data-testid="n42-device-alarm-summary"
                        sx={{ p: 1.5, bgcolor: "action.hover" }}
                    >
                        <Stack
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1.5}
                            sx={{
                                alignItems: { xs: "flex-start", sm: "center" },
                                justifyContent: "space-between"
                            }}>
                            <Stack spacing={0.75}>
                                <Typography variant="subtitle2" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("n42DeviceIdentifiedResults")}
                                </Typography>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    sx={{
                                        flexWrap: "wrap",
                                        alignItems: "center"
                                    }}>
                                    {effectiveDeviceSelection.matches.length > 0
                                        ? effectiveDeviceSelection.matches.map((match) => (
                                            <Chip
                                                key={`${match.canonicalIsotope}-${match.rawName}`}
                                                size="small"
                                                color={match.category === "SNM" ? "error" : "info"}
                                                variant={match.category === "SNM" ? "filled" : "outlined"}
                                                data-testid={`n42-nuclide-chip-${match.canonicalIsotope}`}
                                                label={
                                                    match.category
                                                        ? `${match.rawName} · ${match.category}`
                                                        : match.rawName
                                                }
                                            />
                                        ))
                                        : activeFile.alarmReports.map((al, idx) => (
                                            <Chip
                                                key={`alarm-${idx}`}
                                                size="small"
                                                variant="outlined"
                                                label={`${al.alarmCategoryCode || "Alarm"}${al.alarmDescription ? `: ${al.alarmDescription}` : ""}`}
                                            />
                                        ))}
                                </Stack>
                            </Stack>
                            {props.onApplyDeviceIsotopes && effectiveDeviceSelection.canonicalIsotopes.length > 0 && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="info"
                                    data-testid="apply-n42-device-isotopes"
                                    onClick={() =>
                                        props.onApplyDeviceIsotopes?.(
                                            effectiveDeviceSelection.canonicalIsotopes,
                                            effectiveDeviceSelection.dominantCategory,
                                        )
                                    }
                                    sx={{ whiteSpace: "nowrap" }}
                                >
                                    {t("useDeviceResult")}
                                </Button>
                            )}
                        </Stack>
                    </Paper>
                </Grid>
            )}

            <Grid size={12}>
                <Grid container direction="row" spacing={4} sx={{
                    marginTop: 1
                }}>
                    {activeFile.foregroundReports.length > 0 && (
                        <Grid
                            size={{
                                xs: 12,
                                md: activeFile.backgroundReports.length > 0 ? 6 : 12
                            }}>
                            <N42ChartPlayback
                                reports={activeFile.foregroundReports}
                                title={t('foregroundSpectrum')}
                                chartId={`n42-chart-foreground-${safePage}`}
                                yValue={"linearSpectrum"}
                            />
                        </Grid>
                    )}

                    {activeFile.backgroundReports.length > 0 && (
                        <Grid
                            size={{
                                xs: 12,
                                md: activeFile.foregroundReports.length > 0 ? 6 : 12
                            }}>
                            <N42ChartPlayback
                                reports={activeFile.backgroundReports}
                                title={t('backgroundSpectrum')}
                                chartId={`n42-chart-background-${safePage}`}
                                yValue={"linearSpectrum"}
                            />
                        </Grid>
                    )}
                </Grid>
            </Grid>
        </Grid>
    );
}
