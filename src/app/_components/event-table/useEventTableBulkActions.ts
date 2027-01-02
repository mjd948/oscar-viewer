"use client";

import {Dispatch, MutableRefObject, SetStateAction, useCallback, useEffect, useRef} from "react";

import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {adjudicationCodeMarker} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {
    hasRowContentFilter,
    parseAlarmTimestampMs,
    ScopedLaneTarget,
} from "@/lib/data/oscar/DashboardAlarmReadState";
import {compileEventFilterForLane, EventFilterGroup, eventSelectionKey} from "@/lib/data/oscar/EventFilter";
import {
    adjudicateEvents,
    BulkAdjudicationOutcome,
    BulkAdjudicationValues,
    runWithConcurrency,
    summarizeBulkFailureReasons,
} from "@/lib/data/oscar/BulkAdjudication";
import {isNeutronAlarmStatus} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";
import {
    AlarmTimeWindowPreset,
    CountFetchOptions,
    deduplicateEvents,
} from "@/lib/data/oscar/EventTableRequests";
import {BulkAdjudicationSummary} from "@/app/_components/event-table/BulkAdjudicationDialog";
import {broadcastLocalAdjudication} from "@/app/_components/event-table/useAdjudicationSync";
import {
    BULK_FETCH_SIZE,
    EventTableMode,
    filterClientEligibleBulkEvents,
    MAX_EVENT_CACHE_ENTRIES,
    PostWatermarkAggregateSummary,
    QueryPlan,
    UnreadSummary,
} from "@/app/_components/event-table/eventTableHelpers";

export interface UseEventTableBulkActionsArgs {
    tableMode: EventTableMode;
    isAlarmTable: boolean;
    isUpSetMaskFiltered: boolean;
    isVehicleSearchMode: boolean;
    effectiveUnreadOnly: boolean;
    timeWindowPreset: AlarmTimeWindowPreset;
    filter: EventFilterGroup;
    stableLaneMap: Map<string, LaneMapEntry>;
    rows: EventTableData[];
    upSetMatchedRows: EventTableData[];
    vehicleFilteredRows: EventTableData[];
    bulkQueryPlans: QueryPlan[];
    bulkNeutronQueryPlans: QueryPlan[];
    selectedKeys: Set<string>;
    setSelectedKeys: Dispatch<SetStateAction<Set<string>>>;
    allFilteredSelected: boolean;
    setAllFilteredSelected: Dispatch<SetStateAction<boolean>>;
    setAllFilteredTotal: Dispatch<SetStateAction<number>>;
    setAllFilteredNeutronTotal: Dispatch<SetStateAction<number>>;
    excludedKeys: Set<string>;
    setExcludedKeys: Dispatch<SetStateAction<Set<string>>>;
    setPostSelectionKeys: Dispatch<SetStateAction<Set<string>>>;
    allFilteredCutoffRef: MutableRefObject<string | null>;
    eventCacheRef: MutableRefObject<Map<string, EventTableData>>;
    failedBulkRef: MutableRefObject<EventTableData[]>;
    currentPageRef: MutableRefObject<number>;
    dashboardAcknowledgeNonce: number;
    lastHandledAckNonceRef: MutableRefObject<number>;
    effectiveUnreadSummary: UnreadSummary;
    postWatermarkReadKeysSummary: PostWatermarkAggregateSummary;
    isRowUnread: (row: EventTableData) => boolean;
    resolveEventNodeId: (event: EventTableData) => string | undefined;
    markEventsRead: (events: EventTableData[], resolveNodeId: (event: EventTableData) => string | undefined) => void;
    pruneReadKeysForEvents?: (events: EventTableData[], resolveNodeId: (event: EventTableData) => string | undefined) => void;
    acknowledgeLanes: (targets: ScopedLaneTarget[]) => void;
    advanceSnapshotCutoff: (candidateTime?: string) => string;
    cacheEventBounded: (key: string, event: EventTableData) => void;
    clearSelection: () => void;
    fetchPlanCount: (
        plan: QueryPlan,
        cutoff?: string,
        strict?: boolean,
        options?: CountFetchOptions,
    ) => Promise<number>;
    fetchPlanRows: (
        plan: QueryPlan,
        limit: number,
        offset: number,
        cutoff?: string,
        signal?: AbortSignal,
        cacheRows?: boolean,
    ) => Promise<EventTableData[]>;
    refreshCounts: (cutoffOverride?: string) => Promise<void>;
    fetchPage: (pageIndex: number, cutoffOverride?: string, extraFetchRowsOverride?: number) => Promise<void>;
    setRows: Dispatch<SetStateAction<EventTableData[]>>;
    setRowCount: Dispatch<SetStateAction<number>>;
    setLoading: Dispatch<SetStateAction<boolean>>;
    setScopedUnreadSummary: Dispatch<SetStateAction<UnreadSummary>>;
    setScopedUnreadReady: Dispatch<SetStateAction<boolean>>;
    setUnreadReconcileEpoch: Dispatch<SetStateAction<number>>;
    setAckStatusMessage: Dispatch<SetStateAction<string>>;
    setBulkSelectionError: Dispatch<SetStateAction<boolean>>;
    onRefreshVehicleSearchAfterBulk: () => void;
    onBulkAdjudicated?: (events: EventTableData[]) => void;
    applyBulkAdjudicationToUpSet: (successfulKeys: ReadonlySet<string>, adjudicationCode: number) => void;
    t: (key: string, values?: Record<string, unknown>) => string;
}

