"use client";

import {Dispatch, MutableRefObject, SetStateAction, useCallback, useEffect, useMemo, useState} from "react";

import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData, sortEventsByAlarmPriority} from "@/lib/data/oscar/TableHelpers";
import {adjudicationCodeMarker} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {
    buildUpSetCoOccurrenceFromEvents,
    computeEventUpSetMask,
    isUpSetFilterValidForData,
    matchesUpSetFilter,
    UpSetFilterSelection,
} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {EventFilterGroup, eventMatchesFilter, eventSelectionKey} from "@/lib/data/oscar/EventFilter";
import {runWithConcurrency} from "@/lib/data/oscar/BulkAdjudication";
import {CountFetchOptions, deduplicateEvents, isAbortRequestError} from "@/lib/data/oscar/EventTableRequests";
import {
    buildUpSetAlarmQueryPlans,
    EMPTY_UPSET_FETCH_STATE,
    MAX_EVENT_CACHE_ENTRIES,
    MAX_UPSET_SUMMARY_EVENTS,
    QueryPlan,
    sliceClientPageRows,
    UpSetFetchState,
} from "@/app/_components/event-table/eventTableHelpers";

export interface UseEventTableUpSetArgs {
    isEventLog: boolean;
    isVehicleSearchMode: boolean;
    vehicleSearchLoading: boolean;
    vehicleFilteredRows: EventTableData[];
    queryPlans: QueryPlan[];
    hasFilterVehicleRule: boolean;
    filter: EventFilterGroup;
    stableLaneMap: Map<string, LaneMapEntry>;
    findLaneByDataStreamId: (datastreamId: string) => LaneMapEntry | undefined;
    enrichRowsWithVehicleId: (sourceRows: EventTableData[]) => EventTableData[];
    pageLoadedTime: string;
    latestCutoffRef: MutableRefObject<string>;
    page: number;
    pageSize: number;
    cacheEventBounded: (key: string, event: EventTableData) => void;
    fetchPlanRows: (
        plan: QueryPlan,
        limit: number,
        offset: number,
        cutoff?: string,
        signal?: AbortSignal,
        cacheRows?: boolean,
    ) => Promise<EventTableData[]>;
    fetchPlanCount: (
        plan: QueryPlan,
        cutoff?: string,
        strict?: boolean,
        options?: CountFetchOptions,
    ) => Promise<number>;
    clearSelection: () => void;
    setPaginationModel: Dispatch<SetStateAction<{page: number; pageSize: number}>>;
}

