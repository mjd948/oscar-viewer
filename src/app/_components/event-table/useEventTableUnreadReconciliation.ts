"use client";

import {Dispatch, MutableRefObject, SetStateAction, useEffect, useMemo, useRef} from "react";

import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {
    setDashboardUnreadAlarmCount,
    setDashboardUnreadAlarmSummary,
    setDashboardUnreadOnly,
} from "@/lib/state/EventDataSlice";
import {MAX_UNREAD_RECONCILIATION_FETCH} from "@/lib/data/oscar/DashboardAlarmReadState";
import {runWithConcurrency} from "@/lib/data/oscar/BulkAdjudication";
import {CountFetchOptions, deduplicateEvents, isAbortRequestError} from "@/lib/data/oscar/EventTableRequests";
import {
    buildUnreadReconcileKey,
    computeEffectiveRowCount,
    computeEffectiveUnreadSummary,
    computeReconciledUnreadSummary,
    PAGE_SIZE,
    PostWatermarkAggregateSummary,
    QueryPlan,
    UnreadSummary,
} from "@/app/_components/event-table/eventTableHelpers";

export interface UseEventTableUnreadReconciliationArgs {
    isAlarmTable: boolean;
    isWidgetMode: boolean;
    effectiveUnreadOnly: boolean;
    rows: EventTableData[];
    rowCount: number;
    loading: boolean;
    countQueryError: boolean;
    pageQueryError: boolean;
    page: number;
    pageLoadedTime: string;
    latestCutoffRef: MutableRefObject<string>;
    isRowUnread: (row: EventTableData) => boolean;
    isRowUnreadRef: MutableRefObject<(row: EventTableData) => boolean>;
    unreadScopePlanBundle: {plans: QueryPlan[]; hasPositiveWatermark: boolean};
    postWatermarkReadKeysSummary: PostWatermarkAggregateSummary;
    readKeysSignature: string;
    unreadReconcileEpoch: number;
    scopedUnreadSummary: UnreadSummary;
    setScopedUnreadSummary: Dispatch<SetStateAction<UnreadSummary>>;
    scopedUnreadReady: boolean;
    setScopedUnreadReady: Dispatch<SetStateAction<boolean>>;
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
    dispatch: (action: any) => unknown;
}