function computeScopedAcknowledgeTargetsFromState(
    rows: EventTableData[],
    stableLaneMap: Map<string, LaneMapEntry>,
    filter: EventFilterGroup,
): ScopedLaneTarget[] {
    let maxVisibleMs = Date.now();
    for (const row of rows) {
        const ms = parseAlarmTimestampMs(row);
        if (ms !== null && ms > maxVisibleMs) {
            maxVisibleMs = ms;
        }
    }
    const targets: ScopedLaneTarget[] = [];
    for (const lane of stableLaneMap.values()) {
        const compiled = compileEventFilterForLane(filter, {
            nodeId: lane.parentNode.id,
            nodeName: lane.parentNode.name,
            laneId: lane.laneName,
        });
        if (compiled === false) continue;
        targets.push({
            nodeId: lane.parentNode.id,
            laneId: lane.laneName,
            acknowledgedThroughMs: maxVisibleMs,
        });
    }
    return targets;
}

export function useEventTableBulkActions(args: UseEventTableBulkActionsArgs) {
    // Keep all action callbacks bound solely to a mount-stable ref so alternating
    // updates to `rows` vs. `isRowUnread`/`nodeStates` can never form a V8
    // shared-context closure chain retaining every previous EventTable render.
    const argsRef = useRef(args);
    argsRef.current = args;

    const enumerateAllFiltered = useCallback(async (signal?: AbortSignal): Promise<EventTableData[]> => {
        const {
            advanceSnapshotCutoff,
            allFilteredCutoffRef,
            bulkQueryPlans,
            effectiveUnreadOnly,
            excludedKeys,
            fetchPlanCount,
            fetchPlanRows,
            isRowUnread,
            isUpSetMaskFiltered,
            isVehicleSearchMode,
            upSetMatchedRows,
            vehicleFilteredRows,
        } = argsRef.current;
        if (isUpSetMaskFiltered) {
            return filterClientEligibleBulkEvents(upSetMatchedRows, effectiveUnreadOnly, isRowUnread, excludedKeys);
        }
        if (isVehicleSearchMode) {
            return filterClientEligibleBulkEvents(vehicleFilteredRows, effectiveUnreadOnly, isRowUnread, excludedKeys);
        }
        const cutoff = allFilteredCutoffRef.current ?? advanceSnapshotCutoff();
        const planRows = await runWithConcurrency(bulkQueryPlans, 4, async plan => {
            if (signal?.aborted) {
                throw new DOMException("Aborted", "AbortError");
            }
            const count = await fetchPlanCount(plan, cutoff, true, signal ? {signal} : undefined);
            const collected: EventTableData[] = [];
            for (let offset = 0; offset < count; offset += BULK_FETCH_SIZE) {
                if (signal?.aborted) {
                    throw new DOMException("Aborted", "AbortError");
                }
                collected.push(...(await fetchPlanRows(plan, BULK_FETCH_SIZE, offset, cutoff, signal, false)));
            }
            return collected;
        }, undefined, signal ? {signal} : undefined);
        if (signal?.aborted) {
            throw new DOMException("Aborted", "AbortError");
        }
        return deduplicateEvents(planRows.flat())
            .filter(event => !effectiveUnreadOnly || isRowUnread(event))
            .filter(event => !excludedKeys.has(eventSelectionKey(event)));
    }, []);

    const acknowledgeAllScopedAlarms = useCallback(async () => {
        const {
            acknowledgeLanes,
            advanceSnapshotCutoff,
            clearSelection,
            effectiveUnreadOnly,
            fetchPage,
            filter,
            isAlarmTable,
            markEventsRead,
            postWatermarkReadKeysSummary,
            resolveEventNodeId,
            rows,
            setAckStatusMessage,
            setBulkSelectionError,
            setLoading,
            setRows,
            setScopedUnreadReady,
            setScopedUnreadSummary,
            stableLaneMap,
            t,
            timeWindowPreset,
        } = argsRef.current;
        if (!isAlarmTable) return;
        const useLaneWatermarkAcknowledge = !hasRowContentFilter(filter) && timeWindowPreset === "15d";
        if (useLaneWatermarkAcknowledge) {
            const targets = computeScopedAcknowledgeTargetsFromState(rows, stableLaneMap, filter);
            advanceSnapshotCutoff();
            acknowledgeLanes(targets);
            setScopedUnreadSummary({count: 0, capped: false});
            setScopedUnreadReady(true);
            if (effectiveUnreadOnly) {
                setRows([]);
            }
            clearSelection();
            setAckStatusMessage(t("acknowledgedAllScopedStatus"));
            return;
        }
        setLoading(true);
        try {
            const matching = await enumerateAllFiltered();
            markEventsRead(matching, resolveEventNodeId);
            setScopedUnreadSummary({count: 0, capped: false});
            setScopedUnreadReady(true);
            if (effectiveUnreadOnly) {
                setRows([]);
                void fetchPage(
                    0,
                    advanceSnapshotCutoff(),
                    postWatermarkReadKeysSummary.totalEstimatedCount + matching.length,
                );
            }
            clearSelection();
            setAckStatusMessage(t("acknowledgedAlarmsStatus", {count: matching.length}));
        } catch (error) {
            console.error("Unable to acknowledge filtered alarms", error);
            setBulkSelectionError(true);
        } finally {
            setLoading(false);
        }
    }, [enumerateAllFiltered]);

    const acknowledgeSelectedAlarms = useCallback(async () => {
        const {
            advanceSnapshotCutoff,
            allFilteredSelected,
            clearSelection,
            currentPageRef,
            effectiveUnreadOnly,
            effectiveUnreadSummary,
            eventCacheRef,
            excludedKeys,
            fetchPage,
            isAlarmTable,
            isRowUnread,
            markEventsRead,
            postWatermarkReadKeysSummary,
            resolveEventNodeId,
            rows,
            selectedKeys,
            setAckStatusMessage,
            setBulkSelectionError,
            setLoading,
            setRows,
            setScopedUnreadReady,
            setScopedUnreadSummary,
            t,
        } = argsRef.current;
        if (!isAlarmTable) return;
        if (allFilteredSelected && excludedKeys.size === 0) {
            await acknowledgeAllScopedAlarms();
            return;
        }
        if (allFilteredSelected) {
            setLoading(true);
            try {
                const matching = await enumerateAllFiltered();
                const newlyReadCount = matching.filter(isRowUnread).length;
                markEventsRead(matching, resolveEventNodeId);
                if (newlyReadCount > 0) {
                    setScopedUnreadSummary({
                        count: effectiveUnreadSummary.capped
                            ? effectiveUnreadSummary.count
                            : Math.max(0, effectiveUnreadSummary.count - newlyReadCount),
                        capped: effectiveUnreadSummary.capped,
                    });
                    setScopedUnreadReady(true);
                }
                if (effectiveUnreadOnly) {
                    setRows(previous => previous.filter(row => excludedKeys.has(eventSelectionKey(row))));
                    void fetchPage(
                        currentPageRef.current,
                        advanceSnapshotCutoff(),
                        postWatermarkReadKeysSummary.totalEstimatedCount + newlyReadCount,
                    );
                }
                clearSelection();
                setAckStatusMessage(t("acknowledgedAlarmsStatus", {count: matching.length}));
            } catch (error) {
                console.error("Unable to acknowledge selected filtered alarms", error);
                setBulkSelectionError(true);
            } finally {
                setLoading(false);
            }
            return;
        }
        const rowsByKey = new Map(rows.map(row => [eventSelectionKey(row), row]));
        const selectedEvents = Array.from(selectedKeys).flatMap(key => {
            const event = eventCacheRef.current.get(key) ?? rowsByKey.get(key);
            return event ? [event] : [];
        });
        const newlyReadCount = selectedEvents.filter(isRowUnread).length;
        markEventsRead(selectedEvents, resolveEventNodeId);
        if (newlyReadCount > 0) {
            setScopedUnreadSummary({
                count: effectiveUnreadSummary.capped
                    ? effectiveUnreadSummary.count
                    : Math.max(0, effectiveUnreadSummary.count - newlyReadCount),
                capped: effectiveUnreadSummary.capped,
            });
            setScopedUnreadReady(true);
        }
        if (effectiveUnreadOnly && selectedEvents.length > 0) {
            const acknowledgedKeySet = new Set(selectedKeys);
            setRows(previous => previous.filter(row => !acknowledgedKeySet.has(eventSelectionKey(row))));
            void fetchPage(
                currentPageRef.current,
                advanceSnapshotCutoff(),
                postWatermarkReadKeysSummary.totalEstimatedCount + newlyReadCount,
            );
        }
        clearSelection();
        setAckStatusMessage(t("acknowledgedAlarmsStatus", {count: selectedEvents.length}));
    }, [acknowledgeAllScopedAlarms, enumerateAllFiltered]);

    const {dashboardAcknowledgeNonce, isAlarmTable, lastHandledAckNonceRef} = args;
    useEffect(() => {
        if (dashboardAcknowledgeNonce === lastHandledAckNonceRef.current) return;
        lastHandledAckNonceRef.current = dashboardAcknowledgeNonce;
        if (!isAlarmTable) return;
        void acknowledgeAllScopedAlarms();
    }, [dashboardAcknowledgeNonce, isAlarmTable, acknowledgeAllScopedAlarms, lastHandledAckNonceRef]);

    const selectAllFilteredAlarms = useCallback(async () => {
        const {
            advanceSnapshotCutoff,
            allFilteredCutoffRef,
            bulkNeutronQueryPlans,
            bulkQueryPlans,
            clearSelection,
            effectiveUnreadOnly,
            fetchPlanCount,
            fetchPlanRows,
            isRowUnread,
            isUpSetMaskFiltered,
            isVehicleSearchMode,
            postWatermarkReadKeysSummary,
            setAllFilteredNeutronTotal,
            setAllFilteredSelected,
            setAllFilteredTotal,
            setBulkSelectionError,
            setExcludedKeys,
            setLoading,
            setPostSelectionKeys,
            setSelectedKeys,
            upSetMatchedRows,
            vehicleFilteredRows,
        } = argsRef.current;
        const cutoff = advanceSnapshotCutoff();
        if (isUpSetMaskFiltered) {
            const eligibleRows = filterClientEligibleBulkEvents(upSetMatchedRows, effectiveUnreadOnly, isRowUnread);
            const total = eligibleRows.length;
            const neutronTotal = eligibleRows.filter(event => isNeutronAlarmStatus(event.status)).length;
            allFilteredCutoffRef.current = cutoff;
            setAllFilteredTotal(total);
            setAllFilteredNeutronTotal(neutronTotal);
            setAllFilteredSelected(true);
            setSelectedKeys(new Set());
            setExcludedKeys(new Set());
            setPostSelectionKeys(new Set());
            return;
        }
        if (isVehicleSearchMode) {
            const eligibleRows = filterClientEligibleBulkEvents(vehicleFilteredRows, effectiveUnreadOnly, isRowUnread);
            const total = eligibleRows.length;
            const neutronTotal = eligibleRows.filter(event => isNeutronAlarmStatus(event.status)).length;
            allFilteredCutoffRef.current = cutoff;
            setAllFilteredTotal(total);
            setAllFilteredNeutronTotal(neutronTotal);
            setAllFilteredSelected(true);
            setSelectedKeys(new Set());
            setExcludedKeys(new Set());
            setPostSelectionKeys(new Set());
            return;
        }
        setLoading(true);
        try {
            const [counts, neutronCounts] = await Promise.all([
                runWithConcurrency(bulkQueryPlans, 6, plan => fetchPlanCount(plan, cutoff, true)),
                runWithConcurrency(bulkNeutronQueryPlans, 6, plan => fetchPlanCount(plan, cutoff, true)),
            ]);
            let total = counts.reduce((sum, count) => sum + count, 0);
            let neutronTotal = neutronCounts.reduce((sum, count) => sum + count, 0);
            if (
                effectiveUnreadOnly
                && postWatermarkReadKeysSummary.hasPostWatermarkKeys
                && total > 0
                && total <= BULK_FETCH_SIZE
            ) {
                const planRows = await runWithConcurrency(bulkQueryPlans, 4, async (plan, index) => {
                    const count = counts[index] ?? 0;
                    if (count <= 0) return [];
                    return fetchPlanRows(plan, count, 0, cutoff, undefined, false);
                });
                const unreadRows = deduplicateEvents(planRows.flat()).filter(isRowUnread);
                total = unreadRows.length;
                neutronTotal = unreadRows.filter(row => isNeutronAlarmStatus(row.status)).length;
            }
            allFilteredCutoffRef.current = cutoff;
            setAllFilteredTotal(total);
            setAllFilteredNeutronTotal(Math.min(total, neutronTotal));
            setAllFilteredSelected(true);
            setSelectedKeys(new Set());
            setExcludedKeys(new Set());
            setPostSelectionKeys(new Set());
        } catch (error) {
            console.error("Unable to select all filtered alarms", error);
            clearSelection();
            setBulkSelectionError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    const handleBulkSubmit = useCallback(async (
        values: BulkAdjudicationValues,
        retryFailures: boolean,
        onProgress: (complete: number, total: number) => void,
        signal?: AbortSignal,
    ): Promise<BulkAdjudicationSummary> => {
        const {
            advanceSnapshotCutoff,
            allFilteredCutoffRef,
            allFilteredSelected,
            applyBulkAdjudicationToUpSet,
            cacheEventBounded,
            currentPageRef,
            eventCacheRef,
            failedBulkRef,
            fetchPage,
            isUpSetMaskFiltered,
            isVehicleSearchMode,
            pruneReadKeysForEvents,
            onBulkAdjudicated,
            onRefreshVehicleSearchAfterBulk,
            refreshCounts,
            resolveEventNodeId,
            selectedKeys,
            setAllFilteredNeutronTotal,
            setAllFilteredSelected,
            setAllFilteredTotal,
            setExcludedKeys,
            setPostSelectionKeys,
            setRowCount,
            setRows,
            setSelectedKeys,
            setUnreadReconcileEpoch,
            stableLaneMap,
            tableMode,
        } = argsRef.current;
        let events: EventTableData[];
        if (retryFailures) {
            events = failedBulkRef.current;
        } else if (allFilteredSelected) {
            events = await enumerateAllFiltered(signal);
            onProgress(0, events.length);
        } else {
            events = Array.from(selectedKeys).flatMap(key => {
                const event = eventCacheRef.current.get(key);
                return event ? [event] : [];
            });
            if (events.length !== selectedKeys.size) {
                throw new Error("One or more selected events are no longer available");
            }
        }
        const outcomes: BulkAdjudicationOutcome[] = await adjudicateEvents(
            events,
            stableLaneMap,
            values,
            onProgress,
            {signal},
        );
        const successful = outcomes.filter(outcome => outcome.ok);
        const failed = outcomes.filter(outcome => !outcome.ok);
        failedBulkRef.current = failed.map(outcome => outcome.event);
        const successfulKeys = new Set(successful.map(outcome => eventSelectionKey(outcome.event)));
        if (successful.length > 0) {
            onBulkAdjudicated?.(successful.map(outcome => outcome.event));
            if (successful.length <= 25) {
                for (const outcome of successful) {
                    const laneEntry = stableLaneMap.get(outcome.event.laneId);
                    broadcastLocalAdjudication(outcome.event.occupancyObsId, {
                        laneName: outcome.event.laneId,
                        laneUid: laneEntry?.laneSystem?.properties?.properties?.uid ?? null,
                    });
                }
            } else {
                broadcastLocalAdjudication(null);
            }
        }
        if (tableMode === "alarmtable") {
            if (successful.length > 0) {
                pruneReadKeysForEvents?.(successful.map(outcome => outcome.event), resolveEventNodeId);
            }
            setRows(previous => previous.filter(event => !successfulKeys.has(eventSelectionKey(event))));
            setRowCount(previous => Math.max(0, previous - successful.length));
            if (successful.length > 0) {
                const cutoff = advanceSnapshotCutoff();
                setUnreadReconcileEpoch(previous => previous + 1);
                void refreshCounts(cutoff);
                void fetchPage(currentPageRef.current, cutoff);
            }
        } else {
            setRows(previous => previous.map(event => {
                if (successfulKeys.has(eventSelectionKey(event))) {
                    event.adjudicatedIds = [
                        "bulk-adjudicated",
                        adjudicationCodeMarker(values.adjudicationCode.code),
                    ];
                }
                return event;
            }));
        }
        if (isVehicleSearchMode && successful.length > 0) {
            onRefreshVehicleSearchAfterBulk();
        }
        if (isUpSetMaskFiltered && successful.length > 0) {
            applyBulkAdjudicationToUpSet(successfulKeys, values.adjudicationCode.code);
        }
        setAllFilteredSelected(false);
        setAllFilteredTotal(0);
        setAllFilteredNeutronTotal(0);
        allFilteredCutoffRef.current = null;
        setExcludedKeys(new Set());
        setPostSelectionKeys(new Set());
        const failedSelectionKeys = new Set<string>();
        for (const outcome of failed) {
            const key = eventSelectionKey(outcome.event);
            failedSelectionKeys.add(key);
            if (failedSelectionKeys.size <= MAX_EVENT_CACHE_ENTRIES) {
                cacheEventBounded(key, outcome.event);
            }
        }
        setSelectedKeys(failedSelectionKeys);
        const failureReasons = summarizeBulkFailureReasons(failed);
        return {
            success: successful.length,
            failed: failed.length,
            ...(failureReasons ? {failureReasons} : {}),
        };
    }, [enumerateAllFiltered]);

    return {
        enumerateAllFiltered,
        acknowledgeAllScopedAlarms,
        acknowledgeSelectedAlarms,
        selectAllFilteredAlarms,
        handleBulkSubmit,
    };
}
