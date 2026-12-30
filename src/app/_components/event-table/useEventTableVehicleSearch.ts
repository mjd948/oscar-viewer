"use client";

import React, {Dispatch, MutableRefObject, SetStateAction, useCallback, useEffect, useMemo, useState} from "react";
import {GridColumnVisibilityModel} from "@mui/x-data-grid";

import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {
    countEventFilterRules,
    EventFilterGroup,
    eventSelectionKey,
    extractPrimaryVehicleIdRule,
    hasVehicleIdFilterRule,
} from "@/lib/data/oscar/EventFilter";
import {
    extractUffUuidFromOmniboxInput,
    fetchActiveCargoUffInfo,
    searchCargoUff,
    UffSearchMatch,
} from "@/lib/data/oscar/CargoUffApi";
import {
    FederatedVehicleSearchResult,
    normalizeVehicleId,
    searchVehiclePassesAcrossNodes,
    VEHICLE_SEARCH_WINDOW_MS,
    VehicleSearchWindowPreset,
} from "@/lib/data/oscar/VehicleSearch";
import {
    CachedEventLogQuerySnapshot,
    clearFilteredEventLogSnapshot,
    EventLogQueryCriteria,
} from "@/lib/data/oscar/SavedEventQueries";
import {dispatchTrainingInteraction} from "@/lib/data/oscar/training/interactions";
import {
    ActiveVehicleQuery,
    buildEmptyUffCorrelatedVehicleResult,
    ComparisonDialogState,
    EventTableMode,
    filterVehicleSearchPasses,
    PAGE_SIZE,
    sliceClientPageRows,
    SubmittedVehicleQuery,
    summarizeVehicleFilteredRows,
    UffOmniboxStatus,
} from "@/app/_components/event-table/eventTableHelpers";

export interface UseEventTableVehicleSearchArgs {
    isEventLog: boolean;
    tableMode: EventTableMode;
    currentLane?: string;
    stableLaneMap: Map<string, LaneMapEntry>;
    configuredNodes: any[];
    activeViewKey: string | null;
    filter: EventFilterGroup;
    filterEpoch: number;
    page: number;
    initialVehicleSearchCriteria?: EventLogQueryCriteria["vehicleSearch"];
    initialVehicleSearchResult?: FederatedVehicleSearchResult | null;
    restoredSnapshotRef: MutableRefObject<CachedEventLogQuerySnapshot | null>;
    setRestoredSnapshot: Dispatch<SetStateAction<CachedEventLogQuerySnapshot | null>>;
    setPaginationModel: Dispatch<SetStateAction<{page: number; pageSize: number}>>;
    clearSelection: () => void;
    cacheEventBounded: (key: string, event: EventTableData) => void;
    vehicleIdColumnVisible: boolean;
    setColumnVisibilityModel: Dispatch<SetStateAction<GridColumnVisibilityModel>>;
}

