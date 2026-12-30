"use client";

import {Alert, Box, Button, Grid, Paper, Snackbar, SnackbarCloseReason, Stack, Typography} from "@mui/material";
import OverflowTabs, {type OverflowTabItem} from "@/app/_components/common/OverflowTabs";
import NationalStatsTable from "../_components/national/NationalStatsTable";
import NationalDatePicker from "../_components/national/NationalDatePicker";
import TimeRangeSelect from "@/app/_components/national/TimeRangeSelector";
import OperatorOversightPanel from "@/app/_components/national/OperatorOversightPanel";
import OperationalAnalyticsPanel from "@/app/_components/national/OperationalAnalyticsPanel";
import FleetBenchmarkPanel from "@/app/_components/national/FleetBenchmarkPanel";
import React, {useContext, useEffect, useMemo, useRef, useState} from "react";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import BarChartRounded from "@mui/icons-material/BarChartRounded";
import CompareArrowsRounded from "@mui/icons-material/CompareArrowsRounded";
import InsightsRounded from "@mui/icons-material/InsightsRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import {getCachedSessionInfo, subscribeSessionInfo} from "@/lib/data/oscar/AuthSessionApi";
import {useSelector} from "react-redux";
import {selectNodes} from "@/lib/state/OSHSlice";
import {INationalTableData} from "../../../types/new-types";
import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import {NATIONAL_DEF} from "@/lib/data/Constants";
import ControlStream from "osh-js/source/core/consysapi/controlstream/ControlStream";
import {isNationalControlStream} from "@/lib/data/oscar/Utilities";
import {generateNationalCommandJSON} from "@/lib/data/oscar/OSCARCommands";
import ControlStreamFilter from "osh-js/source/core/consysapi/controlstream/ControlStreamFilter";
import { useBreakpoint } from "../providers";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {PlatformIconBadge} from "@/app/_components/common/PlatformIcons";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {
    executeStatisticsCommand,
    getInlineStatisticsResult,
    getObservationStatisticsResult,
    StatisticsCommandStatus,
} from "@/lib/data/oscar/StatisticsCommands";
import {
    fetchNationalHealthSummarySafe,
    type NationalHealthSummary,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";


export default function NationalViewPage() {

    const { isMobile } = useBreakpoint();

    const { language, t } = useLanguage();

    const[isRefreshing, setIsRefreshing] = useState(false);
    const [isInitialLoading, setIsInitialLoading] = useState(false);

    const [openSnack, setOpenSnack] = useState(false);
    const [snackMessage, setSnackMessage] = useState<string>();
    const [severity, setSeverity] = useState<'success' | 'error'>('success');

    const [selectedTimeRange, setSelectedTimeRange]= useState("allTime");

    const [customStartTime, setCustomStartTime] = useState<string | null>();
    const [customEndTime, setCustomEndTime] = useState<string | null>();

    const [selectedTimeRangeCounts, setSelectedTimeRangeCounts] = useState<INationalTableData[]>([]);
    const [healthSummaryBySite, setHealthSummaryBySite] = useState<Map<string, NationalHealthSummary>>(new Map());

    const nodes = useSelector(selectNodes);
    const laneMap = useSelector(selectLaneMap);
    const {activeViewKey, laneMapReady, viewError, currentSession, scopedHref} = useContext(DataSourceContext);
    const [sessionIsAdmin, setSessionIsAdmin] = useState<boolean>(() => Boolean(getCachedSessionInfo()?.isAdmin));
    const [activeNationalTab, setActiveNationalTab] = useState<"stats" | "analytics" | "oversight" | "benchmark">(() => {
        if (typeof window === "undefined") return "stats";
        const tabParam = new URLSearchParams(window.location.search).get("tab")?.trim().toLowerCase();
        if (tabParam === "analytics" || tabParam === "operational-analytics") return "analytics";
        if (tabParam === "oversight" || tabParam === "operator-oversight") return "oversight";
        if (tabParam === "benchmark" || tabParam === "fleet-benchmark") return "benchmark";
        return "stats";
    });

    useEffect(() => {
        setSessionIsAdmin(Boolean(getCachedSessionInfo()?.isAdmin));
        return subscribeSessionInfo((sess) => {
            setSessionIsAdmin(Boolean(sess?.isAdmin));
        });
    }, []);

    const isAdmin = Boolean(currentSession?.isAdmin || sessionIsAdmin);
    const effectiveNationalTab: "stats" | "analytics" | "oversight" | "benchmark" =
        !isAdmin && (activeNationalTab === "oversight" || activeNationalTab === "benchmark")
            ? "stats"
            : activeNationalTab;

    const laneUidsByNodeId = useMemo(() => {
        if (!activeViewKey) return undefined;
        const map = new Map<string, string[]>();
        for (const node of nodes) {
            const uids = Array.from(laneMap.values())
                .filter((lane) => lane.parentNode.id === node.id)
                .map((lane) => lane.laneSystem?.properties?.properties?.uid)
                .filter((uid): uid is string => typeof uid === "string");
            if (uids.length > 0) {
                map.set(node.id, uids);
            }
        }
        return map;
    }, [activeViewKey, laneMap, nodes]);
    const idVal = useRef(0);
    const mounted = useRef(true);
    const refreshAbortController = useRef<AbortController | null>(null);
    const selectedTimeRangeRef = useRef(selectedTimeRange);
    const statisticsGeneration = useRef(0);

    const timeRangeCache = useRef<Map<string, INationalTableData[]>>(new Map());

    const throwIfStale = (signal: AbortSignal, generation: number) => {
        if (!signal.aborted && generation === statisticsGeneration.current)
            return;

        if (signal.reason instanceof Error)
            throw signal.reason;
        throw new DOMException("Statistics request was superseded", "AbortError");
    };

    const getLaneUIDsForNode = (node: any): string[] => Array.from(laneMap.values())
        .filter((lane) => lane.parentNode.id === node.id)
        .map((lane) => lane.laneSystem?.properties?.properties?.uid)
        .filter((uid): uid is string => typeof uid === "string");

    const getStatisticsControlStream = async (node: any): Promise<typeof ControlStream | undefined> => {
        let streams: typeof ControlStream[] = [];
        if (node.oscarServiceSystem != null) {
            const query = await node.oscarServiceSystem.searchControlStreams(
                new ControlStreamFilter({validTime: "latest"}), 100);
            const results = await query.nextPage();
            if (results?.length)
                streams = results;
        } else {
            streams = await node.fetchNodeControlStreams();
        }
        return streams.find((stream: typeof ControlStream) => isNationalControlStream(stream));
    };

    const parseStatistics = (result: any) => ({
        numOccupancies: result?.numOccupancies ?? 0,
        numGammaAlarms: result?.numGammaAlarms ?? 0,
        numNeutronAlarms: result?.numNeutronAlarms ?? 0,
        numGammaNeutronAlarms: result?.numGammaNeutronAlarms ?? 0,
        numFaults: result?.numFaults ?? 0,
        numGammaFaults: result?.numGammaFaults ?? 0,
        numNeutronFaults: result?.numNeutronFaults ?? 0,
        numTampers: result?.numTampers ?? 0,
    });

    const requestScopedStatistics = async (
        node: any,
        controlStream: typeof ControlStream,
        start: string,
        end: string,
        laneUIDs: string[],
        signal?: AbortSignal,
    ) => {
        const status = await executeStatisticsCommand(
            node,
            controlStream,
            generateNationalCommandJSON(start, end, laneUIDs),
            {signal},
        );
        return parseStatistics(getInlineStatisticsResult(status));
    };

    const fetchScopedTimeRangesForNode = async (
        node: any,
        controlStream: typeof ControlStream,
        laneUIDs: string[],
        signal?: AbortSignal,
    ) => {
        const end = new Date();
        const ranges = {
            allTime: new Date(0),
            monthly: new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000),
            weekly: new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000),
            daily: new Date(end.getTime() - 24 * 60 * 60 * 1000),
        };
        // Scoped range queries all scan the same potentially large datastore. Running
        // them in parallel made a page load contend with itself and allowed a second
        // Refresh click to double that load. Keep one expensive range query in flight.
        const entries: Array<[string, ReturnType<typeof parseStatistics>]> = [];
        for (const [name, start] of Object.entries(ranges)) {
            if (signal?.aborted)
                throw signal.reason instanceof Error
                    ? signal.reason
                    : new DOMException("Statistics request was aborted", "AbortError");
            entries.push([name, await requestScopedStatistics(
                node,
                controlStream,
                start.toISOString(),
                end.toISOString(),
                laneUIDs,
                signal,
            )]);
        }
        return Object.fromEntries(entries);
    };

    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
            refreshAbortController.current?.abort();
        };
    }, []);


    const handleRefreshStats = async() => {
        if (viewError || isInitialLoading || isRefreshing)
            return;

        const tempRangeData: Map<string, INationalTableData[]> = new Map();

        const ranges = ["allTime", "daily", "monthly", "weekly", "custom"];

        ranges.forEach(range => {
            tempRangeData.set(range, []);
        });

        if (selectedTimeRange == "custom" && (!customStartTime || !customEndTime)) {
            setSnackMessage(t('selectCustomDates'));
            setSeverity("error");
            setOpenSnack(true);
            return;
        }

        refreshAbortController.current?.abort();
        const abortController = new AbortController();
        refreshAbortController.current = abortController;
        const generation = statisticsGeneration.current;

        try {
            setIsRefreshing(true);

            for (const node of nodes) {
                const laneUIDs = activeViewKey ? getLaneUIDsForNode(node) : [];
                if (activeViewKey && laneUIDs.length === 0)
                    continue;

                const controlStream = await getStatisticsControlStream(node);
                throwIfStale(abortController.signal, generation);

                if (!controlStream){
                    setSnackMessage(t('noControlStream'));
                    setSeverity("error");
                    setOpenSnack(true);
                    continue;
                }

                if (selectedTimeRange == "custom") {
                    setSnackMessage(t('refreshingCustomStats'));
                    setSeverity("success");
                    setOpenSnack(true);

                    const results = await requestScopedStatistics(
                        node,
                        controlStream,
                        customStartTime,
                        customEndTime,
                        laneUIDs,
                        abortController.signal,
                    );
                    throwIfStale(abortController.signal, generation);

                    const list = tempRangeData.get("custom");
                    list.push({
                        id: idVal.current++,
                        site: node.name,
                        numGammaAlarms: results.numGammaAlarms,
                        numNeutronAlarms: results.numNeutronAlarms,
                        numGammaNeutronAlarms: results.numGammaNeutronAlarms,
                        numOccupancies: results.numOccupancies,
                        numTampers: results.numTampers,
                        numGammaFaults: results.numGammaFaults,
                        numNeutronFaults: results.numNeutronFaults,
                        numFaults: results.numFaults,
                    });

                } else {
                    let allRangeCounts;
                    if (activeViewKey) {
                        allRangeCounts = await fetchScopedTimeRangesForNode(
                            node,
                            controlStream,
                            laneUIDs,
                            abortController.signal,
                        );
                    } else {
                        const status = await executeStatisticsCommand(
                            node,
                            controlStream,
                            generateNationalCommandJSON(null, null),
                            {signal: abortController.signal},
                        );
                        allRangeCounts = await fetchAllTimeRangesForStatus(
                            node,
                            status,
                            abortController.signal,
                        );
                    }
                    throwIfStale(abortController.signal, generation);

                    ranges.filter((range) => range !== "custom").forEach(range => {
                        const list = tempRangeData.get(range);
                        list.push ({
                            id: idVal.current++,
                            site: node.name,
                            numGammaAlarms: allRangeCounts[range].numGammaAlarms,
                            numNeutronAlarms: allRangeCounts[range].numNeutronAlarms,
                            numGammaNeutronAlarms: allRangeCounts[range].numGammaNeutronAlarms,
                            numOccupancies: allRangeCounts[range].numOccupancies,
                            numTampers: allRangeCounts[range].numTampers,
                            numGammaFaults: allRangeCounts[range].numGammaFaults,
                            numNeutronFaults: allRangeCounts[range].numNeutronFaults,
                            numFaults: allRangeCounts[range].numFaults,
                        });
                    });
                }

                setSnackMessage(t('refreshingStats'));
                setSeverity("success");
            }

            throwIfStale(abortController.signal, generation);
            timeRangeCache.current = tempRangeData;

            setSelectedTimeRangeCounts(tempRangeData.get(selectedTimeRangeRef.current) ?? []);

        } catch (error) {
            if (!abortController.signal.aborted && mounted.current) {
                setSnackMessage(t('statisticsRefreshFailed'));
                setSeverity("error");
            }

        } finally {
            if (refreshAbortController.current === abortController
                && generation === statisticsGeneration.current) {
                refreshAbortController.current = null;
                if (mounted.current) {
                    setIsRefreshing(false);
                    if (!abortController.signal.aborted)
                        setOpenSnack(true);
                }
            }
        }
    }

    const handleCloseSnack = (event: React.SyntheticEvent | Event, reason?: SnackbarCloseReason) => {
        if (reason === 'clickaway')
            return;
        setOpenSnack(false);
    };

    const handleTimeRange = (value: string) => {
        selectedTimeRangeRef.current = value;
        setSelectedTimeRange(value)
    }

    const handleCustomStartTime = (value: string) => {
         setCustomStartTime(value)
    }

    const handleCustomEndTime = (value: string) => {
        setCustomEndTime(value)
    }

    useEffect(() => {
        const generation = ++statisticsGeneration.current;
        refreshAbortController.current?.abort();
        refreshAbortController.current = null;
        timeRangeCache.current = new Map();
        setSelectedTimeRangeCounts([]);
        setIsRefreshing(false);

        if (!nodes || nodes.length === 0 || !laneMapReady || viewError) {
            setIsInitialLoading(false);
            return;
        }

        const abortController = new AbortController();
        setIsInitialLoading(true);

        const loadInitialStats = async () => {
            try {
                const tempRangeData: Map<string, INationalTableData[]> = new Map();

                const ranges = ["allTime", "daily", "monthly", "weekly", "custom"];

                ranges.forEach(range => {
                    tempRangeData.set(range, []);
                });

                for (const node of nodes) {
                    const laneUIDs = activeViewKey ? getLaneUIDsForNode(node) : [];
                    if (activeViewKey && laneUIDs.length === 0)
                        continue;

                    let allRangeCounts;
                    if (activeViewKey) {
                        const controlStream = await getStatisticsControlStream(node);
                        throwIfStale(abortController.signal, generation);
                        if (!controlStream)
                            continue;
                        allRangeCounts = await fetchScopedTimeRangesForNode(
                            node,
                            controlStream,
                            laneUIDs,
                            abortController.signal,
                        );
                    } else {
                        allRangeCounts = await fetchAllTimeRangesForNode(
                            node,
                            abortController.signal,
                        );
                    }
                    throwIfStale(abortController.signal, generation);
                    if (!allRangeCounts)
                        continue;

                    ranges.filter((range) => range !== "custom").forEach((range: string) => {
                        const list = tempRangeData.get(range);
                        list.push ({
                            id: idVal.current++,
                            site: node.name,
                            numGammaAlarms: allRangeCounts[range].numGammaAlarms,
                            numNeutronAlarms: allRangeCounts[range].numNeutronAlarms,
                            numGammaNeutronAlarms: allRangeCounts[range].numGammaNeutronAlarms,
                            numOccupancies: allRangeCounts[range].numOccupancies,
                            numTampers: allRangeCounts[range].numTampers,
                            numGammaFaults: allRangeCounts[range].numGammaFaults,
                            numNeutronFaults: allRangeCounts[range].numNeutronFaults,
                            numFaults: allRangeCounts[range].numFaults,
                        });
                    })
                }

                throwIfStale(abortController.signal, generation);
                timeRangeCache.current = tempRangeData;
                setSelectedTimeRangeCounts(
                    tempRangeData.get(selectedTimeRangeRef.current) ?? [],
                );
            } catch (error) {
                if (!abortController.signal.aborted
                    && generation === statisticsGeneration.current)
                    console.error("Unable to load national statistics", error);
            } finally {
                if (mounted.current && generation === statisticsGeneration.current)
                    setIsInitialLoading(false);
            }

        }

        loadInitialStats();
        return () => {
            abortController.abort();
            refreshAbortController.current?.abort();
            refreshAbortController.current = null;
            if (statisticsGeneration.current === generation)
                statisticsGeneration.current++;
        };
    }, [nodes, activeViewKey, laneMapReady, laneMap, viewError]);


    useEffect(() => {
        const cached = timeRangeCache.current.get(selectedTimeRange);
        if (cached) {
            setSelectedTimeRangeCounts(cached)
        }
    }, [selectedTimeRange]);

    useEffect(() => {
        if (!nodes || nodes.length === 0 || viewError) {
            setHealthSummaryBySite(new Map());
            return;
        }
        const controller = new AbortController();
        void Promise.all(
            nodes.map(async (node: any) => {
                const summary = await fetchNationalHealthSummarySafe(node, {
                    view: activeViewKey,
                    signal: controller.signal,
                });
                return [node.name, summary] as const;
            }),
        ).then((entries) => {
            if (controller.signal.aborted || !mounted.current) {
                return;
            }
            const next = new Map<string, NationalHealthSummary>();
            for (const [siteName, summary] of entries) {
                if (summary) {
                    next.set(siteName, summary);
                }
            }
            setHealthSummaryBySite(next);
        });
        return () => controller.abort();
    }, [nodes, activeViewKey, viewError]);

    const enrichedTimeRangeCounts = useMemo<INationalTableData[]>(() => {
        if (healthSummaryBySite.size === 0) {
            return selectedTimeRangeCounts;
        }
        return selectedTimeRangeCounts.map((row) => {
            const summary = healthSummaryBySite.get(row.site);
            if (!summary) {
                return row;
            }
            return {
                ...row,
                activeMaintenanceCount: summary.activeMaintenanceCount,
                criticalMaintenanceCount: summary.criticalMaintenanceCount,
                offlineSubsystemsCount: summary.offlineSubsystemsCount,
                topDtcCodes: summary.topDtcCodes,
                laneCount: summary.laneCount,
                observedHours30d: summary.observedHours30d,
                rpmUptimePct30d: summary.rpmUptimePct30d,
                cameraUptimePct30d: summary.cameraUptimePct30d,
                dtcRatePer1000LaneHours: summary.dtcRatePer1000LaneHours,
                topDtcTrends: summary.topDtcTrends,
                equipmentFamilyCounts: summary.equipmentFamilyCounts,
            };
        });
    }, [healthSummaryBySite, selectedTimeRangeCounts]);

    const isAllZeroTimeRangeStats = (result: any): boolean => {
        if (!result || typeof result !== "object") return true;
        const buckets = [result.allTime, result.monthly, result.weekly, result.daily];
        return buckets.every((bucket) => {
            if (!bucket || typeof bucket !== "object") return true;
            return (
                (bucket.numOccupancies ?? 0) === 0 &&
                (bucket.numGammaAlarms ?? 0) === 0 &&
                (bucket.numNeutronAlarms ?? 0) === 0 &&
                (bucket.numGammaNeutronAlarms ?? 0) === 0 &&
                (bucket.numFaults ?? 0) === 0 &&
                (bucket.numGammaFaults ?? 0) === 0 &&
                (bucket.numNeutronFaults ?? 0) === 0 &&
                (bucket.numTampers ?? 0) === 0
            );
        });
    };

    const fetchAllTimeRangesForNode = async(
        node: any,
        signal?: AbortSignal,
    ): Promise<any> => {
        if (signal?.aborted)
            throw signal.reason instanceof Error
                ? signal.reason
                : new DOMException("Statistics request was aborted", "AbortError");
        setSnackMessage(t('fetchingStatistics'))
        setSeverity('success');
        setOpenSnack(true);

        const filter = new ObservationFilter({ observedProperty: NATIONAL_DEF, resultTime: "latest" });
        const observation = await node.fetchLatestObservationWithFilter(filter);
        if (signal?.aborted)
            throw signal.reason instanceof Error
                ? signal.reason
                : new DOMException("Statistics request was aborted", "AbortError");

        const latestResult = Array.isArray(observation)
            ? observation[0]?.properties?.result
            : undefined;
        if (!latestResult || (laneMap.size > 0 && isAllZeroTimeRangeStats(latestResult))) {
            const controlStream = await getStatisticsControlStream(node);
            if (signal?.aborted)
                throw signal.reason instanceof Error
                    ? signal.reason
                    : new DOMException("Statistics request was aborted", "AbortError");
            if (controlStream) {
                const status = await executeStatisticsCommand(
                    node,
                    controlStream,
                    generateNationalCommandJSON(null, null),
                    {signal},
                );
                return await fetchAllTimeRangesForStatus(node, status, signal);
            }
            if (latestResult) {
                return parseTimeRangeStatistics(latestResult);
            }
            setSnackMessage(t('noObservationsFound'));
            setSeverity('error');
            setOpenSnack(true);
            return null;
        }

        return parseTimeRangeStatistics(latestResult);
    }

    const fetchAllTimeRangesForStatus = async(
        node: any,
        status: StatisticsCommandStatus,
        signal: AbortSignal,
    ): Promise<any> => {
        setSnackMessage(t('fetchingStatistics'));
        setSeverity('success');
        setOpenSnack(true);

        const result = await getObservationStatisticsResult(node, status, signal);
        return parseTimeRangeStatistics(result);
    }

    const parseTimeRangeStatistics = (result: any) => {
        return {
            allTime: parseStatistics(result.allTime),
            monthly: parseStatistics(result.monthly),
            weekly: parseStatistics(result.weekly),
            daily: parseStatistics(result.daily),
            custom: parseStatistics(result.custom ?? {})
        };
    }

    const statisticsBusy = isInitialLoading || isRefreshing;

    return (
        <Grid container spacing={2} sx={{
            width: "100%"
        }}>

            {/* HEADER */}
            <Grid size={12}>
                <Stack direction="row" spacing={1.25} sx={{
                    alignItems: "center"
                }}>
                    <PlatformIconBadge iconKey="national" size="header" />
                    <Typography variant="h4">
                        { t('national') }
                    </Typography>
                </Stack>
            </Grid>

            {/* TAB STRIP: SITE STATISTICS | OPERATIONAL ANALYTICS | [ADMIN] OPERATOR OVERSIGHT | [ADMIN] FLEET BENCHMARK */}
            <Grid size={12}>
                <Paper variant="outlined" sx={{borderRadius: 2}}>
                    <OverflowTabs<"stats" | "analytics" | "oversight" | "benchmark">
                        items={[
                            {
                                value: "stats",
                                icon: <BarChartRounded fontSize="small"/>,
                                label: t("nationalTabSiteStatistics"),
                                testId: "national-tab-site-statistics",
                            },
                            {
                                value: "analytics",
                                icon: <InsightsRounded fontSize="small"/>,
                                label: t("nationalTabOperationalAnalytics"),
                                testId: "national-tab-operational-analytics",
                            },
                            ...(isAdmin
                                ? ([
                                    {
                                        value: "oversight",
                                        icon: <AssessmentRounded fontSize="small"/>,
                                        label: t("nationalTabOperatorOversight"),
                                        testId: "national-tab-operator-oversight",
                                    },
                                    {
                                        value: "benchmark",
                                        icon: <CompareArrowsRounded fontSize="small"/>,
                                        label: t("nationalTabFleetBenchmark"),
                                        testId: "national-tab-fleet-benchmark",
                                    },
                                ] as OverflowTabItem<"stats" | "analytics" | "oversight" | "benchmark">[])
                                : []),
                        ]}
                        value={effectiveNationalTab}
                        onChange={(next) => setActiveNationalTab(next)}
                        ariaLabel={t("national")}
                        moreButtonTestId="national-tabs-more-btn"
                        moreMenuTestId="national-tabs-more-menu"
                        moreItemTestIdPrefix="national-more-item"
                        bordered={false}
                        recheckKey={`${language}-${isAdmin}`}
                        sx={{px: 1}}
                    />
                </Paper>
            </Grid>

            {effectiveNationalTab === "stats" && (
                <>
                    {/* OPTIONS */}
                    <Grid container spacing={2} size={12} sx={{
                        alignItems: "center"
                    }}>
                        <Grid
                            size={{
                                xs: 12,
                                sm: (selectedTimeRange === 'custom') ? 12 : 6,
                                md: "auto"
                            }}>
                            <TimeRangeSelect
                                onSelect={handleTimeRange}
                                timeRange={selectedTimeRange}
                                disabled={statisticsBusy}
                            />
                        </Grid>
                        {selectedTimeRange === 'custom' && (
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 12,
                                    md: "auto"
                                }}>
                                <NationalDatePicker
                                    onCustomStartChange={handleCustomStartTime}
                                    onCustomEndChange={handleCustomEndTime}
                                    disabled={statisticsBusy}
                                />
                            </Grid>

                        )}
                        <Grid
                            size={{
                                xs: 12,
                                sm: (selectedTimeRange === 'custom') ? 12 : 6,
                                md: "auto"
                            }}>
                            <Button
                                variant="contained"
                                size="large"
                                onClick={handleRefreshStats}
                                startIcon={<RefreshRounded/>}
                                disabled={statisticsBusy || Boolean(viewError)}
                                aria-busy={statisticsBusy}
                                fullWidth
                            >
                                {statisticsBusy ? t('refreshingStats') : t('refreshStats')}
                            </Button>
                        </Grid>
                    </Grid>

                    {/* TABLE */}
                    <Grid size={12}>
                        <Paper variant='outlined' sx={{ height: "100%", padding: 0 }}>
                            <NationalStatsTable selectedTimeRangeCounts={enrichedTimeRangeCounts}/>
                        </Paper>
                    </Grid>
                </>
            )}

            {effectiveNationalTab === "analytics" && (
                <Grid size={12}>
                    <OperationalAnalyticsPanel
                        nodes={nodes}
                        laneUidsByNodeId={laneUidsByNodeId}
                        reportHref={scopedHref ? scopedHref("/report?reportType=OPERATIONAL_ANALYTICS") : "/report?reportType=OPERATIONAL_ANALYTICS"}
                    />
                </Grid>
            )}

            {isAdmin && effectiveNationalTab === "oversight" && (
                <Grid size={12}>
                    <OperatorOversightPanel
                        nodes={nodes}
                        laneUidsByNodeId={laneUidsByNodeId}
                        reportHref={scopedHref ? scopedHref("/report?reportType=OPERATOR_ASSESSMENT") : "/report?reportType=OPERATOR_ASSESSMENT"}
                    />
                </Grid>
            )}

            {isAdmin && effectiveNationalTab === "benchmark" && (
                <Grid size={12}>
                    <FleetBenchmarkPanel
                        nodes={nodes}
                        healthSummaryBySite={healthSummaryBySite}
                    />
                </Grid>
            )}

            {/* SNACKBAR */}
            <Grid size={12}>
                <Snackbar
                    key={snackMessage}
                    anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                    open={openSnack}
                    autoHideDuration={severity === 'error' ? 5000 : 1500}
                    onClose={handleCloseSnack}
                    message={snackMessage}
                    sx={{
                        '& .MuiSnackbarContent-root': {
                            backgroundColor: severity === 'success' ? 'green' : 'red',
                        },
                    }}
                />
            </Grid>

        </Grid>
    );
}