export function useEventTableUpSet({
    isEventLog,
    isVehicleSearchMode,
    vehicleSearchLoading,
    vehicleFilteredRows,
    queryPlans,
    hasFilterVehicleRule,
    filter,
    stableLaneMap,
    findLaneByDataStreamId,
    enrichRowsWithVehicleId,
    pageLoadedTime,
    latestCutoffRef,
    page,
    pageSize,
    cacheEventBounded,
    fetchPlanRows,
    fetchPlanCount,
    clearSelection,
    setPaginationModel,
}: UseEventTableUpSetArgs) {
    const [upSetExpanded, setUpSetExpanded] = useState(false);
    const [selectedUpSetFilter, setSelectedUpSetFilter] = useState<UpSetFilterSelection | null>(null);
    const [upSetRefreshNonce, setUpSetRefreshNonce] = useState(0);
    const [upSetFetchState, setUpSetFetchState] = useState<UpSetFetchState>(EMPTY_UPSET_FETCH_STATE);

    const upSetAlarmQueryPlans = useMemo<QueryPlan[]>(
        () => buildUpSetAlarmQueryPlans(isEventLog, upSetExpanded, isVehicleSearchMode, queryPlans),
        [isEventLog, isVehicleSearchMode, queryPlans, upSetExpanded],
    );

    useEffect(() => {
        if (!isEventLog || !upSetExpanded || isVehicleSearchMode) {
            setUpSetFetchState(previous => (
                previous.loading || previous.error || previous.events.length > 0 || previous.totalAlarmCount > 0
                    ? EMPTY_UPSET_FETCH_STATE
                    : previous
            ));
            return;
        }
        if (upSetAlarmQueryPlans.length === 0) {
            setUpSetFetchState(EMPTY_UPSET_FETCH_STATE);
            return;
        }

        const controller = new AbortController();
        const cutoff = latestCutoffRef.current > pageLoadedTime ? latestCutoffRef.current : pageLoadedTime;
        setUpSetFetchState(previous => ({...previous, loading: true, error: false}));

        void (async () => {
            try {
                const perPlanCap = Math.max(1, Math.ceil(MAX_UPSET_SUMMARY_EVENTS / upSetAlarmQueryPlans.length));
                const collectedBatches = await runWithConcurrency(
                    upSetAlarmQueryPlans,
                    4,
                    plan => fetchPlanRows(plan, perPlanCap, 0, cutoff, controller.signal, false),
                );
                if (controller.signal.aborted) return;

                const deduped = deduplicateEvents(collectedBatches.flat())
                    .sort(sortEventsByAlarmPriority)
                    .slice(0, MAX_UPSET_SUMMARY_EVENTS);
                for (const ev of deduped.slice(0, MAX_EVENT_CACHE_ENTRIES)) {
                    cacheEventBounded(eventSelectionKey(ev), ev);
                }

                const hitCap = collectedBatches.some(batch => batch.length >= perPlanCap)
                    || deduped.length >= MAX_UPSET_SUMMARY_EVENTS;
                setUpSetFetchState({
                    loading: false,
                    error: false,
                    events: deduped,
                    totalAlarmCount: deduped.length,
                    capped: hitCap,
                });

                if (hitCap) {
                    const planCounts = await runWithConcurrency(
                        upSetAlarmQueryPlans,
                        4,
                        plan => fetchPlanCount(plan, cutoff, false, {
                            signal: controller.signal,
                            lowPriority: true,
                        }),
                    );
                    if (controller.signal.aborted) return;
                    const exactTotal = planCounts.reduce((sum, count) => sum + count, 0);
                    if (exactTotal >= deduped.length) {
                        setUpSetFetchState(previous => ({
                            ...previous,
                            totalAlarmCount: exactTotal,
                            capped: exactTotal > deduped.length,
                        }));
                    }
                }
            } catch (error) {
                if (controller.signal.aborted || isAbortRequestError(error)) return;
                console.error("Unable to summarize filtered events for UpSet plot", error);
                setUpSetFetchState({loading: false, error: true, events: [], totalAlarmCount: 0, capped: false});
            }
        })();

        return () => {
            controller.abort();
        };
    }, [
        cacheEventBounded,
        fetchPlanCount,
        fetchPlanRows,
        isEventLog,
        isVehicleSearchMode,
        latestCutoffRef,
        pageLoadedTime,
        upSetAlarmQueryPlans,
        upSetExpanded,
        upSetRefreshNonce,
    ]);

    const upSetSourceEvents = useMemo<EventTableData[]>(() => {
        if (!isEventLog || !upSetExpanded) return [];
        if (isVehicleSearchMode) return vehicleFilteredRows;
        if (!hasFilterVehicleRule) return upSetFetchState.events;
        const enriched = enrichRowsWithVehicleId(upSetFetchState.events);
        return enriched.filter(ev => {
            const lane = findLaneByDataStreamId(ev.dataStreamId) ?? stableLaneMap.get(ev.laneId);
            return eventMatchesFilter(filter, ev, {
                nodeId: lane?.parentNode.id ?? "",
                nodeName: lane?.parentNode.name ?? ev.parentNode,
                laneId: lane?.laneName ?? ev.laneId,
            });
        });
    }, [
        enrichRowsWithVehicleId,
        filter,
        findLaneByDataStreamId,
        hasFilterVehicleRule,
        isEventLog,
        isVehicleSearchMode,
        stableLaneMap,
        upSetExpanded,
        upSetFetchState.events,
        vehicleFilteredRows,
    ]);

    const eventLogUpSetData = useMemo(
        () => (isEventLog && upSetExpanded ? buildUpSetCoOccurrenceFromEvents(upSetSourceEvents) : null),
        [isEventLog, upSetExpanded, upSetSourceEvents],
    );

    const upSetSummaryLoading = isEventLog && upSetExpanded && (isVehicleSearchMode ? vehicleSearchLoading : upSetFetchState.loading);
    const isUpSetMaskFiltered = isEventLog && upSetExpanded && selectedUpSetFilter != null;

    useEffect(() => {
        if (selectedUpSetFilter == null) return;
        if (!upSetExpanded) {
            setSelectedUpSetFilter(null);
            clearSelection();
            return;
        }
        if (!upSetSummaryLoading && !isUpSetFilterValidForData(eventLogUpSetData, selectedUpSetFilter)) {
            setSelectedUpSetFilter(null);
            clearSelection();
        }
    }, [clearSelection, eventLogUpSetData, selectedUpSetFilter, upSetExpanded, upSetSummaryLoading]);

    const upSetMatchedRows = useMemo<EventTableData[]>(() => {
        if (!isUpSetMaskFiltered || selectedUpSetFilter == null) return [];
        return upSetSourceEvents.filter(row => matchesUpSetFilter(computeEventUpSetMask(row), selectedUpSetFilter));
    }, [isUpSetMaskFiltered, selectedUpSetFilter, upSetSourceEvents]);

    const upSetPageRows = useMemo<EventTableData[]>(() => {
        if (!isUpSetMaskFiltered) return [];
        return sliceClientPageRows(upSetMatchedRows, page, pageSize);
    }, [isUpSetMaskFiltered, page, pageSize, upSetMatchedRows]);

    const handleToggleUpSetExpanded = useCallback(
        (nextOpen: boolean) => {
            if (nextOpen && !upSetExpanded && !isVehicleSearchMode) {
                setUpSetFetchState(previous => ({...previous, loading: true, error: false}));
            }
            setUpSetExpanded(nextOpen);
            if (!nextOpen && selectedUpSetFilter !== null) {
                setSelectedUpSetFilter(null);
                clearSelection();
                setPaginationModel(previous => (previous.page === 0 ? previous : {...previous, page: 0}));
            }
        },
        [clearSelection, isVehicleSearchMode, selectedUpSetFilter, setPaginationModel, upSetExpanded],
    );

    const handleSelectUpSetFilter = useCallback(
        (nextFilter: UpSetFilterSelection | null) => {
            setSelectedUpSetFilter(nextFilter);
            clearSelection();
            setPaginationModel(previous => (
                previous.page === 0 ? previous : {...previous, page: 0}
            ));
        },
        [clearSelection, setPaginationModel],
    );

    const retryUpSetFetch = useCallback(() => {
        setUpSetRefreshNonce(previous => previous + 1);
    }, []);

    const resetUpSet = useCallback(() => {
        setUpSetExpanded(false);
        setSelectedUpSetFilter(null);
        setUpSetFetchState(EMPTY_UPSET_FETCH_STATE);
    }, []);

    const applyBulkAdjudicationToUpSet = useCallback(
        (successfulKeys: ReadonlySet<string>, adjudicationCode: number) => {
            if (!isUpSetMaskFiltered || successfulKeys.size === 0) return;
            setUpSetFetchState(previous => ({
                ...previous,
                events: previous.events.map(event => {
                    if (successfulKeys.has(eventSelectionKey(event))) {
                        event.adjudicatedIds = [
                            "bulk-adjudicated",
                            adjudicationCodeMarker(adjudicationCode),
                        ];
                    }
                    return event;
                }),
            }));
            if (!isVehicleSearchMode) {
                setUpSetRefreshNonce(previous => previous + 1);
            }
        },
        [isUpSetMaskFiltered, isVehicleSearchMode],
    );

    return {
        upSetExpanded,
        selectedUpSetFilter,
        upSetFetchState,
        eventLogUpSetData,
        upSetSummaryLoading,
        isUpSetMaskFiltered,
        upSetMatchedRows,
        upSetPageRows,
        handleToggleUpSetExpanded,
        handleSelectUpSetFilter,
        retryUpSetFetch,
        resetUpSet,
        applyBulkAdjudicationToUpSet,
    };
}