export function useEventTableUnreadReconciliation({
    isAlarmTable,
    isWidgetMode,
    effectiveUnreadOnly,
    rows,
    rowCount,
    loading,
    countQueryError,
    pageQueryError,
    page,
    pageLoadedTime,
    latestCutoffRef,
    isRowUnread,
    isRowUnreadRef,
    unreadScopePlanBundle,
    postWatermarkReadKeysSummary,
    readKeysSignature,
    unreadReconcileEpoch,
    scopedUnreadSummary,
    setScopedUnreadSummary,
    scopedUnreadReady,
    setScopedUnreadReady,
    fetchPlanCount,
    fetchPlanRows,
    dispatch,
}: UseEventTableUnreadReconciliationArgs) {
    const unreadVisibleCount = useMemo(
        () => (isAlarmTable ? rows.reduce((sum, row) => sum + (isRowUnread(row) ? 1 : 0), 0) : 0),
        [isAlarmTable, rows, isRowUnread],
    );

    const canUseZeroQueryTotalCount = isAlarmTable
        && !effectiveUnreadOnly
        && !unreadScopePlanBundle.hasPositiveWatermark
        && !postWatermarkReadKeysSummary.hasPostWatermarkKeys;

    const canUseZeroQueryPage0VisibleCount = isAlarmTable
        && !loading
        && page === 0
        && rowCount <= PAGE_SIZE
        && rows.length <= rowCount
        && (
            effectiveUnreadOnly
            || rows.length === rowCount
        );

    const canUseZeroQueryUnreadOnlyCount = isAlarmTable
        && effectiveUnreadOnly
        && !postWatermarkReadKeysSummary.hasPostWatermarkKeys;

    useEffect(() => {
        if (!canUseZeroQueryPage0VisibleCount) return;
        setScopedUnreadSummary({count: unreadVisibleCount, capped: false});
        setScopedUnreadReady(true);
    }, [canUseZeroQueryPage0VisibleCount, setScopedUnreadReady, setScopedUnreadSummary, unreadVisibleCount]);

    const unreadReconcileAbortRef = useRef<AbortController | null>(null);
    const inFlightUnreadKeyRef = useRef<string | null>(null);
    const settledUnreadKeyRef = useRef<string | null>(null);

    useEffect(() => () => {
        unreadReconcileAbortRef.current?.abort();
        unreadReconcileAbortRef.current = null;
        inFlightUnreadKeyRef.current = null;
    }, []);

    useEffect(() => {
        if (!isAlarmTable) return;
        if (canUseZeroQueryTotalCount || canUseZeroQueryUnreadOnlyCount) {
            unreadReconcileAbortRef.current?.abort();
            unreadReconcileAbortRef.current = null;
            inFlightUnreadKeyRef.current = null;
            settledUnreadKeyRef.current = null;
            setScopedUnreadReady(false);
            return;
        }
        if (canUseZeroQueryPage0VisibleCount) {
            unreadReconcileAbortRef.current?.abort();
            unreadReconcileAbortRef.current = null;
            inFlightUnreadKeyRef.current = null;
            settledUnreadKeyRef.current = null;
            return;
        }
        if (unreadScopePlanBundle.plans.length === 0) {
            unreadReconcileAbortRef.current?.abort();
            unreadReconcileAbortRef.current = null;
            inFlightUnreadKeyRef.current = null;
            settledUnreadKeyRef.current = null;
            setScopedUnreadSummary({count: 0, capped: false});
            setScopedUnreadReady(true);
            return;
        }

        const effectiveCutoff = latestCutoffRef.current > pageLoadedTime
            ? latestCutoffRef.current
            : pageLoadedTime;
        const reconcileKey = buildUnreadReconcileKey(
            effectiveCutoff,
            unreadScopePlanBundle.plans,
            readKeysSignature,
            postWatermarkReadKeysSummary,
            unreadReconcileEpoch,
        );

        if (settledUnreadKeyRef.current === reconcileKey) {
            return;
        }
        if (
            inFlightUnreadKeyRef.current === reconcileKey
            && unreadReconcileAbortRef.current
            && !unreadReconcileAbortRef.current.signal.aborted
        ) {
            return;
        }

        unreadReconcileAbortRef.current?.abort();
        const controller = new AbortController();
        unreadReconcileAbortRef.current = controller;
        inFlightUnreadKeyRef.current = reconcileKey;
        setScopedUnreadReady(false);

        void (async () => {
            try {
                const planCounts = await runWithConcurrency(
                    unreadScopePlanBundle.plans,
                    6,
                    plan => fetchPlanCount(plan, effectiveCutoff, true, {
                        signal: controller.signal,
                        lowPriority: true,
                    }),
                );
                if (controller.signal.aborted) return;
                const serverPostWatermarkCount = planCounts.reduce((sum, count) => sum + count, 0);

                if (!postWatermarkReadKeysSummary.hasPostWatermarkKeys || serverPostWatermarkCount === 0) {
                    settledUnreadKeyRef.current = reconcileKey;
                    setScopedUnreadSummary({count: serverPostWatermarkCount, capped: false});
                    setScopedUnreadReady(true);
                    return;
                }

                const fetchLimitPerPlan = Math.min(serverPostWatermarkCount, MAX_UNREAD_RECONCILIATION_FETCH);
                const sampledByPlan = await runWithConcurrency(
                    unreadScopePlanBundle.plans,
                    6,
                    async (plan, index) => {
                        const planCount = planCounts[index] ?? 0;
                        if (planCount <= 0) return [];
                        return fetchPlanRows(
                            plan,
                            Math.min(planCount, fetchLimitPerPlan),
                            0,
                            effectiveCutoff,
                            controller.signal,
                            false,
                        );
                    },
                );
                if (controller.signal.aborted) return;

                const sampledEvents = deduplicateEvents(sampledByPlan.flat());
                const unreadInSample = sampledEvents.reduce(
                    (sum, event) => sum + (isRowUnreadRef.current(event) ? 1 : 0),
                    0,
                );

                const nextSummary = computeReconciledUnreadSummary(
                    serverPostWatermarkCount,
                    sampledEvents.length,
                    unreadInSample,
                    postWatermarkReadKeysSummary.totalEstimatedCount,
                );
                settledUnreadKeyRef.current = reconcileKey;
                setScopedUnreadSummary(nextSummary);
                setScopedUnreadReady(true);
            } catch (error) {
                if (controller.signal.aborted || isAbortRequestError(error)) return;
                console.error("Unable to reconcile unread dashboard alarm count", error);
            } finally {
                if (unreadReconcileAbortRef.current === controller) {
                    unreadReconcileAbortRef.current = null;
                    inFlightUnreadKeyRef.current = null;
                }
            }
        })();
    }, [
        canUseZeroQueryPage0VisibleCount,
        canUseZeroQueryTotalCount,
        canUseZeroQueryUnreadOnlyCount,
        fetchPlanCount,
        fetchPlanRows,
        isAlarmTable,
        isRowUnreadRef,
        latestCutoffRef,
        pageLoadedTime,
        postWatermarkReadKeysSummary,
        readKeysSignature,
        setScopedUnreadReady,
        setScopedUnreadSummary,
        unreadReconcileEpoch,
        unreadScopePlanBundle,
    ]);

    const effectiveUnreadSummary = useMemo<UnreadSummary>(
        () => computeEffectiveUnreadSummary({
            isAlarmTable,
            canUseZeroQueryTotalCount,
            canUseZeroQueryPage0VisibleCount,
            canUseZeroQueryUnreadOnlyCount,
            rowCount,
            unreadVisibleCount,
            scopedUnreadReady,
            scopedUnreadSummary,
        }),
        [
            canUseZeroQueryPage0VisibleCount,
            canUseZeroQueryTotalCount,
            canUseZeroQueryUnreadOnlyCount,
            isAlarmTable,
            rowCount,
            scopedUnreadReady,
            scopedUnreadSummary,
            unreadVisibleCount,
        ],
    );

    const effectiveRowCount = useMemo(
        () => computeEffectiveRowCount({
            countQueryError,
            effectiveUnreadOnly,
            loading,
            pageQueryError,
            page,
            postWatermarkReadKeysSummary,
            rowCount,
            rowsLength: rows.length,
            scopedUnreadReady,
            scopedUnreadSummary,
        }),
        [
            countQueryError,
            effectiveUnreadOnly,
            loading,
            pageQueryError,
            page,
            postWatermarkReadKeysSummary,
            rowCount,
            rows.length,
            scopedUnreadReady,
            scopedUnreadSummary,
        ],
    );

    useEffect(() => {
        if (!isAlarmTable || isWidgetMode) return;
        dispatch(setDashboardUnreadAlarmSummary(effectiveUnreadSummary));
    }, [isAlarmTable, isWidgetMode, effectiveUnreadSummary, dispatch]);

    useEffect(() => {
        if (!isAlarmTable || isWidgetMode) return;
        return () => {
            dispatch(setDashboardUnreadAlarmCount(0));
            dispatch(setDashboardUnreadOnly(false));
        };
    }, [isAlarmTable, isWidgetMode, dispatch]);

    return {
        unreadVisibleCount,
        effectiveUnreadSummary,
        effectiveRowCount,
    };
}