export function useEventTableVehicleSearch({
    isEventLog,
    tableMode,
    currentLane,
    stableLaneMap,
    configuredNodes,
    activeViewKey,
    filter,
    filterEpoch,
    page,
    initialVehicleSearchCriteria,
    initialVehicleSearchResult,
    restoredSnapshotRef,
    setRestoredSnapshot,
    setPaginationModel,
    clearSelection,
    cacheEventBounded,
    vehicleIdColumnVisible,
    setColumnVisibilityModel,
}: UseEventTableVehicleSearchArgs) {
    const [vehicleSearchInput, setVehicleSearchInput] = useState(
        () => initialVehicleSearchCriteria?.query ?? "",
    );
    const [vehicleSearchMatchMode, setVehicleSearchMatchMode] = useState<"contains" | "equals" | "startsWith">(
        () => initialVehicleSearchCriteria?.matchMode ?? "contains",
    );
    const [vehicleSearchWindow, setVehicleSearchWindow] = useState<VehicleSearchWindowPreset>(
        () => initialVehicleSearchCriteria?.window ?? "30d",
    );
    const [submittedVehicleQuery, setSubmittedVehicleQuery] = useState<SubmittedVehicleQuery | null>(() =>
        initialVehicleSearchCriteria
            ? {
                query: initialVehicleSearchCriteria.query,
                matchMode: initialVehicleSearchCriteria.matchMode,
                window: initialVehicleSearchCriteria.window,
                nonce: 0,
            }
            : null,
    );
    const [vehicleSearchResult, setVehicleSearchResult] = useState<FederatedVehicleSearchResult | null>(
        () => initialVehicleSearchResult ?? null,
    );
    const [vehicleSearchLoading, setVehicleSearchLoading] = useState(false);
    const [vehicleSearchError, setVehicleSearchError] = useState<string | null>(null);
    const [comparisonDialogState, setComparisonDialogState] = useState<ComparisonDialogState | null>(null);
    const [uffOmniboxMatches, setUffOmniboxMatches] = useState<UffSearchMatch[]>([]);
    const [uffOmniboxStatus, setUffOmniboxStatus] = useState<UffOmniboxStatus | null>(null);
    const [eventLogUffViewerUuid, setEventLogUffViewerUuid] = useState<string | null>(null);

    const primaryEventLogNode = useMemo(
        () => Array.from(stableLaneMap.values())[0]?.parentNode ?? null,
        [stableLaneMap],
    );

    const federatedNodesForSearch = useMemo(() => {
        if (configuredNodes.length === 0 || stableLaneMap.size === 0) return undefined;
        const configuredIds = new Set(configuredNodes.map((node: {id?: string}) => node?.id).filter(Boolean));
        const laneMapMatchesStore = Array.from(stableLaneMap.values()).some(
            lane => Boolean(lane?.parentNode?.id && configuredIds.has(lane.parentNode.id)),
        );
        return laneMapMatchesStore ? configuredNodes : undefined;
    }, [configuredNodes, stableLaneMap]);

    const filterVehicleRule = useMemo(() => extractPrimaryVehicleIdRule(filter), [filter]);
    const hasFilterVehicleRule = useMemo(() => hasVehicleIdFilterRule(filter), [filter]);
    const activeVehicleQuery = useMemo<ActiveVehicleQuery | null>(() => {
        if (submittedVehicleQuery) {
            return {
                vehicleId: submittedVehicleQuery.query,
                matchMode: submittedVehicleQuery.matchMode,
                window: submittedVehicleQuery.window,
                nonce: submittedVehicleQuery.nonce,
            };
        }
        if (filterVehicleRule) {
            return {
                vehicleId: filterVehicleRule.value,
                matchMode: filterVehicleRule.matchMode,
                window: "all" as VehicleSearchWindowPreset,
                nonce: filterEpoch,
            };
        }
        return null;
    }, [filterEpoch, filterVehicleRule, submittedVehicleQuery]);

    const isVehicleSearchMode = Boolean(activeVehicleQuery);
    const wantsVehicleIdColumn = vehicleIdColumnVisible || isVehicleSearchMode || hasFilterVehicleRule;

    useEffect(() => {
        if ((isVehicleSearchMode || hasFilterVehicleRule) && !vehicleIdColumnVisible) {
            setColumnVisibilityModel(previous => ({...previous, vehicleId: true}));
        }
    }, [hasFilterVehicleRule, isVehicleSearchMode, setColumnVisibilityModel, vehicleIdColumnVisible]);

    useEffect(() => {
        if (!activeVehicleQuery) {
            setVehicleSearchResult(null);
            setVehicleSearchLoading(false);
            setVehicleSearchError(null);
            setUffOmniboxMatches([]);
            setUffOmniboxStatus(null);
            return;
        }

        const controller = new AbortController();
        const omniboxUffUuid = isEventLog ? extractUffUuidFromOmniboxInput(activeVehicleQuery.vehicleId) : "";
        type UffLookupOutcome = {
            enabled: boolean;
            matches: UffSearchMatch[];
            indexing: boolean;
            truncated: boolean;
            lastError: string;
            totalIndexed?: number;
            discoveredTotal?: number;
            maxIndexedFiles?: number;
        };
        const emptyUffOutcome: UffLookupOutcome = {
            enabled: false,
            matches: [],
            indexing: false,
            truncated: false,
            lastError: "",
        };

        // When in Event Log and a search is explicitly active, query Cargo UFF if enabled on the node.
        // Zero requests are issued when no search is submitted or when Cargo UFF is disabled.
        const uffLookupPromise: Promise<UffLookupOutcome> = isEventLog
            ? fetchActiveCargoUffInfo(primaryEventLogNode)
                .then(async info => {
                    if (!info.enabled || controller.signal.aborted) return emptyUffOutcome;
                    try {
                        const uffRes = await searchCargoUff(
                            omniboxUffUuid
                                ? {uffId: activeVehicleQuery.vehicleId, limit: 5}
                                : {
                                    vehicleId: activeVehicleQuery.vehicleId,
                                    windowMinutes: 0,
                                    fuzzy: true,
                                    limit: 5,
                                },
                            primaryEventLogNode,
                            controller.signal,
                        );
                        return {
                            enabled: true,
                            matches: uffRes.matches ?? [],
                            indexing: Boolean(
                                uffRes.indexing
                                || uffRes.refreshInProgress
                                || info.indexing
                                || info.refreshInProgress,
                            ),
                            truncated: Boolean(uffRes.truncated || info.truncated),
                            lastError: uffRes.lastError || info.lastError || "",
                            totalIndexed: uffRes.totalIndexed ?? info.indexedCount,
                            discoveredTotal: uffRes.discoveredTotal ?? info.discoveredTotal,
                            maxIndexedFiles: uffRes.maxIndexedFiles ?? info.maxIndexedFiles,
                        };
                    } catch (err) {
                        if (controller.signal.aborted) return emptyUffOutcome;
                        return {
                            enabled: true,
                            matches: [],
                            indexing: Boolean(info.indexing || info.refreshInProgress),
                            truncated: Boolean(info.truncated),
                            lastError: err instanceof Error ? err.message : (info.lastError || "Cargo UFF lookup failed"),
                            totalIndexed: info.indexedCount,
                            discoveredTotal: info.discoveredTotal,
                            maxIndexedFiles: info.maxIndexedFiles,
                        };
                    }
                })
                .catch((): UffLookupOutcome => emptyUffOutcome)
            : Promise.resolve(emptyUffOutcome);

        void uffLookupPromise.then(outcome => {
            if (!controller.signal.aborted) {
                setUffOmniboxMatches(outcome.matches);
                const isInitialUffIndexing = outcome.indexing && (outcome.totalIndexed ?? 0) === 0;
                if (
                    outcome.enabled
                    && Boolean(omniboxUffUuid)
                    && (isInitialUffIndexing || outcome.truncated || Boolean(outcome.lastError))
                ) {
                    setUffOmniboxStatus({
                        indexing: isInitialUffIndexing,
                        truncated: outcome.truncated,
                        lastError: outcome.lastError,
                        totalIndexed: outcome.totalIndexed,
                        discoveredTotal: outcome.discoveredTotal,
                        maxIndexedFiles: outcome.maxIndexedFiles,
                    });
                } else {
                    setUffOmniboxStatus(null);
                }
            }
        });

        if (stableLaneMap.size === 0) {
            return () => controller.abort();
        }

        const snapVehicle = isEventLog ? restoredSnapshotRef.current?.vehicleSearchResult : null;
        if (snapVehicle) {
            for (const pass of snapVehicle.passes) {
                cacheEventBounded(eventSelectionKey(pass.eventRow), pass.eventRow);
            }
            setVehicleSearchResult(snapVehicle);
            setVehicleSearchLoading(false);
            setVehicleSearchError(null);
            return () => controller.abort();
        }

        setVehicleSearchLoading(true);
        setVehicleSearchError(null);

        const startTimeIso =
            activeVehicleQuery.window === "all"
                ? null
                : new Date(Date.now() - VEHICLE_SEARCH_WINDOW_MS[activeVehicleQuery.window]).toISOString();

        void (async () => {
            try {
                let effectiveVehicleId = activeVehicleQuery.vehicleId;
                let effectiveMatchMode = activeVehicleQuery.matchMode;
                if (omniboxUffUuid) {
                    const uffOutcome = await uffLookupPromise;
                    const uffMatches = uffOutcome.matches;
                    if (controller.signal.aborted) return;
                    if (uffMatches.length > 0) {
                        const correlatedId = uffMatches[0]?.displayVehicleIds?.[0];
                        if (correlatedId) {
                            effectiveVehicleId = correlatedId;
                            effectiveMatchMode = "equals";
                        } else {
                            setVehicleSearchResult(
                                buildEmptyUffCorrelatedVehicleResult(
                                    activeVehicleQuery.vehicleId,
                                    activeVehicleQuery.matchMode,
                                    uffMatches[0]!.archiveFileName,
                                    omniboxUffUuid,
                                ),
                            );
                            return;
                        }
                    } else if (
                        uffOutcome.enabled
                        && (uffOutcome.indexing || uffOutcome.truncated || Boolean(uffOutcome.lastError))
                    ) {
                        setVehicleSearchResult(null);
                        return;
                    }
                }

                const res = await searchVehiclePassesAcrossNodes({
                    vehicleId: effectiveVehicleId,
                    matchMode: effectiveMatchMode,
                    laneMap: stableLaneMap,
                    nodes: federatedNodesForSearch,
                    activeViewKey,
                    startTimeIso,
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                for (const pass of res.passes) {
                    cacheEventBounded(eventSelectionKey(pass.eventRow), pass.eventRow);
                }
                setVehicleSearchResult(res);
            } catch (err) {
                if (controller.signal.aborted || (err instanceof Error && err.name === "AbortError")) return;
                setVehicleSearchError(err instanceof Error ? err.message : String(err));
            } finally {
                if (!controller.signal.aborted) {
                    setVehicleSearchLoading(false);
                }
            }
        })();

        return () => controller.abort();
    }, [
        activeVehicleQuery,
        activeViewKey,
        cacheEventBounded,
        federatedNodesForSearch,
        isEventLog,
        primaryEventLogNode,
        restoredSnapshotRef,
        stableLaneMap,
    ]);

    const vehicleFilteredRows = useMemo<EventTableData[]>(() => {
        if (!isVehicleSearchMode || !vehicleSearchResult) return [];
        return filterVehicleSearchPasses(vehicleSearchResult.passes, tableMode, currentLane, filter);
    }, [currentLane, filter, isVehicleSearchMode, tableMode, vehicleSearchResult]);

    const vehicleFilteredSummary = useMemo(
        () => summarizeVehicleFilteredRows(vehicleFilteredRows),
        [vehicleFilteredRows],
    );

    const vehiclePageRows = useMemo<EventTableData[]>(() => {
        if (!isVehicleSearchMode) return [];
        return sliceClientPageRows(vehicleFilteredRows, page, PAGE_SIZE);
    }, [isVehicleSearchMode, page, vehicleFilteredRows]);

    const activeVehicleStartTimeIso = useMemo(() => {
        if (!activeVehicleQuery || activeVehicleQuery.window === "all") return null;
        return new Date(Date.now() - VEHICLE_SEARCH_WINDOW_MS[activeVehicleQuery.window]).toISOString();
    }, [activeVehicleQuery]);

    const handleVehicleSearchSubmit = useCallback(
        (event?: React.FormEvent) => {
            event?.preventDefault();
            restoredSnapshotRef.current = null;
            setRestoredSnapshot(null);
            const trimmed = vehicleSearchInput.trim();
            if (!trimmed || normalizeVehicleId(trimmed).length === 0) {
                setSubmittedVehicleQuery(null);
                return;
            }
            setPaginationModel(previous => (previous.page === 0 ? previous : {...previous, page: 0}));
            clearSelection();
            dispatchTrainingInteraction({type: "vehicle-searched", query: trimmed});
            setSubmittedVehicleQuery(previous => ({
                query: trimmed,
                matchMode: vehicleSearchMatchMode,
                window: vehicleSearchWindow,
                nonce: (previous?.nonce ?? 0) + 1,
            }));
        },
        [
            clearSelection,
            restoredSnapshotRef,
            setPaginationModel,
            setRestoredSnapshot,
            vehicleSearchInput,
            vehicleSearchMatchMode,
            vehicleSearchWindow,
        ],
    );

    const handleVehicleSearchClear = useCallback(() => {
        restoredSnapshotRef.current = null;
        setRestoredSnapshot(null);
        if (isEventLog && countEventFilterRules(filter) === 0) {
            clearFilteredEventLogSnapshot(activeViewKey);
        }
        setVehicleSearchInput("");
        setSubmittedVehicleQuery(null);
        setVehicleSearchResult(null);
        setVehicleSearchError(null);
        setUffOmniboxMatches([]);
        setPaginationModel(previous => (previous.page === 0 ? previous : {...previous, page: 0}));
        clearSelection();
    }, [activeViewKey, clearSelection, filter, isEventLog, restoredSnapshotRef, setPaginationModel, setRestoredSnapshot]);

    const applyVehicleSearchFromCriteria = useCallback(
        (
            vehicleCriteria: EventLogQueryCriteria["vehicleSearch"],
            snapshot: CachedEventLogQuerySnapshot | null,
        ) => {
            if (vehicleCriteria) {
                setVehicleSearchInput(vehicleCriteria.query);
                setVehicleSearchMatchMode(vehicleCriteria.matchMode);
                setVehicleSearchWindow(vehicleCriteria.window);
                setSubmittedVehicleQuery({
                    query: vehicleCriteria.query,
                    matchMode: vehicleCriteria.matchMode,
                    window: vehicleCriteria.window,
                    nonce: snapshot ? 0 : Date.now(),
                });
                setVehicleSearchResult(snapshot?.vehicleSearchResult ?? null);
                setVehicleSearchError(null);
            } else {
                setVehicleSearchInput("");
                setSubmittedVehicleQuery(null);
                setVehicleSearchResult(null);
                setVehicleSearchError(null);
                setUffOmniboxMatches([]);
            }
        },
        [],
    );

    const bumpSubmittedVehicleNonce = useCallback(() => {
        setSubmittedVehicleQuery(previous => previous ? {...previous, nonce: previous.nonce + 1} : previous);
    }, []);

    return {
        vehicleSearchInput,
        setVehicleSearchInput,
        vehicleSearchMatchMode,
        setVehicleSearchMatchMode,
        vehicleSearchWindow,
        setVehicleSearchWindow,
        submittedVehicleQuery,
        vehicleSearchResult,
        vehicleSearchLoading,
        vehicleSearchError,
        comparisonDialogState,
        setComparisonDialogState,
        uffOmniboxMatches,
        uffOmniboxStatus,
        eventLogUffViewerUuid,
        setEventLogUffViewerUuid,
        primaryEventLogNode,
        federatedNodesForSearch,
        hasFilterVehicleRule,
        activeVehicleQuery,
        isVehicleSearchMode,
        wantsVehicleIdColumn,
        vehicleFilteredRows,
        vehicleFilteredSummary,
        vehiclePageRows,
        activeVehicleStartTimeIso,
        handleVehicleSearchSubmit,
        handleVehicleSearchClear,
        applyVehicleSearchFromCriteria,
        bumpSubmittedVehicleNonce,
    };
}
